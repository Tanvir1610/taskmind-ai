import { useState } from "react";

/** Hand-written samples, labelled as such on the page. No AI call is made here. */
const EXAMPLES = [
  {
    name: "GST return",
    written:
      "GST return!! get november invoices from Priya, match with bank statement, file on the portal. late fee if I miss it",
    given: "Deadline in 2 days. Importance 5 of 5.",
    category: "Finance",
    priority: "High",
    why: "It is due in two days, you rated it critical, and filing late costs money.",
    next: "Ask Priya for the November invoices now, because everything else waits on them.",
    steps: ["Collect November invoices from Priya", "Match them with the bank statement", "File on the portal"],
  },
  {
    name: "Exam revision",
    written:
      "revise DBMS for the sem exam, normalization + transactions are weak. solve 2 past papers at the end",
    given: "Deadline in 9 days. About 6 hours of work.",
    category: "Education",
    priority: "Medium",
    why: "Nine days is enough for six hours of work, if you spread it out rather than leaving it.",
    next: "Spend 45 minutes on normalization today, since you marked it as weak.",
    steps: ["Revise normalization", "Revise transactions", "Solve two past papers"],
  },
  {
    name: "Running shoes",
    written: "need new running shoes, old ones hurt. check the store near office sometime",
    given: "No deadline. No importance set.",
    category: "Personal",
    priority: "Low",
    why: "There is no deadline or importance rating. The discomfort is the only sign of urgency.",
    next: "Add a visit to the store to one day this week.",
    steps: ["Visit the store near the office"],
  },
];

export function ExampleTask() {
  const [selected, setSelected] = useState(0);
  const example = EXAMPLES[selected];
  if (!example) return null;
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_24px_60px_-30px_rgb(11_60_45/0.45)]">
      <div role="group" aria-label="Choose an example" className="flex gap-1 overflow-x-auto border-b border-line p-2">
        {EXAMPLES.map(({ name }, index) => (
          <button
            key={name}
            type="button"
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className={`h-10 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
              index === selected ? "bg-brand-soft text-brand" : "text-muted hover:text-ink"
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="grid md:grid-cols-[2fr_3fr]">
        <div className="border-b border-line bg-sunken p-6 md:border-r md:border-b-0 md:p-8">
          <h2 className="text-base text-muted">You write</h2>
          <p className="mt-3 text-xl leading-snug font-medium text-pretty">{example.written}</p>
          <p className="mt-5 text-sm text-muted">{example.given}</p>
        </div>
        <div className="p-6 md:p-8">
          <h2 className="text-base text-muted">TaskMind suggests</h2>
          <p className="mt-3 font-display text-2xl font-bold tracking-tight">
            {example.priority} priority, {example.category.toLowerCase()}
          </p>
          <p className="mt-2 text-pretty">{example.why}</p>
          <p className="mt-4 rounded-lg bg-brand-soft px-4 py-3 text-pretty">
            <strong className="text-brand">Do this next:</strong> {example.next}
          </p>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-muted">
            {example.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="border-t border-line px-6 py-3 text-sm text-muted md:px-8">
        Sample tasks and results, written by hand to show the format. Your own come from Google
        Gemini.
      </figcaption>
    </figure>
  );
}
