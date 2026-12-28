import express from "express";
import { rateLimit } from "express-rate-limit";

import {
  register,
  login,
  getCurrentUser,
  updateProfile,
  changePassword,
  updatePreferences,
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Try again later.",
  },
});

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);

router.get("/me", protect, getCurrentUser);

// Protected profile and password management.
router.patch("/profile", protect, updateProfile);
router.patch("/password", protect, changePassword);
router.patch("/preferences", protect, updatePreferences);

export default router;
