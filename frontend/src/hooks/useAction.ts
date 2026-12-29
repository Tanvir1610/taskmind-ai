import { useCallback, useState } from "react";
import { type ApiError, toApiError } from "@/lib/api";

/** Tracks one button's request: running, failed, or neither. Returns true if it worked. */
export function useAction() {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const run = useCallback(async (action: () => Promise<unknown>) => {
    setRunning(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(toApiError(caught));
      return false;
    } finally {
      setRunning(false);
    }
  }, []);

  return { running, error, run };
}
