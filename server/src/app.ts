import express from "express";
import { fileURLToPath } from "node:url";
import { join, extname } from "node:path";
import { healthRoutes } from "./routes/health.routes.js";
import { errorHandler } from "./middleware/errorHandler.js";

import { sameOrigin, sessions } from "./middleware/session.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { resourceRoutes } from "./modules/resources/resource.routes.js";
import { reservationRoutes } from "./modules/reservations/reservation.routes.js";
import type { Clock } from "./config/booking.config.js";

export function createApp(
  production = false,
  secret?: string,
  clock: Clock = () => new Date(),
) {
  const app = express();
  if (production) app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use("/api/v1/health", express.json({ limit: "100kb" }), healthRoutes);
  if (secret) {
    const session = sessions(secret, production);
    app.use(
      "/api/v1",
      (_req, res, next) => {
        res.locals.clock = clock;
        next();
      },
      reservationRoutes(session),
    );
    app.use("/api/v1/resources", sameOrigin, session, resourceRoutes);
    app.use("/api/v1/auth", sameOrigin, session, authRoutes(production));
  }
  app.use("/api", (_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "API route not found." },
    });
  });
  if (production) {
    const client = fileURLToPath(
      new URL("../../client/dist/", import.meta.url),
    );
    app.use(express.static(client));
    app.get("/{*path}", (req, res, next) => {
      if (extname(req.path) || !req.accepts("html")) return next();
      res.sendFile(join(client, "index.html"));
    });
  }
  app.use(errorHandler);
  return app;
}
