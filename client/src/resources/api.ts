import { request } from "../api";
import { useState, useEffect } from "react";
import type {
  Metadata,
  Resource,
  StatusChange,
} from "../../../server/src/shared/resource";
export * from "../../../server/src/shared/resource";

export function save(input: Metadata | StatusChange, id?: string) {
  const path = id
    ? "/" + id + ("operationalStatus" in input ? "/status" : "")
    : "";
  return request<{ resource: Resource }>("/resources" + path, {
    method: id ? "PATCH" : "POST",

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
        >("/resources" + path, { signal: controller.signal });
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
