import { CircleCheck, CircleAlert, ListChecks, OctagonAlert, PhoneOff, type LucideIcon } from "lucide-react";
import type { UIRow } from "@/lib/useRows";

function Kpi({ n, label, cls, Icon }: { n: number; label: string; cls: string; Icon: LucideIcon }) {
  return (
    <div className={`flex flex-col gap-1 rounded-xl p-4 shadow-sm ring-1 sm:p-5 [@media(max-height:820px)]:sm:px-4 [@media(max-height:820px)]:sm:py-2.5 ${cls}`}>
      <span className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide opacity-90">
        <Icon className="h-5 w-5 shrink-0" aria-hidden /> {label}
      </span>
      {/* key remounts the number so it "pops" whenever it changes */}
      <span key={n} className="origin-left animate-[pop_500ms_ease-out] text-4xl font-bold tabular-nums sm:text-5xl [@media(max-height:820px)]:sm:text-4xl">
        {n}
      </span>
    </div>
  );
}

/** KPI cards: Total · On track · At risk · Blocked · Not reached. */
export function SummaryBar({ rows }: { rows: UIRow[] }) {
  const done = rows.filter((r) => r.callStatus === "done");
  const count = (s: string) => done.filter((r) => r.result?.status === s).length;
  const notReached = rows.filter((r) => r.callStatus === "no_answer" || r.callStatus === "failed").length;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <Kpi n={rows.length} label="Total items" Icon={ListChecks} cls="bg-white text-slate-900 ring-slate-200" />
      <Kpi n={count("on_track")} label="On track" Icon={CircleCheck} cls="bg-emerald-50 text-emerald-900 ring-emerald-300" />
      <Kpi n={count("at_risk")} label="At risk" Icon={CircleAlert} cls="bg-amber-50 text-amber-900 ring-amber-300" />
      <Kpi n={count("blocked")} label="Blocked" Icon={OctagonAlert} cls="bg-red-50 text-red-900 ring-red-300" />
      <Kpi n={notReached} label="Not reached" Icon={PhoneOff} cls="col-span-2 bg-slate-100 text-slate-800 ring-slate-300 sm:col-span-1" />
    </div>
  );
}
