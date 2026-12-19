import { expect, it } from "vitest";
import {
  actionFor,
  covered,
  dates,
  endOf,
  localDate,
  period,
  selectedSlot,
  showTime,
} from "./presentation";
import type { Slot, Status } from "./api";

const start = "2031-12-31T17:30:00.000Z";
const slot: Slot = {
  startTime: start,
  endTime: endOf(start, 1),
  validDurations: [1, 2, 3],
  reason: null,
};
it("retains a supported duration", () => {
  expect(selectedSlot([slot], start, 3)).toBe(slot);
});
it("clears the start if the new duration or date is incompatible", () => {
  expect(
    selectedSlot([{ ...slot, validDurations: [1] }], start, 3),
  ).toBeUndefined();
  expect(selectedSlot([slot], endOf(start, 24), 1)).toBeUndefined();
});
it("never selects a reserved start", () => {
  expect(
    selectedSlot(
      [{ ...slot, validDurations: [], reason: "RESOURCE_SLOT_CONFLICT" }],
      start,
      1,
    ),
  ).toBeUndefined();
});
it("uses the IST calendar for year rollover", () => {
  expect(showTime(start)).toBe("23:00");
  expect(localDate(endOf(start, 1))).toBe("2032-01-01");
  expect(period(start, endOf(start, 3))).toContain("02:00");
  expect(period(start, endOf(start, 3))).toContain("1 Jan 2032");
  const days = dates("2031-12-31", 7);
  expect(days).toHaveLength(7);
  expect(days[1]).toMatchObject({ date: "2032-01-01", label: "Tomorrow" });
  expect(days[6].date).toBe("2032-01-06");
});
it("highlights only hours inside the half-open interval without wrapping", () => {
  const at = (n: number) =>
    covered({ ...slot, startTime: endOf(start, n) }, start, 3);
  expect([at(-23), at(0), at(1), at(2), at(3)]).toEqual([
    false,
    true,
    true,
    true,
    false,
  ]);
});
const member = { id: "owner", role: "member" as const };
const admin = { id: "operator", role: "admin" as const };
it.each(["completed", "cancelled", "released_early"] as const)(
  "hides actions on %s",
  (status: Status) => {
    for (const user of [member, admin])
      expect(actionFor({ memberId: member.id, status }, user)).toBeNull();
  },
);
it("limits release to an active owner and cancellation to upcoming bookings", () => {
  const active = { memberId: member.id, status: "active" as const };
  const upcoming = { ...active, status: "upcoming" as const };
  expect(actionFor(active, member)).toBe("release");
  expect(actionFor(active, admin)).toBeNull();
  expect(actionFor(upcoming, member)).toBe("cancel");
  expect(actionFor(upcoming, admin)).toBe("cancel");
  expect(actionFor(upcoming, { ...member, id: "other" })).toBeNull();
});
