import { chatText } from "@/lib/llm";
import { templateRecap, toRecapItems, type RecapItem } from "@/lib/recap";

const SYSTEM = `You write a short Slack recap of follow-up calls about meeting action items.

Format (Slack mrkdwn, no other prose):
- Line 1: a one-line bold headline with the overall picture, e.g. "*Q1 ops review check-in:* 2 blocked, 1 at risk, 3 on track."
- Then sections, skipping empty ones, in this order:
  "🔴 *Blocked*" — one bullet per item: owner's first name, task, the blocker, and who can help if the blocker names someone.
  "🟠 *At risk*" — one bullet per item: first name, task, new ETA.
  "🟢 *On track*" — one short bullet per item: first name and task.
  "⚪ *Not confirmed*" — items that were not reached, not called, or unclear.
- Bullets start with "• ". Max ~120 words total. Plain, direct, friendly. No sign-off.
- Use ONLY the facts given. Never invent blockers, dates or names.`;

export async function POST(req: Request) {
  let body: { rows?: unknown; meeting?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Request body must be JSON: { rows }" }, { status: 400 });
  }
  const items = toRecapItems(body.rows);
  if (items.length === 0) return Response.json({ error: "No action items to recap." }, { status: 400 });
  const meetings = [...new Set(items.map((i) => i.meeting).filter(Boolean))];
  const meeting = typeof body.meeting === "string" && body.meeting.trim() ? body.meeting.trim() : meetings.join(" + ");

  try {
    if (!process.env.OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY is not set");
    const recap = (await chatText(SYSTEM, JSON.stringify({ meeting, items: items.map(forLLM) }))).trim();
    if (!recap) throw new Error("LLM returned an empty recap");
    return Response.json({ recap, fallback: false });
  } catch (e) {
    const reason = (e as Error).message;
    console.warn(`[recap] using template: ${reason}`);
    return Response.json({ recap: templateRecap(items, meeting), fallback: true, fallbackReason: reason });
  }
}

/** Drop empty fields so the prompt stays small. */
function forLLM(i: RecapItem) {
  return Object.fromEntries(Object.entries(i).filter(([k, v]) => v && k !== "meeting"));
}
