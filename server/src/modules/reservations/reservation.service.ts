import { allocationIndexes } from "../../db/models/reservation.model.js";
import type { Clock } from "../../config/booking.config.js";
import type { Role } from "../../db/models/user.model.js";
import * as resources from "../resources/resource.repository.js";
import * as repo from "./reservation.repository.js";
import { BookingError, lifecycle, schedule } from "./reservation.rules.js";
import type { Filters, CreateInput } from "./reservation.schema.js";

type Actor = { id: string; role: Role };
type RecordDoc = NonNullable<Awaited<ReturnType<typeof repo.get>>>;
function present(record: RecordDoc, now: Date) {
  const {
    startTime,
    endTime,
    purpose,
    cancelledAt,
    cancelledBy,
    cancellationReason,
    releasedAt,
    createdAt,
    updatedAt,
  } = record;
  const resource = record.populated("resourceId")
    ? record.resourceId
    : undefined;
  const member = record.populated("memberId") ? record.memberId : undefined;
  return {
    id: String(record._id),
    resourceId: String(record.populated("resourceId") ?? record.resourceId),
    memberId: String(record.populated("memberId") ?? record.memberId),
    resource,
    member,
    startTime,
    endTime,
    purpose,
    cancelledAt,
    cancelledBy,
    cancellationReason,
    releasedAt,
    createdAt,
    updatedAt,
    status: lifecycle(record, now),
  };
}
export function missingResource() {
  return new BookingError(404, "RESOURCE_NOT_FOUND", "Resource not found.");
}
export async function create(
  input: CreateInput,
  memberId: string,
  clock: Clock,
) {
  const { startTime, durationHours, resourceId, purpose } = input;
  schedule(startTime, durationHours, clock());
  try {
    const record = await repo.coordinated(async (session) => {
      const resource = await resources.lockForBooking(resourceId, session);
      if (!resource) throw missingResource();
      if (resource.operationalStatus !== "operational")
        throw new BookingError(
          409,
          "RESOURCE_UNDER_MAINTENANCE",
          "Resource is under maintenance.",
        );
      // Recheck the current time after contention and on every retry.
      return repo.insert(
        resourceId,
        memberId,
        schedule(startTime, durationHours, clock()),
        purpose,
        session,
      );
    });
    return present(record, clock());
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000) {
      const pattern = "keyPattern" in error ? error.keyPattern : null;
      const hit = allocationIndexes.find(({ field, name }) =>
        pattern && typeof pattern === "object"
          ? field in pattern && "occupiedSlots" in pattern
          : error.message.includes(name),
      );
      if (hit?.field === "memberId")
        throw new BookingError(
          409,
          "MEMBER_SLOT_CONFLICT",
          "You already have a reservation at this time.",
        );
      if (hit?.field === "resourceId")
        throw new BookingError(
          409,
          "RESOURCE_SLOT_CONFLICT",
          "The resource is reserved during this interval.",
        );
    }
    throw error;
  }
}
export async function list(filters: Filters, admin: boolean, now: Date) {
  const records = await repo.list(filters, admin);
  return records
    .map((record) => present(record, now))
    .filter((item) => !filters.status || item.status === filters.status);
}
async function authorised(id: string, actor: Actor, ownerOnly = false) {
  const record = await repo.get(id);
  if (!record)
    throw new BookingError(
      404,
      "RESERVATION_NOT_FOUND",
      "Reservation not found.",
    );
  if (
    String(record.memberId) !== actor.id &&
    (ownerOnly || actor.role !== "admin")
  )
    throw new BookingError(403, "FORBIDDEN", "Permission denied.");
  return record;
}
export async function details(id: string, actor: Actor, now: Date) {
  return present(await authorised(id, actor), now);
}
function transitioned(record: RecordDoc | null, now: Date) {
  if (!record)
    throw new BookingError(
      409,
      "INVALID_RESERVATION_STATE",
      "The reservation cannot be changed in its current state.",
    );
  return present(record, now);
}
export async function cancel(
  id: string,
  actor: Actor,
  reason: string | undefined,
  clock: Clock,
) {
  const record = await authorised(id, actor);
  if (String(record.memberId) !== actor.id && !reason)
    throw new BookingError(
      400,
      "CANCELLATION_REASON_REQUIRED",
      "Provide a cancellation reason.",
    );
  const now = clock();
  return transitioned(await repo.cancel(id, actor.id, now, reason), now);
}
export async function release(id: string, actor: Actor, clock: Clock) {
  await authorised(id, actor, true);
  const now = clock();
  return transitioned(await repo.release(id, actor.id, now), now);
}
