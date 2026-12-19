import type { RequestHandler } from "express";
import { currentUser } from "../modules/auth/auth.service.js";
import type { Role } from "../db/models/user.model.js";
import { discardSession, sessionLifetimeMs } from "./session.js";

declare module "express-session" {
  interface SessionData {
    userId?: string;
    authenticatedAt?: number;
  }
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const { userId, authenticatedAt } = req.session;
  const now = Date.now();
  const valid =
    typeof authenticatedAt === "number" &&
    Number.isSafeInteger(authenticatedAt) &&
    authenticatedAt <= now &&
    now - authenticatedAt < sessionLifetimeMs;
  const user = userId && valid && (await currentUser(userId));
  if (!user) {
    if (userId) await discardSession(req, res);
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in." },
    });
    return;
  }
  res.locals.user = user;
  next();
};

export function requireRole(role: Role): RequestHandler {
  return (req, res, next) =>
    requireAuth(req, res, (error) => {
      if (error) return next(error);
      if (res.locals.user.role !== role) {
        res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN", message: "Permission denied." },
        });
        return;
      }
      next();
    });
}
