import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authLimiter } from "../middleware/rateLimiters.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { register, login, getMe, logout } from "../controllers/authController.js";

const router = Router();

router.post("/register", authLimiter, asyncHandler(register));
router.post("/login", authLimiter, asyncHandler(login));
router.post("/logout", asyncHandler(logout));
router.get("/me", requireAuth, asyncHandler(getMe));

export default router;
