import { policy, hour, day } from "../../config/booking.config.js";

export class BookingError extends Error {
  constructor(
    public status: 400 | 403 | 404 | 409 | 503,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

// Kolkata observes UTC+05:30 year round. Shift to a local calendar on the UTC axis.
const offset = policy.offsetMinutes * 60000;
export function midnight(date: string) {
  return Date.parse(date + "T00:00:00Z") - offset;
}
export function localDate(ms: number) {
  return new Date(ms + offset).toISOString().slice(0, 10);
}
export function checkWindow(date: string, now: Date) {
  const today = midnight(localDate(now.getTime()));
  const start = midnight(date);
  if (
    !Number.isFinite(start) ||
    start < today ||
    start >= today + policy.horizonDays * day
  )
    throw new BookingError(
      400,
      "BOOKING_WINDOW_EXCEEDED",
      "Choose a start date within the booking window.",
    );
}
export function scheduledMaintenance(ms: number) {
  const h = new Date(ms + offset).getUTCHours();
  return h >= policy.maintenanceStart && h < policy.maintenanceEnd;
}
export function validDuration(hours: number) {
  return (
    Number.isInteger(hours) &&
    hours >= policy.minHours &&
    hours <= policy.maxHours
  );
}
export function validSlots(start: Date, end: Date, slots: Date[]) {
  return (
    validDuration(slots.length) &&
    (start.getTime() + offset) % hour === 0 &&
    end.getTime() === start.getTime() + slots.length * hour &&
    slots.every(
      (slot, i) =>
        slot.getTime() === start.getTime() + i * hour &&
        !scheduledMaintenance(slot.getTime()),
    )
  );
}
export function schedule(startTime: Date, durationHours: number, now: Date) {
  if (!validDuration(durationHours))
    throw new BookingError(
      400,
      "INVALID_DURATION",
      "Choose a whole number of hours within the duration limits.",
    );
  const start = startTime.getTime();
  if (
    !Number.isFinite(start) ||
    (start + offset) % hour !== 0 ||
    start < now.getTime()
  )
    throw new BookingError(
      400,
      "INVALID_START_TIME",
      "Choose an unelapsed hour in Asia/Kolkata.",
    );
  checkWindow(localDate(start), now);
  const endTime = new Date(start + durationHours * hour);
  const occupiedSlots = Array.from(
    { length: durationHours },
    (_, i) => new Date(start + i * hour),
  );
  if (!validSlots(startTime, endTime, occupiedSlots))
    throw new BookingError(
      400,
      "SCHEDULED_MAINTENANCE",
      "Booking overlaps daily maintenance.",
    );
  return { startTime, endTime, occupiedSlots };
}

export const states = [
  "upcoming",
  "active",
  "completed",
  "cancelled",
  "released_early",
] as const;
export function lifecycle(
  r: {
    startTime: Date;
    endTime: Date;
    cancelledAt?: Date | null;
    releasedAt?: Date | null;
  },
  now: Date,
) {
  if (r.cancelledAt) return "cancelled";
  if (r.releasedAt) return "released_early";
  if (now < r.startTime) return "upcoming";
  return now < r.endTime ? "active" : "completed";
}
