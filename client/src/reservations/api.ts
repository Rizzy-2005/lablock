import { request } from "../api";
import type { Resource } from "../resources/api";

export type Status =
  "upcoming" | "active" | "completed" | "cancelled" | "released_early";
export type Reservation = {
  id: string;
  resourceId: string;
  memberId: string;
  startTime: string;
  endTime: string;
  status: Status;
  purpose?: string;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancellationReason: string | null;
  releasedAt: string | null;
  createdAt: string;
  updatedAt: string;
  resource?: Pick<
    Resource,
    "name" | "location" | "category" | "operationalStatus"
  > & { _id: string };
  member?: { _id: string; name: string; email: string };
};
export type Reason =
  | "PAST"
  | "SCHEDULED_MAINTENANCE"
  | "RESOURCE_UNDER_MAINTENANCE"
  | "RESOURCE_SLOT_CONFLICT"
  | "MEMBER_SLOT_CONFLICT";
export type Slot = {
  startTime: string;
  endTime: string;
  reason: Reason | null;
  validDurations: number[];
};
export type Availability = {
  date: string;
  resourceId: string;
  timeZone: string;
  operationalStatus: Resource["operationalStatus"];
  maintenanceReason: string | null;
  policy: {
    minHours: number;
    maxHours: number;
    horizonDays: number;
    slotMinutes: number;
    timeZone: string;
    offsetMinutes: number;
    maintenanceStart: number;
    maintenanceEnd: number;
  };
  slots: Slot[];
};
type Booking = {
  resourceId: string;
  startTime: string;
  durationHours: number;
  purpose?: string;
};
export type Filters = {
  date?: string;
  resourceId?: string;
  status?: Status;
  memberId?: string;
};
type Single = { reservation: Reservation };
type List = { reservations: Reservation[] };
const base = "/reservations";
export const reservations = {
  availability: (id: string, date: string, signal: AbortSignal) =>
    request<Availability>("/resources/" + id + "/availability?date=" + date, {
      signal,
    }),
  create: ({ resourceId, startTime, durationHours, purpose }: Booking) =>
    request<Single>(base, {
      method: "POST",
      body: JSON.stringify({
        resourceId,
        startTime,
        durationHours,
        purpose: purpose?.trim() || undefined,
      }),
    }),
  mine: (signal: AbortSignal, filters: Omit<Filters, "memberId"> = {}) =>
    request<List>(base + "/mine?" + new URLSearchParams(filters), { signal }),
  get: (id: string, signal?: AbortSignal) =>
    request<Single>(base + "/" + id, { signal }),
  cancel: (id: string, cancellationReason?: string) =>
    request<Single>(base + "/" + id + "/cancel", {
      method: "PATCH",
      body: JSON.stringify({
        cancellationReason: cancellationReason?.trim() || undefined,
      }),
    }),
  release: (id: string) =>
    request<Single>(base + "/" + id + "/release", {
      method: "PATCH",
      body: "{}",
    }),
  all: (signal: AbortSignal, filters: Filters) =>
    request<List>("/admin/reservations?" + new URLSearchParams(filters), {
      signal,
    }),
};
