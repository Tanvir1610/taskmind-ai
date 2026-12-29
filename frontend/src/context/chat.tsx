import { createContext, type ReactNode, use, useEffect, useRef, useState } from "react";
import { type ApiError, toApiError } from "@/lib/api";
import type { ChatTurn } from "@/lib/types";
import { aiService } from "@/services/ai";

interface ChatContextValue {
  turns: ChatTurn[];
  streaming: boolean;
  error: ApiError | null;
  ask: (question: string) => Promise<void>;
  stop: () => void;
  clear: () => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);
const MAX_HISTORY = 10; // the backend's limit

/** Sits above the pages, so the conversation survives moving between them. */
export function ChatProvider({ children }: { children: ReactNode }) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const controller = useRef<AbortController>(undefined);

  useEffect(() => () => controller.current?.abort(), []); // logging out stops the stream

  const ask = async (question: string) => {
    if (streaming) return;
    // Asking again after a failure replaces the failed attempt instead of repeating it.
    const last = turns.findLastIndex((turn) => turn.role === "user");
    const earlier = error && turns[last]?.content === question ? turns.slice(0, last) : turns;
    // Leave out questions that never got an answer.
    const history = earlier
      .filter((turn, index) => {
        const answer = turn.role === "user" ? earlier[index + 1] : turn;
        return answer?.role === "assistant" && answer.content !== "";
      })
      .slice(-MAX_HISTORY);
    const current = new AbortController();
    controller.current = current;
    setError(null);
    setStreaming(true);
    setTurns([...earlier, { role: "user", content: question }, { role: "assistant", content: "" }]);

    let answer = "";
    try {
      for await (const piece of aiService.stream(question, history, current.signal)) {
        if (current.signal.aborted) break;
        answer = piece === null ? "" : answer + piece;
        const content = answer;
        setTurns((all) => [...all.slice(0, -1), { role: "assistant", content }]);
      }
    } catch (caught) {
      if (!current.signal.aborted) setError(toApiError(caught));
    }
    if (controller.current !== current) return; // the chat was cleared meanwhile
    // Remove the empty bubble if nothing arrived.
    if (!answer) setTurns((all) => all.slice(0, -1));
    setStreaming(false);
  };

  const clear = () => {
    controller.current?.abort();
    controller.current = undefined;
    setTurns([]);
    setError(null);
    setStreaming(false);
  };

  return (
    <ChatContext
      value={{ turns, streaming, error, ask, clear, stop: () => controller.current?.abort() }}
    >
      {children}
    </ChatContext>
  );
}

export function useChat() {
  const value = use(ChatContext);
  if (!value) throw new Error("useChat must be used inside ChatProvider");
  return value;
}
