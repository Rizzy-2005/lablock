import express, { Router, type RequestHandler } from "express";
import { requireAuth, requireRole } from "../../middleware/authenticate.js";
import { sameOrigin } from "../../middleware/session.js";
import { ensureIndexes } from "../../db/models/reservation.model.js";
import { BookingError } from "./reservation.rules.js";
import * as controller from "./reservation.controller.js";

const ready: RequestHandler = async (_req, _res, next) => {
  try {
    await ensureIndexes();
  } catch {
    throw new BookingError(
      503,
      "INDEXES_NOT_READY",
      "Reservation storage is not ready.",
    );
  }
  next();
};
export function reservationRoutes(session: RequestHandler) {
  const router = Router();
  const write = [sameOrigin, session, express.json({ limit: "8kb" })];
  router.get(
    "/resources/:id/availability",
    session,
    requireAuth,
    ready,
    controller.available,
  );
  router.post(
    "/reservations",
    ...write,
    requireRole("member"),
    ready,
    controller.create,
  );
  router.get(
    "/reservations/mine",
    session,
    requireAuth,
    ready,
    controller.mine,
  );
  router.get(
    "/reservations/:id",
    session,
    requireAuth,
    ready,
    controller.details,
  );
  router.patch(
    "/reservations/:id/cancel",
    ...write,
    requireAuth,
    ready,
    controller.cancel,
  );
  router.patch(
    "/reservations/:id/release",
    ...write,
    requireAuth,
    ready,
    controller.release,
  );
  router.get(
    "/admin/reservations",
    session,
    requireRole("admin"),
    ready,
    controller.admin,
  );
  return router;
}
