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
import { Brand, Workspace } from "./Workspace";
import { Overview, Catalogue, Details } from "./resources/Catalogue";
import { Management } from "./resources/Management";
import { Reservations } from "./reservations/Reservations";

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

function PublicLayout() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl place-items-center px-4 py-8 sm:px-10">
      <section className="w-full min-w-0 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/40">
        <header className="border-b border-slate-100 px-6 py-5 sm:px-10">
          <Brand />
        </header>
        <Outlet />
      </section>
    </main>
  );
}

function AdminOnly() {
  const { user } = useAuth();
  return user?.role === "admin" ? (
    <Outlet />
  ) : (
    <Navigate to="/resources" replace />
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Landing />} />
          </Route>
          <Route element={<SessionBoundary />}>
            <Route element={<PublicLayout />}>
              <Route
                path="/login"
                element={<AuthForm key="login" mode="login" />}
              />
              <Route
                path="/register"
                element={<AuthForm key="register" mode="register" />}
              />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route element={<Workspace />}>
                <Route path="/dashboard" element={<Overview />} />
                <Route path="/resources" element={<Catalogue />} />
                <Route path="/resources/:id" element={<Details />} />
                <Route
                  path="/reservations"
                  element={<Reservations key="mine" />}
                />
                <Route element={<AdminOnly />}>
                  <Route path="/admin/resources" element={<Management />} />
                  <Route
                    path="/admin/reservations"
                    element={<Reservations key="all" admin />}
                  />
                </Route>
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
