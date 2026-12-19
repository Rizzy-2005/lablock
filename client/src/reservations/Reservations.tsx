import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CalendarDays, ArrowRight } from "lucide-react";
import { useResources } from "../resources/api";
import { useReservations } from "./useReservations";
import type { Reservation, Filters } from "./api";
import { labels, inTab } from "./presentation";
import {
  Actions,
  Notes,
  ReservationActionDialog,
  ReservationCard,
  ResourceName,
  Schedule,
  StatusBadge,
} from "./ReservationCard";

export function ListFeedback({
  query,
}: {
  query: ReturnType<typeof useReservations>;
}) {
  if (query.error)
    return (
      <div className="panel space-y-2 p-5">
        <p role="alert">{query.error}</p>
        <button className="secondary" onClick={query.retry}>
          Retry
        </button>
      </div>
    );
  return !query.items ? <p role="status">Loading reservations…</p> : null;
}

function AdminFilters({
  filters,
  change,
}: {
  filters: Filters;
  change: (next: Filters) => void;
}) {
  const resources = useResources();
  function update(key: keyof Filters, value: string) {
    const next = { ...filters };
    if (value) Object.assign(next, { [key]: value });
    else delete next[key];
    change(next);
  }
  return (
    <div className="panel grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto] xl:items-end">
      <label className="min-w-0">
        Resource
        <select
          value={filters.resourceId ?? ""}
          onChange={(e) => update("resourceId", e.target.value)}
        >
          <option value="">All resources</option>
          {resources.items?.map((r) => (
            <option value={r.id} key={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-0">
        Date (IST)
        <input
          className="min-w-0"
          type="date"
          value={filters.date ?? ""}
          onChange={(e) => update("date", e.target.value)}
        />
      </label>
      <label>
        Status
        <select
          value={filters.status ?? ""}
          onChange={(e) => update("status", e.target.value)}
        >
          <option value="">All statuses</option>
          {Object.entries(labels).map(([key, value]) => (
            <option value={key} key={key}>
              {value}
            </option>
          ))}
        </select>
      </label>
      <button className="action" onClick={() => change({})}>
        Clear filters
      </button>
      {filters.memberId && (
        <button
          className="action col-span-full"
          onClick={() => update("memberId", "")}
        >
          Remove member filter
        </button>
      )}
      {resources.error && (
        <button className="action col-span-full" onClick={resources.retry}>
          Retry loading resource names
        </button>
      )}
    </div>
  );
}

export function Reservations({ admin = false }: { admin?: boolean }) {
  const [params, setParams] = useSearchParams();
  const filters: Filters = {};
  for (const key of ["date", "memberId", "resourceId", "status"] as const) {
    const value = params.get(key);
    if (value) Object.assign(filters, { [key]: value });
  }
  const query = useReservations(admin ? filters : undefined);
  const [tab, setTab] = useState("upcoming");
  const [selected, setSelected] = useState<Reservation>();
  const [notice, setNotice] = useState<{ text: string; failed: boolean }>();
  const items = query.items ?? [];
  const rows = admin ? items : inTab(items, tab);
  const change = (next: Filters) => {
    setParams({ ...next }, { replace: true });
    setNotice(undefined);
  };
  function byMember(r: Reservation) {
    change({ ...filters, memberId: r.memberId });
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>{admin ? "All reservations" : "My reservations"}</h1>
        <Link className="action" to="/resources">
          Browse resources <ArrowRight size={17} />
        </Link>
      </div>
      {admin ? (
        <AdminFilters filters={filters} change={change} />
      ) : (
        <div
          role="group"
          aria-label="Reservation groups"
          className="flex flex-wrap gap-1 border-b border-slate-200"
        >
          {["active", "upcoming", "history"].map((key) => (
            <button
              key={key}
              aria-pressed={key === tab}
              className={
                "min-h-12 border-b-2 px-2 text-sm font-semibold capitalize sm:px-5 " +
                (key === tab
                  ? "border-brand text-brand"
                  : "border-transparent text-slate-600")
              }
              onClick={() => {
                setTab(key);
                setNotice(undefined);
              }}
            >
              {key} {query.items && "(" + inTab(items, key).length + ")"}
            </button>
          ))}
        </div>
      )}
      {notice && (
        <p
          className={
            "rounded-xl p-4 text-sm " +
            (notice.failed ? "bg-rose-50" : "bg-emerald-50 text-emerald-800")
          }
          role={notice.failed ? "alert" : "status"}
        >
          {notice.text}
        </p>
      )}
      <ListFeedback query={query} />
      {query.items &&
        (rows.length ? (
          <>
            {admin && (
              <div className="panel hidden xl:block">
                <table className="w-full table-fixed text-left text-sm">
                  <caption className="sr-only">All reservations in IST</caption>
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Resource</th>
                      <th>Schedule</th>
                      <th className="w-[27%]">Status and details</th>
                      <th className="w-[15%]">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => (
                      <tr
                        key={item.id}
                        className="border-t border-slate-200 align-top"
                      >
                        <td>
                          <button
                            title="Filter by member"
                            onClick={() => byMember(item)}
                            className="text-left font-semibold text-brand hover:underline"
                          >
                            {item.member?.name ?? "Unknown member"}
                          </button>
                          <p className="mt-1 text-xs text-slate-600">
                            {item.member?.email}
                          </p>
                        </td>
                        <td>
                          <ResourceName item={item} />
                        </td>
                        <td>
                          <Schedule item={item} />
                        </td>
                        <td className="space-y-2">
                          <StatusBadge status={item.status} />
                          <Notes item={item} />
                        </td>
                        <td>
                          <Actions item={item} select={setSelected} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div
              className={
                "grid gap-4 lg:grid-cols-2 " +
                (admin ? "xl:hidden" : "xl:grid-cols-3")
              }
            >
              {rows.map((item) => (
                <div key={item.id} className="min-w-0">
                  <ReservationCard item={item} select={setSelected} />
                  {admin && (
                    <button className="action" onClick={() => byMember(item)}>
                      Filter by this member
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="panel space-y-3 px-5 py-12 text-center">
            <CalendarDays className="mx-auto text-brand" />
            <h2>
              {admin
                ? "No matching reservations"
                : tab === "history"
                  ? "No past reservations yet"
                  : "No " + tab + " reservations"}
            </h2>
            {admin ? (
              <button className="action" onClick={() => change({})}>
                Show all reservations
              </button>
            ) : (
              <Link className="action" to="/resources">
                Explore resources <ArrowRight size={17} />
              </Link>
            )}
          </div>
        ))}
      {selected && (
        <ReservationActionDialog
          item={selected}
          stale={
            !items.some(
              (i) => i.id === selected.id && i.status === selected.status,
            )
          }
          close={() => setSelected(undefined)}
          finish={(text, failed) => {
            setSelected(undefined);
            setNotice({ text, failed });
            query.retry();
          }}
        />
      )}
    </>
  );
}
