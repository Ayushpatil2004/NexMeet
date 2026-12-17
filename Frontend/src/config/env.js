export const API_SERVER_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export const getIceServers = () => {
    const servers = [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun.12connect.com:3478" }
    ];

    const turnUrl = import.meta.env.VITE_TURN_URL?.trim();
    if (turnUrl) {
        const turnEntry = { urls: turnUrl };
        if (import.meta.env.VITE_TURN_USERNAME?.trim()) {
            turnEntry.username = import.meta.env.VITE_TURN_USERNAME.trim();
        }
        if (import.meta.env.VITE_TURN_CREDENTIAL?.trim()) {
            turnEntry.credential = import.meta.env.VITE_TURN_CREDENTIAL.trim();
        }
        servers.push(turnEntry);
    }

    return servers;
};
