import { Sparkles } from "lucide-react";
import { useState } from "react";
import { SummaryResult } from "@/components/ai/results";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/feedback";
import { useAction } from "@/hooks/useAction";
import type { Summary } from "@/lib/types";
import { aiService } from "@/services/ai";

/** The summary block inside the task and note editors. */
export function SummarySection({
  source,
  initial,
  textChanged,
  onSummarized,
}: {
  source: { task_id: string } | { note_id: string };
  initial: Summary | null;
  /** The summary is made from the saved text, so unsaved edits must be saved first. */
  textChanged: boolean;
  onSummarized: () => void;
}) {
  const [summary, setSummary] = useState(initial);
  const { running, error, run } = useAction();

  const summarize = () =>
    run(async () => {
      setSummary(await aiService.summarize(source));
      onSummarized();
    });

  return (
    <section className="space-y-3 border-t border-line pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3>AI summary</h3>
        <Button
          size="sm"
          variant="secondary"
          onClick={summarize}
          loading={running}
          disabled={textChanged}
        >
          {!running && <Sparkles size={16} aria-hidden />}
          {summary ? "Summarize again" : "Summarize"}
        </Button>
      </div>
      {textChanged && (
        <p className="text-sm text-muted">Save your changes to summarize the new text.</p>
      )}
      {error && <ErrorMessage message={error.message} />}
      {summary && !textChanged && <SummaryResult summary={summary} />}
    </section>
  );
}
