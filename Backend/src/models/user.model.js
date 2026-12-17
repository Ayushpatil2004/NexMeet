import mongoose, { Schema } from "mongoose";

const userSchema = new Schema({
    name: { type: String, required: true },
    username: { type: String, required: true, unique: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    password: { type: String },
    authProvider: { type: String, enum: ["local", "google"], default: "local" },
    googleId: { type: String, unique: true, sparse: true },
    avatarUrl: { type: String },
    token: { type: String, index: true },
    resetOtpHash: { type: String },
    resetOtpExpires: { type: Date },
    resetOtpVerified: { type: Boolean, default: false }
});

const User = mongoose.model("User", userSchema);

export { User };
