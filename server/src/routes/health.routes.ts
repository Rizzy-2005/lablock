import { Router } from "express";
import { databaseReady } from "../config/database.js";

export const healthRoutes = Router();
healthRoutes.get("/", (_req, res) => {
  res.json({ success: true, data: { status: "ok" } });
});
healthRoutes.get("/ready", (_req, res) => {
  if (!databaseReady()) {
    res.status(503).json({
      success: false,
      error: { code: "NOT_READY", message: "Database unavailable." },
    });
    return;
  }
  res.json({ success: true, data: { status: "ready" } });
});
