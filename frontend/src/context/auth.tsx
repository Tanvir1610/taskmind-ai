import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTheme } from "@/context/theme";
import { type ApiError, setSessionLostHandler, setToken, toApiError } from "@/lib/api";
import { PLAN_KEY, storage } from "@/lib/storage";
import type { Session, User } from "@/lib/types";
import { authService } from "@/services/auth";

const TOKEN_KEY = "taskmind.token";

type AuthState =
  | { status: "loading" }
  | { status: "logged_out"; notice?: string; byChoice?: boolean }
  | { status: "logged_in"; user: User }
  // We have a token but could not check it (server down). Not the same as logged out.
  | { status: "unreachable"; error: ApiError };

interface AuthContextValue {
  state: AuthState;
  startSession: (session: Session) => void;
  logOut: () => void;
  setUser: (user: User) => void;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme();
  const [state, setState] = useState<AuthState>(() =>
    storage.get(TOKEN_KEY) ? { status: "loading" } : { status: "logged_out" },
  );
  const [attempt, setAttempt] = useState(0);

  const endSession = useCallback((notice?: string, byChoice = false) => {
    setToken(null);
    storage.set(TOKEN_KEY, null);
    storage.set(PLAN_KEY, null);
    setState({ status: "logged_out", notice, byChoice });
  }, []);

  // On page load, check that the saved token still works.
  useEffect(() => {
    setSessionLostHandler(endSession);
    const saved = storage.get(TOKEN_KEY);
    if (!saved) return;
    setToken(saved);
    const controller = new AbortController();
    authService.me(controller.signal).then(
      (user) => {
        if (controller.signal.aborted) return;
        setTheme(user.theme);
        setState({ status: "logged_in", user });
      },
      (error: unknown) => {
        const apiError = toApiErrorUnlessAborted(error, controller.signal);
        // A 401 has already ended the session through the handler above.
        if (apiError && apiError.status !== 401) {
          setState({ status: "unreachable", error: apiError });
        }
      },
    );
    return () => controller.abort();
  }, [attempt, endSession, setTheme]);

  // Logging in or out in one tab applies to the others.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === TOKEN_KEY && event.newValue !== event.oldValue) location.reload();
    };
    addEventListener("storage", onStorage);
    return () => removeEventListener("storage", onStorage);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      startSession: ({ access_token, user }) => {
        setToken(access_token);
        storage.set(TOKEN_KEY, access_token);
        setTheme(user.theme);
        setState({ status: "logged_in", user });
      },
      logOut: () => endSession(undefined, true),
      setUser: (user) => setState({ status: "logged_in", user }),
      retry: () => {
        setState({ status: "loading" });
        setAttempt((n) => n + 1);
      },
    }),
    [state, endSession, setTheme],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

function toApiErrorUnlessAborted(error: unknown, signal: AbortSignal) {
  return signal.aborted ? null : toApiError(error);
}

export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

/** For pages behind RequireAuth, where a user is guaranteed. */
export function useUser(): User {
  const { state } = useAuth();
  if (state.status !== "logged_in") throw new Error("useUser needs a logged-in user");
  return state.user;
}
