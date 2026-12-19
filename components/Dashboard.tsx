"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRows, isCallable, isActive } from "@/lib/useRows";
import { NotesPanel, type Sample } from "@/components/NotesPanel";
import { ItemsTable } from "@/components/ItemsTable";
import { SummaryBar } from "@/components/SummaryBar";
import { RecapModal } from "@/components/RecapModal";

type Config = { mock: boolean; organizer: string; samples: Sample[] };

export default function Dashboard() {
  const { rows, chasing, setItems, patch, remove, reset, call, chaseAll } = useRows();
  const [config, setConfig] = useState<Config | null>(null);
  const [fallback, setFallback] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setConfig({ mock: false, organizer: "", samples: [] }));
  }, []);

  const callable = rows.filter(isCallable).length;
  const anyActive = rows.some((r) => isActive(r.callStatus));
  // "All calls finished": nothing in flight and at least one call came back.
  const canRecap = !chasing && !anyActive && rows.some((r) => r.callStatus === "done");
  const [showRecap, setShowRecap] = useState(false);
  const closeRecap = useCallback(() => setShowRecap(false), []);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-4 px-8 py-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-2xl text-white">☎</div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Action-Item Chaser</h1>
            <p className="text-lg text-zinc-500">Paste meeting notes. We call every owner and tell you who&apos;s on track.</p>
          </div>
          {config?.mock && (
            <span
              title="MOCK_CALLS=true: calls are simulated, no phones ring"
              className="ml-auto rounded-full bg-amber-100 px-4 py-1.5 text-base font-bold tracking-wide text-amber-800 ring-1 ring-amber-300"
            >
              MOCK MODE
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto grid max-w-[1600px] gap-8 px-8 py-8 2xl:grid-cols-[380px_1fr]">
        <NotesPanel
          samples={config?.samples ?? []}
          onItems={(items, fb) => {
            setItems(items);
            setFallback(fb);
            // On stacked (projector-width) layouts the table is below the notes: bring it into view.
            requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
          }}
        />

        <section ref={resultsRef} className="flex min-w-0 scroll-mt-4 flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <SummaryBar rows={rows} />
            <div className="flex items-center gap-3">
              {rows.length > 0 && (
                <button
                  onClick={() => {
                    if (confirm("Clear all rows?")) {
                      reset();
                      setFallback(false);
                    }
                  }}
                  disabled={anyActive}
                  className="rounded-xl px-4 py-3 text-lg font-medium text-zinc-600 hover:bg-zinc-200 disabled:opacity-40"
                >
                  Reset
                </button>
              )}
              {canRecap && (
                <button
                  onClick={() => setShowRecap(true)}
                  className="rounded-xl bg-indigo-600 px-6 py-3.5 text-xl font-bold text-white shadow-md transition hover:bg-indigo-700"
                >
                  📝 Send recap
                </button>
              )}
              <button
                onClick={chaseAll}
                disabled={chasing || callable === 0}
                className="flex items-center gap-3 rounded-xl bg-emerald-600 px-7 py-3.5 text-xl font-bold text-white shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {chasing && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                {chasing ? "Placing calls…" : `📞 Chase all${callable ? ` (${callable})` : ""}`}
              </button>
            </div>
          </div>

          {fallback && (
            <p className="rounded-2xl bg-amber-50 px-5 py-3 text-base text-amber-800 ring-1 ring-amber-200">
              The AI extractor was unavailable, so these are pre-extracted sample items.
            </p>
          )}

          {rows.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border-2 border-dashed border-zinc-300 px-8 py-24 text-center">
              <p className="text-2xl font-semibold text-zinc-700">No action items yet</p>
              <p className="mt-2 text-lg text-zinc-500">Paste notes or load a sample, then click “Extract action items”.</p>
            </div>
          ) : (
            <ItemsTable rows={rows} onPatch={patch} onRemove={remove} onCall={call} />
          )}
        </section>
      </main>
      {showRecap && <RecapModal rows={rows} onClose={closeRecap} />}
    </div>
  );
}
