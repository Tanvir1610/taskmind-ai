import { X } from "lucide-react";
import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/feedback";
import { useAction } from "@/hooks/useAction";

/**
 * Uses the browser's own <dialog>, which keeps keyboard focus inside, closes on Escape and
 * returns focus afterwards. Mount it to open, unmount it to close.
 */
export function Dialog({
  title,
  onClose,
  children,
  size = "md",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const width = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl" }[size];
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault(); // let the owner decide, e.g. ask about unsaved changes
        onClose();
      }}
      onClose={() => {
        // Chrome closes on a second Escape regardless; keep React in step with it.
        if (!ref.current?.open) onClose();
      }}
      className={`mx-auto mt-auto mb-0 max-h-[94dvh] w-full max-w-full flex-col overflow-hidden rounded-t-2xl bg-surface text-ink shadow-2xl backdrop:bg-black/50 open:flex sm:my-auto sm:max-h-[90dvh] sm:rounded-2xl ${width}`}
    >
      <header className="flex items-center justify-between gap-4 border-b border-line py-3 pr-3 pl-5">
        <h2 id={titleId} className="text-lg">
          {title}
        </h2>
        <IconButton label="Close" onClick={onClose}>
          <X size={20} aria-hidden />
        </IconButton>
      </header>
      {children}
    </dialog>
  );
}

export const DialogBody = ({ children }: { children: ReactNode }) => (
  <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
);

export const DialogFooter = ({ children }: { children: ReactNode }) => (
  <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-3.5">
    {children}
  </footer>
);

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  /** May be async. The dialog closes when it succeeds and shows why if it fails. */
  onConfirm: () => unknown;
  onClose: () => void;
}) {
  const { running, error, run } = useAction();
  const confirm = async () => {
    if (await run(async () => onConfirm())) onClose();
  };
  return (
    <Dialog title={title} onClose={onClose} size="sm">
      <DialogBody>
        <p className="break-words">{message}</p>
        {error && <ErrorMessage className="mt-4" message={error.message} />}
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose} disabled={running}>
          Cancel
        </Button>
        <Button variant="danger" onClick={confirm} loading={running}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
