import { Check, Trash2 } from "lucide-react";
import { useState } from "react";
import { CategoryLabel, DeadlineLabel, PriorityLabel } from "@/components/tasks/labels";
import { TaskDialog } from "@/components/tasks/TaskDialog";
import { IconButton } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { InlineSelect, options } from "@/components/ui/fields";
import { useToast } from "@/context/toast";
import { toApiError } from "@/lib/api";
import { formatMinutes, STATUS_LABELS } from "@/lib/format";
import type { Task, TaskStatus } from "@/lib/types";
import { taskService } from "@/services/tasks";

/** Rows with complete, status, edit and delete. Used by the dashboard and the tasks page. */
export function TaskList({ tasks, onChanged }: { tasks: Task[]; onChanged: () => void }) {
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const showToast = useToast();

  return (
    <>
      <ul className="divide-y divide-line">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            onChanged={onChanged}
            onEdit={() => setEditing(task)}
            onDelete={() => setDeleting(task)}
          />
        ))}
      </ul>
      {editing && (
        <TaskDialog
          key={editing.id}
          task={editing}
          onClose={() => setEditing(null)}
          onChanged={onChanged}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete task?"
          message={`"${deleting.title}" will be deleted permanently.`}
          confirmLabel="Delete task"
          onConfirm={async () => {
            await taskService.remove(deleting.id);
            showToast("Task deleted");
            onChanged();
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

function TaskRow({
  task,
  onChanged,
  onEdit,
  onDelete,
}: {
  task: Task;
  onChanged: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  // Show the new status at once; go back to the old one if the server refuses.
  const [pending, setPending] = useState<TaskStatus | null>(null);
  const showToast = useToast();
  const status = pending ?? task.status;
  const done = status === "completed";

  const changeStatus = async (next: TaskStatus) => {
    setPending(next);
    try {
      await taskService.setStatus(task.id, next);
      onChanged();
    } catch (error) {
      showToast(toApiError(error).message, "error");
    } finally {
      setPending(null);
    }
  };

  return (
    <li className="flex items-start gap-3 px-4 py-3.5 sm:items-center sm:px-5">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Completed: ${task.title}`}
        disabled={pending !== null}
        onClick={() => changeStatus(done ? "todo" : "completed")}
        className="-m-2 flex shrink-0 p-2"
      >
        <span
          className={`flex size-6 items-center justify-center rounded-full border-2 transition-colors ${
            done ? "border-brand bg-brand text-on-brand" : "border-control hover:border-brand"
          }`}
        >
          {done && <Check size={14} strokeWidth={3} aria-hidden />}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onEdit}
          className={`max-w-full rounded text-left font-semibold break-words hover:text-brand hover:underline ${
            done ? "text-muted line-through" : ""
          }`}
        >
          {task.title}
        </button>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <PriorityLabel priority={task.priority} />
          <CategoryLabel task={task} />
          <DeadlineLabel task={task} />
          {task.estimated_minutes && !done && <span>{formatMinutes(task.estimated_minutes)}</span>}
        </div>
        <InlineSelect
          label={`Status of ${task.title}`}
          value={status}
          disabled={pending !== null}
          onChange={(event) => changeStatus(event.target.value as TaskStatus)}
          className="mt-2.5 sm:hidden"
        >
          {options(STATUS_LABELS)}
        </InlineSelect>
      </div>

      <InlineSelect
        label={`Status of ${task.title}`}
        value={status}
        disabled={pending !== null}
        onChange={(event) => changeStatus(event.target.value as TaskStatus)}
        className="hidden sm:block"
      >
        {options(STATUS_LABELS)}
      </InlineSelect>
      <IconButton label={`Delete ${task.title}`} onClick={onDelete} className="hover:text-danger">
        <Trash2 size={18} aria-hidden />
      </IconButton>
    </li>
  );
}
