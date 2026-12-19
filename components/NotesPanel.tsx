"use client";
import { useState } from "react";
import type { ActionItem } from "@/lib/types";

export type Sample = { slug: string; title: string; notes: string };

const KEY = "aic.notes.v1";

function loadDraft(): { meeting: string; notes: string } | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "");
    return typeof d?.notes === "string" ? { meeting: String(d.meeting ?? ""), notes: d.notes } : null;
  } catch {
    return null;
  }
}

export function NotesPanel({
  samples,
  onItems,
}: {
  samples: Sample[];
  onItems: (items: ActionItem[], fallback: boolean) => void;
}) {
  const [draft, setDraft] = useState(() => loadDraft() ?? { meeting: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (d: { meeting: string; notes: string }) => {
    setDraft(d);
    localStorage.setItem(KEY, JSON.stringify(d));
  };

  const loadSample = (slug: string) => {
    const s = samples.find((x) => x.slug === slug);
    if (s) update({ meeting: s.title, notes: s.notes });
  };

  const extract = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({ error: `Server returned ${res.status}` }));
      if (!res.ok || !Array.isArray(data.items)) throw new Error(data.error || "Extraction failed.");
      onItems(data.items, !!data.fallback);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const input = "w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-lg shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";

  return (
    <section className="flex flex-col gap-4 self-start rounded-3xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Meeting notes</h2>
        <select
          aria-label="Load sample"
          className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base"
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
      <input
        className={input}
        placeholder="Meeting name, e.g. Q1 ops review"
        value={draft.meeting}
        onChange={(e) => update({ ...draft, meeting: e.target.value })}
      />
      <textarea
        className={`${input} h-40 resize-y 2xl:h-72 font-mono text-base leading-relaxed`}
        placeholder="Paste your meeting notes here…"
        value={draft.notes}
        onChange={(e) => update({ ...draft, notes: e.target.value })}
      />
      <button
        onClick={extract}
        disabled={busy || !draft.notes.trim()}
        className="flex items-center justify-center gap-3 rounded-xl bg-indigo-600 px-6 py-4 text-lg font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {busy ? "Extracting…" : "Extract action items"}
      </button>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-base text-red-700">{error}</p>}
    </section>
  );
}
