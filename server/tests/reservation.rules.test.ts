import { expect, it } from "vitest";
import {
  lifecycle,
  localDate,
  midnight,
  schedule,
  validSlots,
} from "../src/modules/reservations/reservation.rules.js";

const local = (time: string, date = "2030-12-29") =>
  new Date(date + "T" + time + ":00+05:30");
const now = local("00:00");
it("uses local calendar midnight and the correct UTC half hour", () => {
  expect(new Date(midnight("2030-12-29")).toISOString()).toBe(
    "2030-12-28T18:30:00.000Z",
  );
  expect(localDate(now.getTime() - 1)).toBe("2030-12-28");
  expect(localDate(now.getTime())).toBe("2030-12-29");
});
it("derives ordered UTC slots across local midnight", () => {
  const { occupiedSlots, endTime } = schedule(local("23:00"), 4, now);
  expect(occupiedSlots.map((s) => s.toISOString())).toEqual([
    "2030-12-29T17:30:00.000Z",
    "2030-12-29T18:30:00.000Z",
    "2030-12-29T19:30:00.000Z",
    "2030-12-29T20:30:00.000Z",
  ]);
  expect(endTime).toEqual(local("03:00", "2030-12-30"));
});
it.each([0, 6, -1, 1.5, Number.NaN])("rejects duration %s", (duration) => {
  expect(() => schedule(local("10:00"), duration, now)).toThrow(
    expect.objectContaining({ code: "INVALID_DURATION" }),
  );
});
it.each([
  ["10:00", 1],
  ["10:00", 5],
  ["03:00", 5],
  ["07:00", 1],
  ["23:00", 5],
] as const)("permits %s for %i hours", (start, length) => {
  expect(schedule(local(start), length, now).occupiedSlots).toHaveLength(
    length,
  );
});
it.each([
  ["06:00", 3],
  ["09:00", 2],
  ["08:00", 1],
  ["07:00", 4],
  ["10:30", 2],
] as const)("rejects %s for %i hours", (start, length) => {
  expect(() => schedule(local(start), length, now)).toThrow();
});
it("allows an exact start, rejects a one-millisecond elapsed start and permits adjacency", () => {
  const start = local("12:00");
  const first = schedule(start, 2, start);
  expect(() => schedule(start, 1, new Date(+start + 1))).toThrow();
  const next = schedule(first.endTime, 1, start);
  expect(first.occupiedSlots).not.toContainEqual(next.startTime);
  expect(validSlots(start, first.endTime, [start, start])).toBe(false);
  expect(
    validSlots(start, first.endTime, [...first.occupiedSlots].reverse()),
  ).toBe(false);
  expect(validSlots(start, first.endTime, [start, local("14:00")])).toBe(false);
});
it("allows rollover from day seven across a year boundary but rejects day eight", () => {
  expect(schedule(local("23:00", "2031-01-04"), 5, now).endTime).toEqual(
    local("04:00", "2031-01-05"),
  );
  expect(() => schedule(local("00:00", "2031-01-05"), 1, now)).toThrow(
    expect.objectContaining({ code: "BOOKING_WINDOW_EXCEEDED" }),
  );
});
it("derives lifecycle at both endpoints and prioritises terminal events", () => {
  const r = schedule(local("10:00"), 1, now);
  expect(lifecycle(r, now)).toBe("upcoming");
  expect(lifecycle(r, r.startTime)).toBe("active");
  expect(lifecycle(r, r.endTime)).toBe("completed");
  expect(lifecycle({ ...r, cancelledAt: now }, r.endTime)).toBe("cancelled");
  expect(lifecycle({ ...r, releasedAt: local("10:30") }, r.endTime)).toBe(
    "released_early",
  );
});
