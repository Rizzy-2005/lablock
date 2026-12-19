import { Link } from "react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { reservations, type Reservation, type Status } from "./api";
import {
  actionFor,
  duration,
  hoursLabel,
  labels,
  period,
  showDate,
  showTime,
} from "./presentation";

const colors: Record<Status, string> = {
  upcoming: "bg-indigo-50 text-indigo-800",
  active: "bg-emerald-50 text-emerald-800",
  completed: "bg-slate-100 text-slate-700",
  released_early: "bg-sky-50 text-sky-900",
  cancelled: "bg-rose-50 text-rose-800",
};
export function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={
        "inline-block w-fit rounded-full px-3 py-1 text-xs font-semibold " +
        colors[status]
      }
    >
      {labels[status]}
    </span>
  );
}
export function Schedule({ item }: { item: Reservation }) {
  return (
    <div className="space-y-1 text-sm">
      <p className="font-semibold">{showDate(item.startTime)}</p>
      <p className="tabular-nums">{period(item.startTime, item.endTime)} IST</p>
      <p className="text-slate-600">
        {hoursLabel(duration(item.startTime, item.endTime))} scheduled
      </p>
    </div>
  );
}
export function ResourceName({ item }: { item: Reservation }) {
  return (
    <div>
      <Link
        className="font-semibold hover:text-brand hover:underline"
        to={"/resources/" + item.resourceId}
      >
        {item.resource?.name ?? "Resource details"}
      </Link>
      {item.resource?.location && (
        <p className="mt-1 flex items-start gap-1 text-sm text-slate-600">
          <MapPin className="mt-0.5 shrink-0" size={15} />
          {item.resource.location}
        </p>
      )}
    </div>
  );
}
export function Notes({ item }: { item: Reservation }) {
  const terminal = item.releasedAt ?? item.cancelledAt;
  return (
    <div className="space-y-1 text-sm text-slate-600">
      {item.purpose && <p className="whitespace-pre-line">{item.purpose}</p>}
      {terminal && (
        <p>
          {item.releasedAt ? "Released" : "Cancelled"} on {showDate(terminal)}{" "}
          at {showTime(terminal)} IST
        </p>
      )}
      {item.cancellationReason && <p>Reason: {item.cancellationReason}</p>}
    </div>
  );
}
type Props = { item: Reservation; select?: (item: Reservation) => void };
export function Actions({ item, select }: Props) {
  const { user } = useAuth();
  const action = user && actionFor(item, user);
  return action && select ? (
    <button className="action" onClick={() => select(item)}>
      {action === "release" ? "Release early" : "Cancel reservation"}
    </button>
  ) : null;
}
export function ReservationCard({ item, select }: Props) {
  return (
    <article className="panel flex min-w-0 flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <ResourceName item={item} />
        <StatusBadge status={item.status} />
      </div>
      {item.member && (
        <p className="text-sm">
          {item.member.name} · {item.member.email}
        </p>
      )}
      <div className="flex gap-3 border-t border-slate-100 pt-4">
        <CalendarDays size={19} className="shrink-0 text-brand" />
        <Schedule item={item} />
      </div>
      <Notes item={item} />
      <Actions item={item} select={select} />
    </article>
  );
}

export function ReservationActionDialog({
  item,
  stale,
  close,
  finish,
}: {
  item: Reservation;
  stale: boolean;
  close: () => void;
  finish: (text: string, failed: boolean) => void;
}) {
  const { user } = useAuth();
  const action = user && actionFor(item, user);
  const release = action === "release";
  const reasonRequired = !release && item.memberId !== user?.id;
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || busy || stale) return;
    const reason = String(
      new FormData(event.currentTarget).get("reason") ?? "",
    ).trim();
    if (reasonRequired && !reason) {
      setError("Enter a reason for cancelling this reservation.");
      return;
    }
    setBusy(true);
    try {
      if (release) await reservations.release(item.id);
      else await reservations.cancel(item.id, reason);
      finish(
        release ? "Reservation released early." : "Reservation cancelled.",
        false,
      );
    } catch (err) {
      finish(
        err instanceof Error
          ? err.message
          : "Could not update the reservation.",
        true,
      );
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="action-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      className="m-auto max-h-[92dvh] w-[min(92vw,29rem)] rounded-2xl bg-white text-ink shadow-xl"
    >
      <form
        className="space-y-5 p-6 [overflow-wrap:anywhere]"
        onSubmit={submit}
        aria-busy={busy}
      >
        <h2 id="action-title">
          {release ? "Release early?" : "Cancel reservation?"}
        </h2>
        <div className="space-y-2 rounded-xl bg-slate-50 p-4">
          <strong>{item.resource?.name}</strong>
          {item.member && <p>{item.member.name}</p>}
          <Schedule item={item} />
        </div>
        <p className="text-sm text-slate-600">
          {release
            ? "Remaining full hours will become available to other members. A partially used hour stays allocated. This does not stop running processes or switch off equipment."
            : "The reserved hours will become available for other members to book again."}
        </p>
        {reasonRequired && (
          <label>
            Cancellation reason
            <textarea name="reason" rows={3} required maxLength={500} />
          </label>
        )}
        {stale && (
          <p role="alert">
            The reservation changed. Close this dialog and review the latest
            status.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={close}
          >
            Keep reservation
          </button>
          <button className="primary" disabled={busy || !action || stale}>
            {busy
              ? "Updating…"
              : release
                ? "Confirm release"
                : "Confirm cancellation"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
