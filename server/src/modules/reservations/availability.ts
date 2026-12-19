import { policy, day, hour } from "../../config/booking.config.js";
import {
  midnight,
  checkWindow,
  scheduledMaintenance,
} from "./reservation.rules.js";
import { allocations } from "./reservation.repository.js";
import { get } from "../resources/resource.repository.js";
import { missingResource } from "./reservation.service.js";

export async function availability(
  resourceId: string,
  memberId: string,
  date: string,
  now: Date,
) {
  checkWindow(date, now);
  const resource = await get(resourceId);
  if (!resource) throw missingResource();
  const maintenance = resource.operationalStatus === "maintenance";
  const start = midnight(date);
  const end = start + day + (policy.maxHours - 1) * hour;
  const reserved = new Set<number>(),
    personal = new Set<number>();
  for (const record of await allocations(resourceId, memberId, start, end)) {
    const occupied =
      String(record.resourceId) === resourceId ? reserved : personal;
    for (const slot of record.occupiedSlots) occupied.add(slot.getTime());
  }
  function reason(ms: number) {
    if (ms < now.getTime()) return "PAST";
    if (scheduledMaintenance(ms)) return "SCHEDULED_MAINTENANCE";
    if (maintenance) return "RESOURCE_UNDER_MAINTENANCE";
    if (reserved.has(ms)) return "RESOURCE_SLOT_CONFLICT";
    if (personal.has(ms)) return "MEMBER_SLOT_CONFLICT";
    return null;
  }
  // Inspect the next day's continuation hours even on the final permitted start date.
  const slots = Array.from({ length: day / hour }, (_, i) => {
    const ms = start + i * hour;
    const durations: number[] = [];
    for (let length = 1; length <= policy.maxHours; length++) {
      if (reason(ms + (length - 1) * hour)) break;
      if (length >= policy.minHours) durations.push(length);
    }
    return {
      startTime: new Date(ms),
      endTime: new Date(ms + hour),
      reason: reason(ms),
      validDurations: durations,
    };
  });
  return {
    date,
    timeZone: policy.timeZone,
    policy,
    resourceId,
    operationalStatus: resource.operationalStatus,
    maintenanceReason: resource.maintenanceReason,
    slots,
  };
}
