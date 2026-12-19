import { useState, useEffect, useEffectEvent, type FormEvent } from "react";
import { Link } from "react-router";
import { CalendarDays, Clock3 } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api";
import type { Resource } from "../resources/api";
import { reservations, type Availability, type Slot } from "./api";
import {
  dates,
  endOf,
  hoursLabel,
  localDate,
  selectedSlot,
  showDate,
  showTime,
} from "./presentation";
import { TimeSlotGrid } from "./TimeSlotGrid";

function DateSelector({
  today,
  count,
  value,
  choose,
}: {
  today: string;
  count: number;
  value: string;
  choose: (date: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-3 flex items-center gap-2 font-semibold">
        <CalendarDays className="text-brand" size={18} />
        Start date
      </legend>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7 md:grid-cols-4 xl:grid-cols-7">
        {dates(today, count).map(({ date, label, weekday, number }) => (
          <button
            type="button"
            key={date}
            aria-pressed={date === value}
            aria-label={label + " " + weekday + " " + showDate(date)}
            onClick={() => choose(date)}
            className={
              "rounded-xl border py-2 text-xs " +
              (date === value
                ? "border-brand bg-indigo-50 text-indigo-800 ring-1 ring-brand"
                : "border-slate-200 hover:border-indigo-400")
            }
          >
            {weekday}
            <span className="block text-xl font-semibold">{number}</span>
            <span className="text-[11px]">{label}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Summary({
  name,
  date,
  hours,
  start,
  purpose,
  setPurpose,
  busy,
  canBook,
  submit,
}: {
  name: string;
  date: string;
  hours: number;
  start?: string;
  purpose: string;
  setPurpose: (value: string) => void;
  busy: boolean;
  canBook: boolean;
  submit: (event: FormEvent) => void;
}) {
  const end = start && endOf(start, hours);
  const nextDay = end && localDate(end) !== date;
  return (
    <form
      className="panel min-w-0 space-y-5 p-5"
      onSubmit={submit}
      aria-busy={busy}
    >
      <h2>Reservation summary</h2>
      <p className="font-semibold text-brand">{name}</p>
      <dl className="space-y-3 text-sm">
        {[
          ["Date", showDate(date)],
          ["Starts", start ? showTime(start) : "Choose a time"],
          [
            "Ends",
            end ? showTime(end) + (nextDay ? " · " + showDate(end) : "") : "—",
          ],
          ["Duration", hoursLabel(hours)],
          ["Time zone", "IST (UTC+05:30)"],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-slate-600">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {nextDay && (
        <p className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">
          Ends the following day, {showDate(end)}, at {showTime(end)} IST.
        </p>
      )}
      {canBook ? (
        <>
          <label>
            Purpose{" "}
            <span className="font-normal text-slate-500">(optional)</span>
            <textarea
              rows={3}
              maxLength={500}
              value={purpose}
              disabled={busy}
              onChange={(event) => setPurpose(event.target.value)}
            />
          </label>
          <button className="primary w-full" disabled={!start || busy}>
            {busy ? "Confirming…" : "Confirm reservation"}
          </button>
        </>
      ) : (
        <p className="text-sm text-slate-600">
          Only members can reserve resources. Administrators can review
          availability.
        </p>
      )}
    </form>
  );
}

type Props = { item: Resource; onCondition: (data: Availability) => void };
export function Booking({ item, onCondition }: Props) {
  const { user } = useAuth();
  const member = user?.role === "member";
  const [today, setToday] = useState(() => localDate(new Date()));
  const [date, setDate] = useState(today);
  const [data, setData] = useState<Availability>();
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hours, setHours] = useState(1);
  const [start, setStart] = useState<string>();
  const [purpose, setPurpose] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; success?: boolean }>();
  const current = data?.date === date ? data : undefined;
  const valid =
    !loading && !error && current?.operationalStatus === "operational"
      ? selectedSlot(current.slots, start, hours)
      : undefined;

  function refresh() {
    setLoading(true);
    setError("");
    setRevision((n) => n + 1);
  }
  function choose(day: string) {
    if (date === day) return;
    setStart(undefined);
    setNotice(undefined);
    setDate(day);
    refresh();
  }
  function changeDuration(n: number) {
    if (start && !selectedSlot(current?.slots ?? [], start, n)) {
      setStart(undefined);
      setNotice({ text: "Choose a new start for this duration." });
    } else setNotice(undefined);
    setHours(n);
  }
  function pick(slot: Slot) {
    if (!member || loading || !slot.validDurations.includes(hours)) return;
    setStart(slot.startTime);
    setNotice(undefined);
  }
  const received = useEffectEvent((response: Availability) => {
    setData(response);
    onCondition(response);
    setError("");
    setLoading(false);
    setHours((h) =>
      Math.max(response.policy.minHours, Math.min(h, response.policy.maxHours)),
    );
    if (start && !selectedSlot(response.slots, start, hours)) {
      setStart(undefined);
      setNotice({
        text: "That start time is no longer available. Please choose another.",
      });
    }
  });
  const sync = useEffectEvent(() => {
    if (busy || document.hidden) return;
    const day = localDate(new Date());
    if (day !== today) {
      setToday(day);
      if (date < day) {
        setDate(day);
        setStart(undefined);
      }
      setNotice({
        text: "The date changed in India. Please review the refreshed times.",
      });
    }
    refresh();
  });
  useEffect(() => {
    const controller = new AbortController();
    reservations
      .availability(item.id, date, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) received(response);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const day = localDate(new Date());
        if (
          err instanceof ApiError &&
          err.code === "BOOKING_WINDOW_EXCEEDED" &&
          date < day
        ) {
          sync();
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Availability could not be loaded.",
        );
        setLoading(false);
      });
    return () => controller.abort();
  }, [item.id, date, revision]);
  useEffect(() => {
    const check = () => sync();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    // Refresh just after the next displayed hour starts, including midnight.
    const next = data?.slots.find(
      (slot) => Date.parse(slot.startTime) >= Date.now(),
    );
    const midnight = Date.parse(today + "T00:00:00+05:30") + 86400000;
    const deadline = next
      ? Math.min(midnight, Date.parse(next.startTime))
      : midnight;
    const timer = window.setTimeout(
      check,
      Math.max(1000, deadline - Date.now() + 100),
    );
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [data, today]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || busy || !member) return;
    setBusy(true);
    setNotice(undefined);
    try {
      await reservations.create({
        resourceId: item.id,
        startTime: valid.startTime,
        durationHours: hours,
        purpose,
      });
      setNotice({ success: true, text: "Reservation confirmed." });
      setPurpose("");
      setStart(undefined);
      refresh();
    } catch (err) {
      const stale =
        err instanceof ApiError &&
        (err.status === 409 ||
          [
            "INVALID_START_TIME",
            "BOOKING_WINDOW_EXCEEDED",
            "SCHEDULED_MAINTENANCE",
          ].includes(err.code));
      setNotice({
        text:
          (err instanceof Error
            ? err.message
            : "Could not reserve this resource.") +
          (stale ? " Check the refreshed times." : ""),
      });
      if (stale) {
        const day = localDate(new Date());
        setToday(day);
        if (date < day) setDate(day);
        setStart(undefined);
        refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="panel min-w-0 space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>Hourly availability</h2>
          <span className="text-sm text-slate-600">Asia/Kolkata · IST</span>
        </div>
        {data && (
          <fieldset disabled={busy} className="min-w-0 space-y-5">
            <DateSelector
              today={today}
              value={date}
              count={data.policy.horizonDays}
              choose={choose}
            />
            <fieldset>
              <legend className="mb-3 flex items-center gap-2 font-semibold">
                <Clock3 size={18} className="text-brand" />
                Duration
              </legend>
              <div className="flex flex-wrap gap-2">
                {Array.from(
                  { length: data.policy.maxHours - data.policy.minHours + 1 },
                  (_, i) => i + data.policy.minHours,
                ).map((n) => (
                  <button
                    type="button"
                    className={
                      "min-h-11 flex-1 rounded-lg border px-2 text-sm font-semibold whitespace-nowrap " +
                      (hours === n
                        ? "border-brand bg-brand text-white"
                        : "border-slate-200 hover:border-brand")
                    }
                    aria-pressed={hours === n}
                    key={n}
                    onClick={() => changeDuration(n)}
                  >
                    {n} hr
                  </button>
                ))}
              </div>
            </fieldset>
          </fieldset>
        )}
        {loading ? (
          <p role="status">Checking availability…</p>
        ) : error ? (
          <div>
            <p role="alert">{error}</p>
            <button className="action" onClick={refresh}>
              Retry
            </button>
          </div>
        ) : (
          current && (
            <fieldset className="min-w-0" disabled={busy}>
              <TimeSlotGrid
                slots={current.slots}
                hours={hours}
                start={valid?.startTime}
                canBook={member}
                select={pick}
              />
            </fieldset>
          )
        )}
      </div>
      <div className="min-w-0 space-y-4 lg:sticky lg:top-6">
        {notice && (
          <div
            role={notice.success ? "status" : "alert"}
            className={
              "panel p-4 text-sm " + (notice.success ? "text-emerald-800" : "")
            }
          >
            {notice.text}
            {notice.success && (
              <Link to="/reservations" className="action w-full">
                My reservations
              </Link>
            )}
          </div>
        )}
        <Summary
          name={item.name}
          date={date}
          hours={hours}
          start={valid?.startTime}
          purpose={purpose}
          setPurpose={setPurpose}
          busy={busy}
          canBook={member}
          submit={submit}
        />
      </div>
    </div>
  );
}
