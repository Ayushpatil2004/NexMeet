import React, { useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import CallEndIcon from '@mui/icons-material/CallEnd';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import MicNoneOutlinedIcon from '@mui/icons-material/MicNoneOutlined';
import VolumeUpOutlinedIcon from '@mui/icons-material/VolumeUpOutlined';
import ScreenShareOutlinedIcon from '@mui/icons-material/ScreenShareOutlined';
import StopScreenShareOutlinedIcon from '@mui/icons-material/StopScreenShareOutlined';
import ChatBubbleOutlineOutlinedIcon from '@mui/icons-material/ChatBubbleOutlineOutlined';
import PeopleOutlineOutlinedIcon from '@mui/icons-material/PeopleOutlineOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import PushPinIcon from '@mui/icons-material/PushPin';
import LinkOutlinedIcon from '@mui/icons-material/LinkOutlined';
import BackHandOutlinedIcon from '@mui/icons-material/BackHandOutlined';
import AddReactionOutlinedIcon from '@mui/icons-material/AddReactionOutlined';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { AuthContext } from '../contexts/AuthContext';
import { API_SERVER_URL, getIceServers } from '../config/env';
import styles from "../styles/videoComponent.module.css";

const server_url = API_SERVER_URL;

var connections = {};
const peerConfigConnections = {
    iceServers: getIceServers(),
    iceCandidatePoolSize: 10
};

const buildVideoConstraint = (deviceId) => ({
    ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    width: { ideal: 640, max: 1280 },
    height: { ideal: 360, max: 720 },
    frameRate: { ideal: 24, max: 24 }
});

const getAdaptiveVideoBitrate = (peerCount, isScreenShare = false) => {
    if (isScreenShare) return 1_200_000;
    if (peerCount <= 2) return 700_000;
    if (peerCount <= 4) return 450_000;
    return 260_000;
};

const REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "👏", "🎉", "🔥", "🙏"];

const getGridPageSize = (width) => {
    if (width <= 600) return 4;
    return 6;
};

const AVATAR_COLORS = [
    { bg: "#3b5bdb", ring: "rgba(59, 91, 219, 0.38)" },
    { bg: "#0d9488", ring: "rgba(13, 148, 136, 0.38)" },
    { bg: "#d97706", ring: "rgba(217, 119, 6, 0.38)" },
    { bg: "#db2777", ring: "rgba(219, 39, 119, 0.38)" },
    { bg: "#7c3aed", ring: "rgba(124, 58, 237, 0.38)" },
    { bg: "#059669", ring: "rgba(5, 150, 105, 0.38)" },
    { bg: "#0284c7", ring: "rgba(2, 132, 199, 0.38)" },
    { bg: "#e11d48", ring: "rgba(225, 29, 72, 0.38)" }
];

const getAvatarColorIndex = (seed) => {
    const str = String(seed || "user");
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
    }
    return Math.abs(hash) % AVATAR_COLORS.length;
};

const getInitials = (name) => {
    const clean = (name || "").trim();
    if (!clean) return "U";
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
};

const formatDuration = (totalSeconds) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
};

const formatMessageTime = (isoString) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

const playToneSequence = (notes) => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") {
            ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;

        notes.forEach(({ freq, delay, duration, peak = 0.12 }) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + delay;
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.001, start);
            gain.gain.exponentialRampToValueAtTime(peak, start + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + duration);
        });

        const totalMs = Math.max(...notes.map((n) => (n.delay + n.duration) * 1000)) + 150;
        setTimeout(() => {
            ctx.close().catch(() => {});
        }, totalMs);
    } catch {
        // Ignore audio errors if blocked by browser autoplay rules
    }
};

const playJoinSound = () =>
    playToneSequence([
        { freq: 587.33, delay: 0, duration: 0.2, peak: 0.13 },
        { freq: 880.0, delay: 0.11, duration: 0.32, peak: 0.14 }
    ]);

const playLeaveSound = () =>
    playToneSequence([
        { freq: 523.25, delay: 0, duration: 0.18, peak: 0.11 },
        { freq: 392.0, delay: 0.12, duration: 0.28, peak: 0.11 }
    ]);

const playHandRaiseSound = () =>
    playToneSequence([
        { freq: 740.0, delay: 0, duration: 0.18, peak: 0.08 }
    ]);

const VideoMeet = () => {
    var socketRef = useRef();
    let socketIdRef = useRef();

    let localVideoRef = useRef();
    let [videoAvailable, setVideoAvailable] = useState(true);
    let [audioAvailable, setAudioAvailable] = useState(true);

    let [video, setVideo] = useState(false);
    let [audio, setAudio] = useState(false);
    let [screen, setScreen] = useState(false);
    const [activePanel, setActivePanel] = useState(null); // null | 'chat' | 'people'
    const showModelRef = useRef(false);
    let [screenAvailable, setScreenAvailable] = useState(false);
    let [messages, setMessages] = useState([]);
    let [message, setMessage] = useState("");
    let [newMessages, setNewMessages] = useState(0);
    let [askForUsername, setAskForUsername] = useState(true);
    let [username, setUsername] = useState("");

    const { url: roomCode } = useParams();
    const location = useLocation();
    const { userData, addToUserHistory } = useContext(AuthContext);
    let routeTo = useNavigate();
    const historyRecordedRef = useRef(Boolean(location.state?.historyRecorded));

    const videoRef = useRef([]);
    let [videos, setVideos] = useState([]);
    const [participants, setParticipants] = useState({});
    const [pinnedId, setPinnedId] = useState(null);
    const [callSeconds, setCallSeconds] = useState(0);

    const [lobbyVideoOn, setLobbyVideoOn] = useState(true);
    const [lobbyAudioOn, setLobbyAudioOn] = useState(true);
    const [lobbyError, setLobbyError] = useState("");
    const [copiedInvite, setCopiedInvite] = useState(false);
    const [videoDevices, setVideoDevices] = useState([]);
    const [audioDevices, setAudioDevices] = useState([]);
    const [selectedVideoId, setSelectedVideoId] = useState("");
    const [selectedAudioId, setSelectedAudioId] = useState("");
    const [micLevel, setMicLevel] = useState(0);
    const [streamVersion, setStreamVersion] = useState(0);
    const [permissionsChecked, setPermissionsChecked] = useState(false);
    const [testingSound, setTestingSound] = useState(false);
    const [openDeviceMenu, setOpenDeviceMenu] = useState(null);
    const [lobbyRoomPeers, setLobbyRoomPeers] = useState([]);
    const [brokenAvatars, setBrokenAvatars] = useState({});
    const [callToasts, setCallToasts] = useState([]);
    const [chatToasts, setChatToasts] = useState([]);
    const [handRaised, setHandRaised] = useState(false);
    const [reactionMenuOpen, setReactionMenuOpen] = useState(false);
    const [floatingReactions, setFloatingReactions] = useState([]);
    const [tileReactions, setTileReactions] = useState({});
    const [gridPageSize, setGridPageSize] = useState(() => (
        typeof window !== "undefined" ? getGridPageSize(window.innerWidth) : 6
    ));
    const [gridPage, setGridPage] = useState(0);
    const [gridSlideDir, setGridSlideDir] = useState("none");
    const [duplicateTabOpen, setDuplicateTabOpen] = useState(false);
    const [sessionReplacedReason, setSessionReplacedReason] = useState("");

    const participantsRef = useRef({});
    const pendingIceCandidatesRef = useRef({});
    const remoteStreamsRef = useRef({});
    const screenStateRef = useRef(false);
    const stageTouchStartRef = useRef(null);
    const tabIdRef = useRef(`tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    const roomChannelRef = useRef(null);
    const inCallRef = useRef(false);
    const toastTimersRef = useRef({});
    const chatToastTimersRef = useRef({});
    const reactionTimersRef = useRef({});
    const reactionDockRef = useRef(null);
    const lobbySocketRef = useRef(null);
    const deviceBarRef = useRef(null);
    const chatEndRef = useRef(null);

    const dismissToast = (toastId) => {
        if (toastTimersRef.current[toastId]) {
            clearTimeout(toastTimersRef.current[toastId]);
            delete toastTimersRef.current[toastId];
        }
        setCallToasts((prev) => prev.filter((t) => t.id !== toastId));
    };

    const dismissChatToast = (toastId) => {
        if (chatToastTimersRef.current[toastId]) {
            clearTimeout(chatToastTimersRef.current[toastId]);
            delete chatToastTimersRef.current[toastId];
        }
        setChatToasts((prev) => prev.filter((t) => t.id !== toastId));
    };

    const clearAllChatToasts = () => {
        Object.values(chatToastTimersRef.current).forEach((timerId) => clearTimeout(timerId));
        chatToastTimersRef.current = {};
        setChatToasts([]);
    };

    const pushChatToast = ({ sender, senderId, avatarUrl, messageText }) => {
        const toastId = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const color = AVATAR_COLORS[getAvatarColorIndex(`${sender}-${senderId || toastId}`)];
        setChatToasts((prev) => [
            ...prev.slice(-1),
            {
                id: toastId,
                sender: sender || "Guest",
                initials: getInitials(sender || "Guest"),
                avatarUrl: avatarUrl || "",
                color,
                text: messageText
            }
        ]);

        chatToastTimersRef.current[toastId] = setTimeout(() => {
            dismissChatToast(toastId);
        }, 4500);
    };

    const pushCallToast = ({ type, name, avatarUrl, messageText }) => {
        const toastId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const color = AVATAR_COLORS[getAvatarColorIndex(name || toastId)];
        setCallToasts((prev) => [
            ...prev.slice(-2),
            {
                id: toastId,
                type,
                name: name || "Someone",
                initials: getInitials(name || "Someone"),
                avatarUrl: avatarUrl || "",
                color,
                text: messageText
            }
        ]);

        toastTimersRef.current[toastId] = setTimeout(() => {
            dismissToast(toastId);
        }, 3600);
    };

    const isLoggedIn = Boolean(localStorage.getItem("token")?.trim());
    const normalizedRoomKey = (roomCode || window.location.pathname).replace(/^\/+|\/+$/g, "");
    inCallRef.current = !askForUsername && !sessionReplacedReason;
    screenStateRef.current = screen;

    useEffect(() => {
        if (userData?.name) {
            setUsername((prev) => prev || userData.name);
        }
    }, [userData]);

    useEffect(() => {
        if (!openDeviceMenu) return;

        const handleOutside = (event) => {
            if (deviceBarRef.current && !deviceBarRef.current.contains(event.target)) {
                setOpenDeviceMenu(null);
            }
        };

        const handleEscape = (event) => {
            if (event.key === "Escape") {
                setOpenDeviceMenu(null);
            }
        };

        document.addEventListener("mousedown", handleOutside);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handleOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [openDeviceMenu]);

    useEffect(() => {
        if (!reactionMenuOpen) return;

        const handleOutside = (event) => {
            if (reactionDockRef.current && !reactionDockRef.current.contains(event.target)) {
                setReactionMenuOpen(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === "Escape") {
                setReactionMenuOpen(false);
            }
        };

        document.addEventListener("mousedown", handleOutside);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handleOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [reactionMenuOpen]);

    // Watch room participants live while in the pre-join lobby
    useEffect(() => {
        if (!askForUsername || !normalizedRoomKey) {
            if (lobbySocketRef.current) {
                lobbySocketRef.current.disconnect();
                lobbySocketRef.current = null;
            }
            return;
        }

        let active = true;

        fetch(`${server_url}/api/v1/room_roster?room=${encodeURIComponent(normalizedRoomKey)}`)
            .then((res) => (res.ok ? res.json() : []))
            .then((roster) => {
                if (active && Array.isArray(roster)) {
                    setLobbyRoomPeers(roster);
                }
            })
            .catch(() => {});

        const watcher = io(server_url, { forceNew: true });
        lobbySocketRef.current = watcher;

        watcher.on("connect", () => {
            watcher.emit("watch-room", normalizedRoomKey);
        });

        watcher.on("room-roster", (roster) => {
            if (active) {
                setLobbyRoomPeers(Array.isArray(roster) ? roster : []);
            }
        });

        return () => {
            active = false;
            watcher.disconnect();
            if (lobbySocketRef.current === watcher) {
                lobbySocketRef.current = null;
            }
        };
    }, [askForUsername, normalizedRoomKey]);

    // Auto-scroll chat when new messages arrive or chat drawer opens
    useEffect(() => {
        if (activePanel === "chat") {
            chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, activePanel]);

    // Call duration timer
    useEffect(() => {
        if (askForUsername) {
            setCallSeconds(0);
            return;
        }
        const timer = setInterval(() => {
            setCallSeconds((prev) => prev + 1);
        }, 1000);
        return () => clearInterval(timer);
    }, [askForUsername]);

    const syncDeviceList = async (activeStream) => {
        if (!navigator.mediaDevices?.enumerateDevices) return;
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const cams = devices.filter((d) => d.kind === "videoinput");
            const mics = devices.filter((d) => d.kind === "audioinput");
            setVideoDevices(cams);
            setAudioDevices(mics);

            const activeVideoId = activeStream?.getVideoTracks()?.[0]?.getSettings?.()?.deviceId;
            const activeAudioId = activeStream?.getAudioTracks()?.[0]?.getSettings?.()?.deviceId;
            if (activeVideoId) setSelectedVideoId(activeVideoId);
            else if (cams[0]?.deviceId) setSelectedVideoId((prev) => prev || cams[0].deviceId);

            if (activeAudioId) setSelectedAudioId(activeAudioId);
            else if (mics[0]?.deviceId) setSelectedAudioId((prev) => prev || mics[0].deviceId);
        } catch (e) {
            console.log(e);
        }
    };

    const getPermissions = async (overrides = {}) => {
        setScreenAvailable(Boolean(navigator.mediaDevices?.getDisplayMedia));

        try {
            window.localStream?.getTracks().forEach((track) => track.stop());
        } catch (e) {
            console.log(e);
        }

        const vidId = overrides.videoDeviceId ?? selectedVideoId;
        const audId = overrides.audioDeviceId ?? selectedAudioId;
        const videoConstraint = buildVideoConstraint(vidId);
        const audioConstraint = audId ? { deviceId: { exact: audId } } : true;

        let combinedStream = null;
        let hasVideo = false;
        let hasAudio = false;

        try {
            combinedStream = await navigator.mediaDevices.getUserMedia({
                video: videoConstraint,
                audio: audioConstraint
            });
            hasVideo = combinedStream.getVideoTracks().length > 0;
            hasAudio = combinedStream.getAudioTracks().length > 0;
        } catch {
            const tracks = [];
            try {
                const vStream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint });
                vStream.getVideoTracks().forEach((t) => tracks.push(t));
                hasVideo = true;
            } catch {
                hasVideo = false;
            }

            try {
                const aStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint });
                aStream.getAudioTracks().forEach((t) => tracks.push(t));
                hasAudio = true;
            } catch {
                hasAudio = false;
            }

            if (tracks.length > 0) {
                combinedStream = new MediaStream(tracks);
            }
        }

        setVideoAvailable(hasVideo);
        setAudioAvailable(hasAudio);
        setPermissionsChecked(true);

        if (combinedStream) {
            combinedStream.getVideoTracks().forEach((track) => {
                track.enabled = lobbyVideoOn;
            });
            combinedStream.getAudioTracks().forEach((track) => {
                track.enabled = lobbyAudioOn;
            });
            window.localStream = combinedStream;
            if (localVideoRef.current) {
                localVideoRef.current.srcObject = combinedStream;
            }
            setStreamVersion((v) => v + 1);
        }

        await syncDeviceList(combinedStream);
    };

    const cleanupMediaAndSockets = () => {
        try {
            localVideoRef.current?.srcObject?.getTracks().forEach((track) => track.stop());
            window.localStream?.getTracks().forEach((track) => track.stop());
        } catch (e) {
            console.log(e);
        }
        window.localStream = null;

        Object.values(connections).forEach((pc) => {
            try {
                pc.close();
            } catch (e) {
                console.log(e);
            }
        });
        connections = {};
        pendingIceCandidatesRef.current = {};
        remoteStreamsRef.current = {};
        videoRef.current = [];

        try {
            socketRef.current?.disconnect();
        } catch (e) {
            console.log(e);
        }

        Object.values(toastTimersRef.current).forEach((timerId) => clearTimeout(timerId));
        toastTimersRef.current = {};
        clearAllChatToasts();
        Object.values(reactionTimersRef.current).forEach((timerId) => clearTimeout(timerId));
        reactionTimersRef.current = {};
    };

    useEffect(() => {
        getPermissions();
        const handleDeviceChange = () => syncDeviceList(window.localStream);
        navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);
        return () => {
            navigator.mediaDevices?.removeEventListener?.("devicechange", handleDeviceChange);
            cleanupMediaAndSockets();
        };
    }, []);

    // Re-attach existing stream immediately when entering call view or switching grid/spotlight layout
    useEffect(() => {
        if (!askForUsername && localVideoRef.current && window.localStream) {
            if (localVideoRef.current.srcObject !== window.localStream) {
                localVideoRef.current.srcObject = window.localStream;
            }
            localVideoRef.current.play().catch(() => {});
        }
    }, [askForUsername, pinnedId, gridPage, gridPageSize]);

    useEffect(() => {
        const handleResize = () => {
            setGridPageSize(getGridPageSize(window.innerWidth));
        };
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    useEffect(() => {
        const uniqueRemoteCount = new Set([
            ...Object.keys(participants).filter((id) => id !== socketIdRef.current),
            ...videos.map((v) => v.socketId)
        ]).size;
        const maxPage = Math.max(0, Math.ceil((1 + uniqueRemoteCount) / gridPageSize) - 1);
        setGridPage((prev) => (prev > maxPage ? maxPage : prev));
    }, [participants, videos, gridPageSize]);

    // Same-browser duplicate tab guard via BroadcastChannel (keeps Incognito isolated for testing)
    useEffect(() => {
        if (!normalizedRoomKey || typeof BroadcastChannel === "undefined") return;

        const channel = new BroadcastChannel(`nexmeet_room_${normalizedRoomKey}`);
        roomChannelRef.current = channel;

        channel.onmessage = (event) => {
            const payload = event.data;
            if (!payload || payload.tabId === tabIdRef.current) return;

            if (payload.type === "PING_ACTIVE" && inCallRef.current) {
                channel.postMessage({ type: "ACTIVE_HERE", tabId: tabIdRef.current });
            } else if (payload.type === "ACTIVE_HERE" && !inCallRef.current) {
                setDuplicateTabOpen(true);
            } else if (payload.type === "TAKEOVER" && inCallRef.current) {
                cleanupMediaAndSockets();
                setSessionReplacedReason("You switched to this meeting in another tab.");
            }
        };

        channel.postMessage({ type: "PING_ACTIVE", tabId: tabIdRef.current });

        return () => {
            channel.close();
            if (roomChannelRef.current === channel) {
                roomChannelRef.current = null;
            }
        };
    }, [normalizedRoomKey]);

    // Dynamically adjust outgoing video bitrate as participant count changes
    useEffect(() => {
        if (askForUsername || sessionReplacedReason) return;
        const peerCount = 1 + Object.keys(connections).length;
        const targetBitrate = getAdaptiveVideoBitrate(peerCount, screen);

        Object.values(connections).forEach((pc) => {
            applyBitrateToPeer(pc, targetBitrate);
        });
    }, [askForUsername, sessionReplacedReason, participants, videos, screen]);

    // Real-time microphone input meter in the lobby
    useEffect(() => {
        if (!askForUsername || !audioAvailable || !lobbyAudioOn || !window.localStream) {
            setMicLevel(0);
            return;
        }

        const audioTracks = window.localStream.getAudioTracks();
        if (!audioTracks.length) {
            setMicLevel(0);
            return;
        }

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        let audioCtx;
        let rafId;
        try {
            audioCtx = new AudioCtx();
            const source = audioCtx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 64;
            analyser.smoothingTimeConstant = 0.72;
            source.connect(analyser);

            const data = new Uint8Array(analyser.frequencyBinCount);
            let lastUpdate = 0;

            const tick = (timestamp) => {
                if (timestamp - lastUpdate > 60) {
                    analyser.getByteFrequencyData(data);
                    let sum = 0;
                    for (let i = 0; i < data.length; i++) sum += data[i];
                    const avg = sum / (data.length * 255);
                    setMicLevel(Math.min(1, avg * 2.8));
                    lastUpdate = timestamp;
                }
                rafId = requestAnimationFrame(tick);
            };
            rafId = requestAnimationFrame(tick);
        } catch {
            setMicLevel(0);
        }

        return () => {
            if (rafId) cancelAnimationFrame(rafId);
            if (audioCtx && audioCtx.state !== "closed") {
                audioCtx.close().catch(() => {});
            }
        };
    }, [askForUsername, audioAvailable, lobbyAudioOn, streamVersion]);

    let silence = () => {
        let ctx = new AudioContext();
        let oscillator = ctx.createOscillator();
        let dst = oscillator.connect(ctx.createMediaStreamDestination());
        oscillator.start();
        ctx.resume();
        return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false });
    };

    let black = ({ width = 640, height = 480 } = {}) => {
        let canvas = Object.assign(document.createElement("canvas"), { width, height });
        canvas.getContext('2d').fillRect(0, 0, width, height);
        let stream = canvas.captureStream(0);
        return Object.assign(stream.getVideoTracks()[0], { enabled: false });
    };

    const applyBitrateToPeer = (pc, maxBitrate) => {
        if (!pc || pc.connectionState === "closed") return;
        pc.getSenders().forEach((sender) => {
            if (sender.track?.kind !== "video") return;
            try {
                const params = sender.getParameters();
                if (!params.encodings || params.encodings.length === 0) {
                    params.encodings = [{}];
                }
                params.encodings[0].maxBitrate = maxBitrate;
                params.encodings[0].active = true;
                sender.setParameters(params).catch(() => {});
            } catch {
                // Ignore browser parameter constraints before negotiation completes
            }
        });
    };

    const syncLocalTracksToPeer = (pc, stream) => {
        if (!pc || !stream || pc.connectionState === "closed") return false;
        let needsRenegotiation = false;
        const senders = pc.getSenders();
        const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];

        stream.getTracks().forEach((track) => {
            const matchedSender =
                senders.find((s) => s.track?.kind === track.kind) ||
                transceivers.find((t) => t.receiver?.track?.kind === track.kind)?.sender;

            if (matchedSender) {
                matchedSender.replaceTrack(track).catch(() => {});
            } else {
                pc.addTrack(track, stream);
                needsRenegotiation = true;
            }
        });

        return needsRenegotiation;
    };

    const pushStreamToPeers = (stream) => {
        const peerCount = 1 + Object.keys(connections).length;
        const targetBitrate = getAdaptiveVideoBitrate(peerCount, screenStateRef.current);

        for (let id in connections) {
            if (id === socketIdRef.current) continue;

            try {
                const pc = connections[id];
                const needsOffer = syncLocalTracksToPeer(pc, stream);
                applyBitrateToPeer(pc, targetBitrate);

                if (needsOffer) {
                    pc.createOffer().then((description) => {
                        pc.setLocalDescription(description).then(() => {
                            socketRef.current?.emit("signal", id, JSON.stringify({ "sdp": pc.localDescription }));
                        }).catch((e) => console.log(e));
                    }).catch((e) => console.log(e));
                }
            } catch (e) {
                console.log(e);
            }
        }
    };

    let getUserMediaSuccess = (stream, desiredVideo = video, desiredAudio = audio) => {
        try {
            window.localStream?.getTracks().forEach((track) => track.stop());
        } catch (e) {
            console.log(e);
        }

        stream.getVideoTracks().forEach((track) => {
            track.enabled = Boolean(desiredVideo);
        });
        stream.getAudioTracks().forEach((track) => {
            track.enabled = Boolean(desiredAudio);
        });

        window.localStream = stream;
        if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
        }

        pushStreamToPeers(window.localStream);

        stream.getTracks().forEach((track) => {
            track.onended = () => {
                setVideo(false);
                setAudio(false);

                try {
                    localVideoRef.current?.srcObject?.getTracks().forEach((t) => t.stop());
                } catch (e) {
                    console.log(e);
                }

                let blackSilence = (...args) => new MediaStream([black(...args), silence()]);
                window.localStream = blackSilence();
                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = window.localStream;
                }
                pushStreamToPeers(window.localStream);
            };
        });
    };

    let getUserMedia = (desiredVideo = video, desiredAudio = audio) => {
        if ((desiredVideo && videoAvailable) || (desiredAudio && audioAvailable)) {
            const videoConfig = videoAvailable ? buildVideoConstraint(selectedVideoId) : false;
            const audioConfig = audioAvailable
                ? (selectedAudioId ? { deviceId: { exact: selectedAudioId } } : true)
                : false;

            navigator.mediaDevices.getUserMedia({ video: videoConfig, audio: audioConfig })
                .then((stream) => getUserMediaSuccess(stream, desiredVideo, desiredAudio))
                .catch((e) => console.log(e));
        } else {
            let blackSilence = (...args) => new MediaStream([black(...args), silence()]);
            window.localStream = blackSilence();
            if (localVideoRef.current) {
                localVideoRef.current.srcObject = window.localStream;
            }
            pushStreamToPeers(window.localStream);
        }
    };

    const flushPendingIceCandidates = async (peerId, pc) => {
        const queued = pendingIceCandidatesRef.current[peerId];
        if (!queued || queued.length === 0 || !pc?.remoteDescription) return;
        pendingIceCandidatesRef.current[peerId] = [];
        for (const candidate of queued) {
            try {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (e) {
                console.log("Buffered ICE error:", e);
            }
        }
    };

    let gotMessageFromServer = async (fromId, rawMessage) => {
        const signal = JSON.parse(rawMessage);
        const pc = connections[fromId];

        if (fromId === socketIdRef.current || !pc || pc.connectionState === "closed") {
            return;
        }

        try {
            if (signal.sdp) {
                if (signal.sdp.type === "offer" && pc.signalingState !== "stable") {
                    await pc.setLocalDescription({ type: "rollback" }).catch(() => {});
                }

                await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
                await flushPendingIceCandidates(fromId, pc);

                if (signal.sdp.type === "offer") {
                    const description = await pc.createAnswer();
                    await pc.setLocalDescription(description);
                    socketRef.current?.emit("signal", fromId, JSON.stringify({ sdp: pc.localDescription }));
                }
            }

            if (signal.ice) {
                if (pc.remoteDescription && pc.remoteDescription.type) {
                    await pc.addIceCandidate(new RTCIceCandidate(signal.ice));
                } else {
                    if (!pendingIceCandidatesRef.current[fromId]) {
                        pendingIceCandidatesRef.current[fromId] = [];
                    }
                    pendingIceCandidatesRef.current[fromId].push(signal.ice);
                }
            }
        } catch (e) {
            console.log("Signaling error:", e);
        }
    };

    let addMessage = (data, sender, socketIdSender, createdAt, senderAvatar, isHistory = false) => {
        const resolvedAvatar =
            senderAvatar ||
            (socketIdSender === socketIdRef.current
                ? (userData?.avatarUrl || "")
                : (participantsRef.current[socketIdSender]?.avatarUrl || ""));

        setMessages((prevMessages) => [
            ...prevMessages,
            {
                sender,
                data,
                socketIdSender,
                avatarUrl: resolvedAvatar,
                createdAt: createdAt || new Date().toISOString()
            }
        ]);

        if (!isHistory && socketIdSender !== socketIdRef.current && !showModelRef.current) {
            setNewMessages((prevMessages) => prevMessages + 1);
            pushChatToast({
                sender: sender || "Guest",
                senderId: socketIdSender,
                avatarUrl: resolvedAvatar,
                messageText: data
            });
        }
    };

    let connectToSocketServer = (initialVideo, initialAudio) => {
        socketRef.current = io(server_url, { forceNew: true });

        socketRef.current.on('signal', gotMessageFromServer);
        socketRef.current.on("chat-message", addMessage);
        socketRef.current.on("session-replaced", (reason) => {
            cleanupMediaAndSockets();
            setSessionReplacedReason(reason || "You joined this meeting from another tab or device.");
        });

        socketRef.current.on("peer-media-state", (peerId, media) => {
            setParticipants((prev) => {
                const updated = {
                    ...prev,
                    [peerId]: {
                        ...(prev[peerId] || { name: "Guest" }),
                        media
                    }
                };
                participantsRef.current = updated;
                return updated;
            });
        });

        socketRef.current.on("peer-hand-state", (peerId, isRaised) => {
            const peerUser = participantsRef.current[peerId];
            setParticipants((prev) => {
                const updated = {
                    ...prev,
                    [peerId]: {
                        ...(prev[peerId] || { name: "Guest" }),
                        handRaised: Boolean(isRaised)
                    }
                };
                participantsRef.current = updated;
                return updated;
            });

            if (isRaised && peerId !== socketIdRef.current) {
                playHandRaiseSound();
                pushCallToast({
                    type: "hand",
                    name: peerUser?.name || "Someone",
                    avatarUrl: peerUser?.avatarUrl || "",
                    messageText: `${peerUser?.name || "Someone"} raised their hand`
                });
            }
        });

        socketRef.current.on("peer-reaction", ({ id, name, emoji }) => {
            if (!emoji) return;
            const isSelf = id === socketIdRef.current;
            const tileKey = isSelf ? "local" : id;
            const displayName = isSelf ? "You" : (name || participantsRef.current[id]?.name || "Guest");
            const reactId = `react-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            const leftOffset = 18 + Math.floor(Math.random() * 64);

            setFloatingReactions((prev) => [
                ...prev.slice(-14),
                { id: reactId, emoji, name: displayName, left: leftOffset }
            ]);

            setTileReactions((prev) => ({
                ...prev,
                [tileKey]: { id: reactId, emoji }
            }));

            reactionTimersRef.current[reactId] = setTimeout(() => {
                setFloatingReactions((prev) => prev.filter((item) => item.id !== reactId));
                setTileReactions((prev) => {
                    if (prev[tileKey]?.id !== reactId) return prev;
                    const next = { ...prev };
                    delete next[tileKey];
                    return next;
                });
                delete reactionTimersRef.current[reactId];
            }, 2600);
        });

        socketRef.current.on("user-left", (id) => {
            const leavingUser = participantsRef.current[id];
            if (id !== socketIdRef.current) {
                playLeaveSound();
                pushCallToast({
                    type: "leave",
                    name: leavingUser?.name || "Someone",
                    avatarUrl: leavingUser?.avatarUrl || "",
                    messageText: `${leavingUser?.name || "Someone"} left the meeting`
                });
            }

            if (connections[id]) {
                try {
                    connections[id].close();
                } catch (e) {
                    console.log(e);
                }
                delete connections[id];
            }
            delete pendingIceCandidatesRef.current[id];
            delete remoteStreamsRef.current[id];

            setVideos((prevVideos) => {
                const updated = prevVideos.filter((v) => v.socketId !== id);
                videoRef.current = updated;
                return updated;
            });

            setParticipants((prev) => {
                const next = { ...prev };
                delete next[id];
                participantsRef.current = next;
                return next;
            });

            setPinnedId((prev) => (prev === id ? null : prev));
        });

        socketRef.current.on("user-joined", (id, clients, roomUsers) => {
            if (roomUsers && typeof roomUsers === "object") {
                participantsRef.current = roomUsers;
                setParticipants(roomUsers);
            }

            if (id && id !== socketIdRef.current) {
                const joinedUser = roomUsers?.[id];
                playJoinSound();
                pushCallToast({
                    type: "join",
                    name: joinedUser?.name || "Someone",
                    avatarUrl: joinedUser?.avatarUrl || "",
                    messageText: `${joinedUser?.name || "Someone"} joined the meeting`
                });
            }

            clients.forEach((socketListId) => {
                if (socketListId === socketIdRef.current || connections[socketListId]) {
                    return;
                }

                const pc = new RTCPeerConnection(peerConfigConnections);
                connections[socketListId] = pc;

                pc.onicecandidate = (event) => {
                    if (event.candidate != null) {
                        socketRef.current?.emit("signal", socketListId, JSON.stringify({ 'ice': event.candidate }));
                    }
                };

                pc.oniceconnectionstatechange = () => {
                    if (pc.iceConnectionState === "failed" && pc.signalingState === "stable") {
                        pc.createOffer({ iceRestart: true })
                            .then((description) => pc.setLocalDescription(description))
                            .then(() => {
                                socketRef.current?.emit("signal", socketListId, JSON.stringify({ sdp: pc.localDescription }));
                            })
                            .catch(() => {});
                    }
                };

                pc.ontrack = (event) => {
                    let peerStream = remoteStreamsRef.current[socketListId];
                    if (!peerStream) {
                        peerStream = new MediaStream();
                        remoteStreamsRef.current[socketListId] = peerStream;
                    }

                    const incomingTracks = event.streams?.[0]?.getTracks() || [event.track];
                    incomingTracks.forEach((track) => {
                        if (!track) return;
                        peerStream.getTracks().forEach((existing) => {
                            if (existing.kind === track.kind && existing.id !== track.id) {
                                peerStream.removeTrack(existing);
                            }
                        });
                        if (!peerStream.getTracks().some((t) => t.id === track.id)) {
                            peerStream.addTrack(track);
                        }
                    });

                    const refreshedStream = new MediaStream(peerStream.getTracks());
                    setVideos((prevVideos) => {
                        const exists = prevVideos.some((v) => v.socketId === socketListId);
                        const updatedVideos = exists
                            ? prevVideos.map((v) =>
                                v.socketId === socketListId ? { ...v, stream: refreshedStream } : v
                            )
                            : [
                                ...prevVideos,
                                {
                                    socketId: socketListId,
                                    stream: refreshedStream,
                                    autoPlay: true,
                                    playsinline: true
                                }
                            ];
                        videoRef.current = updatedVideos;
                        return updatedVideos;
                    });
                };

                if (!window.localStream) {
                    let blackSilence = (...args) => new MediaStream([black(...args), silence()]);
                    window.localStream = blackSilence();
                }
                syncLocalTracksToPeer(pc, window.localStream);
                applyBitrateToPeer(
                    pc,
                    getAdaptiveVideoBitrate(clients.length, screenStateRef.current)
                );
            });

            if (id === socketIdRef.current) {
                for (let id2 in connections) {
                    if (id2 === socketIdRef.current) continue;

                    connections[id2].createOffer().then((description) => {
                        connections[id2].setLocalDescription(description)
                            .then(() => {
                                socketRef.current?.emit("signal", id2, JSON.stringify({ "sdp": connections[id2].localDescription }));
                            })
                            .catch((e) => console.log(e));
                    });
                }
            }
        });

        socketRef.current.on("connect", () => {
            socketIdRef.current = socketRef.current.id;
            const authToken = localStorage.getItem("token")?.trim() || "";
            socketRef.current.emit("join-call", normalizedRoomKey, username.trim(), {
                video: initialVideo,
                audio: initialAudio
            }, userData?.avatarUrl || "", authToken);
        });
    };

    const toggleLobbyVideo = () => {
        const next = !lobbyVideoOn;
        setLobbyVideoOn(next);
        try {
            window.localStream?.getVideoTracks().forEach((track) => {
                track.enabled = next;
            });
        } catch (e) {
            console.log(e);
        }
    };

    const toggleLobbyAudio = () => {
        const next = !lobbyAudioOn;
        setLobbyAudioOn(next);
        try {
            window.localStream?.getAudioTracks().forEach((track) => {
                track.enabled = next;
            });
        } catch (e) {
            console.log(e);
        }
    };

    const handleCopyInvite = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopiedInvite(true);
            setTimeout(() => setCopiedInvite(false), 2000);
        } catch {
            setCopiedInvite(false);
        }
    };

    const handleTestSound = () => {
        if (testingSound) return;
        setTestingSound(true);
        playToneSequence([
            { freq: 523.25, delay: 0, duration: 0.24, peak: 0.14 },
            { freq: 659.25, delay: 0.16, duration: 0.34, peak: 0.14 }
        ]);
        setTimeout(() => {
            setTestingSound(false);
        }, 650);
    };

    const handleLeaveLobby = () => {
        cleanupMediaAndSockets();
        routeTo(isLoggedIn ? "/home" : "/");
    };

    const handleSwitchHereFromConflict = () => {
        roomChannelRef.current?.postMessage({ type: "TAKEOVER", tabId: tabIdRef.current });
        setDuplicateTabOpen(false);
    };

    const handleRejoinAfterReplace = () => {
        setSessionReplacedReason("");
        setAskForUsername(true);
        getPermissions();
    };

    let connect = () => {
        if (!username.trim()) {
            setLobbyError("Please enter your name before joining");
            return;
        }
        if (duplicateTabOpen) {
            handleSwitchHereFromConflict();
        }
        setLobbyError("");

        const initVideo = videoAvailable && lobbyVideoOn;
        const initAudio = audioAvailable && lobbyAudioOn;
        setVideo(initVideo);
        setAudio(initAudio);

        if (!window.localStream) {
            let blackSilence = (...args) => new MediaStream([black(...args), silence()]);
            window.localStream = blackSilence();
        }

        if (
            isLoggedIn &&
            !historyRecordedRef.current &&
            normalizedRoomKey &&
            normalizedRoomKey.toLowerCase() !== "guest"
        ) {
            historyRecordedRef.current = true;
            addToUserHistory(normalizedRoomKey).catch((err) => {
                historyRecordedRef.current = false;
                console.log("Failed to save meeting history:", err);
            });
        }

        playJoinSound();
        pushCallToast({
            type: "join",
            name: username.trim(),
            avatarUrl: userData?.avatarUrl || "",
            messageText: "You joined the meeting"
        });
        setAskForUsername(false);
        connectToSocketServer(initVideo, initAudio);
    };

    let handleVideo = () => {
        if (!videoAvailable) return;
        const nextVideo = !video;
        setVideo(nextVideo);
        socketRef.current?.emit("media-state", { video: nextVideo, audio });

        if (screen) return;

        const videoTracks = window.localStream?.getVideoTracks() || [];
        const hasLiveTrack = videoTracks.some((t) => t.readyState === "live" && !t.label.toLowerCase().includes("canvas"));
        if (hasLiveTrack) {
            videoTracks.forEach((track) => {
                track.enabled = nextVideo;
            });
        } else if (nextVideo) {
            getUserMedia(nextVideo, audio);
        }
    };

    let handleAudio = () => {
        if (!audioAvailable) return;
        const nextAudio = !audio;
        setAudio(nextAudio);
        socketRef.current?.emit("media-state", { video, audio: nextAudio });

        const audioTracks = window.localStream?.getAudioTracks() || [];
        const hasLiveTrack = audioTracks.some((t) => t.readyState === "live");
        if (hasLiveTrack) {
            audioTracks.forEach((track) => {
                track.enabled = nextAudio;
            });
        } else if (nextAudio) {
            getUserMedia(video, nextAudio);
        }
    };

    let getDisplayMediaSuccess = (stream) => {
        try {
            window.localStream?.getTracks().forEach((track) => track.stop());
        } catch (e) {
            console.log(e);
        }

        window.localStream = stream;
        if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
        }

        pushStreamToPeers(window.localStream);

        stream.getTracks().forEach((track) => {
            track.onended = () => {
                setScreen(false);
                socketRef.current?.emit("media-state", { video, audio });
                getUserMedia(video, audio);
            };
        });
    };

    let handleScreen = () => {
        if (!screenAvailable) return;

        if (!screen) {
            navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15, max: 24 } }, audio: true })
                .then((stream) => {
                    setScreen(true);
                    socketRef.current?.emit("media-state", { video: true, audio });
                    getDisplayMediaSuccess(stream);
                })
                .catch((e) => {
                    console.log(e);
                    setScreen(false);
                });
        } else {
            try {
                window.localStream?.getTracks().forEach((track) => track.stop());
            } catch (e) {
                console.log(e);
            }
            setScreen(false);
            socketRef.current?.emit("media-state", { video, audio });
            getUserMedia(video, audio);
        }
    };

    let sendMessage = (e) => {
        if (e) e.preventDefault();
        const trimmed = message.trim();
        if (!trimmed) return;
        socketRef.current?.emit("chat-message", trimmed, username.trim());
        setMessage("");
    };

    let handleEndCall = () => {
        playLeaveSound();
        cleanupMediaAndSockets();
        routeTo(isLoggedIn ? "/home" : "/");
    };

    const handleToggleHand = () => {
        const nextRaised = !handRaised;
        setHandRaised(nextRaised);
        socketRef.current?.emit("raise-hand", nextRaised);
        if (nextRaised) {
            playHandRaiseSound();
        }
    };

    const handleSendReaction = (emoji) => {
        socketRef.current?.emit("send-reaction", emoji);
    };

    const openChatPanel = () => {
        showModelRef.current = true;
        setActivePanel("chat");
        setNewMessages(0);
        clearAllChatToasts();
    };

    const toggleSidePanel = (panel) => {
        setActivePanel((prev) => {
            const next = prev === panel ? null : panel;
            showModelRef.current = next === "chat";
            if (next === "chat") {
                setNewMessages(0);
                clearAllChatToasts();
            }
            return next;
        });
    };

    const avatarInitials = getInitials(username || userData?.name || "U");

    const renderDeviceSelector = ({
        kind,
        heading,
        fallbackLabel,
        devices,
        selectedId,
        disabled,
        icon,
        onSelect
    }) => {
        const isOpen = openDeviceMenu === kind;
        const activeDevice = devices.find((d) => d.deviceId === selectedId) || devices[0];
        const activeLabel = activeDevice?.label || fallbackLabel;

        return (
            <div className={styles.lobbyDeviceSelectWrap}>
                <button
                    type="button"
                    className={`${styles.lobbyDeviceTrigger} ${isOpen ? styles.lobbyDeviceTriggerOpen : ""}`}
                    aria-label={`Select ${heading.toLowerCase()}`}
                    aria-expanded={isOpen}
                    aria-haspopup="listbox"
                    disabled={disabled}
                    onClick={() => setOpenDeviceMenu((prev) => (prev === kind ? null : kind))}
                >
                    <span className={styles.lobbyDeviceTriggerLeft}>
                        <span className={styles.lobbyDeviceIcon}>{icon}</span>
                        <span className={styles.lobbyDeviceLabel}>{activeLabel}</span>
                    </span>
                    <KeyboardArrowDownRoundedIcon
                        sx={{ fontSize: 18 }}
                        className={`${styles.lobbyDeviceChevron} ${isOpen ? styles.lobbyDeviceChevronOpen : ""}`}
                    />
                </button>

                {isOpen && devices.length > 0 ? (
                    <div className={styles.lobbyDeviceMenu} role="listbox" aria-label={heading}>
                        <div className={styles.lobbyDeviceMenuHeader}>{heading}</div>
                        {devices.map((dev, idx) => {
                            const isSelected = dev.deviceId === (selectedId || devices[0]?.deviceId);
                            const label = dev.label || `${heading} ${idx + 1}`;
                            return (
                                <button
                                    key={dev.deviceId || idx}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    className={`${styles.lobbyDeviceOption} ${isSelected ? styles.lobbyDeviceOptionActive : ""}`}
                                    onClick={() => {
                                        setOpenDeviceMenu(null);
                                        onSelect(dev.deviceId);
                                    }}
                                >
                                    <span className={styles.lobbyDeviceOptionText}>{label}</span>
                                    {isSelected ? <CheckIcon sx={{ fontSize: 16 }} className={styles.lobbyDeviceCheck} /> : null}
                                </button>
                            );
                        })}
                    </div>
                ) : null}
            </div>
        );
    };

    // Build unified participant tiles with distinct Google Meet-style avatar colors
    const remotePeerIds = Array.from(
        new Set([
            ...Object.keys(participants).filter((id) => id !== socketIdRef.current),
            ...videos.map((v) => v.socketId)
        ])
    );
    const totalParticipants = 1 + remotePeerIds.length;
    const usedColorIndices = new Set();
    const pickDistinctColor = (seed) => {
        let idx = getAvatarColorIndex(seed);
        if (usedColorIndices.size < AVATAR_COLORS.length) {
            while (usedColorIndices.has(idx)) {
                idx = (idx + 1) % AVATAR_COLORS.length;
            }
        }
        usedColorIndices.add(idx);
        return AVATAR_COLORS[idx];
    };

    const localAvatarColor = pickDistinctColor(username.trim() || "local");

    const allTiles = [
        {
            id: "local",
            name: `${username.trim() || "You"} (You)`,
            initials: avatarInitials,
            avatarUrl: userData?.avatarUrl || "",
            avatarColor: localAvatarColor,
            isLocal: true,
            videoOn: screen || (videoAvailable && video),
            audioOn: audioAvailable && audio,
            handRaised,
            isScreen: screen
        },
        ...remotePeerIds.map((peerId, idx) => {
            const videoEntry = videos.find((v) => v.socketId === peerId);
            const peerInfo = participants[peerId];
            const peerName = peerInfo?.name || `Participant ${idx + 1}`;
            const peerVideoOn = peerInfo?.media ? peerInfo.media.video : Boolean(videoEntry?.stream);
            const peerAudioOn = peerInfo?.media ? peerInfo.media.audio : true;
            return {
                id: peerId,
                name: peerName,
                initials: getInitials(peerName),
                avatarUrl: peerInfo?.avatarUrl || "",
                avatarColor: pickDistinctColor(`${peerName}-${peerId}`),
                isLocal: false,
                stream: videoEntry?.stream || null,
                videoOn: peerVideoOn,
                audioOn: peerAudioOn,
                handRaised: Boolean(peerInfo?.handRaised),
                isScreen: false
            };
        })
    ];
    const raisedHandCount = allTiles.filter((t) => t.handRaised).length;

    const renderAvatarContent = (name, initials, avatarUrl) => {
        if (avatarUrl && !brokenAvatars[avatarUrl]) {
            return (
                <img
                    src={avatarUrl}
                    alt={name}
                    className={styles.avatarPhoto}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenAvatars((prev) => ({ ...prev, [avatarUrl]: true }))}
                />
            );
        }
        return initials;
    };

    const getLobbyPresenceText = () => {
        if (lobbyRoomPeers.length === 0) return "No one else is here";
        if (lobbyRoomPeers.length === 1) return `${lobbyRoomPeers[0].name} is in this call`;
        if (lobbyRoomPeers.length === 2) {
            return `${lobbyRoomPeers[0].name} and ${lobbyRoomPeers[1].name} are in this call`;
        }
        const remaining = lobbyRoomPeers.length - 2;
        return `${lobbyRoomPeers[0].name}, ${lobbyRoomPeers[1].name} and ${remaining} ${remaining === 1 ? "other" : "others"} are in this call`;
    };

    const activePinnedTile = totalParticipants > 1 && pinnedId
        ? allTiles.find((t) => t.id === pinnedId) || null
        : null;
    const filmstripTiles = activePinnedTile
        ? allTiles.filter((t) => t.id !== activePinnedTile.id)
        : allTiles;

    const getGridDimensions = (count) => {
        if (count <= 1) return { cols: 1, rows: 1 };
        if (count === 2) return { cols: 2, rows: 1 };
        if (count <= 4) return { cols: 2, rows: 2 };
        if (count <= 6) return { cols: 3, rows: 2 };
        if (count <= 8) return { cols: 4, rows: 2 };
        if (count === 9) return { cols: 3, rows: 3 };
        const cols = 4;
        return { cols, rows: Math.ceil(count / cols) };
    };

    const totalPages = Math.max(1, Math.ceil(allTiles.length / gridPageSize));
    const safeGridPage = Math.min(gridPage, totalPages - 1);
    const visibleGridTiles = allTiles.slice(
        safeGridPage * gridPageSize,
        (safeGridPage + 1) * gridPageSize
    );
    const gridDims = getGridDimensions(visibleGridTiles.length);

    const goToGridPage = (nextPage) => {
        const clamped = Math.max(0, Math.min(totalPages - 1, nextPage));
        if (clamped === safeGridPage) return;
        setGridSlideDir(clamped > safeGridPage ? "next" : "prev");
        setGridPage(clamped);
    };

    const handleStageTouchStart = (e) => {
        if (activePinnedTile || totalPages <= 1) return;
        const touch = e.touches?.[0];
        if (!touch) return;
        stageTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
    };

    const handleStageTouchEnd = (e) => {
        if (!stageTouchStartRef.current || activePinnedTile || totalPages <= 1) return;
        const touch = e.changedTouches?.[0];
        const start = stageTouchStartRef.current;
        stageTouchStartRef.current = null;
        if (!touch) return;

        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            if (dx < 0 && safeGridPage < totalPages - 1) {
                goToGridPage(safeGridPage + 1);
            } else if (dx > 0 && safeGridPage > 0) {
                goToGridPage(safeGridPage - 1);
            }
        }
    };

    const renderTile = (tile, isSpotlight = false) => {
        const isPinned = pinnedId === tile.id;
        const tileReaction = tileReactions[tile.id];
        return (
            <div
                key={tile.id}
                className={`${styles.videoTile} ${isSpotlight ? styles.videoTileSpotlight : ""} ${tile.handRaised ? styles.videoTileHandRaised : ""}`}
            >
                {tile.isLocal ? (
                    <video
                        ref={(ref) => {
                            localVideoRef.current = ref;
                            if (ref && window.localStream && ref.srcObject !== window.localStream) {
                                ref.srcObject = window.localStream;
                                ref.play().catch(() => {});
                            }
                        }}
                        autoPlay
                        muted
                        playsInline
                        className={`${styles.tileVideo} ${tile.isScreen ? styles.tileVideoScreen : styles.tileVideoMirrored} ${!tile.videoOn ? styles.tileVideoHidden : ""}`}
                    />
                ) : (
                    <video
                        data-socket={tile.id}
                        ref={(ref) => {
                            if (ref && tile.stream) {
                                if (ref.srcObject !== tile.stream) {
                                    ref.srcObject = tile.stream;
                                }
                                if (ref.paused) {
                                    ref.play().catch(() => {});
                                }
                            }
                        }}
                        autoPlay
                        playsInline
                        className={`${styles.tileVideo} ${!tile.videoOn ? styles.tileVideoHidden : ""}`}
                    />
                )}

                {(!tile.videoOn || (!tile.isLocal && !tile.stream)) ? (
                    <div className={styles.tileAvatarState}>
                        <div
                            className={styles.tileAvatarCircle}
                            style={{
                                background: tile.avatarColor.bg,
                                boxShadow: `0 0 0 6px ${tile.avatarColor.ring}`
                            }}
                        >
                            {renderAvatarContent(tile.name, tile.initials, tile.avatarUrl)}
                        </div>
                        <span className={styles.tileCamOffLabel}>
                            {!tile.videoOn ? "Camera is off" : "Connecting video..."}
                        </span>
                    </div>
                ) : null}

                {tile.handRaised ? (
                    <div className={styles.tileHandBadge}>
                        <span aria-hidden="true">✋</span>
                        <span>Hand raised</span>
                    </div>
                ) : null}

                {tileReaction ? (
                    <div key={tileReaction.id} className={styles.tileReactionBurst} aria-hidden="true">
                        {tileReaction.emoji}
                    </div>
                ) : null}

                {totalParticipants > 1 ? (
                    <button
                        type="button"
                        className={`${styles.tilePinBtn} ${isPinned ? styles.tilePinBtnActive : ""}`}
                        onClick={() => setPinnedId((prev) => (prev === tile.id ? null : tile.id))}
                        aria-label={isPinned ? `Unpin ${tile.name}` : `Pin ${tile.name}`}
                        title={isPinned ? "Unpin" : "Pin to spotlight"}
                    >
                        {isPinned ? <PushPinIcon sx={{ fontSize: 16 }} /> : <PushPinOutlinedIcon sx={{ fontSize: 16 }} />}
                    </button>
                ) : null}

                <div className={styles.tileFooter}>
                    <span className={styles.tileNameBadge}>
                        {!tile.audioOn ? (
                            <MicOffIcon sx={{ fontSize: 14 }} className={styles.tileMutedIcon} />
                        ) : null}
                        <span>{tile.name}</span>
                    </span>
                </div>
            </div>
        );
    };

    return (
        <div>
            {sessionReplacedReason ? (
                <div className={styles.sessionNoticePage}>
                    <div className={styles.sessionNoticeCard}>
                        <div className={styles.sessionNoticeBadge}>Session Moved</div>
                        <h2>You joined from another tab or device</h2>
                        <p>{sessionReplacedReason}</p>
                        <div className={styles.sessionNoticeActions}>
                            <button
                                type="button"
                                className={styles.sessionPrimaryBtn}
                                onClick={handleRejoinAfterReplace}
                            >
                                Rejoin here
                            </button>
                            <button
                                type="button"
                                className={styles.sessionSecondaryBtn}
                                onClick={() => routeTo(isLoggedIn ? "/home" : "/")}
                            >
                                Back to Home
                            </button>
                        </div>
                    </div>
                </div>
            ) : askForUsername === true ? (
                <div className={styles.lobbyPage}>
                    {duplicateTabOpen ? (
                        <div className={styles.sessionConflictBackdrop}>
                            <div className={styles.sessionConflictCard} role="dialog" aria-modal="true">
                                <div className={styles.sessionNoticeBadge}>Already Connected</div>
                                <h3>You&apos;re already in this call in another tab</h3>
                                <p>
                                    To avoid duplicate audio and echo, only one tab per browser can stay active in room{" "}
                                    <strong>{roomCode}</strong>.
                                </p>
                                <div className={styles.sessionNoticeActions}>
                                    <button
                                        type="button"
                                        className={styles.sessionPrimaryBtn}
                                        onClick={handleSwitchHereFromConflict}
                                    >
                                        Switch to this tab
                                    </button>
                                    <button
                                        type="button"
                                        className={styles.sessionSecondaryBtn}
                                        onClick={handleLeaveLobby}
                                    >
                                        Go back
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : null}
                    <header className={styles.lobbyNav}>
                        <div className={styles.lobbyBrand} onClick={handleLeaveLobby}>
                            <img src="/logo_sm.png" alt="NexMeet logo" />
                            <span className={styles.lobbyBrandText}>
                                Nex<span>Meet</span>
                            </span>
                        </div>

                        <div className={styles.lobbyNavRight}>
                            {roomCode ? (
                                <div className={styles.lobbyRoomPill}>
                                    <span>Room:</span>
                                    <span className={styles.lobbyRoomCode}>{roomCode}</span>
                                    <button
                                        type="button"
                                        className={styles.lobbyCopyBtn}
                                        onClick={handleCopyInvite}
                                    >
                                        {copiedInvite ? <CheckIcon sx={{ fontSize: 14 }} /> : <ContentCopyIcon sx={{ fontSize: 14 }} />}
                                        <span>{copiedInvite ? "Copied" : "Copy"}</span>
                                    </button>
                                </div>
                            ) : null}
                            <button
                                type="button"
                                className={styles.lobbyBackBtn}
                                onClick={handleLeaveLobby}
                            >
                                <ArrowBackRoundedIcon fontSize="small" />
                                <span>Leave</span>
                            </button>
                        </div>
                    </header>

                    <main className={styles.lobbyMain}>
                        <div className={styles.lobbyStageColumn}>
                            <section className={styles.lobbyVideoStage}>
                                <video
                                    ref={localVideoRef}
                                    autoPlay
                                    muted
                                    playsInline
                                    className={`${styles.lobbyVideo} ${(!videoAvailable || !lobbyVideoOn) ? styles.lobbyVideoHidden : ""}`}
                                />

                                {(!videoAvailable || !lobbyVideoOn) ? (
                                    <div className={styles.lobbyCameraOffOverlay}>
                                        <div
                                            className={styles.lobbyAvatarPlaceholder}
                                            style={{
                                                background: localAvatarColor.bg,
                                                boxShadow: `0 0 0 6px ${localAvatarColor.ring}`
                                            }}
                                        >
                                            {renderAvatarContent(username.trim() || "You", avatarInitials, userData?.avatarUrl || "")}
                                        </div>
                                        <span className={styles.lobbyCameraOffText}>
                                            {!videoAvailable ? "Camera unavailable" : "Camera is off"}
                                        </span>
                                    </div>
                                ) : null}

                                <div className={styles.lobbyStageTopBar}>
                                    <span className={styles.lobbyNameTag}>
                                        {username.trim() || "Guest"}
                                    </span>
                                    <span
                                        className={`${styles.lobbyMicBadge} ${(!audioAvailable || !lobbyAudioOn) ? styles.lobbyMicBadgeMuted : ""}`}
                                        title={(!audioAvailable || !lobbyAudioOn) ? "Microphone muted" : "Live microphone level"}
                                    >
                                        {(audioAvailable && lobbyAudioOn) ? (
                                            <span className={styles.lobbyEqBars} aria-hidden="true">
                                                <span style={{ height: `${Math.max(4, Math.round(4 + micLevel * 9))}px` }} />
                                                <span style={{ height: `${Math.max(5, Math.round(5 + micLevel * 13))}px` }} />
                                                <span style={{ height: `${Math.max(4, Math.round(4 + micLevel * 8))}px` }} />
                                            </span>
                                        ) : (
                                            <MicOffIcon sx={{ fontSize: 15 }} />
                                        )}
                                    </span>
                                </div>

                                <div className={styles.lobbyVideoScrim} aria-hidden="true" />

                                <div className={styles.lobbyMediaBar}>
                                    <button
                                        type="button"
                                        className={`${styles.lobbyMediaBtn} ${(!audioAvailable || !lobbyAudioOn) ? styles.lobbyMediaBtnOff : ""}`}
                                        onClick={toggleLobbyAudio}
                                        aria-label={lobbyAudioOn ? "Mute microphone" : "Unmute microphone"}
                                        title={lobbyAudioOn ? "Mute microphone" : "Unmute microphone"}
                                    >
                                        {(audioAvailable && lobbyAudioOn) ? <MicIcon /> : <MicOffIcon />}
                                    </button>
                                    <button
                                        type="button"
                                        className={`${styles.lobbyMediaBtn} ${(!videoAvailable || !lobbyVideoOn) ? styles.lobbyMediaBtnOff : ""}`}
                                        onClick={toggleLobbyVideo}
                                        aria-label={lobbyVideoOn ? "Turn off camera" : "Turn on camera"}
                                        title={lobbyVideoOn ? "Turn off camera" : "Turn on camera"}
                                    >
                                        {(videoAvailable && lobbyVideoOn) ? <VideocamIcon /> : <VideocamOffIcon />}
                                    </button>
                                </div>
                            </section>

                            <div className={styles.lobbyDeviceBar} ref={deviceBarRef}>
                                {renderDeviceSelector({
                                    kind: "audio",
                                    heading: "Microphone",
                                    fallbackLabel: "Default microphone",
                                    devices: audioDevices,
                                    selectedId: selectedAudioId,
                                    disabled: !audioAvailable || audioDevices.length === 0,
                                    icon: <MicNoneOutlinedIcon sx={{ fontSize: 16 }} />,
                                    onSelect: (id) => {
                                        setSelectedAudioId(id);
                                        getPermissions({ audioDeviceId: id });
                                    }
                                })}

                                {renderDeviceSelector({
                                    kind: "video",
                                    heading: "Camera",
                                    fallbackLabel: "Default camera",
                                    devices: videoDevices,
                                    selectedId: selectedVideoId,
                                    disabled: !videoAvailable || videoDevices.length === 0,
                                    icon: <VideocamOutlinedIcon sx={{ fontSize: 16 }} />,
                                    onSelect: (id) => {
                                        setSelectedVideoId(id);
                                        getPermissions({ videoDeviceId: id });
                                    }
                                })}

                                <button
                                    type="button"
                                    className={styles.lobbyTestSoundBtn}
                                    onClick={handleTestSound}
                                    disabled={testingSound}
                                >
                                    <VolumeUpOutlinedIcon sx={{ fontSize: 16 }} />
                                    <span>{testingSound ? "Playing..." : "Test sound"}</span>
                                </button>
                            </div>
                        </div>

                        <section className={styles.lobbyJoinCard}>
                            <h1 className={styles.lobbyJoinTitle}>Ready to join?</h1>
                            <p className={styles.lobbyJoinSubtitle}>
                                Check your camera and microphone, then enter the name others will see in the room.
                            </p>

                            <div className={`${styles.lobbyPresenceBox} ${lobbyRoomPeers.length > 0 ? styles.lobbyPresenceActive : ""}`}>
                                {lobbyRoomPeers.length > 0 ? (
                                    <>
                                        <span className={styles.lobbyPresencePulseWrap} aria-hidden="true">
                                            <span className={styles.lobbyPresencePulseRing} />
                                            <span className={styles.lobbyPresencePulseDot} />
                                        </span>
                                        <div className={styles.lobbyPresenceAvatars}>
                                            {lobbyRoomPeers.slice(0, 3).map((peer) => {
                                                const color = AVATAR_COLORS[getAvatarColorIndex(`${peer.name}-${peer.id}`)];
                                                return (
                                                    <span
                                                        key={peer.id}
                                                        className={styles.lobbyPresenceAvatar}
                                                        style={{ background: color.bg }}
                                                        title={peer.name}
                                                    >
                                                        {renderAvatarContent(peer.name, getInitials(peer.name), peer.avatarUrl)}
                                                    </span>
                                                );
                                            })}
                                            {lobbyRoomPeers.length > 3 ? (
                                                <span className={styles.lobbyPresenceMore}>
                                                    +{lobbyRoomPeers.length - 3}
                                                </span>
                                            ) : null}
                                        </div>
                                        <span className={styles.lobbyPresenceText}>{getLobbyPresenceText()}</span>
                                    </>
                                ) : (
                                    <>
                                        <span className={styles.lobbyPresenceIdleDot} aria-hidden="true" />
                                        <span className={styles.lobbyPresenceTextIdle}>{getLobbyPresenceText()}</span>
                                    </>
                                )}
                            </div>

                            <form
                                className={styles.lobbyForm}
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    connect();
                                }}
                            >
                                <div>
                                    <label htmlFor="lobby-username" className={styles.lobbyFieldLabel}>
                                        Display name
                                    </label>
                                    <div className={styles.lobbyInputWrap}>
                                        <span className={styles.lobbyInputIcon} aria-hidden="true">
                                            <PersonOutlineOutlinedIcon fontSize="small" />
                                        </span>
                                        <input
                                            id="lobby-username"
                                            type="text"
                                            className={`${styles.lobbyInput} ${lobbyError ? styles.lobbyInputError : ""}`}
                                            placeholder="Enter your name"
                                            value={username}
                                            autoFocus
                                            onChange={(e) => {
                                                setUsername(e.target.value);
                                                if (lobbyError) setLobbyError("");
                                            }}
                                        />
                                    </div>
                                </div>

                                {lobbyError ? <p className={styles.lobbyErrorText}>{lobbyError}</p> : null}

                                <button type="submit" className={styles.lobbyJoinBtn}>
                                    Join now
                                </button>
                            </form>

                            <div className={styles.lobbyDeviceStatus}>
                                <span className={styles.lobbyStatusItem}>
                                    <span className={`${styles.lobbyStatusDot} ${(!videoAvailable || !lobbyVideoOn) ? styles.lobbyStatusDotOff : ""}`} />
                                    {!videoAvailable ? "No camera" : lobbyVideoOn ? "Camera on" : "Camera off"}
                                </span>
                                <span className={styles.lobbyStatusItem}>
                                    <span className={`${styles.lobbyStatusDot} ${(!audioAvailable || !lobbyAudioOn) ? styles.lobbyStatusDotOff : ""}`} />
                                    {!audioAvailable ? "No microphone" : lobbyAudioOn ? "Microphone on" : "Microphone muted"}
                                </span>
                            </div>

                            {permissionsChecked && (!videoAvailable || !audioAvailable) ? (
                                <p className={styles.lobbyPermissionHint}>
                                    Device blocked? Allow permissions in your browser bar and{' '}
                                    <button
                                        type="button"
                                        className={styles.lobbyRetryLink}
                                        onClick={() => getPermissions()}
                                    >
                                        retry access
                                    </button>.
                                </p>
                            ) : null}
                        </section>
                    </main>
                </div>
            ) : (
                <div className={styles.callPage}>
                    <header className={styles.callTopBar}>
                        <div className={styles.callTopLeft}>
                            <div className={styles.callBrand}>
                                <img src="/logo_sm.png" alt="NexMeet" />
                                <span>NexMeet</span>
                            </div>
                            <span className={styles.callDivider} />
                            <div className={styles.callRoomMeta}>
                                {roomCode ? (
                                    <button
                                        type="button"
                                        className={styles.callRoomCopy}
                                        onClick={handleCopyInvite}
                                        title="Copy meeting link"
                                    >
                                        <span className={styles.callRoomSlug}>{roomCode}</span>
                                        {copiedInvite ? <CheckIcon sx={{ fontSize: 15 }} /> : <ContentCopyIcon sx={{ fontSize: 14 }} />}
                                    </button>
                                ) : null}
                                <span className={styles.callTimer}>
                                    <span className={styles.callLiveDot} aria-hidden="true" />
                                    {formatDuration(callSeconds)}
                                </span>
                            </div>
                        </div>

                        <div className={styles.callTopRight}>
                            <button
                                type="button"
                                className={`${styles.callPeoplePill} ${activePanel === "people" ? styles.callPeoplePillActive : ""}`}
                                onClick={() => toggleSidePanel("people")}
                            >
                                <PeopleOutlineOutlinedIcon sx={{ fontSize: 17 }} />
                                <span>{totalParticipants}</span>
                            </button>
                        </div>
                    </header>

                    <div className={styles.callWorkspace}>
                        <main
                            className={styles.callStage}
                            onTouchStart={handleStageTouchStart}
                            onTouchEnd={handleStageTouchEnd}
                        >
                            {activePinnedTile ? (
                                <div className={styles.spotlightLayout}>
                                    <div className={styles.spotlightMain}>
                                        {renderTile(activePinnedTile, true)}
                                    </div>
                                    <div className={styles.spotlightStrip}>
                                        {filmstripTiles.map((tile) => renderTile(tile))}
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div
                                        key={`grid-page-${safeGridPage}`}
                                        className={`${styles.videoGrid} ${visibleGridTiles.length === 1 ? styles.gridSingle : visibleGridTiles.length === 2 ? styles.gridDuo : ""} ${gridSlideDir === "next" ? styles.videoGridSlideNext : gridSlideDir === "prev" ? styles.videoGridSlidePrev : ""}`}
                                        style={{
                                            "--grid-cols": gridDims.cols,
                                            "--grid-rows": gridDims.rows
                                        }}
                                    >
                                        {visibleGridTiles.map((tile) => renderTile(tile))}
                                    </div>

                                    {totalPages > 1 ? (
                                        <>
                                            {safeGridPage > 0 ? (
                                                <button
                                                    type="button"
                                                    className={`${styles.gridNavBtn} ${styles.gridNavPrev}`}
                                                    onClick={() => goToGridPage(safeGridPage - 1)}
                                                    aria-label="Previous video page"
                                                    title="Previous page"
                                                >
                                                    <ChevronLeftRoundedIcon sx={{ fontSize: 26 }} />
                                                </button>
                                            ) : null}

                                            {safeGridPage < totalPages - 1 ? (
                                                <button
                                                    type="button"
                                                    className={`${styles.gridNavBtn} ${styles.gridNavNext}`}
                                                    onClick={() => goToGridPage(safeGridPage + 1)}
                                                    aria-label="Next video page"
                                                    title="Next page"
                                                >
                                                    <ChevronRightRoundedIcon sx={{ fontSize: 26 }} />
                                                </button>
                                            ) : null}

                                            <nav className={styles.gridPaginationBar} aria-label="Video pages">
                                                {Array.from({ length: totalPages }).map((_, idx) => (
                                                    <button
                                                        key={idx}
                                                        type="button"
                                                        className={`${styles.gridPageDot} ${idx === safeGridPage ? styles.gridPageDotActive : ""}`}
                                                        onClick={() => goToGridPage(idx)}
                                                        aria-label={`Page ${idx + 1} of ${totalPages}`}
                                                        aria-current={idx === safeGridPage ? "page" : undefined}
                                                    />
                                                ))}
                                            </nav>
                                        </>
                                    ) : null}
                                </>
                            )}

                            {totalParticipants === 1 ? (
                                <div className={styles.waitingToast}>
                                    <span>Waiting for others to join</span>
                                    <button
                                        type="button"
                                        className={styles.waitingCopyBtn}
                                        onClick={handleCopyInvite}
                                    >
                                        {copiedInvite ? <CheckIcon sx={{ fontSize: 14 }} /> : <LinkOutlinedIcon sx={{ fontSize: 15 }} />}
                                        <span>{copiedInvite ? "Link copied" : "Copy invite"}</span>
                                    </button>
                                </div>
                            ) : null}

                            {floatingReactions.length > 0 ? (
                                <div className={styles.reactionOverlay} aria-hidden="true">
                                    {floatingReactions.map((item) => (
                                        <div
                                            key={item.id}
                                            className={styles.floatingReaction}
                                            style={{ left: `${item.left}%` }}
                                        >
                                            <span className={styles.floatingReactionEmoji}>{item.emoji}</span>
                                            <span className={styles.floatingReactionName}>{item.name}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : null}
                        </main>

                        {activePanel ? (
                            <aside className={styles.sidePanel}>
                                <div className={styles.sidePanelHeader}>
                                    <div className={styles.sidePanelTabs}>
                                        <button
                                            type="button"
                                            className={`${styles.sidePanelTab} ${activePanel === "chat" ? styles.sidePanelTabActive : ""}`}
                                            onClick={() => toggleSidePanel("chat")}
                                        >
                                            Chat
                                        </button>
                                        <button
                                            type="button"
                                            className={`${styles.sidePanelTab} ${activePanel === "people" ? styles.sidePanelTabActive : ""}`}
                                            onClick={() => toggleSidePanel("people")}
                                        >
                                            People ({totalParticipants})
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        className={styles.sidePanelCloseBtn}
                                        onClick={() => toggleSidePanel(activePanel)}
                                        aria-label="Close panel"
                                    >
                                        <CloseRoundedIcon fontSize="small" />
                                    </button>
                                </div>

                                {activePanel === "chat" ? (
                                    <div className={styles.chatPanelBody}>
                                        <div className={styles.chatMessages}>
                                            {messages.length > 0 ? (
                                                messages.map((item, index) => {
                                                    const isSelf = item.socketIdSender === socketIdRef.current;
                                                    const senderLabel = isSelf ? "You" : (item.sender || "Guest");
                                                    const senderAvatar = isSelf
                                                        ? (userData?.avatarUrl || "")
                                                        : (item.avatarUrl || participants[item.socketIdSender]?.avatarUrl || "");
                                                    const senderColor = isSelf
                                                        ? localAvatarColor
                                                        : AVATAR_COLORS[getAvatarColorIndex(`${item.sender || "Guest"}-${item.socketIdSender || index}`)];

                                                    return (
                                                        <div
                                                            key={index}
                                                            className={`${styles.chatMsgRow} ${isSelf ? styles.chatMsgRowSelf : ""}`}
                                                        >
                                                            <div className={`${styles.chatMsgMeta} ${isSelf ? styles.chatMsgMetaSelf : ""}`}>
                                                                <span
                                                                    className={styles.chatMsgAvatar}
                                                                    style={{ background: senderColor.bg }}
                                                                >
                                                                    {renderAvatarContent(senderLabel, getInitials(isSelf ? (username.trim() || "You") : senderLabel), senderAvatar)}
                                                                </span>
                                                                <span className={styles.chatMsgSender}>
                                                                    {senderLabel}
                                                                </span>
                                                                {item.createdAt ? (
                                                                    <span className={styles.chatMsgTime}>
                                                                        {formatMessageTime(item.createdAt)}
                                                                    </span>
                                                                ) : null}
                                                            </div>
                                                            <div className={`${styles.chatBubble} ${isSelf ? styles.chatBubbleSelf : ""}`}>
                                                                {item.data}
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            ) : (
                                                <div className={styles.chatEmpty}>
                                                    <ChatBubbleOutlineOutlinedIcon sx={{ fontSize: 30, opacity: 0.45 }} />
                                                    <p>No messages yet</p>
                                                    <span>Messages sent here are visible to everyone in the call.</span>
                                                </div>
                                            )}
                                            <div ref={chatEndRef} />
                                        </div>

                                        <form className={styles.chatInputForm} onSubmit={sendMessage}>
                                            <input
                                                type="text"
                                                className={styles.chatInput}
                                                placeholder="Send a message..."
                                                aria-label="Message"
                                                value={message}
                                                onChange={(e) => setMessage(e.target.value)}
                                            />
                                            <button
                                                type="submit"
                                                className={styles.chatSendBtn}
                                                disabled={!message.trim()}
                                                aria-label="Send message"
                                            >
                                                <SendRoundedIcon sx={{ fontSize: 18 }} />
                                            </button>
                                        </form>
                                    </div>
                                ) : (
                                    <div className={styles.peoplePanelBody}>
                                        <button
                                            type="button"
                                            className={styles.peopleInviteBtn}
                                            onClick={handleCopyInvite}
                                        >
                                            {copiedInvite ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                                            <span>{copiedInvite ? "Invite link copied" : "Copy invite link"}</span>
                                        </button>

                                        <div className={styles.peopleList}>
                                            {allTiles.map((person) => (
                                                <div key={person.id} className={styles.peopleRow}>
                                                    <div className={styles.peopleLeft}>
                                                        <span
                                                            className={styles.peopleAvatar}
                                                            style={{ background: person.avatarColor.bg }}
                                                        >
                                                            {renderAvatarContent(person.name, person.initials, person.avatarUrl)}
                                                        </span>
                                                        <span className={styles.peopleName}>{person.name}</span>
                                                    </div>
                                                    <div className={styles.peopleIcons}>
                                                        {person.handRaised ? (
                                                            <span className={styles.peopleHandBadge} title="Hand raised">
                                                                ✋
                                                            </span>
                                                        ) : null}
                                                        {person.audioOn ? (
                                                            <MicIcon sx={{ fontSize: 17, color: "#94a3b8" }} />
                                                        ) : (
                                                            <MicOffIcon sx={{ fontSize: 17, color: "#f87171" }} />
                                                        )}
                                                        {person.videoOn ? (
                                                            <VideocamIcon sx={{ fontSize: 17, color: "#94a3b8" }} />
                                                        ) : (
                                                            <VideocamOffIcon sx={{ fontSize: 17, color: "#f87171" }} />
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </aside>
                        ) : null}
                    </div>

                    {callToasts.length > 0 ? (
                        <div className={styles.callToastStack} aria-live="polite">
                            {callToasts.map((toast) => (
                                <div key={toast.id} className={styles.callToast}>
                                    <div
                                        className={styles.callToastAvatar}
                                        style={{ background: toast.color.bg }}
                                    >
                                        {renderAvatarContent(toast.name, toast.initials, toast.avatarUrl)}
                                        <span
                                            className={`${styles.callToastStatusDot} ${
                                                toast.type === "leave"
                                                    ? styles.callToastStatusLeave
                                                    : toast.type === "hand"
                                                        ? styles.callToastStatusHand
                                                        : styles.callToastStatusJoin
                                            }`}
                                        />
                                    </div>
                                    <span className={styles.callToastText}>{toast.text}</span>
                                    <button
                                        type="button"
                                        className={styles.callToastClose}
                                        onClick={() => dismissToast(toast.id)}
                                        aria-label="Dismiss notification"
                                    >
                                        <CloseRoundedIcon sx={{ fontSize: 15 }} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : null}

                    {chatToasts.length > 0 ? (
                        <div className={styles.chatToastStack} aria-live="polite">
                            {chatToasts.map((toast) => (
                                <div
                                    key={toast.id}
                                    role="button"
                                    tabIndex={0}
                                    className={styles.chatToastCard}
                                    onClick={openChatPanel}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            openChatPanel();
                                        }
                                    }}
                                    title="Click to open chat"
                                >
                                    <span
                                        className={styles.chatToastAvatar}
                                        style={{ background: toast.color.bg }}
                                    >
                                        {renderAvatarContent(toast.sender, toast.initials, toast.avatarUrl)}
                                    </span>
                                    <div className={styles.chatToastBody}>
                                        <div className={styles.chatToastHeader}>
                                            <span className={styles.chatToastSender}>{toast.sender}</span>
                                            <span className={styles.chatToastTag}>New message</span>
                                        </div>
                                        <p className={styles.chatToastPreview}>{toast.text}</p>
                                    </div>
                                    <button
                                        type="button"
                                        className={styles.callToastClose}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            dismissChatToast(toast.id);
                                        }}
                                        aria-label="Dismiss message notification"
                                    >
                                        <CloseRoundedIcon sx={{ fontSize: 15 }} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : null}

                    <footer className={styles.callDockWrap}>
                        <div className={styles.callDock}>
                            <button
                                type="button"
                                className={`${styles.dockBtn} ${(!audioAvailable || !audio) ? styles.dockBtnDanger : ""}`}
                                onClick={handleAudio}
                                disabled={!audioAvailable}
                                aria-label={audio ? "Mute microphone" : "Unmute microphone"}
                                title={audio ? "Mute" : "Unmute"}
                            >
                                {(audioAvailable && audio) ? <MicIcon /> : <MicOffIcon />}
                            </button>

                            <button
                                type="button"
                                className={`${styles.dockBtn} ${(!videoAvailable || !video) ? styles.dockBtnDanger : ""}`}
                                onClick={handleVideo}
                                disabled={!videoAvailable}
                                aria-label={video ? "Turn off camera" : "Turn on camera"}
                                title={video ? "Turn off camera" : "Turn on camera"}
                            >
                                {(videoAvailable && video) ? <VideocamIcon /> : <VideocamOffIcon />}
                            </button>

                            {screenAvailable ? (
                                <button
                                    type="button"
                                    className={`${styles.dockBtn} ${screen ? styles.dockBtnActive : ""}`}
                                    onClick={handleScreen}
                                    aria-label={screen ? "Stop screen share" : "Share screen"}
                                    title={screen ? "Stop sharing" : "Share screen"}
                                >
                                    {screen ? <StopScreenShareOutlinedIcon /> : <ScreenShareOutlinedIcon />}
                                </button>
                            ) : null}

                            <div className={styles.dockReactionWrap} ref={reactionDockRef}>
                                {reactionMenuOpen ? (
                                    <div className={styles.reactionTray} role="menu" aria-label="Emoji reactions">
                                        {REACTION_EMOJIS.map((emoji) => (
                                            <button
                                                key={emoji}
                                                type="button"
                                                role="menuitem"
                                                className={styles.reactionTrayBtn}
                                                onClick={() => handleSendReaction(emoji)}
                                                aria-label={`Send ${emoji} reaction`}
                                            >
                                                {emoji}
                                            </button>
                                        ))}
                                    </div>
                                ) : null}
                                <button
                                    type="button"
                                    className={`${styles.dockBtn} ${reactionMenuOpen ? styles.dockBtnActive : ""}`}
                                    onClick={() => setReactionMenuOpen((prev) => !prev)}
                                    aria-label="Send a reaction"
                                    aria-expanded={reactionMenuOpen}
                                    title="Send a reaction"
                                >
                                    <AddReactionOutlinedIcon />
                                </button>
                            </div>

                            <button
                                type="button"
                                className={`${styles.dockBtn} ${handRaised ? styles.dockBtnHand : ""}`}
                                onClick={handleToggleHand}
                                aria-label={handRaised ? "Lower hand" : "Raise hand"}
                                title={handRaised ? "Lower hand" : "Raise hand"}
                            >
                                <BackHandOutlinedIcon />
                            </button>

                            <Badge
                                badgeContent={raisedHandCount}
                                max={99}
                                color="warning"
                                invisible={raisedHandCount === 0}
                            >
                                <button
                                    type="button"
                                    className={`${styles.dockBtn} ${activePanel === "people" ? styles.dockBtnActive : ""}`}
                                    onClick={() => toggleSidePanel("people")}
                                    aria-label="Participants"
                                    title="Participants"
                                >
                                    <PeopleOutlineOutlinedIcon />
                                </button>
                            </Badge>

                            <Badge
                                badgeContent={newMessages}
                                max={99}
                                color="primary"
                                invisible={newMessages === 0}
                            >
                                <button
                                    type="button"
                                    className={`${styles.dockBtn} ${activePanel === "chat" ? styles.dockBtnActive : ""}`}
                                    onClick={() => toggleSidePanel("chat")}
                                    aria-label="Chat"
                                    title="In-call chat"
                                >
                                    <ChatBubbleOutlineOutlinedIcon />
                                </button>
                            </Badge>

                            <div className={styles.dockDivider} />

                            <button
                                type="button"
                                className={styles.dockEndBtn}
                                onClick={handleEndCall}
                                aria-label="Leave call"
                                title="Leave call"
                            >
                                <CallEndIcon />
                                <span className={styles.dockEndLabel}>Leave</span>
                            </button>
                        </div>
                    </footer>
                </div>
            )}
        </div>
    );
};

export default VideoMeet;
