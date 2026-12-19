import { z } from "zod";
import { states } from "./reservation.rules.js";

export const emptyBody = z.strictObject({});
export const id = z
  .string()
  .regex(/^[0-9a-f]{24}$/i, "Invalid identifier.")
  .toLowerCase();
export const availabilityQuery = z.strictObject({ date: z.iso.date() });
export const createInput = z.strictObject({
  resourceId: id,
  startTime: z.iso
    .datetime({ offset: true })
    .refine((value) => !/[.]\d{4}/.test(value))
    .transform((value) => new Date(value)),
  durationHours: z.number(),
  purpose: z.string().trim().min(1).max(500).optional(),
});
export const cancelInput = z.strictObject({
  cancellationReason: z.string().trim().min(1).max(500).optional(),
});
export const listQuery = z.strictObject({
  resourceId: id.optional(),
  date: z.iso.date().optional(),
  status: z.enum(states).optional(),
});
export const adminQuery = listQuery.extend({ memberId: id.optional() });
export type Filters = z.infer<typeof adminQuery>;
export type CreateInput = z.infer<typeof createInput>;
