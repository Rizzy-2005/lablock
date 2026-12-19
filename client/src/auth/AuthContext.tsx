import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api, type Credentials, type Mode, type User } from "./api";

type AuthState = {
  user: User | null;
  status: "loading" | "ready" | "error";
  signIn: (mode: Mode, input: Credentials) => Promise<string | undefined>;
  logout: () => Promise<void>;
  retry: () => void;
};
const AuthContext = createContext<AuthState | null>(null);
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("Missing authentication provider");
  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const [attempt, setAttempt] = useState(0);
  const checking = useRef<AbortController | null>(null);
  const submitting = useRef(false);

  const signedIn = !!user;
  useEffect(() => {
    async function restore() {
      if (submitting.current) return;
      checking.current?.abort();
      const controller = new AbortController();
      checking.current = controller;
      try {
        const result = await api.me(controller.signal);
        if (controller.signal.aborted) return;
        setUser(result?.user ?? null);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }
    void restore();
    window.addEventListener("focus", restore);
    window.addEventListener("lablock:expired", restore);
    const timer = window.setInterval(() => {
      if (signedIn && !document.hidden) void restore();
    }, 60000);
    return () => {
      checking.current?.abort();
      window.removeEventListener("focus", restore);
      window.removeEventListener("lablock:expired", restore);
      window.clearInterval(timer);
    };
  }, [attempt, signedIn]);

  async function update(
    action: () => ReturnType<typeof api.signIn> | ReturnType<typeof api.logout>,
  ) {
    if (submitting.current) return;
    submitting.current = true;
    checking.current?.abort();
    try {
      const result = await action();
      setUser(result && "user" in result ? result.user : null);
      setStatus("ready");
      if (result && "signInRequired" in result) return result.message;
    } finally {
      submitting.current = false;
    }
  }
  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        signIn: (mode, input) => update(() => api.signIn(mode, input)),
        logout: async () => {
          await update(api.logout);
        },
        retry: () => {
          setStatus("loading");
          setAttempt((n) => n + 1);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
