/** The only file that calls fetch. Everything else goes through the services folder. */

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

// Render's free tier needs about a minute to wake, so wait longer than that.
const TIMEOUT_MS = 90_000;

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    /** HTTP status, or 0 when no response arrived. */
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldError[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** The server's messages by field name, for showing next to form inputs. */
  get fields(): Record<string, string> {
    return Object.fromEntries(
      this.details.map(({ field, message }) => [field, message.replace(/^Value error, /, "")]),
    );
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  console.error(error);
  return new ApiError(0, "unknown", "Something unexpected went wrong. Please try again.");
}

// --- Login token -------------------------------------------------------------------

let token: string | null = null;
let onSessionLost: (message: string) => void = () => {};

export function setToken(value: string | null) {
  token = value;
}

/** Called when the server no longer accepts our token, so the app can show the login page. */
export function setSessionLostHandler(handler: (message: string) => void) {
  onSessionLost = handler;
}

// --- Requests ----------------------------------------------------------------------

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

/** Reads our backend's {"error": {...}} format, or falls back if a proxy sent something else. */
async function readError(response: Response): Promise<ApiError> {
  try {
    const { error } = (await response.json()) as {
      error: { code: string; message: string; details?: FieldError[] };
    };
    return new ApiError(response.status, error.code, error.message, error.details);
  } catch {
    return new ApiError(
      response.status,
      "unexpected_response",
      "The server sent an unexpected reply. Please try again.",
    );
  }
}

async function send(path: string, options: RequestOptions, timeout: AbortSignal) {
  const { method = "GET", body, signal } = options;
  const sentToken = token;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response.ok) return response;

  const error = await readError(response);
  // Ignore a late answer to a token we have already replaced.
  if (response.status === 401 && sentToken && sentToken === token) onSessionLost(error.message);
  throw error;
}

/** Turns fetch's own failures into an ApiError with a message people can act on. */
function translate(error: unknown, timeout: AbortSignal, signal?: AbortSignal): unknown {
  // Cancelled on purpose (left the page, pressed Stop): callers ignore this one.
  if (error instanceof ApiError || signal?.aborted) return error;
  if (timeout.aborted) {
    return new ApiError(0, "timeout", "The server took too long to respond. Please try again.");
  }
  return new ApiError(0, "network_error", "Could not reach the server. Check your connection.");
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  try {
    const response = await send(path, options, timeout);
    return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
  } catch (error) {
    throw translate(error, timeout, options.signal);
  }
}

/**
 * Reads Server-Sent Events. The browser's EventSource can only send GET requests without
 * headers, and we need a POST with a login token, so we parse the stream ourselves.
 * Yields null when the AI starts its answer again and earlier pieces must be discarded.
 */
export async function* streamText(
  path: string,
  body: unknown,
  signal: AbortSignal,
): AsyncGenerator<string | null> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS * 2);
  try {
    const response = await send(path, { method: "POST", body, signal }, timeout);
    if (!response.body) throw new Error("The response has no body");
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      // One network chunk can hold half an event or several, so split on blank lines.
      buffer += value;
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        const event = /^event: (.*)$/m.exec(block)?.[1];
        const data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? "{}") as {
          text?: string;
          code?: string;
          message?: string;
        };
        if (event === "delta") yield data.text ?? "";
        if (event === "restart") yield null;
        if (event === "done") return;
        if (event === "error") {
          throw new ApiError(502, data.code ?? "unknown", data.message ?? "The answer failed.");
        }
      }
    }
    throw new ApiError(0, "interrupted", "The answer was cut off. Please try again.");
  } catch (error) {
    throw translate(error, timeout, signal);
  }
}
