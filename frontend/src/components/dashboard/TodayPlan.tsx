import { RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/feedback";
import { useUser } from "@/context/auth";
import { useAction } from "@/hooks/useAction";
import { PLAN_KEY, storage } from "@/lib/storage";
import type { AssistantAnswer } from "@/lib/types";
import { aiService } from "@/services/ai";

const QUESTION =
  "What should I work on today? Pick up to three tasks and give the reason for each. " +
  "Mention anything overdue.";

interface SavedPlan extends AssistantAnswer {
  userId: string;
  madeAt: number;
}

function loadPlan(userId: string): SavedPlan | null {
  try {
    const plan = JSON.parse(storage.get(PLAN_KEY) ?? "null") as SavedPlan | null;
    const isToday = plan && new Date(plan.madeAt).toDateString() === new Date().toDateString();
    return isToday && plan.userId === userId ? plan : null;
  } catch {
    return null;
  }
}

/** Runs only when asked, and is kept for the day, because each run uses AI quota. */
export function TodayPlan({ pendingTasks }: { pendingTasks: number }) {
  const user = useUser();
  const [plan, setPlan] = useState(() => loadPlan(user.id));
  const { running, error, run } = useAction();

  const makePlan = () =>
    run(async () => {
      const answer = await aiService.ask(QUESTION);
      const saved = { ...answer, userId: user.id, madeAt: Date.now() };
      storage.set(PLAN_KEY, JSON.stringify(saved));
      setPlan(saved);
    });

  return (
    <section className="rounded-xl bg-brand-soft p-5">
      <h2 className="flex items-center gap-2 text-lg">
        <Sparkles size={18} aria-hidden className="text-brand" />
        AI insights for today
      </h2>
      {error && <ErrorMessage className="mt-4" message={error.message} />}
      {plan ? (
        <>
          <p className="mt-3 text-[0.9375rem] leading-relaxed break-words whitespace-pre-line">
            {plan.answer}
          </p>
          {plan.tasks.length > 0 && (
            <ul className="mt-4 space-y-1.5">
              {plan.tasks.map((task) => (
                <li key={task.id}>
                  <Link
                    to={`/app/tasks?${new URLSearchParams({ search: task.title })}`}
                    className="font-semibold break-words text-brand underline underline-offset-4"
                  >
                    {task.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">
              Made at{" "}
              {new Date(plan.madeAt).toLocaleTimeString(undefined, {
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
            <Button size="sm" variant="ghost" onClick={makePlan} loading={running}>
              {!running && <RefreshCw size={15} aria-hidden />}
              Update
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 mb-4 text-[0.9375rem] text-pretty">
            {pendingTasks > 0
              ? "Get up to three tasks to focus on, with the reason for each."
              : "Add a task first. Then AI can suggest what to focus on."}
          </p>
          <Button onClick={makePlan} loading={running} disabled={pendingTasks === 0}>
            {running ? "Reading your tasks" : "Plan my day"}
          </Button>
        </>
      )}
    </section>
  );
}
