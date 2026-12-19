import { isActive, type UIRow } from "@/lib/useRows";

function Stat({ n, label, cls }: { n: number; label: string; cls: string }) {
  return (
    <div className={`flex items-baseline gap-2 rounded-2xl px-5 py-3 ring-1 ${cls}`}>
      <span className="text-4xl font-bold tabular-nums">{n}</span>
      <span className="text-lg font-medium">{label}</span>
    </div>
  );
}

export function SummaryBar({ rows }: { rows: UIRow[] }) {
  const done = rows.filter((r) => r.callStatus === "done");
  const count = (s: string) => done.filter((r) => r.result?.status === s).length;
  const live = rows.filter((r) => isActive(r.callStatus)).length;
  const noAnswer = rows.filter((r) => r.callStatus === "no_answer" || r.callStatus === "failed").length;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Stat n={count("on_track")} label="on track" cls="bg-emerald-50 text-emerald-800 ring-emerald-200" />
      <Stat n={count("at_risk")} label="at risk" cls="bg-amber-50 text-amber-800 ring-amber-200" />
      <Stat n={count("blocked")} label="blocked" cls="bg-red-50 text-red-800 ring-red-200" />
      {live > 0 && <span className="ml-2 animate-pulse text-lg font-medium text-blue-700">{live} call{live > 1 ? "s" : ""} in progress…</span>}
      {noAnswer > 0 && <span className="ml-2 text-lg text-zinc-500">{noAnswer} not reached</span>}
    </div>
  );
}
