// Results helpers for the dashboard: blockers-first ordering and CSV export.
import type { UIRow } from "@/lib/useRows";
import { clock } from "@/lib/time";

/** blocked → at risk → not reached → unclear → on track → not called / in flight. */
function rank(r: UIRow): number {
  if (r.callStatus === "done") return { blocked: 0, at_risk: 1, unknown: 3, on_track: 4 }[r.result?.status ?? "unknown"] ?? 3;
  if (r.callStatus === "no_answer" || r.callStatus === "failed") return 2;
  return 5;
}

/** Stable sort: ties keep the original (meeting) order. */
export const blockersFirst = (rows: UIRow[]) =>
  rows.map((r, i) => [r, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([r]) => r);

const OUTCOME: Record<string, string> = { on_track: "On track", at_risk: "At risk", blocked: "Blocked", unknown: "Unclear" };
function outcome(r: UIRow): string {
  if (r.callStatus === "done") return OUTCOME[r.result?.status ?? "unknown"] ?? "Unclear";
  return { idle: "Not called", no_answer: "No answer", failed: "Call failed" }[r.callStatus as string] ?? "In progress";
}

const cell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV of every row and its result. Phone numbers are left out so the file is safe to forward. */
export function toCsv(rows: UIRow[]): string {
  const head = ["Meeting", "Task", "Owner", "Deadline", "Result", "Blocker", "New ETA", "Summary", "Call duration", "Context"];
  const body = rows.map((r) => {
    const dur = r.durationSec ? clock(r.durationSec * 1000) : r.connectedAt && r.endedAt ? clock(r.endedAt - r.connectedAt) : "";
    return [r.meeting, r.task, r.owner, r.deadline, outcome(r), r.result?.blocker ?? "", r.result?.newEta ?? "", r.result?.summary ?? "", dur, r.context];
  });
  return [head, ...body].map((line) => line.map((v) => cell(String(v ?? ""))).join(",")).join("\r\n");
}

/** Triggers a download; BOM so Excel opens UTF-8 (₹, names) correctly. */
export function downloadCsv(rows: UIRow[], meeting: string) {
  const slug = (meeting || "meeting").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const blob = new Blob(["\uFEFF", toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: `action-items-${slug}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
