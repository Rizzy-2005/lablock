export type User = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member";
};
export type Credentials = { email: string; password: string; name?: string };
export type Mode = "login" | "register";
type SignInResult =
  | { user: User }
  | { accountCreated: true; signInRequired: true; message: string };

async function request<T>(
  action: string,
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/v1/auth/" + action, {
    method: body ? "POST" : "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: body
      ? { "Content-Type": "application/json", "X-LabLock": "1" }
      : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(12000)])
      : AbortSignal.timeout(12000),
  }).catch(() => {
    throw new Error(
      "Could not reach LabLock. Check your connection and try again.",
    );
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    if (response.status === 401 && action === "me") return null as T;
    throw new Error(
      payload?.error?.message ?? "Service unavailable. Please try again.",
    );
  }
  return payload.data;
}
export const api = {
  me: (signal: AbortSignal) =>
    request<{ user: User } | null>("me", undefined, signal),
  signIn: (mode: Mode, input: Credentials) =>
    request<SignInResult>(mode, input),
  logout: () => request<null>("logout", {}),
};
