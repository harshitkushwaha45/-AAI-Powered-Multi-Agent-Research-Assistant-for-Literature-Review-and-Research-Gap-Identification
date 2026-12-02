import mongoose from "mongoose";
import { verifyAccessToken } from "../utils/authUtils.js";
import { ResearchSession } from "../models/ResearchSession.js";

/**
 * Extracts a Bearer token from the Authorization header.
 */
export function extractBearerToken(req) {
  const header = req.headers?.authorization;
  if (typeof header !== "string") return null;
  const parts = header.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer" || !parts[1]) {
    return null;
  }
  return parts[1];
}

function attachVerifiedUser(req, token) {
  const payload = verifyAccessToken(token);
  if (!payload?.sub || !mongoose.Types.ObjectId.isValid(payload.sub)) {
    const err = new Error("Invalid authentication token.");
    err.statusCode = 401;
    throw err;
  }
  req.user = {
    id: String(payload.sub),
    email: payload.email,
    name: payload.name,
    role: payload.role || "user",
  };
}

/**
 * Rejects unauthenticated requests with HTTP 401.
 */
export function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    attachVerifiedUser(req, token);
    return next();
  } catch (err) {
    if (err.statusCode === 500) {
      return next(err);
    }
    const message =
      err.name === "TokenExpiredError"
        ? "Session expired. Please sign in again."
        : "Invalid authentication token.";
    return res.status(401).json({ error: message });
  }
}

/**
 * Attaches req.user if a valid Bearer token is present, without failing anonymous requests.
 */
export function optionalAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) return next();

  try {
    attachVerifiedUser(req, token);
  } catch {
    // Intentionally ignore invalid tokens on optional-auth routes
  }
  return next();
}

/**
 * Ensures the authenticated user owns the target ResearchSession identified by `req.params[paramName]`.
 */
export function requireSessionOwner(paramName = "id") {
  return async (req, res, next) => {
    try {
      if (!req.user?.id) {
        return res.status(401).json({ error: "Authentication required." });
      }

      const sessionId = req.params[paramName];
      const session = await ResearchSession.findById(sessionId)
        .select("_id userId")
        .lean();

      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      if (!session.userId || String(session.userId) !== String(req.user.id)) {
        return res
          .status(403)
          .json({ error: "You do not have access to this research session." });
      }

      req.ownedSession = session;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
