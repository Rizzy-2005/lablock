import { Check, ArrowRight, LockKeyhole, Wrench } from "lucide-react";
import { covered, showTime } from "./presentation";
import type { Slot, Reason } from "./api";

const reasons: Record<Reason, string> = {
  PAST: "Time has passed",
  RESOURCE_SLOT_CONFLICT: "Already reserved",
  MEMBER_SLOT_CONFLICT: "You have another reservation",
  RESOURCE_UNDER_MAINTENANCE: "Resource under maintenance",
  SCHEDULED_MAINTENANCE: "Daily maintenance",
};
export function TimeSlotGrid({
  slots,
  start,
  hours,
  select,
  canBook,
}: {
  slots: Slot[];
  start?: string;
  hours: number;
  select: (slot: Slot) => void;
  canBook: boolean;
}) {
  const next = slots.find((slot) => slot.validDurations.includes(hours));
  return (
    <section className="space-y-5" aria-label="Hourly start times">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="font-semibold">
          Start time{" "}
          <span className="text-sm font-normal text-slate-500">IST</span>
        </h3>
        {canBook && (
          <button
            type="button"
            className="action"
            disabled={!next}
            onClick={() => next && select(next)}
          >
            Find next available slot <ArrowRight size={16} />
          </button>
        )}
      </div>
      {!next && (
        <p role="status" className="rounded-lg bg-slate-50 p-3 text-sm">
          No suitable start times. Try another date or a shorter duration.
        </p>
      )}
      {["Overnight", "Morning", "Afternoon", "Evening"].map((title, i) => (
        <div key={title}>
          <h4 className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
            {title}
          </h4>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6">
            {slots.slice(i * 6, i * 6 + 6).map((slot) => {
              const selected = slot.startTime === start;
              const included = start && covered(slot, start, hours);
              const allowed = slot.validDurations.includes(hours);
              const reason = slot.reason
                ? reasons[slot.reason]
                : allowed
                  ? "Available"
                  : "Insufficient consecutive hours";
              const repair = slot.reason?.includes("MAINTENANCE");
              const description = selected
                ? "Selected start"
                : included
                  ? "Included in selection"
                  : reason;
              const style = selected
                ? "border-brand bg-brand text-white"
                : included
                  ? "border-indigo-300 bg-indigo-100 text-indigo-900"
                  : allowed
                    ? "border-slate-300 bg-white text-ink enabled:hover:border-brand enabled:hover:text-brand"
                    : repair
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : slot.reason === "MEMBER_SLOT_CONFLICT"
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-slate-100 bg-slate-100 text-slate-600";
              const label = selected
                ? "Start"
                : included
                  ? "Included"
                  : allowed
                    ? "Open"
                    : repair
                      ? slot.reason === "SCHEDULED_MAINTENANCE"
                        ? "Daily"
                        : "Repair"
                      : slot.reason === "PAST"
                        ? "Past"
                        : slot.reason === "MEMBER_SLOT_CONFLICT"
                          ? "Conflict"
                          : slot.reason
                            ? "Booked"
                            : "Too short";
              return (
                <button
                  type="button"
                  key={slot.startTime}
                  aria-label={showTime(slot.startTime) + " IST, " + description}
                  title={description}
                  aria-pressed={selected}
                  disabled={!allowed || !canBook}
                  onClick={() => select(slot)}
                  className={
                    "flex min-h-14 flex-col items-center justify-center rounded-lg border text-sm font-semibold tabular-nums disabled:opacity-100 " +
                    style
                  }
                >
                  {showTime(slot.startTime)}
                  <span className="flex items-center gap-1 text-[11px] font-medium">
                    {included ? (
                      <Check size={11} />
                    ) : repair ? (
                      <Wrench size={11} />
                    ) : slot.reason === "RESOURCE_SLOT_CONFLICT" ? (
                      <LockKeyhole size={11} />
                    ) : null}
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p className="border-t border-slate-100 pt-4 text-xs leading-5 text-slate-600">
        Open = valid start · Included = selected hours · Too short =
        insufficient consecutive hours · Conflict = another booking of yours ·
        Daily = scheduled maintenance · Repair = resource maintenance
      </p>
    </section>
  );
}
