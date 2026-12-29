import { Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { PageHeader, Panel } from "@/components/layout/PageHeader";
import { NoteDialog } from "@/components/notes/NoteDialog";
import { Button, IconButton } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState, ErrorMessage, Loading } from "@/components/ui/feedback";
import { Pagination } from "@/components/ui/Pagination";
import { SearchBox } from "@/components/ui/SearchBox";
import { useToast } from "@/context/toast";
import { useResource } from "@/hooks/useResource";
import { formatDate } from "@/lib/format";
import type { Note } from "@/lib/types";
import { noteService } from "@/services/notes";

const PAGE_SIZE = 12;

export default function NotesPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const showToast = useToast();

  const query = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
  if (search) query.set("search", search);
  const { data, error, loading, reload } = useResource(query.toString(), (signal) =>
    noteService.list(query, signal),
  );

  return (
    <>
      <PageHeader
        title="Notes"
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden />
            Add note
          </Button>
        }
      />
      <div className="mb-5 flex max-w-md">
        <SearchBox
          label="Search notes"
          initial=""
          onSearch={(text) => {
            setSearch(text.trim());
            setPage(1);
          }}
        />
      </div>

      {error && <ErrorMessage className="mb-4" message={error.message} onRetry={reload} />}
      {!data && !error && <Loading />}
      {data && data.items.length === 0 && (
        <Panel>
          {search ? (
            <EmptyState title="No notes match">Try a different search.</EmptyState>
          ) : (
            <EmptyState
              title="No notes yet"
              action={<Button onClick={() => setAdding(true)}>Add your first note</Button>}
            >
              Keep meeting notes, ideas or lecture points here, and let AI summarize the long ones.
            </EmptyState>
          )}
        </Panel>
      )}
      {data && data.items.length > 0 && (
        <ul
          className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${
            loading ? "opacity-70 transition-opacity delay-200" : ""
          }`}
        >
          {data.items.map((note) => (
            <li
              key={note.id}
              className="relative flex min-h-44 flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-control"
            >
              <h2 className="text-lg break-words">
                <button
                  type="button"
                  onClick={() => setEditing(note)}
                  className="line-clamp-2 text-left after:absolute after:inset-0 after:rounded-xl"
                >
                  {note.title}
                </button>
              </h2>
              <p className="mt-2 line-clamp-4 text-[0.9375rem] break-words whitespace-pre-line text-muted">
                {note.content || "Empty note"}
              </p>
              <div className="mt-auto flex items-center gap-3 pt-3 text-sm text-muted">
                <span>{formatDate(note.updated_at)}</span>
                {note.ai_summary && (
                  <span className="inline-flex items-center gap-1 text-brand">
                    <Sparkles size={14} aria-hidden />
                    Summarized
                  </span>
                )}
                <IconButton
                  label={`Delete ${note.title}`}
                  onClick={() => setDeleting(note)}
                  className="relative z-10 -mr-2 -mb-2 ml-auto hover:text-danger"
                >
                  <Trash2 size={18} aria-hidden />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && (
        <div className="mt-6">
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onChange={setPage} />
        </div>
      )}

      {adding && <NoteDialog onClose={() => setAdding(false)} onChanged={reload} />}
      {editing && (
        <NoteDialog
          key={editing.id}
          note={editing}
          onClose={() => setEditing(null)}
          onChanged={reload}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete note?"
          message={`"${deleting.title}" will be deleted permanently.`}
          confirmLabel="Delete note"
          onConfirm={async () => {
            await noteService.remove(deleting.id);
            showToast("Note deleted");
            // The last note on a page: go back one, which also reloads.
            if (data?.items.length === 1 && page > 1) setPage(page - 1);
            else reload();
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
