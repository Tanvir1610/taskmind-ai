import { CircleCheck, CircleX } from "lucide-react";
import { createContext, type ReactNode, use, useCallback, useRef, useState } from "react";

type Kind = "success" | "error";
type ShowToast = (message: string, kind?: Kind) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string; kind: Kind } | null>(null);
  const timer = useRef<number>(undefined);

  const show = useCallback<ShowToast>((message, kind = "success") => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), message, kind });
    timer.current = setTimeout(() => setToast(null), kind === "error" ? 8000 : 4000);
  }, []);

  const Icon = toast?.kind === "error" ? CircleX : CircleCheck;
  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex justify-center lg:bottom-6"
      >
        {toast && (
          <p
            key={toast.id}
            className="flex items-center gap-2.5 rounded-lg bg-ink px-4 py-3 text-sm font-medium text-canvas shadow-lg"
          >
            <Icon size={18} aria-hidden className="shrink-0" />
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const value = use(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}
