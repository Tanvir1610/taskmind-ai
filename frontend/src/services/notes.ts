import { request } from "@/lib/api";
import type { Note, NoteInput, Page } from "@/lib/types";

export const noteService = {
  list: (query: URLSearchParams, signal?: AbortSignal) =>
    request<Page<Note>>(`/notes?${query}`, { signal }),
  create: (data: NoteInput) => request<Note>("/notes", { method: "POST", body: data }),
  replace: (id: string, data: NoteInput) =>
    request<Note>(`/notes/${id}`, { method: "PUT", body: data }),
  remove: (id: string) => request<undefined>(`/notes/${id}`, { method: "DELETE" }),
};
