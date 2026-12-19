import { chatJSON } from "@/lib/llm";
import { loadTeam, findMember, type TeamMember } from "@/lib/team";
import { formatDate, today } from "@/lib/dates";
import { fallbackItems, matchSample } from "@/lib/samples";
import type { ActionItem } from "@/lib/types";

const MAX_NOTES = 20_000;

type RawItem = { task?: unknown; owner?: unknown; deadline?: unknown; context?: unknown };
type Extracted = { task: string; owner: string; deadline: string; context: string };

function systemPrompt(teamNames: string[]): string {
  const t = today();
  return `You extract action items from messy meeting notes.

Today is ${formatDate(t)}. Team members: ${teamNames.join(", ") || "(none listed)"}.

Return ONLY a JSON object, no prose:
{"items":[{"task":string,"owner":string,"deadline":string,"context":string}]}

Rules:
- One item per concrete commitment someone made. Skip things already done, decisions with no follow-up, FYIs, parking-lot topics and things owned by people outside the meeting (e.g. "leadership").
- task: short imperative phrase, max 12 words, e.g. "Send the revised SOW to Acme".
- owner: exactly one person. If a first name or nickname matches a team member, use their full name from the list. If several people share a task, pick the one who committed to it. If nobody owns it, use "Unassigned".
- deadline: convert to an absolute date formatted like "${formatDate(t)}", relative to today. "today"/"EOD" = today; "tomorrow" = today + 1; a weekday ("by Friday", "this thurs") = the next such day after today; "next <weekday>" = that weekday in the following week; "end of week" = the coming Friday; "next week" = the coming Monday. Explicit dates like "2 jan" use the next future occurrence. If no deadline is given, use "No deadline".
- context: one sentence (max 25 words) with why it matters or any blocker, taken from the notes. Never invent facts.`;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function validate(raw: unknown): Extracted[] {
  const list = Array.isArray(raw) ? raw : (raw as { items?: unknown })?.items;
  if (!Array.isArray(list)) throw new Error("LLM response has no items array");
  return (list as RawItem[])
    .filter((i) => i && typeof i === "object" && str(i.task))
    .map((i) => ({
      task: str(i.task),
      owner: str(i.owner) || "Unassigned",
      deadline: str(i.deadline) || "No deadline",
      context: str(i.context),
    }));
}

/**
 * Optional `team` override from the browser's Team drawer. Kept backwards compatible: anything
 * that isn't a non-empty array of { name, phone?, role? } is ignored and the server directory is used.
 * Merged, not replaced: browser entries win on name clashes, everyone else still comes from the server
 * list (otherwise the LLM treats unlisted people as "outside the meeting" and drops their items).
 */
function teamOverride(raw: unknown): TeamMember[] | null {
  if (!Array.isArray(raw)) return null;
  const team = raw
    .filter((m) => m && typeof m === "object" && str(m.name))
    .slice(0, 200)
    .map((m) => ({ name: str(m.name).slice(0, 80), role: str(m.role).slice(0, 80), phone: str(m.phone).replace(/[\s-]/g, "").slice(0, 20) }));
  return team.length ? team : null;
}

function toActionItems(items: Extracted[], meeting: string, team: TeamMember[]): ActionItem[] {
  return items.map((i) => {
    const member = findMember(i.owner, team);
    return {
      id: crypto.randomUUID(),
      task: i.task,
      owner: member?.name ?? i.owner,
      phone: member?.phone || null,
      deadline: i.deadline,
      context: i.context,
      meeting,
    };
  });
}

export async function POST(req: Request) {
  let body: { notes?: unknown; meeting?: unknown; team?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Request body must be JSON: { notes, meeting, team? }" }, { status: 400 });
  }
  const notes = str(body.notes).slice(0, MAX_NOTES);
  const meeting = str(body.meeting);
  if (!notes) return Response.json({ error: "Paste some meeting notes first." }, { status: 400 });
  const server = loadTeam();
  const override = teamOverride(body.team) ?? [];
  const overridden = new Set(override.map((m) => m.name.toLowerCase()));
  const team = [...override, ...server.filter((m) => !overridden.has(m.name.trim().toLowerCase()))];

  try {
    if (!process.env.OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY is not set");
    const raw = await chatJSON<unknown>(systemPrompt(team.map((m) => m.name)), notes);
    const items = validate(raw);
    if (items.length === 0) throw new Error("LLM found no action items");
    return Response.json({ items: toActionItems(items, meeting || "Meeting", team), fallback: false });
  } catch (e) {
    // The demo must never break here: serve the pre-extracted items for the closest sample note.
    const sample = matchSample(notes, meeting);
    const reason = (e as Error).message;
    console.warn(`[extract] falling back to sample "${sample.slug}": ${reason}`);
    return Response.json({
      items: toActionItems(fallbackItems(sample), meeting || sample.title, team),
      fallback: true,
      fallbackReason: reason,
    });
  }
}
