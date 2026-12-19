import type { Request, Response } from "express";
import { promisify } from "node:util";
import { cookieName, cookieOptions } from "../../middleware/session.js";
import { login, registerMember } from "./auth.service.js";
import type { Credentials, Registration } from "./auth.schema.js";

async function signIn(
  req: Request,
  res: Response,
  user: NonNullable<Awaited<ReturnType<typeof login>>>,
  status: number,
) {
  await promisify(req.session.regenerate.bind(req.session))();
  req.session.userId = user.id;
  await promisify(req.session.save.bind(req.session))();
  res.status(status).json({ success: true, data: { user } });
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
  await signIn(req, res, user, 201);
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
  await signIn(req, res, user, 200);
}

export async function logout(req: Request, res: Response, production: boolean) {
  await promisify(req.session.destroy.bind(req.session))();
  res.clearCookie(cookieName, cookieOptions(production));
  res.json({ success: true, data: null });
}
