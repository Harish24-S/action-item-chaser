"use client";
import { useEffect, useState } from "react";
import type { UIRow } from "@/lib/useRows";

/** Fallback for browsers that block navigator.clipboard. */
function legacyCopy(text: string): boolean {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    ta.remove();
  }
}

type State ={ loading: true } | { loading: false; recap: string; fallback: boolean } | { loading: false; error: string };

export function RecapModal({ rows, onClose }: { rows: UIRow[]; onClose: () => void }) {
  const [state, setState] = useState<State>({ loading: true });
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Only send what the recap needs (no phone numbers).
    const payload = rows.map(({ task, owner, deadline, meeting, callStatus, result }) => ({ task, owner, deadline, meeting, callStatus, result }));
    fetch("/api/recap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: payload }) })
      .then(async (res) => {
        const data = await res.json().catch(() => ({ error: `Server returned ${res.status}` }));
        if (cancelled) return;
        if (!res.ok || typeof data.recap !== "string") setState({ loading: false, error: data.error || "Could not write the recap." });
        else setState({ loading: false, recap: data.recap, fallback: !!data.fallback });
      })
      .catch(() => !cancelled && setState({ loading: false, error: "Network error — try again." }));
    return () => {
      cancelled = true;
    };
  }, [rows]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copy = async () => {
    if (!("recap" in state)) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(state.recap);
      ok = true;
    } catch {
      ok = legacyCopy(state.recap); // clipboard API blocked (permissions / non-HTTPS)
    }
    setCopied(ok ? "ok" : "fail");
    setTimeout(() => setCopied(null), ok ? 2000 : 4000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Recap"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col gap-5 rounded-3xl bg-white p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Recap</h2>
          <button onClick={onClose} aria-label="Close recap" className="rounded-lg px-2 text-3xl leading-none text-zinc-400 hover:text-zinc-700">
            ×
          </button>
        </div>

        {state.loading ? (
          <div className="flex items-center gap-3 py-12 text-lg text-zinc-500">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-indigo-600" />
            Writing recap…
          </div>
        ) : "error" in state ? (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-lg text-red-700">{state.error}</p>
        ) : (
          <>
            <pre className="overflow-y-auto whitespace-pre-wrap rounded-2xl bg-zinc-50 p-5 font-sans text-lg leading-relaxed text-zinc-800 ring-1 ring-zinc-200">
              {state.recap}
            </pre>
            {state.fallback && <p className="text-sm text-zinc-500">Written from a template (AI recap unavailable).</p>}
          </>
        )}

        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl px-5 py-3 text-lg font-medium text-zinc-600 hover:bg-zinc-100">
            Close
          </button>
          <button
            onClick={copy}
            disabled={!("recap" in state)}
            className="rounded-xl bg-indigo-600 px-6 py-3 text-lg font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            {copied === "ok" ? "Copied ✓" : "Copy"}
          </button>
        </div>
        {copied === "fail" && <p className="-mt-2 text-right text-sm text-red-700">Couldn&apos;t copy automatically — select the text and press ⌘C / Ctrl+C.</p>}
      </div>
    </div>
  );
}
