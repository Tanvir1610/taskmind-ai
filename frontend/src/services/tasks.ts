import { request } from "@/lib/api";
import type { Page, Task, TaskInput, TaskStatus } from "@/lib/types";

export const taskService = {
  /** `query` holds the backend's own filter names: search, status, sort, page and so on. */
  list: (query: URLSearchParams, signal?: AbortSignal) =>
    request<Page<Task>>(`/tasks?${query}`, { signal }),
  create: (data: TaskInput) => request<Task>("/tasks", { method: "POST", body: data }),
  replace: (id: string, data: TaskInput) =>
    request<Task>(`/tasks/${id}`, { method: "PUT", body: data }),
  setStatus: (id: string, status: TaskStatus) =>
    request<Task>(`/tasks/${id}/status`, { method: "PATCH", body: { status } }),
  remove: (id: string) => request<undefined>(`/tasks/${id}`, { method: "DELETE" }),
};

/** PUT replaces the whole task, so send every editable field and nothing else. */
export function toTaskInput(task: Task): TaskInput {
  return {
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    category: task.category,
    category_source: task.category_source,
    deadline: task.deadline,
    estimated_minutes: task.estimated_minutes,
    importance: task.importance,
  };
}
