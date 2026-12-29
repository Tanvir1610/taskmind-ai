/** Mirrors the backend's response schemas (backend/app/schemas). */

export type Theme = "system" | "light" | "dark";
export type TaskStatus = "todo" | "in_progress" | "completed";
export type Priority = "low" | "medium" | "high";
export type Category =
  | "work"
  | "personal"
  | "education"
  | "development"
  | "health"
  | "finance"
  | "other";

export interface User {
  id: string;
  name: string;
  email: string;
  timezone: string;
  theme: Theme;
  created_at: string;
}

export interface Session {
  access_token: string;
  user: User;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface Summary {
  summary: string;
  objective: string | null;
  action_items: string[];
}

export interface TaskInput {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  category: Category;
  category_source: "user" | "ai";
  deadline: string | null;
  estimated_minutes: number | null;
  importance: number | null;
}

export interface Task extends TaskInput {
  id: string;
  ai_summary: Summary | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  is_overdue: boolean;
}

export interface NoteInput {
  title: string;
  content: string;
}

export interface Note extends NoteInput {
  id: string;
  ai_summary: Summary | null;
  created_at: string;
  updated_at: string;
}

export interface CategorySuggestion {
  category: Category;
  reason: string;
}

export interface PrioritySuggestion {
  priority: Priority;
  explanation: string;
  next_action: string;
  missing_information: string[];
}

export interface AssistantAnswer {
  answer: string;
  tasks: { id: string; title: string }[];
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface DayActivity {
  date: string;
  created: number;
  completed: number;
}

export interface Overview {
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  in_progress_tasks: number;
  overdue_tasks: number;
  due_today_tasks: number;
  completion_rate: number;
  total_notes: number;
  pending_by_priority: Record<Priority, number>;
  tasks_by_category: Record<Category, number>;
  last_7_days: DayActivity[];
}
