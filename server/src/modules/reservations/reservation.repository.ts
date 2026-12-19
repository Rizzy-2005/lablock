import mongoose, { type ClientSession } from "mongoose";
import {
  Reservation,
  ensureIndexes,
} from "../../db/models/reservation.model.js";
import { day } from "../../config/booking.config.js";
import { midnight, type schedule } from "./reservation.rules.js";
import type { Filters } from "./reservation.schema.js";

export async function coordinated<T>(
  work: (session: ClientSession) => Promise<T>,
) {
  await ensureIndexes();
  // The driver's withTransaction retries transient write conflicts with a fresh snapshot.
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(work, {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      timeoutMS: 10000,
    });
  } finally {
    await session.endSession();
  }
}
export function unresolved(
  resourceId: string,
  now: Date,
  session: ClientSession,
) {
  return Reservation.exists({
    resourceId,
    endTime: { $gt: now },
    cancelledAt: null,
    releasedAt: null,
  }).session(session);
}

export function insert(
  resourceId: string,
  memberId: string,
  allocation: ReturnType<typeof schedule>,
  purpose: string | undefined,
  session: ClientSession,
) {
  return new Reservation({ resourceId, memberId, ...allocation, purpose }).save(
    { session },
  );
}
export function get(id: string) {
  return Reservation.findById(id).exec();
}

export async function list(
  { memberId, resourceId, date }: Filters,
  admin: boolean,
) {
  const query = Reservation.find({
    ...(memberId ? { memberId } : {}),
    ...(resourceId ? { resourceId } : {}),
    ...(date
      ? {
          endTime: { $gt: new Date(midnight(date)) },
          startTime: { $lt: new Date(midnight(date) + day) },
        }
      : {}),
  })
    .sort({ startTime: -1, _id: -1 })
    .populate("resourceId", "name category location operationalStatus");
  if (admin) query.populate("memberId", "name email");
  return query.exec();
}
export function allocations(
  resourceId: string,
  memberId: string,
  from: number,
  until: number,
) {
  return Reservation.find({
    $or: [{ resourceId }, { memberId }],
    occupiedSlots: {
      $elemMatch: { $gte: new Date(from), $lt: new Date(until) },
    },
  })
    .select("resourceId occupiedSlots")
    .lean()
    .exec();
}
const open = { cancelledAt: null, releasedAt: null };
export function cancel(id: string, actor: string, now: Date, reason?: string) {
  return Reservation.findOneAndUpdate(
    { _id: id, ...open, startTime: { $gt: now } },
    {
      $set: {
        cancelledAt: now,
        cancelledBy: actor,
        cancellationReason: reason ?? null,
        occupiedSlots: [],
      },
    },
    { returnDocument: "after" },
  );
}
export function release(id: string, memberId: string, now: Date) {
  return Reservation.findOneAndUpdate(
    {
      _id: id,
      memberId,
      ...open,
      startTime: { $lte: now },
      endTime: { $gt: now },
    },
    { $set: { releasedAt: now }, $pull: { occupiedSlots: { $gte: now } } },
    { returnDocument: "after" },
  );
}
