import express, { Router, type RequestHandler } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/authenticate.js";
import { filters, metadata, statusChange } from "../../shared/resource.js";
import * as service from "./resource.service.js";

const createSchema = metadata.extend({
  specifications: metadata.shape.specifications.default([]),
});
const editSchema = metadata
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "Provide at least one field.",
  );
const identifier = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid resource ID.");
const admin = requireRole("admin");
export const resourceRoutes = Router();
resourceRoutes.use(express.json({ limit: "64kb" }));

function handle(action: RequestHandler): RequestHandler {
  return async (req, res, next) => {
    try {
      await action(req, res, next);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const issue = error.issues[0];
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_INPUT",
            message: issue.message,
            field: issue.path.join("."),
          },
        });
      } else if (error instanceof service.ResourceError) {
        res.status(error.status).json({
          success: false,
          error: { code: error.code, message: error.message },
        });
      } else next(error);
    }
  };
}
resourceRoutes.get(
  "/",
  requireAuth,
  handle(async (req, res) => {
    const resources = await service.list(filters.parse(req.query));
    res.json({ success: true, data: { resources } });
  }),
);
resourceRoutes.get(
  "/:id",
  requireAuth,
  handle(async (req, res) => {
    const resource = await service.get(identifier.parse(req.params.id));
    res.json({ success: true, data: { resource } });
  }),
);
resourceRoutes.post(
  "/",
  admin,
  handle(async (req, res) => {
    const resource = await service.create(
      createSchema.parse(req.body),
      res.locals.user.id,
    );
    res.status(201).json({ success: true, data: { resource } });
  }),
);
resourceRoutes.patch(
  "/:id",
  admin,
  handle(async (req, res) => {
    const resource = await service.edit(
      identifier.parse(req.params.id),
      editSchema.parse(req.body),
    );
    res.json({ success: true, data: { resource } });
  }),
);
resourceRoutes.patch(
  "/:id/status",
  admin,
  handle(async (req, res) => {
    const resource = await service.changeStatus(
      identifier.parse(req.params.id),
      statusChange.parse(req.body),
      res.locals.clock,
    );
    res.json({ success: true, data: { resource } });
  }),
);
