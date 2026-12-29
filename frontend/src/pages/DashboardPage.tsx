import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { TodayPlan } from "@/components/dashboard/TodayPlan";
import { WeekChart } from "@/components/dashboard/WeekChart";
import { PageHeader, Panel } from "@/components/layout/PageHeader";
import { TaskDialog } from "@/components/tasks/TaskDialog";
import { TaskList } from "@/components/tasks/TaskList";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorMessage, Loading } from "@/components/ui/feedback";
import { useUser } from "@/context/auth";
import { useResource } from "@/hooks/useResource";
import { CATEGORY_LABELS, keysOf, plural } from "@/lib/format";
import type { Overview } from "@/lib/types";
import { analyticsService } from "@/services/analytics";
import { taskService } from "@/services/tasks";

const RECENT = new URLSearchParams({ sort: "updated_at", page_size: "5" });

function headline({ total_tasks, overdue_tasks, due_today_tasks, pending_tasks }: Overview) {
  if (total_tasks === 0) return "Add your first task to get started.";
  if (pending_tasks === 0) return "Everything is done.";
  const parts = [
    due_today_tasks > 0 && `${plural(due_today_tasks, "task")} due today`,
    overdue_tasks > 0 && `${overdue_tasks} overdue`,
  ].filter(Boolean);
  return parts.length ? `You have ${parts.join(" and ")}.` : "Nothing is due today.";
}

export default function DashboardPage() {
  const user = useUser();
  const [adding, setAdding] = useState(false);
  const { data, error, reload } = useResource("dashboard", async (signal) => {
    const [overview, recent] = await Promise.all([
      analyticsService.overview(signal),
      taskService.list(RECENT, signal),
    ]);
    return { overview, recent: recent.items };
  });

  if (!data) return error ? <ErrorMessage message={error.message} onRetry={reload} /> : <Loading />;
  const { overview, recent } = data;

  return (
    <>
      <PageHeader
        title="Dashboard"
        heading={`Welcome, ${user.name.split(" ")[0]}`}
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden />
            Add task
          </Button>
        }
      >
        {headline(overview)}
      </PageHeader>
      {error && <ErrorMessage className="mb-5" message={error.message} onRetry={reload} />}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <Panel className="overflow-hidden">
            <dl className="grid grid-cols-2 sm:grid-cols-4 sm:divide-x sm:divide-line">
              <Stat label="Total" value={overview.total_tasks} to="/app/tasks" />
              <Stat
                label="Completed"
                value={overview.completed_tasks}
                to="/app/tasks?status=completed"
              />
              <Stat label="Pending" value={overview.pending_tasks} to="/app/tasks?sort=deadline&order=asc" />
              <Stat
                label="Overdue"
                value={overview.overdue_tasks}
                to="/app/tasks?overdue=true"
                attention={overview.overdue_tasks > 0}
              />
            </dl>
          </Panel>

          <Panel className="p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg">Last 7 days</h2>
              <p className="text-sm text-muted">
                {overview.completion_rate}% of all your tasks are completed
              </p>
            </div>
            <WeekChart days={overview.last_7_days} />
          </Panel>

          <Panel>
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-2">
              <h2 className="text-lg">Recent tasks</h2>
              <Link
                to="/app/tasks"
                className="rounded text-sm font-semibold text-brand underline underline-offset-4"
              >
                View all tasks
              </Link>
            </div>
            {recent.length > 0 ? (
              <TaskList tasks={recent} onChanged={reload} />
            ) : (
              <EmptyState
                title="No tasks yet"
                action={<Button onClick={() => setAdding(true)}>Add your first task</Button>}
              >
                Write down one thing you need to do. A title is enough.
              </EmptyState>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          <TodayPlan pendingTasks={overview.pending_tasks} />
          <Panel className="p-5">
            <h2 className="mb-4 text-lg">Tasks by category</h2>
            <CategoryBars counts={overview.tasks_by_category} />
          </Panel>
        </div>
      </div>

      {adding && <TaskDialog onClose={() => setAdding(false)} onChanged={reload} />}
    </>
  );
}

function Stat({
  label,
  value,
  to,
  attention = false,
}: {
  label: string;
  value: number;
  to: string;
  attention?: boolean;
}) {
  return (
    <div className="relative px-5 py-4 transition-colors hover:bg-sunken">
      <dt className="text-sm text-muted">
        <Link to={to} className="after:absolute after:inset-0">
          {label}
        </Link>
      </dt>
      <dd
        className={`font-display text-3xl font-bold ${attention ? "text-attention" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}

function CategoryBars({ counts }: { counts: Overview["tasks_by_category"] }) {
  const used = keysOf(CATEGORY_LABELS)
    .filter((category) => counts[category] > 0)
    .sort((a, b) => counts[b] - counts[a]);
  if (used.length === 0) return <p className="text-sm text-muted">No tasks to show yet.</p>;
  const largest = Math.max(...used.map((category) => counts[category]));
  return (
    <ul className="space-y-3">
      {used.map((category) => (
        <li key={category}>
          <Link to={`/app/tasks?category=${category}`} className="group block rounded text-sm">
            <span className="flex justify-between">
              <span className="group-hover:underline">{CATEGORY_LABELS[category]}</span>
              <span className="font-semibold">{counts[category]}</span>
            </span>
            <span aria-hidden className="mt-1 block h-2 rounded-r bg-sunken">
              <span
                className="block h-full rounded-r bg-chart-completed"
                style={{ width: `${(counts[category] / largest) * 100}%` }}
              />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
