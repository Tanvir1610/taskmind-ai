import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { type ApiError, toApiError } from "@/lib/api";

interface State<T> {
  /** Which request this result belongs to. */
  id: string | null;
  data: T | null;
  error: ApiError | null;
}

/**
 * Loads data and reloads it when `key` changes or reload() is called.
 * The old data stays visible while new data loads, so the page doesn't flicker.
 */
export function useResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<State<T>>({ id: null, data: null, error: null });
  const id = `${key}#${version}`;
  const runLoad = useEffectEvent(load);

  useEffect(() => {
    // Cancelling stops a slow old answer from replacing a newer one.
    const controller = new AbortController();
    runLoad(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ id, data, error: null });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState((previous) => ({ id, data: previous.data, error: toApiError(error) }));
      },
    );
    return () => controller.abort();
  }, [id]);

  const reload = useCallback(() => setVersion((n) => n + 1), []);
  return { data: state.data, error: state.error, loading: state.id !== id, reload };
}
