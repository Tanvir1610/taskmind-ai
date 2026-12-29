import { Navigate, Outlet, useLocation } from "react-router";
import { ErrorMessage, Loading } from "@/components/ui/feedback";
import { useAuth } from "@/context/auth";

/** Only a convenience: the real protection is the backend refusing requests without a token. */
export function RequireAuth() {
  const { state, retry } = useAuth();
  const location = useLocation();
  if (state.status === "loading") return <Loading />;
  if (state.status === "unreachable") {
    return (
      <main className="mx-auto max-w-lg p-6 pt-24">
        <ErrorMessage message={state.error.message} onRetry={retry} />
      </main>
    );
  }
  if (state.status === "logged_out") {
    // Come back here after logging in, unless the person chose to log out.
    const from = state.byChoice ? undefined : location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return <Outlet />;
}

/** Login and registration make no sense when already logged in. */
export function RequireGuest() {
  const { state } = useAuth();
  const location = useLocation();
  if (state.status === "loading") return <Loading />;
  if (state.status === "logged_in") {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? "/app"} replace />;
  }
  return <Outlet />;
}
