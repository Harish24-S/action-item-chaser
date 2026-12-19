"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownWideNarrow, CircleCheckBig, Download, FileText, Info, LoaderCircle, PhoneCall, RotateCcw, Send, Sparkles, TriangleAlert } from "lucide-react";
import { blockersFirst, downloadCsv } from "@/lib/results";
import { HowItWorks } from "@/components/HowItWorks";
import { useTeam } from "@/lib/useTeam";
import { isValidPhone, tidyPhone } from "@/lib/phone";
import { friendlyError } from "@/lib/friendlyError";
import { TeamDrawer } from "@/components/TeamDrawer";
import { ChaseConfirm } from "@/components/ChaseConfirm";
import { useRows, isCallable, isActive, type UIRow } from "@/lib/useRows";
import { humanDuration } from "@/lib/time";
import { lookFor } from "@/components/StatusChip";
import { LiveCalls } from "@/components/LiveCalls";
import { Toasts, type Toast } from "@/components/Toasts";
import { NotesPanel, NotesBar, useDraft, type Sample } from "@/components/NotesPanel";
import { ItemsTable } from "@/components/ItemsTable";
import { SummaryBar } from "@/components/SummaryBar";
import { RecapModal } from "@/components/RecapModal";
import { Header } from "@/components/Header";
import { Stepper } from "@/components/Stepper";
import { SkeletonTable } from "@/components/SkeletonTable";

type Config = { mock: boolean; organizer: string; samples: Sample[] };

const TONE: Record<string, string> = {
  on_track: "border-l-emerald-500 text-emerald-700",
  at_risk: "border-l-amber-500 text-amber-700",
  blocked: "border-l-red-600 text-red-700",
  unknown: "border-l-slate-400 text-slate-600",
  no_answer: "border-l-slate-400 text-slate-600",
  failed: "border-l-red-400 text-red-700",
};

const sentence = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s).replace(/\.$/, "");
const clip = (s: string, n = 110) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** "Priya: Blocked — waiting on legal review" */
function toastFor(row: UIRow): Toast {
  const r = row.result;
  const key = row.callStatus === "done" ? (r?.status ?? "unknown") : row.callStatus;
  const body =
    row.callStatus === "no_answer" ? "didn't pick up"
    : row.callStatus === "failed" ? row.error || row.detail || "call failed"
    : r?.status === "blocked" ? r.blocker || r.summary
    : r?.status === "at_risk" ? (r.newEta ? `new ETA ${r.newEta}` : r.blocker || r.summary)
    : r?.summary.replace(/^on track[\s;:,.—-]*/i, "") || "call finished";
  const look = lookFor(row);
  if (row.callStatus === "failed") {
    const f = friendlyError(row.error || row.detail || "");
    return { id: `${row.id}-${Date.now()}`, title: f.title, body: `couldn't call ${row.owner || "owner"}`, next: f.next, group: f.group, Icon: look.Icon, tone: TONE.failed };
  }
  return {
    id: `${row.id}-${Date.now()}`,
    title: `${row.owner.split(/\s+/)[0] || "Owner"}: ${look.label}`,
    body: clip(sentence(body)),
    Icon: look.Icon,
    tone: TONE[key] ?? TONE.unknown,
  };
}

export default function Dashboard() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [flash, setFlash] = useState<Record<string, boolean>>({});
  const dismissToast = useCallback((id: string) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);
  const pushToast = useCallback(
    (t: Toast) => {
      setToasts((ts) => {
        const prev = t.group ? ts.find((x) => x.group === t.group) : undefined;
        const count = (prev?.count ?? 1) + 1;
        const merged = prev ? { ...t, count, body: `${count} calls not placed` } : t;
        return [...ts.filter((x) => x !== prev).slice(-3), merged];
      });
      setTimeout(() => dismissToast(t.id), t.next ? 10000 : 6000);
    },
    [dismissToast],
  );
  const onSettled = useCallback(
    (row: UIRow) => {
      pushToast(toastFor(row));
      setFlash((f) => ({ ...f, [row.id]: true }));
      setTimeout(() => setFlash((f) => ({ ...f, [row.id]: false })), 2500);
    },
    [pushToast],
  );
  const { rows, chasing, runStart, setItems, patch, remove, reset, call, chaseAll } = useRows({ onSettled });
  const [config, setConfig] = useState<Config | null>(null);
  const [fallback, setFallback] = useState(false);
  const [draft, setDraft] = useDraft();
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState("");
  const [team, setTeam] = useTeam();
  const [teamOpen, setTeamOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showRecap, setShowRecap] = useState(false);
  const closeRecap = useCallback(() => setShowRecap(false), []);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setConfig({ mock: false, organizer: "", samples: [] }));
  }, []);

  const callable = rows.filter(isCallable).length;
  const anyActive = rows.some((r) => isActive(r.callStatus));
  const busyCalls = chasing || anyActive;
  // "All calls finished": nothing in flight and at least one call came back.
  const canRecap = !busyCalls && rows.some((r) => r.callStatus === "done");
  // "All follow-ups done in 1m 42s": from the start of this round to the last call that settled.
  const roundRows = runStart ? rows.filter((r) => r.startedAt && r.startedAt >= runStart) : [];
  const lastFinish = Math.max(0, ...roundRows.map((r) => r.finishedAt ?? 0));
  const elapsed = runStart && lastFinish > runStart ? humanDuration(lastFinish - runStart) : "";
  const showNotes = editing || extracting || rows.length === 0;
  const step: 1 | 2 | 3 = showNotes ? 1 : rows.every((r) => r.callStatus === "idle") ? 2 : 3;

  const extract = async () => {
    if (rows.some((r) => r.callStatus !== "idle") && !confirm("Replace the current action items and call results?")) return;
    setExtracting(true);
    setExtractError("");
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Team drawer list overrides the server directory when it has anyone in it.
        body: JSON.stringify({ ...draft, team: team.length ? team.map(({ name, role, phone }) => ({ name, role, phone })) : undefined }),
      });
      const data = await res.json().catch(() => ({ error: `Server returned ${res.status}` }));
      if (!res.ok || !Array.isArray(data.items)) throw new Error(data.error || "Extraction failed.");
      setItems(data.items);
      setFallback(!!data.fallback);
      setEditing(false);
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    } catch (e) {
      const msg = (e as Error).message;
      setExtractError(msg);
      const f = friendlyError(msg);
      pushToast({ id: `extract-${Date.now()}`, title: "Couldn't extract action items", body: f.title, next: f.next, Icon: TriangleAlert, tone: TONE.failed });
    } finally {
      setExtracting(false);
    }
  };

  const trySample = () => {
    const s = config?.samples[0];
    if (s) setDraft({ meeting: s.title, notes: s.notes });
  };

  // Cmd/Ctrl+Enter extracts from anywhere on the notes step (not while a dialog is open).
  const extractRef = useRef(extract);
  useEffect(() => {
    extractRef.current = extract;
  });
  const canExtract = showNotes && !extracting && !!draft.notes.trim() && !teamOpen && !confirmOpen && !showRecap;
  useEffect(() => {
    if (!canExtract) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        extractRef.current();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [canExtract]);

  // People already in the table (owner + valid phone): owner suggestions and Team import.
  const rowPeople = useMemo(() => {
    const seen = new Map<string, { name: string; phone: string }>();
    for (const r of rows) {
      const name = r.owner.trim();
      if (!name || name === "Unassigned" || seen.has(name.toLowerCase())) continue;
      seen.set(name.toLowerCase(), { name, phone: r.phone && isValidPhone(r.phone) ? tidyPhone(r.phone) : "" });
    }
    return [...seen.values()];
  }, [rows]);
  const directory = useMemo(() => {
    const byName = new Map<string, { name: string; phone: string }>();
    for (const p of [...team, ...rowPeople]) if (!byName.has(p.name.toLowerCase())) byName.set(p.name.toLowerCase(), { name: p.name, phone: p.phone });
    return [...byName.values()];
  }, [team, rowPeople]);
  const needPhone = rows.filter((r) => !isValidPhone(r.phone) && r.callStatus === "idle").length;

  // Results ordering (persisted) and presenter mode (key P).
  const [sorted, setSortedState] = useState(() => localStorage.getItem("aic.sort.v1") === "blockers");
  const setSorted = (f: (v: boolean) => boolean) =>
    setSortedState((v) => {
      const next = f(v);
      localStorage.setItem("aic.sort.v1", next ? "blockers" : "meeting");
      return next;
    });
  const shownRows = useMemo(() => (sorted ? blockersFirst(rows) : rows), [rows, sorted]);

  const [presenter, setPresenter] = useState(() => localStorage.getItem("aic.presenter.v1") === "1");
  const togglePresenter = useCallback(() => setPresenter((p) => !p), []);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-presenter", presenter);
    localStorage.setItem("aic.presenter.v1", presenter ? "1" : "0");
  }, [presenter]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "p" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]")) return; // typing, not a shortcut
      togglePresenter();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [togglePresenter]);

  const startOver = () => {
    if (!confirm("Clear all action items and start over?")) return;
    reset();
    setFallback(false);
    setEditing(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header mock={!!config?.mock} teamCount={team.length} onTeam={() => setTeamOpen(true)} presenter={presenter} onPresenter={togglePresenter} />
      <Stepper current={step} />

      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8 [@media(max-height:820px)]:gap-4 [@media(max-height:820px)]:sm:py-4">
        {showNotes ? (
          <>
            <NotesPanel
              draft={draft}
              onChange={setDraft}
              samples={config?.samples ?? []}
              busy={extracting}
              error={extractError}
              onExtract={extract}
              onBack={rows.length > 0 ? () => setEditing(false) : undefined}
            />
            {extracting && <SkeletonTable />}
            {!extracting && !draft.notes.trim() && (
              <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center">
                <FileText className="h-10 w-10 text-slate-400" aria-hidden />
                <p className="text-xl font-bold">No notes yet</p>
                <p className="max-w-xl text-base text-slate-600 sm:text-lg">
                  Paste notes from your doc, Zoom or Meet. We&apos;ll find who owes what by when, then call each owner to check they&apos;re on track.
                </p>
                <button
                  onClick={trySample}
                  disabled={!config?.samples.length}
                  className="mt-1 flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-lg font-bold text-indigo-800 shadow-sm ring-2 ring-indigo-800 hover:bg-indigo-50 disabled:opacity-40"
                >
                  <Sparkles className="h-5 w-5" aria-hidden /> Try a sample meeting
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <NotesBar meeting={draft.meeting || rows[0]?.meeting || ""} onEdit={() => setEditing(true)} disabled={busyCalls} />

            <SummaryBar rows={rows} />
            <LiveCalls rows={rows} />

            <section className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-2xl font-bold sm:text-3xl">Action items</h2>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <button
                    onClick={startOver}
                    disabled={busyCalls}
                    className="presenter-hide flex items-center gap-2 rounded-xl px-4 py-3 text-base font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
                  >
                    <RotateCcw className="h-5 w-5" aria-hidden /> Start over
                  </button>
                  <button
                    onClick={() => setConfirmOpen(true)}
                    disabled={chasing || callable === 0}
                    className="flex items-center gap-2 rounded-xl bg-indigo-800 px-6 py-3 text-lg font-bold text-white shadow-md transition hover:bg-indigo-900 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {chasing ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden /> : <PhoneCall className="h-5 w-5" aria-hidden />}
                    {chasing ? "Placing calls…" : `Chase all${callable ? ` (${callable})` : ""}`}
                  </button>
                </div>
              </div>
              {step === 2 && (
                <p className="presenter-hide text-base text-slate-600 sm:text-lg">Click any task, owner, deadline or phone to fix it, then chase everyone in one click.</p>
              )}
              {needPhone > 0 && (
                <p className="presenter-hide flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-base text-red-900 ring-1 ring-red-200">
                  <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  {needPhone} {needPhone === 1 ? "item needs" : "items need"} a phone number ({"+91"} followed by 10 digits) and will be skipped by Chase all. Click “Add phone” on the row, or add the person in Team.
                </p>
              )}

              {canRecap && (
                <div className="flex flex-col gap-3 rounded-xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-200 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <p className="flex items-center gap-3 text-lg font-semibold text-emerald-900">
                    <CircleCheckBig className="h-6 w-6 shrink-0 text-emerald-600" aria-hidden />
                    All follow-ups done{elapsed && ` in ${elapsed}`}
                  </p>
                  <button
                    onClick={() => setShowRecap(true)}
                    className="flex items-center justify-center gap-2 rounded-xl bg-indigo-800 px-5 py-2.5 text-lg font-bold text-white shadow-md transition hover:bg-indigo-900"
                  >
                    <Send className="h-5 w-5" aria-hidden /> Send recap
                  </button>
                </div>
              )}

              {fallback && (
                <p className="presenter-hide flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-base text-amber-900 ring-1 ring-amber-300">
                  <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  The AI extractor was unavailable, so these are pre-extracted sample items.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={() => setSorted((v) => !v)}
                  role="switch"
                  aria-checked={sorted}
                  className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-base font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <span className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition ${sorted ? "bg-indigo-800" : "bg-slate-300"}`} aria-hidden>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${sorted ? "left-[22px]" : "left-0.5"}`} />
                  </span>
                  <ArrowDownWideNarrow className="h-5 w-5 text-slate-600" aria-hidden />
                  Blockers first
                </button>
                <button
                  onClick={() => downloadCsv(rows, draft.meeting || rows[0]?.meeting || "")}
                  className="presenter-hide flex items-center gap-2 rounded-xl px-4 py-2 text-base font-semibold text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-50"
                >
                  <Download className="h-5 w-5" aria-hidden /> Export CSV
                </button>
              </div>

              <ItemsTable rows={shownRows} onPatch={patch} onRemove={remove} onCall={call} flash={flash} directory={directory} />
            </section>
          </>
        )}
      </main>
      <HowItWorks />
      {showRecap && <RecapModal rows={rows} onClose={closeRecap} />}
      {teamOpen && <TeamDrawer team={team} onChange={setTeam} onClose={() => setTeamOpen(false)} fromRows={rowPeople} />}
      {confirmOpen && (
        <ChaseConfirm
          rows={rows}
          mock={!!config?.mock}
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            chaseAll();
          }}
        />
      )}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
