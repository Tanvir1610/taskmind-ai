import type { ReactNode } from "react";
import { usePageTitle } from "@/hooks/usePageTitle";

export function PageHeader({
  title,
  heading = title,
  children,
  action,
}: {
  title: string;
  heading?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  usePageTitle(title);
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl break-words sm:text-3xl">{heading}</h1>
        {children && <p className="mt-1.5 text-muted">{children}</p>}
      </div>
      {action}
    </header>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-surface ${className}`}>{children}</section>
  );
}
