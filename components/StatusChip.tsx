import type { UIRow } from "@/lib/useRows";

type Look = { label: string; cls: string; pulse?: boolean };

const BASE: Record<string, Look> = {
  idle: { label: "Not called", cls: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
  queued: { label: "Queued", cls: "bg-slate-100 text-slate-700 ring-slate-200" },
  ringing: { label: "Ringing…", cls: "bg-sky-50 text-sky-700 ring-sky-200", pulse: true },
  in_progress: { label: "On the call", cls: "bg-blue-50 text-blue-700 ring-blue-200", pulse: true },
  processing: { label: "Analysing call…", cls: "bg-violet-50 text-violet-700 ring-violet-200 animate-pulse" },
  no_answer: { label: "No answer", cls: "bg-zinc-100 text-zinc-600 ring-zinc-300" },
  failed: { label: "Call failed", cls: "bg-red-50 text-red-700 ring-red-200" },
};

const RESULT: Record<string, Look> = {
  on_track: { label: "On track", cls: "bg-emerald-100 text-emerald-800 ring-emerald-300" },
  at_risk: { label: "At risk", cls: "bg-amber-100 text-amber-800 ring-amber-300" },
  blocked: { label: "Blocked", cls: "bg-red-100 text-red-800 ring-red-300" },
  unknown: { label: "Unclear", cls: "bg-zinc-100 text-zinc-700 ring-zinc-300" },
};

export function lookFor(row: UIRow): Look {
  if (row.callStatus === "done") return RESULT[row.result?.status ?? "unknown"] ?? RESULT.unknown;
  return BASE[row.callStatus] ?? BASE.idle;
}

export function StatusChip({ row }: { row: UIRow }) {
  const look = lookFor(row);
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-base font-semibold ring-1 ${look.cls}`}>
      {look.pulse && (
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-current" />
        </span>
      )}
      {look.label}
    </span>
  );
}

/** Left border colour for a row, so status reads from across the room. */
export function rowAccent(row: UIRow): string {
  if (row.callStatus !== "done") return row.callStatus === "failed" ? "border-l-red-300" : "border-l-transparent";
  const accents: Record<string, string> = { on_track: "border-l-emerald-500", at_risk: "border-l-amber-500", blocked: "border-l-red-500" };
  return accents[row.result?.status ?? ""] ?? "border-l-zinc-300";
}
