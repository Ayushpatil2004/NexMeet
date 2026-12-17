import { Router } from "express";
import {
    addToHistory,
    deleteFromHistory,
    forgotPassword,
    getUserHistory,
    getUserProfile,
    googleAuth,
    login,
    register,
    resetPassword,
    verifyResetOtp
} from "../controllers/user.controller.js";

const router = Router();

router.route("/login").post(login);
router.route("/register").post(register);
router.route("/forgot_password").post(forgotPassword);
router.route("/verify_reset_otp").post(verifyResetOtp);
router.route("/reset_password").post(resetPassword);
router.route("/google_auth").post(googleAuth);
router.route("/get_profile").get(getUserProfile);
router.route("/add_to_activity").post(addToHistory);
router.route("/get_all_activity").get(getUserHistory);
router.route("/delete_activity").delete(deleteFromHistory);

export default router;