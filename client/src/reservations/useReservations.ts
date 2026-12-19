import { useEffect, useState } from "react";
import { reservations, type Reservation, type Filters } from "./api";

export function useReservations(adminFilters?: Filters) {
  const key = adminFilters
    ? new URLSearchParams(adminFilters).toString()
    : "mine";
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    items?: Reservation[];
    error?: string;
  }>();
  useEffect(() => {
    let timer: number | undefined;
    let controller: AbortController | undefined;
    async function load() {
      if (document.hidden) return;
      controller?.abort();
      window.clearTimeout(timer);
      const active = new AbortController();
      controller = active;
      try {
        const { reservations: items } =
          key === "mine"
            ? await reservations.mine(active.signal)
            : await reservations.all(
                active.signal,
                Object.fromEntries(new URLSearchParams(key)),
              );
        if (active.signal.aborted) return;
        setResult({ items, key });
        // Ask the server for a fresh lifecycle state at the next boundary or after one minute.
        const now = Date.now();
        let delay = 60000;
        for (const r of items) {
          const boundary =
            r.status === "upcoming"
              ? r.startTime
              : r.status === "active"
                ? r.endTime
                : null;
          if (boundary)
            delay = Math.min(
              delay,
              Math.max(1000, Date.parse(boundary) - now + 200),
            );
        }
        timer = window.setTimeout(load, delay);
      } catch (err) {
        if (!active.signal.aborted)
          setResult({
            key,
            error:
              err instanceof Error
                ? err.message
                : "Could not load reservations.",
          });
      }
    }
    timer = window.setTimeout(load, 0);
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller?.abort();
      window.clearTimeout(timer);
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [key, revision]);
  const current = result?.key === key ? result : undefined;
  return {
    items: current?.items,
    error: current?.error,
    retry: () => setRevision((n) => n + 1),
  };
}
