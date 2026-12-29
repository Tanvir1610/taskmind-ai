import { request } from "@/lib/api";
import type { Overview } from "@/lib/types";

export const analyticsService = {
  overview: (signal?: AbortSignal) => request<Overview>("/analytics/overview", { signal }),
};
