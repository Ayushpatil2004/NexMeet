import { Server } from 'socket.io';
import { User } from '../models/user.model.js';

let connections = {};
let messages = {};
let timeOnline = {};
let usernames = {};
let mediaStates = {};
let avatars = {};
let raisedHands = {};
let userBySocket = {};

const ALLOWED_REACTIONS = new Set(["👍", "❤️", "😂", "😮", "👏", "🎉", "🔥", "🙏"]);

const normalizeRoomKey = (rawPath) => {
    const str = String(rawPath || "").trim();
    if (!str) return "";
    try {
        if (/^https?:\/\//i.test(str)) {
            const parsed = new URL(str);
            return parsed.pathname.replace(/^\/+|\/+$/g, "");
        }
    } catch {
        // Fallback to stripping slashes directly
    }
    return str.replace(/^\/+|\/+$/g, "");
};

export const getRoomRoster = (rawPath) => {
    const key = normalizeRoomKey(rawPath);
    if (!key) return [];
    return (connections[key] || []).map((id) => ({
        id,
        name: usernames[id] || "Guest",
        avatarUrl: avatars[id] || ""
    }));
};

export const connectToSocket = (server, allowedOrigins = "*") => {
    const io = new Server(server, {
        cors: {
            origin: allowedOrigins === true ? "*" : allowedOrigins,
            methods: ["GET", "POST"],
            allowedHeaders: ["*"],
            credentials: true
        }
    });

    const emitRoomRoster = (roomKey) => {
        io.to(`watcher:${roomKey}`).emit("room-roster", getRoomRoster(roomKey));
    };

    const removeSocketFromRooms = (targetSocketId) => {
        for (const [key, v] of Object.entries(connections)) {
            if (v.includes(targetSocketId)) {
                connections[key] = v.filter((id) => id !== targetSocketId);

                connections[key].forEach((peerId) => {
                    io.to(peerId).emit("user-left", targetSocketId);
                });

                if (connections[key].length === 0) {
                    delete connections[key];
                    delete messages[key];
                }

                emitRoomRoster(key);
                break;
            }
        }

        delete timeOnline[targetSocketId];
        delete usernames[targetSocketId];
        delete mediaStates[targetSocketId];
        delete avatars[targetSocketId];
        delete raisedHands[targetSocketId];
        delete userBySocket[targetSocketId];
    };

    io.on("connection", (socket) => {
        console.log("Something connected:", socket.id);

        socket.on("watch-room", (rawPath) => {
            const key = normalizeRoomKey(rawPath);
            if (!key) return;
            socket.join(`watcher:${key}`);
            socket.emit("room-roster", getRoomRoster(key));
        });

        socket.on("unwatch-room", (rawPath) => {
            const key = normalizeRoomKey(rawPath);
            if (!key) return;
            socket.leave(`watcher:${key}`);
        });

        socket.on("join-call", async (rawPath, username, initialMedia, avatarUrl, authToken) => {
            const path = normalizeRoomKey(rawPath);
            if (!path) return;

            let verifiedUserId = "";
            if (typeof authToken === "string" && authToken.trim()) {
                try {
                    const user = await User.findOne({ token: authToken.trim() }).select("_id").lean();
                    if (user?._id) {
                        verifiedUserId = user._id.toString();
                    }
                } catch {
                    verifiedUserId = "";
                }
            }

            if (!socket.connected) return;

            if (connections[path] === undefined) {
                connections[path] = [];
            }

            if (verifiedUserId) {
                const staleSocketIds = connections[path].filter(
                    (id) => id !== socket.id && userBySocket[id] === verifiedUserId
                );
                staleSocketIds.forEach((staleId) => {
                    io.to(staleId).emit(
                        "session-replaced",
                        "You joined this meeting from another tab or device."
                    );
                    removeSocketFromRooms(staleId);
                    const staleSocket = io.sockets.sockets.get(staleId);
                    if (staleSocket) {
                        staleSocket.disconnect(true);
                    }
                });
            }

            if (connections[path] === undefined) {
                connections[path] = [];
            }

            if (!connections[path].includes(socket.id)) {
                connections[path].push(socket.id);
            }

            if (verifiedUserId) {
                userBySocket[socket.id] = verifiedUserId;
            }
            timeOnline[socket.id] = new Date();
            usernames[socket.id] = (typeof username === "string" && username.trim()) ? username.trim() : "Guest";
            avatars[socket.id] = (typeof avatarUrl === "string" && avatarUrl.trim()) ? avatarUrl.trim() : "";
            mediaStates[socket.id] = {
                video: initialMedia?.video !== undefined ? Boolean(initialMedia.video) : true,
                audio: initialMedia?.audio !== undefined ? Boolean(initialMedia.audio) : true
            };
            raisedHands[socket.id] = Boolean(raisedHands[socket.id]);

            const roomUsers = {};
            connections[path].forEach((id) => {
                roomUsers[id] = {
                    name: usernames[id] || "Guest",
                    avatarUrl: avatars[id] || "",
                    media: mediaStates[id] || { video: true, audio: true },
                    handRaised: Boolean(raisedHands[id])
                };
            });

            for (let a = 0; a < connections[path].length; a++) {
                io.to(connections[path][a]).emit("user-joined", socket.id, connections[path], roomUsers);
            }

            emitRoomRoster(path);

            if (messages[path] !== undefined) {
                for (let a = 0; a < messages[path].length; ++a) {
                    const msg = messages[path][a];
                    io.to(socket.id).emit(
                        "chat-message",
                        msg.data,
                        msg.sender,
                        msg['socket-id-sender'],
                        msg.createdAt,
                        msg.avatarUrl || "",
                        true
                    );
                }
            }
        });

        socket.on("signal", (toId, message) => {
            io.to(toId).emit("signal", socket.id, message);
        });

        socket.on("media-state", (state) => {
            const nextState = {
                video: Boolean(state?.video),
                audio: Boolean(state?.audio)
            };
            mediaStates[socket.id] = nextState;

            for (const roomUsers of Object.values(connections)) {
                if (roomUsers.includes(socket.id)) {
                    roomUsers.forEach((peerId) => {
                        if (peerId !== socket.id) {
                            io.to(peerId).emit("peer-media-state", socket.id, nextState);
                        }
                    });
                    break;
                }
            }
        });

        socket.on("raise-hand", (isRaised) => {
            const nextRaised = Boolean(isRaised);
            raisedHands[socket.id] = nextRaised;

            for (const roomUsers of Object.values(connections)) {
                if (roomUsers.includes(socket.id)) {
                    roomUsers.forEach((peerId) => {
                        if (peerId !== socket.id) {
                            io.to(peerId).emit("peer-hand-state", socket.id, nextRaised);
                        }
                    });
                    break;
                }
            }
        });

        socket.on("send-reaction", (emoji) => {
            if (typeof emoji !== "string" || !ALLOWED_REACTIONS.has(emoji)) return;

            const senderName = usernames[socket.id] || "Guest";
            for (const roomUsers of Object.values(connections)) {
                if (roomUsers.includes(socket.id)) {
                    roomUsers.forEach((peerId) => {
                        io.to(peerId).emit("peer-reaction", {
                            id: socket.id,
                            name: senderName,
                            emoji
                        });
                    });
                    break;
                }
            }
        });

        socket.on("chat-message", (data, sender) => {
            const [matchingRoom, found] = Object.entries(connections).reduce(([room, isFound], [roomKey, roomValue]) => {
                if (!isFound && roomValue.includes(socket.id)) {
                    return [roomKey, true];
                }
                return [room, isFound];
            }, ['', false]);

            if (found === true) {
                if (messages[matchingRoom] === undefined) {
                    messages[matchingRoom] = [];
                }

                const createdAt = new Date().toISOString();
                const senderName = (typeof sender === "string" && sender.trim()) ? sender.trim() : (usernames[socket.id] || "Guest");
                const senderAvatar = avatars[socket.id] || "";
                messages[matchingRoom].push({
                    sender: senderName,
                    data,
                    'socket-id-sender': socket.id,
                    createdAt,
                    avatarUrl: senderAvatar
                });

                connections[matchingRoom].forEach((elem) => {
                    io.to(elem).emit("chat-message", data, senderName, socket.id, createdAt, senderAvatar, false);
                });
            }
        });

        socket.on("disconnect", () => {
            removeSocketFromRooms(socket.id);
        });
    });

    return io;
};
