import { createContext, useCallback, useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import httpStatus from "http-status";
import { API_SERVER_URL } from "../config/env";

export const AuthContext = createContext({});

const client = axios.create({
    baseURL: `${API_SERVER_URL}/api/v1/users`,
    timeout: 15000
});

export const AuthProvider = ({ children }) => {
    const [userData, setUserData] = useState(null);
    const [authLoading, setAuthLoading] = useState(() => Boolean(localStorage.getItem("token")?.trim()));

    const router = useNavigate();

    useEffect(() => {
        const token = localStorage.getItem("token")?.trim();
        if (!token) {
            setAuthLoading(false);
            return;
        }

        let active = true;
        const loadProfile = async () => {
            try {
                const response = await client.get("/get_profile", {
                    params: { token }
                });
                if (active) {
                    setUserData(response.data);
                }
            } catch (err) {
                if (err?.response?.status === 401) {
                    localStorage.removeItem("token");
                    if (active) setUserData(null);
                }
            } finally {
                if (active) setAuthLoading(false);
            }
        };

        loadProfile();
        return () => {
            active = false;
        };
    }, []);

    const handleRegister = async (name, username, email, password) => {
        try {
            let request = await client.post("/register", {
                name,
                username,
                email,
                password
            });

            if (request.status === httpStatus.CREATED) {
                return request.data.message;
            }
        } catch (err) {
            throw err;
        }
    };

    const handleLogin = async (username, password) => {
        try {
            let request = await client.post("/login", {
                username,
                password
            });

            if (request.status === httpStatus.OK) {
                localStorage.setItem("token", request.data.token);
                setUserData(request.data.user || null);
                router("/home");
            }
        } catch (err) {
            throw err;
        }
    };

    const handleGoogleAuth = async ({ credential, accessToken }) => {
        try {
            const request = await client.post("/google_auth", {
                credential,
                accessToken
            });

            if (request.status === httpStatus.OK) {
                localStorage.setItem("token", request.data.token);
                setUserData(request.data.user || null);
                router("/home");
            }
        } catch (err) {
            throw err;
        }
    };

    const handleForgotPassword = async (email) => {
        try {
            const request = await client.post("/forgot_password", { email });
            return request.data;
        } catch (err) {
            throw err;
        }
    };

    const handleVerifyResetOtp = async (email, otp) => {
        try {
            const request = await client.post("/verify_reset_otp", { email, otp });
            return request.data;
        } catch (err) {
            throw err;
        }
    };

    const handleResetPassword = async (email, otp, newPassword, confirmPassword) => {
        try {
            const request = await client.post("/reset_password", {
                email,
                otp,
                newPassword,
                confirmPassword
            });
            return request.data;
        } catch (err) {
            throw err;
        }
    };

    const handleLogout = useCallback((redirectPath = "/") => {
        localStorage.removeItem("token");
        setUserData(null);
        router(redirectPath);
    }, [router]);

    const getHistoryOfUser = useCallback(async () => {
        try {
            let request = await client.get("/get_all_activity", {
                params: {
                    token: localStorage.getItem("token")
                }
            });
            return request.data;
        } catch (err) {
            throw err;
        }
    }, []);

    const addToUserHistory = useCallback(async (meetingCode) => {
        try {
            let request = await client.post("/add_to_activity", {
                token: localStorage.getItem("token"),
                meeting_code: meetingCode
            });
            return request;
        } catch (e) {
            throw e;
        }
    }, []);

    const deleteFromUserHistory = useCallback(async (meetingId) => {
        try {
            let request = await client.delete("/delete_activity", {
                params: {
                    token: localStorage.getItem("token"),
                    meeting_id: meetingId
                }
            });
            return request.data;
        } catch (err) {
            throw err;
        }
    }, []);

    const data = {
        userData,
        setUserData,
        authLoading,
        handleRegister,
        handleLogin,
        handleGoogleAuth,
        handleForgotPassword,
        handleVerifyResetOtp,
        handleResetPassword,
        handleLogout,
        getHistoryOfUser,
        addToUserHistory,
        deleteFromUserHistory
    };

    return (
        <AuthContext.Provider value={data}>
            {children}
        </AuthContext.Provider>
    );
};
