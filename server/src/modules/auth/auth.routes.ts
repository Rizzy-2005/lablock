import express, {
  Router,
  type RequestHandler,
  type Request,
  type Response,
} from "express";
import { rateLimit } from "express-rate-limit";
import type { ZodType } from "zod";
import { requireAuth } from "../../middleware/authenticate.js";
import { registerSchema, loginSchema } from "./auth.schema.js";
import { authenticate, register, logout } from "./auth.controller.js";

function validated<T>(
  schema: ZodType<T>,
  handle: (req: Request, res: Response, input: T) => Promise<void>,
): RequestHandler {
  return (req, res) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_INPUT",
          message:
            issue.code === "unrecognized_keys"
              ? "Unexpected fields."
              : issue.message,
        },
      });
      return;
    }
    return handle(req, res, parsed.data);
  };
}
export function authRoutes(production: boolean) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    message: {
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many attempts. Please try again in 15 minutes.",
      },
    },
  });
  router.use(express.json({ limit: "8kb" }));
  router.post("/register", limit, validated(registerSchema, register));
  router.post("/login", limit, validated(loginSchema, authenticate));
  router.get("/me", requireAuth, (_req, res) => {
    res.json({ success: true, data: { user: res.locals.user } });
  });
  router.post("/logout", (req, res) => logout(req, res, production));
  return router;
}
