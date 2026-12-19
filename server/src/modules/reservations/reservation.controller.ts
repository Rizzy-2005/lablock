import type { RequestHandler } from "express";
import * as schema from "./reservation.schema.js";
import * as bookings from "./reservation.service.js";
import { availability } from "./availability.js";

export const available: RequestHandler = async (req, res) => {
  const { date } = schema.availabilityQuery.parse(req.query);
  const data = await availability(
    schema.id.parse(req.params.id),
    res.locals.user.id,
    date,
    res.locals.clock(),
  );
  res.json({ success: true, data });
};
export const create: RequestHandler = async (req, res) => {
  const reservation = await bookings.create(
    schema.createInput.parse(req.body),
    res.locals.user.id,
    res.locals.clock,
  );
  res.status(201).json({ success: true, data: { reservation } });
};
export const mine: RequestHandler = async (req, res) => {
  const filters = schema.listQuery.parse(req.query);
  const reservations = await bookings.list(
    { ...filters, memberId: res.locals.user.id },
    false,
    res.locals.clock(),
  );
  res.json({ success: true, data: { reservations } });
};
export const admin: RequestHandler = async (req, res) => {
  const reservations = await bookings.list(
    schema.adminQuery.parse(req.query),
    true,
    res.locals.clock(),
  );
  res.json({ success: true, data: { reservations } });
};
export const details: RequestHandler = async (req, res) => {
  const reservation = await bookings.details(
    schema.id.parse(req.params.id),
    res.locals.user,
    res.locals.clock(),
  );
  res.json({ success: true, data: { reservation } });
};
export const cancel: RequestHandler = async (req, res) => {
  const { cancellationReason } = schema.cancelInput.parse(req.body ?? {});
  const reservation = await bookings.cancel(
    schema.id.parse(req.params.id),
    res.locals.user,
    cancellationReason,
    res.locals.clock,
  );
  res.json({ success: true, data: { reservation } });
};
export const release: RequestHandler = async (req, res) => {
  schema.emptyBody.parse(req.body ?? {});
  const reservation = await bookings.release(
    schema.id.parse(req.params.id),
    res.locals.user,
    res.locals.clock,
  );
  res.json({ success: true, data: { reservation } });
};
