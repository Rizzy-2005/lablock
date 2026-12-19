import type { Request, Response } from "express";
import { promisify } from "node:util";
import {
  cookieName,
  cookieOptions,
  discardSession,
} from "../../middleware/session.js";
import { login, registerMember } from "./auth.service.js";
import type { Credentials, Registration } from "./auth.schema.js";

async function startSession(req: Request, userId: string) {
  await promisify(req.session.regenerate.bind(req.session))();
  req.session.userId = userId;
  req.session.authenticatedAt = Date.now();
  await promisify(req.session.save.bind(req.session))();
}

export async function register(
  req: Request,
  res: Response,
  input: Registration,
) {
  const user = await registerMember(input);
  if (!user) {
    res.status(409).json({
      success: false,
      error: {
        code: "DUPLICATE_EMAIL",
        message: "Email already registered. Try signing in.",
      },
    });
    return;
  }
  try {
    await startSession(req, user.id);
  } catch {
    await discardSession(req, res);
    res.status(201).json({
      success: true,
      data: {
        accountCreated: true,
        signInRequired: true,
        message: "Your account was created. Please sign in to continue.",
      },
    });
    return;
  }
  res.status(201).json({ success: true, data: { user } });
}

export async function authenticate(
  req: Request,
  res: Response,
  input: Credentials,
) {
  const user = await login(input);
  if (!user) {
    res.status(401).json({
      success: false,
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Incorrect email or password.",
      },
    });
    return;
  }
  try {
    await startSession(req, user.id);
  } catch (error) {
    await discardSession(req, res);
    throw error;
  }
  res.json({ success: true, data: { user } });
}

export async function logout(req: Request, res: Response, production: boolean) {
  await promisify(req.session.destroy.bind(req.session))();
  res.clearCookie(cookieName, cookieOptions(production));
  res.json({ success: true, data: null });
}
