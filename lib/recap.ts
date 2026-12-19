// Recap helpers: turn rows into a compact, phone-free shape, and a template fallback.
import type { Row } from "@/lib/types";

export type RecapItem = {
  task: string;
  owner: string;
  deadline: string;
  meeting: string;
  outcome: "blocked" | "at_risk" | "on_track" | "unclear" | "not_reached" | "not_called";
  blocker: string;
  newEta: string;
  summary: string;
};

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Strips rows to what the recap needs. Never includes phone numbers. */
export function toRecapItems(rows: unknown): RecapItem[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Partial<Row>[])
    .filter((r) => r && typeof r === "object" && s(r.task))
    .map((r) => {
      const res = r.result;
      const outcome: RecapItem["outcome"] =
        r.callStatus === "done"
          ? res?.status === "blocked" || res?.status === "at_risk" || res?.status === "on_track"
            ? res.status
            : "unclear"
          : r.callStatus === "no_answer" || r.callStatus === "failed"
            ? "not_reached"
            : "not_called";
      return {
        task: s(r.task),
        owner: s(r.owner) || "Unassigned",
        deadline: s(r.deadline),
        meeting: s(r.meeting),
        outcome,
        blocker: s(res?.blocker),
        newEta: s(res?.newEta),
        summary: s(res?.summary),
      };
    });
}

const first = (name: string) => name.split(/\s+/)[0];
/** Drops trailing punctuation so we can add our own. */
const bare = (t: string) => t.replace(/[\s.;,]+$/, "");

/** Slack-style recap built without the LLM. */
export function templateRecap(items: RecapItem[], meeting: string): string {
  const by = (o: RecapItem["outcome"]) => items.filter((i) => i.outcome === o);
  const blocked = by("blocked"), atRisk = by("at_risk"), onTrack = by("on_track");
  const other = items.filter((i) => ["unclear", "not_reached"].includes(i.outcome));

  const counts = [
    blocked.length && `${blocked.length} blocked`,
    atRisk.length && `${atRisk.length} at risk`,
    onTrack.length && `${onTrack.length} on track`,
    other.length && `${other.length} not confirmed`,
  ].filter(Boolean).join(", ");
  const lines = [`*${meeting ? `${meeting} — ` : ""}action-item check-in:* ${counts || "no calls completed yet"}.`];

  if (blocked.length) {
    lines.push("", "🔴 *Blocked*");
    for (const i of blocked) lines.push(`• ${first(i.owner)} — ${bare(i.task)}. Blocker: ${bare(i.blocker) || "not stated"}.${i.newEta ? ` ETA ${i.newEta}.` : ""}`);
  }
  if (atRisk.length) {
    lines.push("", "🟠 *At risk*");
    for (const i of atRisk) lines.push(`• ${first(i.owner)} — ${bare(i.task)}. New ETA: ${i.newEta || "TBC"}.${i.blocker ? ` (${bare(i.blocker)})` : ""}`);
  }
  if (onTrack.length) {
    lines.push("", "🟢 *On track*");
    for (const i of onTrack) lines.push(`• ${first(i.owner)} — ${i.task}${i.deadline && i.deadline !== "No deadline" ? ` (due ${i.deadline})` : ""}`);
  }
  if (other.length) {
    lines.push("", "⚪ *Not confirmed*");
    for (const i of other) lines.push(`• ${first(i.owner)} — ${i.task} (${i.outcome === "not_reached" ? "couldn't reach" : "unclear answer"})`);
  }
  return lines.join("\n");
}
