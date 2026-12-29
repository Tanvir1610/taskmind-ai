import { Plus } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { PageHeader, Panel } from "@/components/layout/PageHeader";
import { TaskDialog } from "@/components/tasks/TaskDialog";
import { TaskList } from "@/components/tasks/TaskList";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorMessage, Loading } from "@/components/ui/feedback";
import { InlineSelect, options } from "@/components/ui/fields";
import { Pagination } from "@/components/ui/Pagination";
import { SearchBox } from "@/components/ui/SearchBox";
import { useResource } from "@/hooks/useResource";
import { CATEGORY_LABELS, plural, PRIORITY_LABELS, STATUS_LABELS } from "@/lib/format";
import { taskService } from "@/services/tasks";

const PAGE_SIZE = 20;
const FILTERS = ["search", "status", "priority", "category", "overdue"];

const SORTS = {
  "created_at desc": "Newest first",
  "created_at asc": "Oldest first",
  "deadline asc": "Deadline",
  "priority desc": "Priority",
  "updated_at desc": "Recently changed",
  "title asc": "Title, A to Z",
};

export default function TasksPage() {
  // Filters live in the address, so Back works and the dashboard can link to a filter.
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const [timesCleared, setTimesCleared] = useState(0);
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const query = new URLSearchParams({ page_size: String(PAGE_SIZE), page: String(page) });
  for (const name of [...FILTERS, "sort", "order"]) {
    const value = params.get(name);
    if (value) query.set(name, value);
  }
  const { data, error, loading, reload } = useResource(query.toString(), (signal) =>
    taskService.list(query, signal),
  );

  const update = (changes: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (!("page" in changes)) next.delete("page"); // a new filter starts at page 1
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      { replace: !("page" in changes) },
    );

  const clearFilters = () => {
    setTimesCleared((n) => n + 1); // gives us a new, empty search box
    update(Object.fromEntries(FILTERS.map((name) => [name, ""])));
  };

  const filtered = FILTERS.some((name) => params.get(name));
  const sort = `${params.get("sort") ?? "created_at"} ${params.get("order") ?? "desc"}`;
  // After deleting the last task on the last page, step back to a page that exists.
  const pagePastEnd = data && !loading && data.items.length === 0 && data.total > 0;

  return (
    <>
      <PageHeader
        title="Tasks"
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden />
            Add task
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2.5">
        <SearchBox
          key={timesCleared}
          label="Search tasks"
          initial={timesCleared === 0 ? (params.get("search") ?? "") : ""}
          onSearch={(search) => update({ search: search.trim() })}
        />
        <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap">
          <InlineSelect
            label="Filter by status"
            value={params.get("status") ?? ""}
            onChange={(event) => update({ status: event.target.value })}
          >
            <option value="">Any status</option>
            {options(STATUS_LABELS)}
          </InlineSelect>
          <InlineSelect
            label="Filter by priority"
            value={params.get("priority") ?? ""}
            onChange={(event) => update({ priority: event.target.value })}
          >
            <option value="">Any priority</option>
            {options(PRIORITY_LABELS)}
          </InlineSelect>
          <InlineSelect
            label="Filter by category"
            value={params.get("category") ?? ""}
            onChange={(event) => update({ category: event.target.value })}
          >
            <option value="">Any category</option>
            {options(CATEGORY_LABELS)}
          </InlineSelect>
          <InlineSelect
            label="Filter by deadline"
            value={params.get("overdue") ?? ""}
            onChange={(event) => update({ overdue: event.target.value })}
          >
            <option value="">Any deadline</option>
            <option value="true">Overdue</option>
            <option value="false">Not overdue</option>
          </InlineSelect>
          <InlineSelect
            label="Sort tasks"
            className="col-span-2"
            value={sort}
            onChange={(event) => {
              const [by = "", order = ""] = event.target.value.split(" ");
              update({ sort: by, order });
            }}
          >
            {options(SORTS)}
          </InlineSelect>
        </div>
      </div>

      {error && <ErrorMessage className="mb-4" message={error.message} onRetry={reload} />}
      {data && (filtered || data.total > 0) && (
        <div className="mb-3 flex min-h-9 items-center gap-3 text-sm text-muted">
          <p role="status">{plural(data.total, "task")}</p>
          {filtered && (
            <Button size="sm" variant="ghost" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      )}

      {!data && !error && <Loading />}
      {data && (
        <Panel className={loading ? "opacity-70 transition-opacity delay-200" : ""}>
          {data.items.length > 0 && <TaskList tasks={data.items} onChanged={reload} />}
          {pagePastEnd && (
            <EmptyState
              title="This page is empty"
              action={
                <Button onClick={() => update({ page: String(Math.ceil(data.total / PAGE_SIZE)) })}>
                  Go to the last page
                </Button>
              }
            >
              Your other tasks are on earlier pages.
            </EmptyState>
          )}
          {data.total === 0 &&
            (filtered ? (
              <EmptyState
                title="No tasks match"
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              >
                Try a different search, or remove a filter.
              </EmptyState>
            ) : (
              <EmptyState
                title="No tasks yet"
                action={<Button onClick={() => setAdding(true)}>Add your first task</Button>}
              >
                Write down one thing you need to do. A title is enough.
              </EmptyState>
            ))}
        </Panel>
      )}
      {data && (
        <div className="mt-5">
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            onChange={(next) => update({ page: String(next) })}
          />
        </div>
      )}

      {adding && <TaskDialog onClose={() => setAdding(false)} onChanged={reload} />}
    </>
  );
}
