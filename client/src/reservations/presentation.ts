import type { Slot, Reservation, Status } from "./api";
export const zone = "Asia/Kolkata";
const calendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const time = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const full = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone,
  day: "numeric",
  month: "short",
  year: "numeric",
});
const weekday = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone,
  weekday: "short",
});
export const localDate = (instant: Date | string) =>
  calendar.format(new Date(instant));
export const showDate = (iso: string) => full.format(new Date(iso));
export const showTime = (iso: string) => time.format(new Date(iso));
export function dates(today: string, days: number) {
  return Array.from({ length: days }, (_, index) => {
    const noon = new Date(today + "T12:00:00Z");
    noon.setUTCDate(noon.getUTCDate() + index);
    const date = localDate(noon);
    return {
      date,
      weekday: weekday.format(noon),
      number: date.slice(-2),
      label:
        index === 0
          ? "Today"
          : index === 1
            ? "Tomorrow"
            : full.format(noon).split(" ")[1],
    };
  });
}
export function period(start: string, end: string) {
  return (
    showTime(start) +
    " – " +
    showTime(end) +
    (localDate(start) !== localDate(end) ? " · " + showDate(end) : "")
  );
}
export const endOf = (start: string, hours: number) =>
  new Date(Date.parse(start) + hours * 3600000).toISOString();
export const duration = (start: string, end: string) =>
  (Date.parse(end) - Date.parse(start)) / 3600000;
export const hoursLabel = (hours: number) =>
  hours + (hours === 1 ? " hour" : " hours");
export function selectedSlot(
  slots: Slot[],
  start: string | undefined,
  hours: number,
) {
  return slots.find(
    (slot) => slot.startTime === start && slot.validDurations.includes(hours),
  );
}
export function covered(slot: Slot, start: string, hours: number) {
  const elapsed = Date.parse(slot.startTime) - Date.parse(start);
  return elapsed >= 0 && elapsed < hours * 3600000;
}
export const labels: Record<Status, string> = {
  active: "Active",
  upcoming: "Upcoming",
  completed: "Completed",
  cancelled: "Cancelled",
  released_early: "Released early",
};
export function actionFor(
  r: Pick<Reservation, "memberId" | "status">,
  user: { id: string; role: "admin" | "member" },
) {
  const owner = r.memberId === user.id;
  if (r.status === "upcoming" && (owner || user.role === "admin"))
    return "cancel";
  if (r.status === "active" && owner) return "release";
  return null;
}
export function inTab(items: Reservation[], tab: string) {
  const rows = items.filter((r) =>
    tab === "history"
      ? ["cancelled", "released_early", "completed"].includes(r.status)
      : r.status === tab,
  );
  return rows.sort(
    (a, b) =>
      (Date.parse(a.startTime) - Date.parse(b.startTime)) *
      (tab === "upcoming" ? 1 : -1),
  );
}
