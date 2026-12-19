import { useState, useEffect } from "react";
import type {
  Metadata,
  Resource,
  StatusChange,
} from "../../../server/src/shared/resource";
export * from "../../../server/src/shared/resource";

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const timeout = AbortSignal.timeout(15000);
  const response = await fetch("/api/v1/resources" + path, {
    ...options,
    signal: options.signal
      ? AbortSignal.any([options.signal, timeout])
      : timeout,
    credentials: "same-origin",
  }).catch(() => {
    throw new Error("Could not reach LabLock. Try again.");
  });
  const json = await response.json().catch(() => null);
  if (response.status === 401)
    window.dispatchEvent(new Event("lablock:expired"));
  if (!response.ok || !json?.success)
    throw new Error(json?.error?.message ?? "Unable to load resources.");
  return json.data;
}
export function save(input: Metadata | StatusChange, id?: string) {
  const path = id
    ? "/" + id + ("operationalStatus" in input ? "/status" : "")
    : "";
  return request<{ resource: Resource }>(path, {
    method: id ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json", "X-LabLock": "1" },
    body: JSON.stringify(input),
  });
}
export function useResources(path = "", delay = 0) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    path: string;
    revision: number;
    items?: Resource[];
    error?: string;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await request<
          { resources: Resource[] } | { resource: Resource }
        >(path, { signal: controller.signal });
        if (!controller.signal.aborted)
          setResult({
            path,
            revision,
            items: "resource" in data ? [data.resource] : data.resources,
          });
      } catch (error) {
        if (!controller.signal.aborted)
          setResult({
            path,
            revision,
            error: error instanceof Error ? error.message : "Try again.",
          });
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, delay, revision]);
  const current =
    result?.path === path && result.revision === revision ? result : undefined;
  return {
    items: current?.items,
    error: current?.error,
    retry: () => setRevision((n) => n + 1),
  };
}
