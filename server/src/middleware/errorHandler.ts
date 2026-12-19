import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { BookingError } from "../modules/reservations/reservation.rules.js";

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) return next(error);
  if (error instanceof BookingError) {
    res.status(error.status).json({
      success: false,
      error: { code: error.code, message: error.message },
    });
    return;
  }
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    const field = issue.path[0];
    const code =
      field === "durationHours"
        ? "INVALID_DURATION"
        : field === "startTime"
          ? "INVALID_START_TIME"
          : "INVALID_INPUT";
    res
      .status(400)
      .json({ success: false, error: { code, message: issue.message, field } });
    return;
  }
  const status =
    error instanceof Error &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500
      ? error.status
      : 500;
  if (status === 500) console.error("Unexpected request failure.");
  res.status(status).json({
    success: false,
    error:
      status === 500
        ? { code: "INTERNAL_ERROR", message: "Unexpected server error." }
        : {
            code: "INVALID_REQUEST",
            message:
              status === 413 ? "Request body too large." : "Invalid request.",
          },
  });
}
