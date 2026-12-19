import type { RequestHandler } from "express";
import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import { databaseReady } from "../config/database.js";

export const cookieName = "lablock.sid";
export const cookieOptions = (production: boolean) => ({
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: production,
});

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
      cookie: { ...cookieOptions(production), maxAge: 8 * 60 * 60 * 1000 },
    });
    middleware(req, res, next);
  };
}
