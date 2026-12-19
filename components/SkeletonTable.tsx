function Bar({ w }: { w: string }) {
  return (
    <span className={`relative block h-4 overflow-hidden rounded bg-slate-200 ${w}`}>
      <span className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/70 to-transparent" />
    </span>
  );
}

/** Placeholder shown while the LLM extracts action items. */
export function SkeletonTable() {
  return (
    <div aria-busy="true" aria-label="Extracting action items" className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="border-b border-slate-200 px-4 py-4 sm:px-6">
        <p className="text-lg font-bold text-slate-700">Finding action items…</p>
      </div>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-3 border-b border-slate-100 px-4 py-5 last:border-0 sm:flex-row sm:items-center sm:gap-6 sm:px-6">
          <Bar w={i % 2 ? "sm:w-2/5 w-4/5" : "sm:w-1/3 w-3/5"} />
          <Bar w="w-24" />
          <Bar w="w-32" />
          <Bar w="w-28" />
        </div>
      ))}
    </div>
  );
}
