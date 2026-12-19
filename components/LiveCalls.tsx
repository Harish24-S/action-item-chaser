import { isActive, type UIRow } from "@/lib/useRows";
import { StatusChip } from "@/components/StatusChip";

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

const ring: Record<string, string> = {
  queued: "ring-slate-300",
  ringing: "ring-indigo-400 animate-pulse",
  in_progress: "ring-emerald-500",
  processing: "ring-indigo-300",
};

/** Strip of avatars for calls in flight; hidden when nothing is active. */
export function LiveCalls({ rows }: { rows: UIRow[] }) {
  const live = rows.filter((r) => isActive(r.callStatus));
  if (live.length === 0) return null;
  return (
    <section aria-label="Live calls" aria-live="polite" className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:px-6">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-600">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
        </span>
        Live calls · {live.length}
      </h3>
      <ul className="flex gap-3 overflow-x-auto pb-1">
        {live.map((r) => (
          <li key={r.id} className="flex shrink-0 items-center gap-3 rounded-xl bg-slate-50 py-2 pl-2 pr-3 ring-1 ring-slate-200">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-800 text-base font-bold text-white ring-4 ${ring[r.callStatus] ?? ""}`}
              aria-hidden
            >
              {initials(r.owner)}
            </span>
            <div className="flex flex-col items-start gap-1">
              <span className="text-base font-semibold leading-none">{r.owner || "Unknown"}</span>
              <StatusChip row={r} compact />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
