import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { CATEGORY_LABELS, PRIORITY_LABELS } from "@/lib/format";
import type { CategorySuggestion, PrioritySuggestion, Summary } from "@/lib/types";

function ResultBox({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="space-y-3 rounded-lg bg-brand-soft p-4 text-sm leading-relaxed">
      {children}
    </div>
  );
}

function ApplyRow({ applied, label, onApply }: { applied: boolean; label: string; onApply: () => void }) {
  return applied ? (
    <p className="font-semibold text-brand">Applied</p>
  ) : (
    <Button size="sm" onClick={onApply}>
      {label}
    </Button>
  );
}

export function CategoryResult({
  result,
  applied,
  onApply,
}: {
  result: CategorySuggestion;
  applied: boolean;
  onApply: () => void;
}) {
  const name = CATEGORY_LABELS[result.category];
  return (
    <ResultBox>
      <p>
        <strong>Suggested category: {name}.</strong> {result.reason}
      </p>
      <ApplyRow applied={applied} label={`Use ${name}`} onApply={onApply} />
    </ResultBox>
  );
}

export function PriorityResult({
  result,
  applied,
  onApply,
}: {
  result: PrioritySuggestion;
  applied: boolean;
  onApply: () => void;
}) {
  const name = PRIORITY_LABELS[result.priority];
  return (
    <ResultBox>
      <p>
        <strong>Suggested priority: {name}.</strong> {result.explanation}
      </p>
      <p>
        <strong>Next step:</strong> {result.next_action}
      </p>
      {result.missing_information.length > 0 && (
        <p className="text-muted">
          You haven't given: {result.missing_information.join(", ")}. Adding this may change the
          suggestion.
        </p>
      )}
      <ApplyRow applied={applied} label={`Set to ${name}`} onApply={onApply} />
    </ResultBox>
  );
}

export function SummaryResult({ summary }: { summary: Summary }) {
  return (
    <ResultBox>
      <p>{summary.summary}</p>
      {summary.objective && (
        <p>
          <strong>Objective:</strong> {summary.objective}
        </p>
      )}
      {summary.action_items.length > 0 && (
        <div>
          <strong>Action items</strong>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {summary.action_items.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </ResultBox>
  );
}
