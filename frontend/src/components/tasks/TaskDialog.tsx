import { Sparkles } from "lucide-react";
import { type FormEvent, useState } from "react";
import { CategoryResult, PriorityResult } from "@/components/ai/results";
import { SummarySection } from "@/components/ai/SummarySection";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, Dialog, DialogBody, DialogFooter } from "@/components/ui/Dialog";
import { ErrorMessage } from "@/components/ui/feedback";
import { options, SelectField, TextArea, TextField } from "@/components/ui/fields";
import { useToast } from "@/context/toast";
import { useAction } from "@/hooks/useAction";
import {
  CATEGORY_LABELS,
  fromLocalInput,
  PRIORITY_LABELS,
  STATUS_LABELS,
  toLocalInput,
} from "@/lib/format";
import type { CategorySuggestion, PrioritySuggestion, Task, TaskInput } from "@/lib/types";
import { aiService } from "@/services/ai";
import { taskService, toTaskInput } from "@/services/tasks";

const EMPTY: TaskInput = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  category: "other",
  category_source: "user",
  deadline: null,
  estimated_minutes: null,
  importance: null,
};

const toNumber = (value: string) => (value === "" ? null : Number(value));

/** Creates a task, or edits the one given. */
export function TaskDialog({
  task,
  onClose,
  onChanged,
}: {
  task?: Task;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [initial] = useState(() => (task ? toTaskInput(task) : EMPTY));
  const [form, setForm] = useState(initial);
  const [titleError, setTitleError] = useState<string>();
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [categoryResult, setCategoryResult] = useState<CategorySuggestion | null>(null);
  const [priorityResult, setPriorityResult] = useState<PrioritySuggestion | null>(null);
  const save = useAction();
  const categorize = useAction();
  const prioritize = useAction();
  const showToast = useToast();

  const set = (changes: Partial<TaskInput>) => setForm((current) => ({ ...current, ...changes }));
  const changed = JSON.stringify(form) !== JSON.stringify(initial);
  const textChanged = form.title !== initial.title || form.description !== initial.description;
  const errors = save.error?.fields ?? {};
  const aiError = categorize.error ?? prioritize.error;

  const requireTitle = () => {
    const missing = form.title.trim() === "";
    setTitleError(missing ? "Enter a title." : undefined);
    return !missing;
  };

  // Send what is on screen, saved or not, so suggestions match what the user sees.
  const draft = {
    title: form.title,
    description: form.description,
    deadline: form.deadline,
    estimated_minutes: form.estimated_minutes,
    importance: form.importance,
  };
  const suggestCategory = () =>
    requireTitle() &&
    categorize.run(async () => setCategoryResult(await aiService.categorize({ draft })));
  const suggestPriority = () =>
    requireTitle() &&
    prioritize.run(async () => setPriorityResult(await aiService.prioritize({ draft })));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!requireTitle()) return;
    const saved = await save.run(() =>
      task ? taskService.replace(task.id, form) : taskService.create(form),
    );
    if (!saved) return;
    showToast(task ? "Task saved" : "Task added");
    onChanged();
    onClose();
  };

  const close = () => (changed && !save.running ? setConfirmingDiscard(true) : onClose());

  return (
    <Dialog title={task ? "Edit task" : "New task"} onClose={close} size="lg">
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <DialogBody>
          <div className="space-y-5">
            <TextField
              label="Title"
              value={form.title}
              maxLength={200}
              autoFocus={!task}
              error={titleError ?? errors.title}
              onChange={(event) => {
                set({ title: event.target.value });
                setTitleError(undefined);
              }}
            />
            <TextArea
              label="Description"
              rows={4}
              maxLength={5000}
              value={form.description}
              error={errors.description}
              onChange={(event) => set({ description: event.target.value })}
            />
            <div className="grid gap-5 sm:grid-cols-3">
              <TextField
                label="Deadline"
                type="datetime-local"
                value={toLocalInput(form.deadline)}
                error={errors.deadline}
                onChange={(event) => set({ deadline: fromLocalInput(event.target.value) })}
              />
              <TextField
                label="Estimated minutes"
                type="number"
                min={1}
                max={100000}
                inputMode="numeric"
                value={form.estimated_minutes ?? ""}
                error={errors.estimated_minutes}
                onChange={(event) => set({ estimated_minutes: toNumber(event.target.value) })}
              />
              <SelectField
                label="Importance"
                value={form.importance ?? ""}
                onChange={(event) => set({ importance: toNumber(event.target.value) })}
              >
                <option value="">Not set</option>
                <option value="5">5, critical</option>
                <option value="4">4</option>
                <option value="3">3</option>
                <option value="2">2</option>
                <option value="1">1, minor</option>
              </SelectField>
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              <SelectField
                label="Status"
                value={form.status}
                onChange={(event) => set({ status: event.target.value as TaskInput["status"] })}
              >
                {options(STATUS_LABELS)}
              </SelectField>
              <SelectField
                label="Priority"
                action={
                  <SuggestButton
                    label="Suggest priority with AI"
                    running={prioritize.running}
                    onClick={suggestPriority}
                  />
                }
                value={form.priority}
                onChange={(event) => set({ priority: event.target.value as TaskInput["priority"] })}
              >
                {options(PRIORITY_LABELS)}
              </SelectField>
              <SelectField
                label="Category"
                action={
                  <SuggestButton
                    label="Suggest category with AI"
                    running={categorize.running}
                    onClick={suggestCategory}
                  />
                }
                value={form.category}
                onChange={(event) =>
                  set({
                    category: event.target.value as TaskInput["category"],
                    category_source: "user",
                  })
                }
              >
                {options(CATEGORY_LABELS)}
              </SelectField>
            </div>

            {aiError && <ErrorMessage message={aiError.message} />}
            {priorityResult && (
              <PriorityResult
                result={priorityResult}
                applied={form.priority === priorityResult.priority}
                onApply={() => set({ priority: priorityResult.priority })}
              />
            )}
            {categoryResult && (
              <CategoryResult
                result={categoryResult}
                applied={form.category === categoryResult.category}
                onApply={() => set({ category: categoryResult.category, category_source: "ai" })}
              />
            )}
            {task && (
              <SummarySection
                source={{ task_id: task.id }}
                initial={task.ai_summary}
                textChanged={textChanged}
                onSummarized={onChanged}
              />
            )}
          </div>
        </DialogBody>
        {save.error && (
          <ErrorMessage className="mx-5 mb-4" message={save.error.message} />
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={close} disabled={save.running}>
            Cancel
          </Button>
          <Button type="submit" loading={save.running}>
            {task ? "Save changes" : "Add task"}
          </Button>
        </DialogFooter>
      </form>
      {confirmingDiscard && (
        <ConfirmDialog
          title="Discard changes?"
          message="Your changes to this task have not been saved."
          confirmLabel="Discard changes"
          onConfirm={onClose}
          onClose={() => setConfirmingDiscard(false)}
        />
      )}
    </Dialog>
  );
}

function SuggestButton({
  label,
  running,
  onClick,
}: {
  label: string;
  running: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={running}
      onClick={onClick}
      className="-my-1 inline-flex items-center gap-1 rounded px-1.5 py-1 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-60"
    >
      <Sparkles size={14} aria-hidden className={running ? "animate-pulse" : ""} />
      {running ? "Thinking" : "Suggest"}
    </button>
  );
}
