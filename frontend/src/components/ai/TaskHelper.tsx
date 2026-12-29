import { useState } from "react";
import { CategoryResult, PriorityResult, SummaryResult } from "@/components/ai/results";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/feedback";
import { SelectField } from "@/components/ui/fields";
import { useToast } from "@/context/toast";
import { useAction } from "@/hooks/useAction";
import { useResource } from "@/hooks/useResource";
import type {
  CategorySuggestion,
  PrioritySuggestion,
  Summary,
  Task,
  TaskInput,
} from "@/lib/types";
import { aiService } from "@/services/ai";
import { taskService, toTaskInput } from "@/services/tasks";

const TASKS = new URLSearchParams({ sort: "updated_at", page_size: "100" });

type Result =
  | { kind: "summary"; value: Summary }
  | { kind: "category"; value: CategorySuggestion }
  | { kind: "priority"; value: PrioritySuggestion };

/** Runs one AI feature on one saved task, from the assistant page. */
export function TaskHelper() {
  const { data, error: loadError, reload } = useResource("helper-tasks", (signal) =>
    taskService.list(TASKS, signal),
  );
  const [taskId, setTaskId] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [asking, setAsking] = useState<Result["kind"] | null>(null);
  const ask = useAction();
  const apply = useAction();
  const showToast = useToast();
  const task = data?.items.find((item) => item.id === taskId);

  const run = async (kind: Result["kind"], request: () => Promise<Result>) => {
    setAsking(kind);
    setResult(null);
    await ask.run(async () => setResult(await request()));
    setAsking(null);
  };

  const save = (current: Task, changes: Partial<TaskInput>) =>
    apply.run(async () => {
      await taskService.replace(current.id, { ...toTaskInput(current), ...changes });
      showToast("Task saved");
      reload();
    });

  const error = loadError ?? ask.error ?? apply.error;
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-lg">Get help with one task</h2>
      <div className="mt-4 space-y-4">
        <SelectField
          label="Task"
          value={taskId}
          disabled={!data || data.items.length === 0 || ask.running}
          hint={data?.items.length === 0 ? "Add a task first." : undefined}
          onChange={(event) => {
            setTaskId(event.target.value);
            setResult(null);
          }}
        >
          <option value="">Choose a task</option>
          {data?.items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </SelectField>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!task || ask.running}
            loading={asking === "summary"}
            onClick={() =>
              run("summary", async () => ({
                kind: "summary",
                value: await aiService.summarize({ task_id: taskId }),
              }))
            }
          >
            Summarize
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!task || ask.running}
            loading={asking === "category"}
            onClick={() =>
              run("category", async () => ({
                kind: "category",
                value: await aiService.categorize({ task_id: taskId }),
              }))
            }
          >
            Categorize
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!task || ask.running}
            loading={asking === "priority"}
            onClick={() =>
              run("priority", async () => ({
                kind: "priority",
                value: await aiService.prioritize({ task_id: taskId }),
              }))
            }
          >
            Suggest priority
          </Button>
        </div>
        {error && <ErrorMessage message={error.message} />}
        {task && result?.kind === "summary" && <SummaryResult summary={result.value} />}
        {task && result?.kind === "category" && (
          <CategoryResult
            result={result.value}
            applied={task.category === result.value.category}
            onApply={() =>
              save(task, { category: result.value.category, category_source: "ai" })
            }
          />
        )}
        {task && result?.kind === "priority" && (
          <PriorityResult
            result={result.value}
            applied={task.priority === result.value.priority}
            onApply={() => save(task, { priority: result.value.priority })}
          />
        )}
      </div>
    </section>
  );
}
