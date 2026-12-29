import { request, streamText } from "@/lib/api";
import type {
  AssistantAnswer,
  CategorySuggestion,
  ChatTurn,
  PrioritySuggestion,
  Summary,
  TaskInput,
} from "@/lib/types";

type Draft = Pick<
  TaskInput,
  "title" | "description" | "deadline" | "estimated_minutes" | "importance"
>;

/** AI can look at a saved task, or at one that is still being typed. */
export type TaskSource = { task_id: string } | { draft: Draft };

const post = <T>(path: string, body: unknown) => request<T>(path, { method: "POST", body });

export const aiService = {
  summarize: (source: { task_id: string } | { note_id: string }) =>
    post<Summary>("/ai/summarize", source),
  categorize: (source: TaskSource) => post<CategorySuggestion>("/ai/categorize", source),
  prioritize: (source: TaskSource) => post<PrioritySuggestion>("/ai/prioritize", source),
  ask: (message: string) => post<AssistantAnswer>("/ai/assistant", { message }),
  stream: (message: string, history: ChatTurn[], signal: AbortSignal) =>
    streamText("/ai/stream", { message, history }, signal),
};
