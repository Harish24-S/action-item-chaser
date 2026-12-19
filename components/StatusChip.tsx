"use client";
import { CircleCheck, CircleAlert, CircleHelp, CircleX, Clock, OctagonAlert, Phone, PhoneOff, Sparkles, type LucideIcon } from "lucide-react";
import type { UIRow } from "@/lib/useRows";
import { clock, useNow } from "@/lib/time";

export type Look = { label: string; cls: string; Icon?: LucideIcon; /** row flash / toast colour */ flash?: string };

// One accent (indigo) for in-flight states; semantic colours only for outcomes.
export const RESULT: Record<string, Look> = {
  on_track: { label: "On track", Icon: CircleCheck, cls: "bg-emerald-100 text-emerald-900 ring-emerald-400", flash: "#a7f3d0" },
  at_risk: { label: "At risk", Icon: CircleAlert, cls: "bg-amber-100 text-amber-900 ring-amber-400", flash: "#fde68a" },
  blocked: { label: "Blocked", Icon: OctagonAlert, cls: "bg-red-100 text-red-900 ring-red-400", flash: "#fecaca" },
  unknown: { label: "Unclear", Icon: CircleHelp, cls: "bg-slate-200 text-slate-800 ring-slate-400", flash: "#e2e8f0" },
};
const NO_ANSWER: Look = { label: "No answer", Icon: PhoneOff, cls: "bg-slate-200 text-slate-800 ring-slate-400", flash: "#e2e8f0" };
const FAILED: Look = { label: "Call failed", Icon: CircleX, cls: "bg-red-50 text-red-800 ring-red-300", flash: "#fecaca" };

export function lookFor(row: UIRow): Look {
  if (row.callStatus === "done") return RESULT[row.result?.status ?? "unknown"] ?? RESULT.unknown;
  if (row.callStatus === "no_answer") return NO_ANSWER;
  if (row.callStatus === "failed") return FAILED;
  return { label: "", cls: "" };
}

const chip = "relative inline-flex items-center gap-2 overflow-hidden whitespace-nowrap rounded-full px-3 py-1 text-base font-bold ring-1";

function OnCall({ since }: { since?: number }) {
  const now = useNow();
  return (
    <span className={`${chip} bg-indigo-50 text-indigo-900 ring-indigo-300`}>
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
      </span>
      On call
      {since && <span className="font-mono tabular-nums text-indigo-700">{clock(now - since)}</span>}
    </span>
  );
}

export function StatusChip({ row, compact }: { row: UIRow; compact?: boolean }) {
  const size = compact ? "!text-sm !px-2.5 !py-0.5" : "";
  switch (row.callStatus) {
    case "idle":
      return <span className={`${chip} ${size} bg-slate-100 text-slate-700 ring-slate-300`}>Not called</span>;
    case "queued":
      return (
        <span className={`${chip} ${size} bg-slate-100 text-slate-800 ring-slate-300`}>
          <Clock className="h-4 w-4" aria-hidden /> Queued
        </span>
      );
    case "ringing":
      return (
        <span className={`${chip} ${size} bg-indigo-50 text-indigo-800 ring-indigo-200`}>
          <Phone className="h-4 w-4 animate-[ring_1.2s_ease-in-out_infinite]" aria-hidden /> Ringing…
        </span>
      );
    case "in_progress":
      return <OnCall since={row.connectedAt ?? row.startedAt} />;
    case "processing":
      return (
        <span className={`${chip} ${size} bg-indigo-50 text-indigo-800 ring-indigo-200`}>
          <span className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/80 to-transparent" />
          <Sparkles className="relative h-4 w-4" aria-hidden /> <span className="relative">Analysing…</span>
        </span>
      );
  }
  const look = lookFor(row);
  const Icon = look.Icon;
  return (
    <span className={`${chip} ${size} ${look.cls}`}>
      {Icon && <Icon className="h-4 w-4" aria-hidden />}
      {look.label}
    </span>
  );
}

/** Left border colour for a row, so status reads from across the room. */
export function rowAccent(row: UIRow): string {
  if (row.callStatus === "no_answer") return "border-l-slate-400";
  if (row.callStatus !== "done") return row.callStatus === "failed" ? "border-l-red-300" : "border-l-transparent";
  const accents: Record<string, string> = { on_track: "border-l-emerald-500", at_risk: "border-l-amber-500", blocked: "border-l-red-600" };
  return accents[row.result?.status ?? ""] ?? "border-l-slate-400";
}
