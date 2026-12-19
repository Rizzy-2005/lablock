export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const timeout = AbortSignal.timeout(15000);
  const response = await fetch("/api/v1" + path, {
    ...options,
    headers: options.body
      ? { "Content-Type": "application/json", "X-LabLock": "1" }
      : undefined,
    cache: "no-store",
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
    throw new ApiError(
      response.status,
      json?.error?.code ?? "REQUEST_FAILED",
      json?.error?.message ?? "Request failed. Please try again.",
    );
  return json.data;
}
