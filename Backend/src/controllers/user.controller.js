
import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { Meeting } from "../models/meeting.model.js";
import bcrypt from "bcrypt";
import crypto from "crypto";
import httpStatus from "http-status";
import { OAuth2Client } from "google-auth-library";
import { sendResetOtpEmail } from "../utils/mailer.js";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const hashOtp = (otp) => crypto.createHash("sha256").update(String(otp)).digest("hex");

const verifyOtpMatch = (otp, expectedHash) => {
    if (!otp || !expectedHash) return false;
    const candidate = hashOtp(otp);
    const bufA = Buffer.from(candidate, "hex");
    const bufB = Buffer.from(expectedHash, "hex");
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const generateUniqueUsername = async (email, name) => {
    const baseSource = (email?.split("@")[0] || name || "user")
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "")
        .slice(0, 16) || "user";

    const existing = await User.findOne({ username: baseSource });
    if (!existing) return baseSource;

    for (let i = 0; i < 5; i++) {
        const candidate = `${baseSource}_${crypto.randomInt(1000, 9999)}`;
        const taken = await User.findOne({ username: candidate });
        if (!taken) return candidate;
    }

    return `${baseSource}_${Date.now().toString().slice(-6)}`;
};

const login = async (req, res) => {
    const { username, password } = req.body || {};

    if (!username?.trim() || !password) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Username and password are required"
        });
    }

    try {
        const identifier = username.trim();
        const user = await User.findOne({
            $or: [
                { username: identifier },
                { email: identifier.toLowerCase() }
            ]
        });

        if (!user) {
            return res.status(httpStatus.NOT_FOUND).json({
                message: "User not found"
            });
        }

        if (!user.password) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "This account uses Google Sign-In. Please continue with Google."
            });
        }

        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (isPasswordCorrect) {
            const token = crypto.randomBytes(20).toString("hex");

            user.token = token;
            await user.save();

            return res.status(httpStatus.OK).json({
                token,
                user: {
                    name: user.name,
                    username: user.username,
                    email: user.email,
                    avatarUrl: user.avatarUrl || ""
                }
            });
        } else {
            return res.status(httpStatus.UNAUTHORIZED).json({
                message: "Invalid password"
            });
        }

    } catch (e) {
        console.log("Login Error:", e);
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Something went wrong: ${e.message}`
        });
    }
};


const register = async (req, res) => {
    const { name, username, email, password } = req.body || {};

    if (!name?.trim() || !username?.trim() || !email?.trim() || !password) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Please provide name, username, email, and password"
        });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Please enter a valid email address"
        });
    }

    try {
        const trimmedUsername = username.trim();
        const existingUsername = await User.findOne({ username: trimmedUsername });

        if (existingUsername) {
            return res.status(httpStatus.CONFLICT).json({
                message: "Username already exists"
            });
        }

        const existingEmail = await User.findOne({ email: normalizedEmail });
        if (existingEmail) {
            return res.status(httpStatus.CONFLICT).json({
                message: "An account with this email already exists"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = new User({
            name: name.trim(),
            username: trimmedUsername,
            email: normalizedEmail,
            password: hashedPassword,
            authProvider: "local"
        });

        await newUser.save();

        return res.status(httpStatus.CREATED).json({
            message: "User registered"
        });

    } catch (e) {
        console.log("Register Error:", e);
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Something went wrong: ${e.message}`
        });
    }
};


const forgotPassword = async (req, res) => {
    const { email } = req.body || {};

    if (!email?.trim()) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Please enter your registered email address"
        });
    }

    const identifier = email.trim().toLowerCase();

    try {
        const user = await User.findOne({
            $or: [
                { email: identifier },
                { username: email.trim() }
            ]
        });

        if (!user) {
            return res.status(httpStatus.NOT_FOUND).json({
                message: "No account found with that email"
            });
        }

        if (!user.email) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "No email is linked to this account"
            });
        }

        const otp = crypto.randomInt(100000, 1000000).toString();
        user.resetOtpHash = hashOtp(otp);
        user.resetOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
        user.resetOtpVerified = false;
        await user.save();

        try {
            await sendResetOtpEmail({
                to: user.email,
                name: user.name,
                otp
            });
        } catch (mailErr) {
            user.resetOtpHash = undefined;
            user.resetOtpExpires = undefined;
            user.resetOtpVerified = false;
            await user.save();
            throw mailErr;
        }

        return res.status(httpStatus.OK).json({
            message: "Verification code sent to your email",
            email: user.email
        });
    } catch (e) {
        console.log("Forgot Password Error:", e);
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: e.message || "Unable to send verification email"
        });
    }
};


const verifyResetOtp = async (req, res) => {
    const { email, otp } = req.body || {};

    if (!email?.trim() || !/^\d{6}$/.test(String(otp || "").trim())) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Please enter a valid 6-digit verification code"
        });
    }

    try {
        const user = await User.findOne({ email: email.trim().toLowerCase() });

        if (!user || !user.resetOtpHash || !user.resetOtpExpires) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "No active reset request found. Please request a new code."
            });
        }

        if (user.resetOtpExpires <= new Date()) {
            user.resetOtpHash = undefined;
            user.resetOtpExpires = undefined;
            user.resetOtpVerified = false;
            await user.save();

            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Verification code expired. Please request a new one."
            });
        }

        if (!verifyOtpMatch(String(otp).trim(), user.resetOtpHash)) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Invalid verification code"
            });
        }

        user.resetOtpVerified = true;
        await user.save();

        return res.status(httpStatus.OK).json({
            message: "Verification code confirmed"
        });
    } catch (e) {
        console.log("Verify OTP Error:", e);
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Something went wrong: ${e.message}`
        });
    }
};


const resetPassword = async (req, res) => {
    const { email, otp, newPassword, confirmPassword } = req.body || {};

    if (!email?.trim() || !/^\d{6}$/.test(String(otp || "").trim())) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Invalid or missing verification code"
        });
    }

    if (!newPassword || !confirmPassword) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Please enter and confirm your new password"
        });
    }

    if (newPassword.length < 6) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Password must be at least 6 characters"
        });
    }

    if (newPassword !== confirmPassword) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Passwords do not match"
        });
    }

    try {
        const user = await User.findOne({ email: email.trim().toLowerCase() });

        if (!user || !user.resetOtpHash || !user.resetOtpExpires || !user.resetOtpVerified) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Please verify your email code first"
            });
        }

        if (user.resetOtpExpires <= new Date()) {
            user.resetOtpHash = undefined;
            user.resetOtpExpires = undefined;
            user.resetOtpVerified = false;
            await user.save();

            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Verification code expired. Please request a new one."
            });
        }

        if (!verifyOtpMatch(String(otp).trim(), user.resetOtpHash)) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Invalid verification code"
            });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        user.resetOtpHash = undefined;
        user.resetOtpExpires = undefined;
        user.resetOtpVerified = false;
        user.token = undefined;
        await user.save();

        return res.status(httpStatus.OK).json({
            message: "Password updated! Please sign in with your new password."
        });
    } catch (e) {
        console.log("Reset Password Error:", e);
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Something went wrong: ${e.message}`
        });
    }
};


const googleAuth = async (req, res) => {
    const { credential, accessToken } = req.body || {};

    if (!process.env.GOOGLE_CLIENT_ID) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: "Google Sign-In is not configured on the server. Set GOOGLE_CLIENT_ID in Backend/.env."
        });
    }

    if (!credential && !accessToken) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Google authentication token is required"
        });
    }

    try {
        let googleId;
        let email;
        let name;
        let picture;
        let emailVerified;

        if (credential) {
            const ticket = await googleClient.verifyIdToken({
                idToken: credential,
                audience: process.env.GOOGLE_CLIENT_ID
            });
            const payload = ticket.getPayload();
            googleId = payload?.sub;
            email = payload?.email;
            name = payload?.name;
            picture = payload?.picture;
            emailVerified = payload?.email_verified;
        } else {
            const tokenInfoRes = await fetch(
                `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
            );
            if (!tokenInfoRes.ok) {
                return res.status(httpStatus.UNAUTHORIZED).json({
                    message: "Invalid Google access token"
                });
            }
            const tokenInfo = await tokenInfoRes.json();
            if (tokenInfo.aud !== process.env.GOOGLE_CLIENT_ID) {
                return res.status(httpStatus.UNAUTHORIZED).json({
                    message: "Google token audience mismatch"
                });
            }

            const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                headers: { Authorization: `Bearer ${accessToken}` }
            });
            if (!profileRes.ok) {
                return res.status(httpStatus.UNAUTHORIZED).json({
                    message: "Failed to fetch Google user profile"
                });
            }
            const profile = await profileRes.json();
            googleId = profile.sub;
            email = profile.email;
            name = profile.name;
            picture = profile.picture;
            emailVerified = profile.email_verified;
        }

        if (!email || !emailVerified) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Google account email is not verified"
            });
        }

        const normalizedEmail = email.toLowerCase();
        let user = await User.findOne({
            $or: [
                { googleId },
                { email: normalizedEmail }
            ]
        });

        if (!user) {
            const generatedUsername = await generateUniqueUsername(normalizedEmail, name);
            user = new User({
                name: name || generatedUsername,
                username: generatedUsername,
                email: normalizedEmail,
                authProvider: "google",
                googleId,
                avatarUrl: picture || ""
            });
        } else {
            if (!user.googleId) {
                user.googleId = googleId;
            }
            if (picture) {
                user.avatarUrl = picture;
            }
        }

        const token = crypto.randomBytes(20).toString("hex");
        user.token = token;
        await user.save();

        return res.status(httpStatus.OK).json({
            token,
            user: {
                name: user.name,
                username: user.username,
                email: user.email,
                avatarUrl: user.avatarUrl || ""
            }
        });
    } catch (e) {
        console.log("Google Auth Error:", e);
        return res.status(httpStatus.UNAUTHORIZED).json({
            message: "Google authentication failed. Please try again."
        });
    }
};


const getUserHistory = async (req, res) => {
    const { token } = req.query;

    try {
        if (!token) {
            return res.status(httpStatus.UNAUTHORIZED).json({
                message: "Token is required"
            });
        }

        const user = await User.findOne({ token });

        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({
                message: "Invalid token"
            });
        }

        const meetings = await Meeting.find({
            user_id: user.username
        });

        return res.status(httpStatus.OK).json(meetings);

    } catch (e) {
        console.log("Get History Error:", e);
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Something went wrong: ${e.message}`
        });
    }
};


const addToHistory = async (req, res) => {
    const { token, meeting_code } = req.body || {};

    try {
        if (!token) {
            return res.status(httpStatus.UNAUTHORIZED).json({
                message: "Token is required"
            });
        }

        if (!meeting_code?.trim()) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Meeting code is required"
            });
        }

        const user = await User.findOne({ token });

        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({
                message: "Invalid token"
            });
        }

        const newMeeting = new Meeting({
            user_id: user.username,
            meeting_code: meeting_code
        });

        await newMeeting.save();

        return res.status(httpStatus.CREATED).json({
            message: "Added code to history"
        });

    } catch (e) {
        console.log("Add History Error:", e);
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Something went wrong: ${e.message}`
        });
    }
};


const deleteFromHistory = async (req, res) => {
    const { token, meeting_id } = req.query;

    try {
        if (!token) {
            return res.status(httpStatus.UNAUTHORIZED).json({
                message: "Token is required"
            });
        }

        if (!meeting_id) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Meeting ID is required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(meeting_id)) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "Invalid meeting ID"
            });
        }

        const user = await User.findOne({ token });

        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({
                message: "Invalid token"
            });
        }

        // Scope deletion to the authenticated user's own records
        const deleted = await Meeting.findOneAndDelete({
            _id: meeting_id,
            user_id: user.username
        });

        if (!deleted) {
            return res.status(httpStatus.NOT_FOUND).json({
                message: "History entry not found"
            });
        }

        return res.status(httpStatus.OK).json({
            message: "History entry deleted"
        });

    } catch (e) {
        console.log("Delete History Error:", e);
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Something went wrong: ${e.message}`
        });
    }
};


const getUserProfile = async (req, res) => {
    const { token } = req.query;

    try {
        if (!token) {
            return res.status(httpStatus.UNAUTHORIZED).json({
                message: "Token is required"
            });
        }

        const user = await User.findOne({ token }).select("name username email avatarUrl -_id");

        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({
                message: "Invalid token"
            });
        }

        return res.status(httpStatus.OK).json({
            name: user.name,
            username: user.username,
            email: user.email,
            avatarUrl: user.avatarUrl || ""
        });
    } catch (e) {
        console.log("Get Profile Error:", e);
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Something went wrong: ${e.message}`
        });
    }
};


export {
    login,
    register,
    forgotPassword,
    verifyResetOtp,
    resetPassword,
    googleAuth,
    getUserProfile,
    getUserHistory,
    addToHistory,
    deleteFromHistory
};
