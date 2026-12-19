"use client";
import { useState } from "react";
import { ArrowLeft, FileText, LoaderCircle, Pencil, Sparkles } from "lucide-react";

export type Sample = { slug: string; title: string; notes: string };
export type Draft = { meeting: string; notes: string };

const KEY = "aic.notes.v1";

function loadDraft(): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "");
    if (typeof d?.notes === "string") return { meeting: String(d.meeting ?? ""), notes: d.notes };
  } catch {}
  return { meeting: "", notes: "" };
}

/** Meeting name + notes, persisted to localStorage (client-only component tree). */
export function useDraft() {
  const [draft, setDraft] = useState<Draft>(loadDraft);
  const update = (d: Draft) => {
    setDraft(d);
    localStorage.setItem(KEY, JSON.stringify(d));
  };
  return [draft, update] as const;
}

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

const field =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 shadow-sm outline-none placeholder:text-slate-400 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-100";

export function NotesPanel({
  draft,
  onChange,
  samples,
  busy,
  error,
  onExtract,
  onBack,
}: {
  draft: Draft;
  onChange: (d: Draft) => void;
  samples: Sample[];
  busy: boolean;
  error: string;
  onExtract: () => void;
  onBack?: () => void;
}) {
  const loadSample = (slug: string) => {
    const s = samples.find((x) => x.slug === slug);
    if (s) onChange({ meeting: s.title, notes: s.notes });
  };

  return (
    <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-bold sm:text-2xl">Paste your meeting notes</h2>
        <select
          aria-label="Load sample"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-medium text-slate-700 shadow-sm"
          value=""
          onChange={(e) => loadSample(e.target.value)}
        >
          <option value="">Load sample…</option>
          {samples.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.title}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="text-base font-semibold text-slate-700">Meeting name</span>
          <input
            className={field}
            placeholder="e.g. Q1 ops review"
            value={draft.meeting}
            onChange={(e) => onChange({ ...draft, meeting: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-base font-semibold text-slate-700">Notes</span>
          <textarea
            rows={12}
            className={`${field} resize-y font-mono text-base leading-relaxed`}
            placeholder="Paste your meeting notes here…"
            value={draft.notes}
            onChange={(e) => onChange({ ...draft, notes: e.target.value })}
          />
        </label>
      </div>

      {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-base text-red-800 ring-1 ring-red-200">{error}</p>}

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        {onBack && (
          <button
            onClick={onBack}
            disabled={busy}
            className="flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden /> Back to action items
          </button>
        )}
        <span className="hidden text-sm text-slate-600 sm:inline" aria-hidden>
          <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-sans font-semibold">{isMac ? "⌘" : "Ctrl"}</kbd> +{" "}
          <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-sans font-semibold">Enter</kbd>
        </span>
        <button
          onClick={onExtract}
          aria-keyshortcuts="Meta+Enter Control+Enter"
          disabled={busy || !draft.notes.trim()}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-800 px-6 py-4 text-lg font-bold text-white shadow-md transition hover:bg-indigo-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden /> : <Sparkles className="h-5 w-5" aria-hidden />}
          {busy ? "Extracting…" : "Extract action items"}
        </button>
      </div>
    </section>
  );
}

/** Collapsed notes shown in steps 2–3. */
export function NotesBar({ meeting, onEdit, disabled }: { meeting: string; onEdit: () => void; disabled?: boolean }) {
  return (
    <div className="presenter-hide flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-200 sm:px-6">
      <FileText className="h-5 w-5 shrink-0 text-indigo-800" aria-hidden />
      <p className="min-w-0 flex-1 truncate text-base">
        <span className="text-slate-600">Meeting:</span> <span className="font-semibold">{meeting || "Untitled meeting"}</span>
      </p>
      <button
        onClick={onEdit}
        disabled={disabled}
        title={disabled ? "Wait for calls to finish" : undefined}
        className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-base font-semibold text-indigo-800 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Pencil className="h-4 w-4" aria-hidden /> Edit notes
      </button>
    </div>
  );
}
