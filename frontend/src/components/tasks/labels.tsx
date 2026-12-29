import { ArrowDown, ArrowUp, CalendarClock, Equal, Sparkles } from "lucide-react";
import { CATEGORY_LABELS, formatDate, formatDeadline, PRIORITY_LABELS } from "@/lib/format";
import type { Priority, Task } from "@/lib/types";

// Shape and word carry the meaning as well as colour.
const PRIORITY_LOOK = {
  high: { Icon: ArrowUp, className: "text-danger" },
  medium: { Icon: Equal, className: "text-attention" },
  low: { Icon: ArrowDown, className: "text-muted" },
};

export function PriorityLabel({ priority }: { priority: Priority }) {
  const { Icon, className } = PRIORITY_LOOK[priority];
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${className}`}>
      <Icon size={15} strokeWidth={2.5} aria-hidden />
      {PRIORITY_LABELS[priority]}
      <span className="sr-only"> priority</span>
    </span>
  );
}

export function CategoryLabel({ task }: { task: Task }) {
  const byAi = task.category_source === "ai";
  return (
    <span className="inline-flex items-center gap-1" title={byAi ? "Suggested by AI" : undefined}>
      {CATEGORY_LABELS[task.category]}
      {byAi && (
        <>
          <Sparkles size={13} aria-hidden className="text-brand" />
          <span className="sr-only">(suggested by AI)</span>
        </>
      )}
    </span>
  );
}

export function DeadlineLabel({ task }: { task: Task }) {
  if (task.completed_at) return <span>Completed {formatDate(task.completed_at)}</span>;
  if (!task.deadline) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 ${
        task.is_overdue ? "rounded bg-attention-soft px-1.5 py-0.5 font-medium text-attention" : ""
      }`}
    >
      <CalendarClock size={15} aria-hidden />
      {task.is_overdue && "Overdue: "}
      {formatDeadline(task.deadline)}
    </span>
  );
}
