import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createSessionLimiter } from "../middleware/rateLimiters.js";
import { validateObjectIdParam } from "../middleware/validateObjectId.js";
import { requireAuth, requireSessionOwner } from "../middleware/authMiddleware.js";
import {
  startResearch,
  getSession,
  getSessionPapers,
  listSessions,
  deleteSession,
  retryResearch,
} from "../controllers/researchController.js";

const router = Router();

router.use(requireAuth);

router.post("/", createSessionLimiter, asyncHandler(startResearch));
router.get("/", asyncHandler(listSessions));
router.get("/:id", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(getSession));
router.get("/:id/papers", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(getSessionPapers));
router.post("/:id/retry", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(retryResearch));
router.delete("/:id", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(deleteSession));

export default router;
