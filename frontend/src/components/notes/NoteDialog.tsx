import { type FormEvent, useState } from "react";
import { SummarySection } from "@/components/ai/SummarySection";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, Dialog, DialogBody, DialogFooter } from "@/components/ui/Dialog";
import { ErrorMessage } from "@/components/ui/feedback";
import { TextArea, TextField } from "@/components/ui/fields";
import { useToast } from "@/context/toast";
import { useAction } from "@/hooks/useAction";
import type { Note } from "@/lib/types";
import { noteService } from "@/services/notes";

export function NoteDialog({
  note,
  onClose,
  onChanged,
}: {
  note?: Note;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [titleError, setTitleError] = useState<string>();
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const save = useAction();
  const showToast = useToast();

  const changed = title !== (note?.title ?? "") || content !== (note?.content ?? "");
  const errors = save.error?.fields ?? {};

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (title.trim() === "") return setTitleError("Enter a title.");
    const data = { title, content };
    const saved = await save.run(() =>
      note ? noteService.replace(note.id, data) : noteService.create(data),
    );
    if (!saved) return;
    showToast(note ? "Note saved" : "Note added");
    onChanged();
    onClose();
  };

  const close = () => (changed && !save.running ? setConfirmingDiscard(true) : onClose());

  return (
    <Dialog title={note ? "Edit note" : "New note"} onClose={close} size="lg">
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <DialogBody>
          <div className="space-y-5">
            <TextField
              label="Title"
              value={title}
              maxLength={200}
              autoFocus={!note}
              error={titleError ?? errors.title}
              onChange={(event) => {
                setTitle(event.target.value);
                setTitleError(undefined);
              }}
            />
            <TextArea
              label="Note"
              rows={10}
              maxLength={20000}
              value={content}
              error={errors.content}
              onChange={(event) => setContent(event.target.value)}
            />
            {note && (
              <SummarySection
                source={{ note_id: note.id }}
                initial={note.ai_summary}
                textChanged={changed}
                onSummarized={onChanged}
              />
            )}
          </div>
        </DialogBody>
        {save.error && <ErrorMessage className="mx-5 mb-4" message={save.error.message} />}
        <DialogFooter>
          <Button variant="secondary" onClick={close} disabled={save.running}>
            Cancel
          </Button>
          <Button type="submit" loading={save.running}>
            {note ? "Save changes" : "Add note"}
          </Button>
        </DialogFooter>
      </form>
      {confirmingDiscard && (
        <ConfirmDialog
          title="Discard changes?"
          message="Your changes to this note have not been saved."
          confirmLabel="Discard changes"
          onConfirm={onClose}
          onClose={() => setConfirmingDiscard(false)}
        />
      )}
    </Dialog>
  );
}
