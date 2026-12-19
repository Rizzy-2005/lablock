import type { Request, RequestHandler, Response } from "express";
import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import { databaseReady } from "../config/database.js";

export const cookieName = "lablock.sid";
export const sessionLifetimeMs = 8 * 60 * 60 * 1000;
export const cookieOptions = (production: boolean) => ({
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: production,
});

// Detach the session before responding so express-session cannot save it again.
export function discardSession(req: Request, res: Response) {
  res.clearCookie(
    cookieName,
    cookieOptions(req.session.cookie.secure === true),
  );
  return new Promise<void>((resolve) => {
    req.session.destroy((error) => {
      if (error) console.error("Unable to remove invalid session.");
      resolve();
    });
  });
}

export const sameOrigin: RequestHandler = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (
    req.get("origin") !== req.protocol + "://" + req.get("host") ||
    req.get("X-LabLock") !== "1"
  ) {
    res.status(403).json({
      success: false,
      error: { code: "FORBIDDEN", message: "Request origin rejected." },
    });
    return;
  }
  next();
};

export function sessions(secret: string, production: boolean): RequestHandler {
  let middleware: RequestHandler | undefined;
  return (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!databaseReady()) {
      res.status(503).json({
        success: false,
        error: {
          code: "NOT_READY",
          message: "Sign-in service unavailable. Please try again.",
        },
      });
      return;
    }
    // Development can start before Mongoose has a client.
    middleware ??= session({
      name: cookieName,
      secret,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({
        client: mongoose.connection.getClient(),
        dbName: mongoose.connection.name,
        collectionName: "sessions",
      }),
      cookie: { ...cookieOptions(production), maxAge: sessionLifetimeMs },
    });
    middleware(req, res, next);
  };
}
