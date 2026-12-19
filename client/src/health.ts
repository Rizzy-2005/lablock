export async function checkApi(signal: AbortSignal) {
  const response = await fetch("/api/v1/health", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    cache: "no-store",
  });
  if (!response.ok) return false;
  const body = await response.json();
  return body?.success === true && body?.data?.status === "ok";
}
