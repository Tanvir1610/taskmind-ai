import { SendHorizontal, Square } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { TaskHelper } from "@/components/ai/TaskHelper";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, IconButton } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/feedback";
import { useChat } from "@/context/chat";

const SUGGESTIONS = [
  "What should I work on today?",
  "Which tasks are overdue?",
  "Summarize my pending work.",
  "Which tasks should I prioritize, and why?",
];

export default function AssistantPage() {
  const { turns, streaming, error, ask, stop, clear } = useChat();
  const [question, setQuestion] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const lastQuestion = turns.findLast((turn) => turn.role === "user")?.content;

  // Follow the answer as it grows, unless the user has scrolled up to read.
  useEffect(() => {
    const box = log.current;
    if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 160) {
      box.scrollTop = box.scrollHeight;
    }
  }, [turns]);

  const send = (text: string) => {
    if (streaming || text.trim() === "") return;
    setQuestion("");
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
    void ask(text.trim());
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send(question);
  };

  return (
    <>
      <PageHeader
        title="Assistant"
        action={
          turns.length > 0 && (
            <Button size="sm" variant="secondary" onClick={clear}>
              Start over
            </Button>
          )
        }
      >
        Ask about your tasks. It can read them, but not change them.
      </PageHeader>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section
          aria-label="Conversation"
          className="flex h-[calc(100dvh-15rem)] min-h-96 flex-col rounded-xl border border-line bg-surface lg:h-[calc(100dvh-11rem)]"
        >
          <div ref={log} className="flex-1 overflow-y-auto p-5" tabIndex={0} role="log" aria-label="Messages">
            {turns.length === 0 ? (
              <div className="flex h-full flex-col justify-center">
                <h2 className="mb-4 text-xl">Try one of these</h2>
                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {SUGGESTIONS.map((text) => (
                    <li key={text}>
                      <button
                        type="button"
                        onClick={() => send(text)}
                        className="h-full w-full rounded-lg border border-line px-4 py-3 text-left font-medium transition-colors hover:border-brand hover:bg-brand-soft"
                      >
                        {text}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="space-y-5">
                {turns.map((turn, index) => (
                  <li key={index} className={turn.role === "user" ? "flex justify-end" : ""}>
                    <span className="sr-only">
                      {turn.role === "user" ? "You asked: " : "Assistant: "}
                    </span>
                    {turn.role === "user" ? (
                      <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-4 py-2.5 break-words whitespace-pre-wrap text-on-brand">
                        {turn.content}
                      </p>
                    ) : (
                      <p className="max-w-prose leading-relaxed break-words whitespace-pre-wrap">
                        {turn.content || (
                          <span className="animate-pulse text-muted">Reading your tasks</span>
                        )}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {error && (
              <ErrorMessage
                className="mt-5"
                message={error.message}
                onRetry={lastQuestion ? () => send(lastQuestion) : undefined}
              />
            )}
          </div>

          <form onSubmit={submit} className="flex items-end gap-2 border-t border-line p-3">
            <textarea
              aria-label="Your question"
              placeholder="Ask about your tasks"
              rows={1}
              maxLength={1000}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                // Enter sends, Shift+Enter adds a line. isComposing: still picking a character
                // with an input method, as used for Hindi or Japanese.
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  submit(event);
                }
              }}
              className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none rounded-lg border border-control bg-surface px-3 py-2.5 placeholder:text-muted"
            />
            {streaming ? (
              <IconButton label="Stop" onClick={stop} className="size-11 bg-sunken text-ink">
                <Square size={18} aria-hidden />
              </IconButton>
            ) : (
              <IconButton
                type="submit"
                label="Send"
                disabled={question.trim() === ""}
                className="size-11 bg-brand text-on-brand hover:bg-brand hover:text-on-brand hover:brightness-110"
              >
                <SendHorizontal size={18} aria-hidden />
              </IconButton>
            )}
          </form>
        </section>
        <TaskHelper />
      </div>
      <p className="mt-4 text-sm text-muted">
        AI can be wrong. Check anything important. Your question and task details are sent to
        Google Gemini.
      </p>
    </>
  );
}
