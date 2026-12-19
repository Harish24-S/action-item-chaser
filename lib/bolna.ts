// All Bolna fetch calls live here. Only parseExecution() may read the payload shape.
// See CLAUDE.md "Bolna facts" and bolna/agent-prompt.md.
import type { ActionItem, CallResult, CallStatus } from "@/lib/types";

const BOLNA_BASE = "https://api.bolna.ai";
const TIMEOUT_MS = 15_000;
const E164 = /^\+[1-9]\d{7,14}$/;

/** Error with an HTTP status the API route can pass through to the UI. */
export class BolnaError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

function config() {
  const apiKey = process.env.BOLNA_API_KEY;
  const agentId = process.env.BOLNA_AGENT_ID;
  if (!apiKey) throw new BolnaError("BOLNA_API_KEY is not set (or set MOCK_CALLS=true).", 500);
  if (!agentId) throw new BolnaError("BOLNA_AGENT_ID is not set.", 500);
  return { apiKey, agentId };
}

export const organizerName = () => process.env.ORGANIZER_NAME?.trim() || "your team lead";

/** Values for the {variable} placeholders in the agent prompt. */
export function userData(item: ActionItem, organizer = organizerName()) {
  return {
    owner_name: item.owner,
    task: item.task,
    deadline: item.deadline,
    meeting: item.meeting,
    context: item.context || "No extra context.",
    organizer_name: organizer,
  };
}

/** Turns a Bolna error response into a message a human can act on. Never includes the key. */
function describeError(status: number, body: string): string {
  let msg = body.slice(0, 300);
  try {
    const j = JSON.parse(body);
    msg = String(j.message ?? j.detail ?? j.error ?? msg);
  } catch {
    // non-JSON body: keep raw text
  }
  const lower = msg.toLowerCase();
  if (status === 402 || /balance|credit|insufficient|recharge|wallet/.test(lower))
    return `Bolna account has insufficient balance — top up credit. (${msg})`;
  if (status === 401 || status === 403)
    return `Bolna rejected the API key (${status}). Check BOLNA_API_KEY.`;
  if (/verified phone/.test(lower))
    return "Trial Bolna accounts can only call verified numbers — verify this number in the Bolna dashboard.";
  if (status === 404) return `Bolna agent not found (404). Check BOLNA_AGENT_ID. (${msg})`;
  if (status === 429) return `Bolna is rate-limiting this request (429): ${msg}`;
  if (status === 400) return `Bolna rejected the call request (400): ${msg}`;
  return `Bolna error ${status}: ${msg}`;
}

/** POST /call — places one outbound call. Returns Bolna's execution_id. */
/** Normalises and validates the item's phone (E.164). Used by real AND mock calls. */
export function checkPhone(item: ActionItem): string {
  const phone = item.phone?.replace(/[\s-]/g, "") ?? "";
  if (!phone) throw new BolnaError(`No phone number for ${item.owner}.`, 400);
  if (!E164.test(phone))
    throw new BolnaError(`Phone for ${item.owner} must be E.164 like +919876543210.`, 400);
  return phone;
}

export async function placeCall(item: ActionItem, organizer?: string): Promise<string> {
  const phone = checkPhone(item);

  const { apiKey, agentId } = config();
  let res: Response;
  try {
    res = await fetch(`${BOLNA_BASE}/call`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        agent_id: agentId,
        recipient_phone_number: phone,
        user_data: userData(item, organizer),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    const timedOut = (e as Error).name === "TimeoutError";
    throw new BolnaError(timedOut ? "Bolna did not respond within 15s." : `Could not reach Bolna: ${(e as Error).message}`, 504);
  }

  const text = await res.text();
  if (!res.ok) throw new BolnaError(describeError(res.status, text), res.status >= 500 ? 502 : res.status);

  let executionId: unknown;
  try {
    executionId = JSON.parse(text).execution_id;
  } catch {
    // fall through
  }
  if (typeof executionId !== "string" || !executionId)
    throw new BolnaError(`Bolna response had no execution_id: ${text.slice(0, 200)}`);
  return executionId;
}

/** GET /executions/{id} — raw execution payload. Only parseExecution() reads its shape. */
export async function getExecution(id: string): Promise<unknown> {
  const { apiKey } = config();
  let res: Response;
  try {
    res = await fetch(`${BOLNA_BASE}/executions/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    const timedOut = (e as Error).name === "TimeoutError";
    throw new BolnaError(timedOut ? "Bolna did not respond within 15s." : `Could not reach Bolna: ${(e as Error).message}`, 504);
  }
  const text = await res.text();
  if (res.status === 404) throw new BolnaError(`Bolna has no execution ${id} (404).`, 404);
  if (!res.ok) throw new BolnaError(describeError(res.status, text), res.status >= 500 ? 502 : res.status);
  try {
    return JSON.parse(text);
  } catch {
    throw new BolnaError(`Bolna returned non-JSON for execution ${id}.`);
  }
}

export type ParsedExecution = {
  callStatus: CallStatus;
  result?: CallResult;
  detail?: string;
  /** Optional extras for the row detail view; omitted when Bolna doesn't send them. */
  transcript?: string;
  durationSec?: number;
};

// Bolna status → ours. Docs: https://www.bolna.ai/docs/post-call/list-phone-call-status
const STATUS_MAP: Record<string, CallStatus> = {
  scheduled: "queued", queued: "queued", rescheduled: "queued",
  initiated: "ringing", ringing: "ringing",
  "in-progress": "in_progress",
  "call-disconnected": "processing", // extraction still running
  completed: "done", // refined below: 'processing' until extracted_data arrives
  busy: "no_answer", "no-answer": "no_answer",
  canceled: "failed", failed: "failed", stopped: "failed", error: "failed", "balance-low": "failed",
};
// termination_reason is authoritative when it disagrees with status (per Bolna docs).
const NOT_ANSWERED = new Set(["no_answer", "dial_timeout", "abandoned", "ivr_not_completed", "busy", "declined", "voicemail_reached"]);
const NEVER_CONNECTED = new Set([
  "invalid_number", "number_unreachable", "network_error", "number_blocked", "insufficient_balance",
  "provider_account_balance", "account_suspended", "rate_limited", "concurrency_limit_reached",
  "caller_id_rejected", "inbound_not_allowed", "provider_error", "platform_error", "canceled_via_api",
]);
/** After this long in 'completed' with no extraction, stop showing 'processing'. */
const EXTRACTION_GRACE_MS = 5 * 60_000;

const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const asText = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" || typeof v === "boolean" ? String(v) : "");

/** Case/space-insensitive key lookup ("Followup", "followup", "Follow up"). */
function pick(o: Record<string, unknown> | null, key: string): unknown {
  if (!o) return undefined;
  if (key in o) return o[key];
  const norm = (s: string) => s.toLowerCase().replace(/[\s_-]/g, "");
  const k = Object.keys(o).find((x) => norm(x) === norm(key));
  return k ? o[k] : undefined;
}

/** An extraction value: plain value, or { objective, subjective } — prefer objective. */
function fieldValue(v: unknown): string {
  const o = obj(v);
  if (!o) return asText(v);
  return asText(o.objective) || asText(o.subjective) || asText(o.value);
}

function normaliseStatus(s: string): CallResult["status"] {
  const k = s.toLowerCase().replace(/[\s-]+/g, "_");
  if (k === "on_track" || k === "done" || k === "completed") return "on_track"; // 'done' has no CallResult value
  if (k === "at_risk" || k === "delayed") return "at_risk";
  if (k === "blocked") return "blocked";
  return "unknown";
}

/** Reads extracted_data["Followup"][field]; null if the category is not there yet. */
function readFollowup(extracted: unknown): CallResult | null {
  const cat = obj(pick(obj(extracted), "Followup"));
  if (!cat) return null;
  const raw = fieldValue(pick(cat, "status"));
  const summary = fieldValue(pick(cat, "summary"));
  return {
    status: normaliseStatus(raw),
    blocker: fieldValue(pick(cat, "blocker")),
    newEta: fieldValue(pick(cat, "new_eta")),
    summary: /^done$/i.test(raw) && !summary ? "Owner says the task is already done." : summary,
  };
}

/** Call length in seconds: conversation_duration / conversation_time, else telephony_data.duration. */
function readDuration(p: Record<string, unknown>): number | undefined {
  for (const v of [p.conversation_duration, p.conversation_time, obj(p.telephony_data)?.duration]) {
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  return undefined;
}

/** The ONLY place that reads Bolna's execution payload shape. */
export function parseExecution(payload: unknown, now = Date.now()): ParsedExecution {
  const p = obj(payload) ?? {};
  const parsed = parseStatus(p, now);
  if (parsed.callStatus !== "done") return parsed;
  const transcript = asText(p.transcript);
  const durationSec = readDuration(p);
  return { ...parsed, ...(transcript && { transcript }), ...(durationSec && { durationSec }) };
}

function parseStatus(p: Record<string, unknown>, now: number): ParsedExecution {
  const status = asText(p.status).toLowerCase();
  const reason = asText(p.termination_reason).toLowerCase();
  const detail = [reason, asText(p.error_message)].filter(Boolean).join(": ") || undefined;

  if (reason && NOT_ANSWERED.has(reason)) return { callStatus: "no_answer", detail };
  if (reason && NEVER_CONNECTED.has(reason)) return { callStatus: "failed", detail };

  const mapped = STATUS_MAP[status];
  if (!mapped) return { callStatus: "processing", detail: status ? `unrecognised status "${status}"` : undefined };
  if (mapped !== "done") return { callStatus: mapped, detail: mapped === "failed" || mapped === "no_answer" ? detail ?? status : undefined };

  const result = readFollowup(p.extracted_data);
  if (result) return { callStatus: "done", result };
  // Completed but extraction missing: wait a while, then give up so the row doesn't spin forever.
  const updated = Date.parse(asText(p.updated_at));
  if (Number.isFinite(updated) && now - updated > EXTRACTION_GRACE_MS) {
    const summary = asText(p.summary);
    return { callStatus: "done", result: { status: "unknown", blocker: "", newEta: "", summary: summary || "Call completed but no Followup extraction was returned." } };
  }
  return { callStatus: "processing" };
}
