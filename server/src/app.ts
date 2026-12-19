import express from "express";
import { fileURLToPath } from "node:url";
import { join, extname } from "node:path";
import { healthRoutes } from "./routes/health.routes.js";
import { errorHandler } from "./middleware/errorHandler.js";

export function createApp(production = false) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api/v1/health", express.json({ limit: "100kb" }), healthRoutes);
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
