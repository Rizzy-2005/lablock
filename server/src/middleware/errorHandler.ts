import type { NextFunction, Request, Response } from "express";

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) return next(error);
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
