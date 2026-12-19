import { useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import {
  Gpu,
  Monitor,
  Cpu,
  Smartphone,
  Microscope,
  DoorOpen,
  Box,
  MapPin,
  ArrowRight,
  ArrowLeft,
  Boxes,
  CircleCheck,
  Wrench,
  Search,
  CalendarDays,
  Clock3,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { categories, useResources, type Resource } from "./api";
import { Booking } from "../reservations/Booking";
import { ReservationCard } from "../reservations/ReservationCard";
import { ListFeedback } from "../reservations/Reservations";
import { useReservations } from "../reservations/useReservations";
import { inTab } from "../reservations/presentation";

const icons = {
  "GPU Workstation": Gpu,
  Workstation: Monitor,
  "Embedded Device": Cpu,
  "Testing Device": Smartphone,
  "Laboratory Equipment": Microscope,
  "Meeting Room": DoorOpen,
  Other: Box,
};
export function Identity({ item }: { item: Resource }) {
  const Icon = icons[item.category];
  return (
    <div className="flex items-start gap-3">
      <span className="rounded-xl bg-indigo-50 p-3 text-brand">
        <Icon size={22} />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{item.category}</p>
        <Link
          className="font-semibold hover:text-brand hover:underline"
          to={"/resources/" + item.id}
        >
          {item.name}
        </Link>
      </div>
    </div>
  );
}
export function Badge({ item }: { item: Resource }) {
  const repair = item.operationalStatus === "maintenance";
  return (
    <span
      className={
        "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold " +
        (repair
          ? "bg-amber-50 text-amber-900"
          : "bg-emerald-50 text-emerald-800")
      }
    >
      {repair ? <Wrench size={14} /> : <CircleCheck size={14} />}
      {repair ? "Maintenance" : "Operational"}
    </span>
  );
}
export function Feedback({
  query,
}: {
  query: ReturnType<typeof useResources>;
}) {
  if (query.error)
    return (
      <div className="panel space-y-3 p-6">
        <p role="alert">{query.error}</p>
        <button className="secondary" onClick={query.retry}>
          Retry
        </button>
      </div>
    );
  if (!query.items)
    return (
      <p role="status" className="text-slate-600">
        Loading resources…
      </p>
    );
  return null;
}
export function Empty() {
  const { user } = useAuth();
  return (
    <div className="panel space-y-2 px-6 py-12 text-center">
      <Boxes className="mx-auto mb-3 text-brand" />
      <h2>No resources yet</h2>
      <p className="text-slate-600">
        Resources will appear here when an administrator adds them.
      </p>
      {user?.role === "admin" && (
        <Link className="action" to="/admin/resources">
          Manage resources <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
}
function Specs({ item, limit }: { item: Resource; limit?: number }) {
  return (
    <dl className="divide-y divide-slate-100">
      {item.specifications.slice(0, limit).map(({ label, value }, i) => (
        <div key={i} className="flex justify-between gap-4 py-2 text-sm">
          <dt className="text-slate-500">{label}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
function Cards({ items, back = "" }: { items: Resource[]; back?: string }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <article
          key={item.id}
          className="panel flex min-w-0 flex-col gap-4 p-5"
        >
          <Identity item={item} />
          <div className="flex flex-wrap items-center gap-3">
            <Badge item={item} />
            <span className="flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin size={16} className="shrink-0" />
              {item.location}
            </span>
          </div>
          {item.maintenanceReason && (
            <p className="line-clamp-2 text-sm text-amber-900">
              {item.maintenanceReason}
            </p>
          )}
          <Specs item={item} limit={3} />
          <Link
            state={{ back }}
            aria-label={"View details for " + item.name}
            to={"/resources/" + item.id}
            className="action mt-auto justify-between border-t border-slate-100 pt-3"
          >
            View details <ArrowRight size={17} />
          </Link>
        </article>
      ))}
    </div>
  );
}
export function Overview() {
  const personal = useReservations();
  const active = inTab(personal.items ?? [], "active");
  const upcoming = inTab(personal.items ?? [], "upcoming");
  const { user } = useAuth();
  const query = useResources();
  const items = query.items;
  const operational =
    items?.filter((i) => i.operationalStatus === "operational").length ?? 0;
  return (
    <>
      <h1>Welcome, {user?.name}</h1>
      <Feedback query={query} />
      {items && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[
              {
                Icon: Boxes,
                label: "Total resources",
                count: items.length,
                color: "bg-indigo-50 text-brand",
              },
              {
                Icon: CircleCheck,
                label: "Operational",
                count: operational,
                color: "bg-emerald-50 text-emerald-700",
              },
              {
                Icon: Wrench,
                label: "Under maintenance",
                count: items.length - operational,
                color: "bg-amber-50 text-amber-800",
              },
              {
                Icon: Clock3,
                label: "Active reservations",
                count: personal.items ? active.length : "—",
                color: "bg-emerald-50 text-emerald-700",
              },
              {
                Icon: CalendarDays,
                label: "Upcoming reservations",
                count: personal.items ? upcoming.length : "—",
                color: "bg-indigo-50 text-brand",
              },
            ].map(({ Icon, label, count, color }) => (
              <div
                key={label}
                className="panel flex min-w-0 items-center gap-3 p-4 xl:flex-col xl:items-start"
              >
                <span className={"rounded-xl p-3 " + color}>
                  <Icon />
                </span>
                <div>
                  <p className="text-sm text-slate-600">{label}</p>
                  <p className="text-3xl font-semibold">{count}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Your schedule</h2>
            <Link className="action" to="/reservations">
              My reservations <ArrowRight size={16} />
            </Link>
          </div>
          <ListFeedback query={personal} />
          {active.map((item) => (
            <ReservationCard key={item.id} item={item} />
          ))}
          {upcoming.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {upcoming.slice(0, 3).map((item) => (
                <ReservationCard key={item.id} item={item} />
              ))}
            </div>
          )}
          {personal.items && !active.length && !upcoming.length && (
            <p className="text-slate-600">
              You have no active or upcoming reservations.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Recently added</h2>
            <Link className="action" to="/resources">
              Browse all resources <ArrowRight size={16} />
            </Link>
          </div>
          {items.length ? (
            <Cards
              back="/dashboard"
              items={[...items]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .slice(0, 6)}
            />
          ) : (
            <Empty />
          )}
        </>
      )}
    </>
  );
}

export function Catalogue() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("search") ?? "");
  const category = params.get("category") ?? "",
    status = params.get("status") ?? "";
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  const filtered = params.size > 0;
  const query = useResources(
    filtered ? "?" + params.toString() : "",
    search ? 300 : 0,
  );
  return (
    <>
      <h1>Resources</h1>
      <div className="panel grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto] xl:items-end">
        <label>
          Search
          <div className="relative">
            <Search
              size={18}
              className="absolute top-4 left-3 text-slate-400"
            />
            <input
              type="search"
              className="pl-10"
              placeholder="Name or location"
              maxLength={120}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                change("search", e.target.value);
              }}
            />
          </div>
        </label>
        <label>
          Category
          <select
            value={category}
            onChange={(e) => change("category", e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Condition
          <select
            value={status}
            onChange={(e) => change("status", e.target.value)}
          >
            <option value="">All conditions</option>
            <option value="operational">Operational</option>
            <option value="maintenance">Maintenance</option>
          </select>
        </label>
        <button
          className="action justify-center"
          disabled={!filtered}
          onClick={() => {
            setSearch("");
            setParams({}, { replace: true });
          }}
        >
          Clear filters
        </button>
      </div>
      <Feedback query={query} />
      {query.items && (
        <>
          <p className="text-sm font-medium text-slate-600" aria-live="polite">
            {query.items.length}{" "}
            {query.items.length === 1 ? "resource" : "resources"}
          </p>
          {query.items.length ? (
            <Cards
              items={query.items}
              back={"/resources?" + params.toString()}
            />
          ) : filtered ? (
            <div className="panel p-8 text-center">
              <h2>No matching resources</h2>
              <p>Try a different search or clear your filters.</p>
            </div>
          ) : (
            <Empty />
          )}
        </>
      )}
    </>
  );
}

export function Details() {
  const { state } = useLocation();
  const back =
    state?.back === "/dashboard" ||
    (typeof state?.back === "string" && state.back.startsWith("/resources?"))
      ? state.back
      : "/resources";
  const { id } = useParams();
  const query = useResources("/" + encodeURIComponent(id ?? ""));
  const [condition, setCondition] =
    useState<
      Pick<Resource, "id" | "operationalStatus" | "maintenanceReason">
    >();
  const original = query.items?.[0];
  const item =
    original && condition?.id === original.id
      ? { ...original, ...condition }
      : original;
  return (
    <>
      <Link className="action" to={back}>
        <ArrowLeft size={17} />
        {back === "/dashboard" ? "Back to overview" : "Back to resources"}
      </Link>
      <Feedback query={query} />
      {item && (
        <>
          <section className="panel space-y-5 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="mb-1 text-sm font-semibold text-brand">
                  {item.category}
                </p>
                <h1>{item.name}</h1>
              </div>
              <Badge item={item} />
            </div>
            <p className="flex items-center gap-2 text-slate-600">
              <MapPin className="shrink-0" size={18} />
              {item.location}
            </p>
            {item.maintenanceReason && (
              <div className="rounded-lg bg-amber-50 p-4 text-amber-900">
                <strong>Maintenance reason</strong>
                <p>{item.maintenanceReason}</p>
              </div>
            )}
            <p className="whitespace-pre-line text-slate-700">
              {item.description}
            </p>
          </section>
          <Booking
            key={item.id}
            item={item}
            onCondition={({ operationalStatus, maintenanceReason }) =>
              setCondition({
                id: item.id,
                operationalStatus,
                maintenanceReason,
              })
            }
          />
          <section className="panel space-y-4 p-6 sm:p-8">
            <h2>Technical specifications</h2>
            {item.specifications.length ? (
              <Specs item={item} />
            ) : (
              <p>No specifications recorded.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
