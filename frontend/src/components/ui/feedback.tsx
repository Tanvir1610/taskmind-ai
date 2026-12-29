import { CircleAlert, LoaderCircle } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

export function ErrorMessage({
  message,
  onRetry,
  className = "",
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger ${className}`}
    >
      <CircleAlert size={18} aria-hidden className="shrink-0" />
      <p className="min-w-0 flex-1 basis-48 font-medium">{message}</p>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Free hosting sleeps when idle. Say so after a few seconds instead of just spinning. */
export function SlowServerHint({ className = "" }: { className?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p role="status" className={`text-sm text-muted ${className}`}>
      {slow && "The server is waking up. This can take about a minute."}
    </p>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
      <LoaderCircle size={24} className="animate-spin text-muted" aria-hidden />
      <p className="sr-only">{label}</p>
      <SlowServerHint />
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <h3 className="text-lg">{title}</h3>
      <p className="mt-1.5 mb-5 max-w-sm text-muted">{children}</p>
      {action}
    </div>
  );
}
