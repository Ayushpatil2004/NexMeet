export const API_SERVER_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export const getIceServers = () => {
    const rawJson = import.meta.env.VITE_ICE_SERVERS_JSON?.trim();
    if (rawJson) {
        try {
            const parsed = JSON.parse(rawJson);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed;
            }
        } catch {
            // Fall through to individual STUN / TURN env config
        }
    }

    const servers = [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" },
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
    } else {
        // Fallback open TURN relays so cross-network / mobile 4G WebRTC works even without custom TURN env vars
        servers.push(
            {
                urls: "turn:openrelay.metered.ca:80",
                username: "openrelayproject",
                credential: "openrelayproject"
            },
            {
                urls: "turn:openrelay.metered.ca:443",
                username: "openrelayproject",
                credential: "openrelayproject"
            },
            {
                urls: "turns:openrelay.metered.ca:443",
                username: "openrelayproject",
                credential: "openrelayproject"
            }
        );
    }

    return servers;
};
