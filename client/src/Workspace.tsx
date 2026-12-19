import { useState, useRef } from "react";
import { Link, NavLink, Outlet } from "react-router";
import {
  LayoutDashboard,
  Boxes,
  Settings2,
  CalendarDays,
  CalendarRange,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "./auth/AuthContext";

export function Brand() {
  return (
    <Link
      to="/"
      className="flex w-fit items-center gap-3 text-xl font-bold tracking-tight"
    >
      <svg
        aria-hidden="true"
        className="size-10 rounded-xl bg-brand p-2 text-white"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <rect x="4" y="10" width="16" height="11" rx="3" />
        <path d="M7 10V8a5 5 0 0 1 10 0v2M12 15v2" />
      </svg>
      LabLock
    </Link>
  );
}
function Navigation({ close }: { close?: () => void }) {
  const { user, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function signOut() {
    setBusy(true);
    setError(false);
    try {
      await logout();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  if (!user) return null;

  const admin = user.role === "admin";
  const links = [
    { to: "/dashboard", title: "Overview", Icon: LayoutDashboard },
    { to: "/resources", title: "Resources", Icon: Boxes },
    { to: "/reservations", title: "My reservations", Icon: CalendarDays },
    ...(admin
      ? [
          {
            to: "/admin/resources",
            title: "Manage resources",
            Icon: Settings2,
          },
          {
            to: "/admin/reservations",
            title: "All reservations",
            Icon: CalendarRange,
          },
        ]
      : []),
  ];
  return (
    <>
      <div className="flex items-center justify-between p-5">
        <Brand />
        {close && (
          <button
            onClick={close}
            className="icon-button"
            aria-label="Close navigation"
          >
            <X />
          </button>
        )}
      </div>
      <nav aria-label="Workspace" className="space-y-1 px-3 pt-4">
        {links.map(({ to, title, Icon }) => (
          <NavLink
            key={to}
            onClick={close}
            to={to}
            className={({ isActive }) =>
              "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold " +
              (isActive
                ? "bg-indigo-50 text-brand"
                : "text-slate-600 hover:bg-slate-50")
            }
          >
            <Icon size={19} />
            {title}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto border-t border-slate-200 p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-brand">
            {Array.from(user.name)[0]?.toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="text-sm text-slate-500">
              {admin ? "Administrator" : "Member"}
            </p>
          </div>
        </div>
        {error && <p role="alert">Sign out failed. Please try again.</p>}
        <button
          className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand"
          onClick={signOut}
          disabled={busy}
        >
          <LogOut size={17} />
          {busy ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </>
  );
}

export function Workspace() {
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  return (
    <div className="min-h-dvh md:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col overflow-auto border-r border-slate-200 bg-white md:flex">
        <Navigation />
      </aside>
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3 md:hidden">
        <Brand />
        <button
          aria-label="Open navigation"
          aria-haspopup="dialog"
          className="icon-button"
          onClick={() => drawer.current?.showModal()}
        >
          <Menu />
        </button>
      </header>
      <dialog
        ref={drawer}
        aria-label="Workspace navigation"
        className="m-0 h-dvh max-h-dvh w-72 bg-white text-ink open:flex open:flex-col"
      >
        <Navigation close={close} />
      </dialog>
      <main className="mx-auto max-w-[1440px] space-y-7 px-5 py-7 [overflow-wrap:anywhere] sm:p-8 xl:p-10">
        <Outlet />
      </main>
    </div>
  );
}
