import { PHONE_HINT } from "@/lib/phone";

export type Friendly = { title: string; next: string; group: string };

/** Turns a raw API error into a short title plus the next step a presenter can take. */
export function friendlyError(raw: string): Friendly {
  const m = raw.toLowerCase();
  const f = (group: string, title: string, next: string): Friendly => ({ group, title, next });
  if (/balance|credit|insufficient|recharge|wallet/.test(m))
    return f("balance", "Bolna balance low", "Top up Bolna credit, or set MOCK_CALLS=true and restart to switch to Mock mode.");
  if (/api key|401|403/.test(m)) return f("key", "Bolna rejected the API key", "Check BOLNA_API_KEY in .env.local, then Retry.");
  if (/verified/.test(m)) return f("verify", "Number not verified on Bolna", "Trial accounts can only call verified numbers: verify it in the Bolna dashboard.");
  if (/e\.164|phone/.test(m)) return f("phone", "Phone number needs fixing", `Use ${PHONE_HINT}, then Retry.`);
  if (/agent not found|agent_id/.test(m)) return f("agent", "Bolna agent not found", "Check BOLNA_AGENT_ID in .env.local.");
  if (/429|rate-limit|rate limit/.test(m)) return f("rate", "Too many calls at once", "Wait a few seconds, then Retry the row.");
  if (/timed out|did not respond|504|timeout/.test(m)) return f("slow", "Bolna is slow to respond", "Wait a moment, then Retry.");
  if (/network|failed to fetch|could not reach/.test(m)) return f("network", "Can't reach the server", "Check your connection, then Retry.");
  return f(`other:${m.slice(0, 40)}`, raw.length > 90 ? `${raw.slice(0, 89)}…` : raw || "Something went wrong", "Retry the row, or check the server logs.");
}
