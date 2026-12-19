// All LLM calls go through here. OpenRouter, OpenAI-compatible, plain fetch.
// Never log the API key or request headers.

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 20_000;

type Message = { role: "system" | "user" | "assistant"; content: string };

export class LLMError extends Error {
  status?: number;
  formatUnsupported: boolean;
  constructor(message: string, status?: number, formatUnsupported = false) {
    super(message);
    this.name = "LLMError";
    this.status = status;
    this.formatUnsupported = formatUnsupported;
  }
}

// Remember per process if the model rejected response_format, to skip the failed attempt next time.
let jsonModeSupported = true;

function errorFor(status: number, detail: string): LLMError {
  if (status === 401) return new LLMError("OpenRouter rejected the API key (401). Check OPENROUTER_API_KEY.", 401);
  if (status === 402) return new LLMError("OpenRouter account has no credits left (402).", 402);
  if (status === 429) return new LLMError("OpenRouter rate limit hit (429). Wait a moment and retry.", 429);
  const unsupported = [400, 404, 422].includes(status) && /response_format|json/i.test(detail);
  return new LLMError(`OpenRouter error ${status}: ${detail || "unknown error"}`, status, unsupported);
}

async function complete(messages: Message[], jsonMode: boolean): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_MODEL;
  if (!key) throw new LLMError("OPENROUTER_API_KEY is not set.");
  if (!model) throw new LLMError("OPENROUTER_MODEL is not set.");

  const body: Record<string, unknown> = { model, messages, temperature: 0 };
  if (jsonMode) body.response_format = { type: "json_object" };

  const referer =
    process.env.APP_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let status: number;
  let text: string;
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": referer,
        "X-Title": "Action-Item Chaser",
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    status = res.status;
    text = await res.text();
  } catch (e) {
    if (ctrl.signal.aborted) throw new LLMError(`OpenRouter request timed out after ${TIMEOUT_MS / 1000}s.`);
    throw new LLMError(`Network error calling OpenRouter: ${(e as Error).message}`);
  } finally {
    clearTimeout(timer);
  }

  let data: { error?: { message?: string; code?: number }; choices?: { message?: { content?: unknown } }[] } = {};
  try {
    data = JSON.parse(text);
  } catch {
    // non-JSON body; handled below
  }
  // OpenRouter can return 200 with an error object (e.g. upstream provider failure).
  if (status < 200 || status >= 300 || data.error) {
    const code = status >= 200 && status < 300 && typeof data.error?.code === "number" ? data.error.code : status;
    throw errorFor(code, data.error?.message ?? text.slice(0, 300));
  }
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new LLMError("OpenRouter returned an empty response.");
  return content;
}

/** Removes ```json fences and any prose around the outermost JSON object/array. */
export function stripFences(raw: string): string {
  let s = raw.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fence) s = fence[1].trim();
  if (!/^[[{]/.test(s)) {
    const start = s.search(/[[{]/);
    const end = Math.max(s.lastIndexOf("}"), s.lastIndexOf("]"));
    if (start !== -1 && end > start) s = s.slice(start, end + 1);
  }
  return s;
}

async function completeJSON(messages: Message[]): Promise<string> {
  if (jsonModeSupported) {
    try {
      return await complete(messages, true);
    } catch (e) {
      if (!(e instanceof LLMError && e.formatUnsupported)) throw e;
      jsonModeSupported = false;
    }
  }
  return complete(messages, false);
}

export async function chatJSON<T>(system: string, user: string): Promise<T> {
  const messages: Message[] = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  const first = await completeJSON(messages);
  try {
    return JSON.parse(stripFences(first)) as T;
  } catch {
    const retry = await completeJSON([
      ...messages,
      { role: "assistant", content: first },
      { role: "user", content: "That was not valid JSON. Return ONLY valid JSON: no prose, no code fences." },
    ]);
    try {
      return JSON.parse(stripFences(retry)) as T;
    } catch {
      throw new LLMError("Model did not return valid JSON after one retry.");
    }
  }
}

export async function chatText(system: string, user: string): Promise<string> {
  const out = await complete(
    [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    false,
  );
  return out.trim();
}
