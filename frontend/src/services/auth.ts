import { request } from "@/lib/api";
import type { Session, User } from "@/lib/types";

export const authService = {
  register: (data: { name: string; email: string; password: string; timezone: string }) =>
    request<Session>("/auth/register", { method: "POST", body: data }),
  login: (data: { email: string; password: string }) =>
    request<Session>("/auth/login", { method: "POST", body: data }),
  me: (signal?: AbortSignal) => request<User>("/auth/me", { signal }),
  updateProfile: (data: Partial<Pick<User, "name" | "timezone" | "theme">>) =>
    request<User>("/auth/me", { method: "PATCH", body: data }),
  changePassword: (data: { current_password: string; new_password: string }) =>
    request<Session>("/auth/change-password", { method: "POST", body: data }),
  deleteAccount: (password: string) =>
    request<undefined>("/auth/me", { method: "DELETE", body: { password } }),
  /** Starts the sleeping free server early, while the visitor reads the landing page. */
  wakeServer: () => request("/health/ready").catch(() => undefined),
};
