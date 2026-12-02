import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { validateObjectIdParam } from "../middleware/validateObjectId.js";
import { requireAuth, requireSessionOwner } from "../middleware/authMiddleware.js";
import {
  getSubgraph,
  getGraphStats,
  findGraphPaths,
  verifyGraphIntegrity,
} from "../controllers/graphController.js";

const router = Router();

router.use(requireAuth);

router.get("/:id", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(getSubgraph));
router.get("/:id/stats", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(getGraphStats));
router.get("/:id/paths", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(findGraphPaths));
router.get("/:id/integrity", validateObjectIdParam("id"), requireSessionOwner(), asyncHandler(verifyGraphIntegrity));

export default router;
