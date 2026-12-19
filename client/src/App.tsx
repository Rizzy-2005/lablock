import { useEffect, useState } from "react";
import { checkApi } from "./health";

function ApiStatus() {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<
    "Checking API" | "API connected" | "API unavailable"
  >("Checking API");
  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    async function probe(retries: number) {
      const ok = await checkApi(controller.signal).catch(() => false);
      if (controller.signal.aborted) return;
      if (!ok && retries > 0) {
        timer = window.setTimeout(() => void probe(retries - 1), 1000);
        return;
      }
      setStatus(ok ? "API connected" : "API unavailable");
    }
    // Vite may accept requests before the development API has started.
    void probe(import.meta.env.DEV && attempt === 0 ? 2 : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [attempt]);

  return (
    <div className="flex items-center gap-3 text-sm font-medium">
      <span role="status" className="inline-flex items-center gap-2.5">
        <span
          className={`size-2 rounded-full ring-4 ${status === "API connected" ? "bg-emerald-500 ring-emerald-50" : status === "API unavailable" ? "bg-rose-500 ring-rose-50" : "bg-slate-400 ring-slate-100"}`}
        />
        {status}
      </span>
      {status === "API unavailable" && (
        <button
          className="cursor-pointer rounded-lg bg-brand px-4 py-2.5 text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2"
          onClick={() => {
            setStatus("Checking API");
            setAttempt((n) => n + 1);
          }}
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function App() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl place-items-center px-5 py-10 sm:px-10">
      <section className="w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/40">
        <header className="flex items-center gap-3 border-b border-slate-100 px-6 py-5 text-xl font-bold tracking-tight sm:px-10">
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
        </header>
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
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 px-6 py-5 sm:px-10">
          <ApiStatus />
          <span className="text-xs font-medium tracking-widest text-slate-500 uppercase">
            In development
          </span>
        </footer>
      </section>
    </main>
  );
}
