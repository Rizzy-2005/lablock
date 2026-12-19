import type { RequestHandler } from "express";
import { currentUser } from "../modules/auth/auth.service.js";
import type { Role } from "../db/models/user.model.js";

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const user = req.session.userId && (await currentUser(req.session.userId));
  if (!user) {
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
