import { useState } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { AuthForm } from "./auth/AuthForm";

function Landing() {
  const { user, status } = useAuth();
  return (
    <>
      <div className="grid items-center gap-8 p-6 sm:p-10 md:grid-cols-[1.4fr_1fr] md:py-16">
        <div>
          <h1 className="text-[clamp(2rem,5vw,3.5rem)] leading-[1.08] font-semibold tracking-[-0.055em]">
            Know what's available.
            <br />
            <span className="text-brand">Reserve what you need.</span>
          </h1>
          <p className="mt-5 max-w-md leading-relaxed text-slate-600">
            LabLock helps teams find and reserve shared GPU workstations,
            devices and lab equipment.
          </p>
        </div>
        <div className="diagram grid h-44 place-items-center rounded-2xl bg-indigo-50/60 md:h-72">
          <img className="h-44 md:h-64" src="/workstation.svg" alt="" />
        </div>
      </div>

      <footer className="flex flex-wrap items-center gap-5 border-t border-slate-100 px-6 py-5 sm:px-10">
        {user && status === "ready" ? (
          <Link className="primary" to="/dashboard">
            Open workspace
          </Link>
        ) : (
          <>
            <Link className="primary" to="/register">
              Get started
            </Link>
            <Link className="px-2 py-3 font-semibold text-brand" to="/login">
              Sign in
            </Link>
          </>
        )}
      </footer>
    </>
  );
}

function SessionBoundary() {
  const { status, retry } = useAuth();
  if (status === "loading")
    return (
      <p className="p-8" role="status">
        Checking your session…
      </p>
    );
  if (status === "error")
    return (
      <div className="grid justify-items-start gap-4 p-8">
        <p role="alert">We couldn't check your session. Please try again.</p>
        <button className="primary" onClick={retry}>
          Retry
        </button>
      </div>
    );
  return <Outlet />;
}

function ProtectedRoute() {
  const { user } = useAuth();
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function Dashboard() {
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
  return (
    <div className="space-y-6 p-6 [overflow-wrap:anywhere] sm:p-10">
      <p className="text-sm font-semibold text-brand">Your workspace</p>
      <h1 className="text-3xl font-semibold tracking-tight">
        Welcome, {user.name}
      </h1>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-slate-600">Signed in as</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt className="text-sm text-slate-600">Account role</dt>
          <dd>{user.role === "admin" ? "Administrator" : "Member"}</dd>
        </div>
      </dl>
      {error && <p role="alert">Sign out failed. Please try again.</p>}
      <button className="primary" disabled={busy} onClick={signOut}>
        {busy ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <main className="mx-auto grid min-h-dvh max-w-5xl place-items-center px-4 py-8 sm:px-10">
          <section className="w-full min-w-0 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/40">
            <header className="border-b border-slate-100 px-6 py-5 sm:px-10">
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
            </header>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route element={<SessionBoundary />}>
                <Route
                  path="/login"
                  element={<AuthForm key="login" mode="login" />}
                />
                <Route
                  path="/register"
                  element={<AuthForm key="register" mode="register" />}
                />
                <Route element={<ProtectedRoute />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </section>
        </main>
      </AuthProvider>
    </BrowserRouter>
  );
}
