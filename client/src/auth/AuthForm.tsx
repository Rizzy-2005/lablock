import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "./AuthContext";
import type { Mode } from "./api";

export function AuthForm({ mode }: { mode: Mode }) {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (user) return <Navigate to="/dashboard" replace />;
  const register = mode === "register";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    if (new TextEncoder().encode(password).length > 72) {
      setError("Password must fit within 72 UTF-8 bytes.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const notice = await signIn(mode, {
        email,
        password,
        ...(register ? { name: String(form.get("name")).trim() } : {}),
      });
      if (notice)
        await navigate("/login", { replace: true, state: { notice } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-6 py-9 sm:px-10">
      <h1 className="text-3xl font-semibold tracking-tight">
        {register ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-2 text-slate-600">
        {register
          ? "Join LabLock as a member."
          : "Sign in to your LabLock workspace."}
      </p>
      {!register && typeof state?.notice === "string" && (
        <p role="status" className="mt-4 text-sm font-medium text-brand">
          {state.notice}
        </p>
      )}
      <form onSubmit={submit} className="mt-7 grid gap-5" aria-busy={busy}>
        {register && (
          <label>
            Full name
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={80}
              pattern={".*\\S.*"}
            />
          </label>
        )}
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </label>
        <div>
          <label htmlFor="password">Password</label>
          <div className="relative">
            <input
              id="password"
              className="pr-20"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete={register ? "new-password" : "current-password"}
              required
              minLength={register ? 12 : 1}
              aria-describedby={register ? "hint" : undefined}
            />
            <button
              className="absolute inset-y-0 right-0 px-4 text-sm font-semibold text-brand"
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? "Hide" : "Show"}
            </button>
          </div>
          {register && (
            <p id="hint" className="mt-2 text-sm text-slate-600">
              At least 12 characters, up to 72 UTF-8 bytes.
            </p>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        {register ? "Already a member?" : "New to LabLock?"}{" "}
        <Link
          className="font-semibold text-brand"
          to={register ? "/login" : "/register"}
        >
          {register ? "Sign in" : "Create account"}
        </Link>
      </p>
    </div>
  );
}
