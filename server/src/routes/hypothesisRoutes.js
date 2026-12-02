import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { validateObjectIdParam } from "../middleware/validateObjectId.js";
import { requireAuth, requireSessionOwner } from "../middleware/authMiddleware.js";
import {
  getSessionHypotheses,
  exportSessionReport,
} from "../controllers/hypothesisController.js";

const router = Router();

router.use(requireAuth);

router.get("/:id", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(getSessionHypotheses));
router.get("/:id/export", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(exportSessionReport));

export default router;
