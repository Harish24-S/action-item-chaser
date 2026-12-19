"use client";
import { useEffect, useState } from "react";
import { Check, Copy, LoaderCircle, Mail, X } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { parseRecap, recapEmail } from "@/lib/recapFormat";
import type { UIRow } from "@/lib/useRows";
import { Modal } from "@/components/Modal";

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

type State = { loading: true } | { loading: false; recap: string; fallback: boolean } | { loading: false; error: string };

export function RecapModal({ rows, onClose }: { rows: UIRow[]; onClose: () => void }) {
  const [state, setState] = useState<State>({ loading: true });
  const [copied, setCopied] = useState<"slack" | "email" | "fail" | null>(null);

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

  const copy = async (as: "slack" | "email") => {
    if (!("recap" in state)) return;
    let ok = false;
    const email = as === "email" ? recapEmail(state.recap) : null;
    const text = email ? email.text : state.recap;
    try {
      if (email && typeof ClipboardItem !== "undefined") {
        // Rich copy: pastes formatted into Gmail/Outlook, plain text elsewhere.
        await navigator.clipboard.write([
          new ClipboardItem({ "text/html": new Blob([email.html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) }),
        ]);
      } else await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = legacyCopy(text); // clipboard API blocked (permissions / non-HTTPS)
    }
    setCopied(ok ? as : "fail");
    setTimeout(() => setCopied(null), ok ? 2500 : 4000);
  };

  const meeting = rows.find((r) => r.meeting?.trim())?.meeting.trim() ?? "";
  const time = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <Modal label="Meeting recap" onClose={onClose}>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Meeting recap</h2>
        <button onClick={onClose} aria-label="Close recap" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-6 w-6" aria-hidden />
        </button>
      </div>

      {state.loading ? (
        <div className="flex items-center gap-3 py-12 text-lg text-slate-600">
          <LoaderCircle className="h-5 w-5 animate-spin text-indigo-800" aria-hidden />
          Writing recap…
        </div>
      ) : "error" in state ? (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-lg text-red-800">{state.error}</p>
      ) : (
        <>
          {/* Slack-style message card */}
          <article aria-label="Recap preview, as it will look in Slack" className="flex gap-3 overflow-y-auto rounded-xl bg-white p-4 ring-1 ring-slate-200 sm:p-5">
            <LogoMark className="h-10 w-10" decorative />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="font-bold text-slate-900">
                  FollowThru recap{meeting ? ` · ${meeting}` : ""}
                </span>
                <span className="rounded bg-slate-200 px-1 text-[11px] font-bold uppercase tracking-wide text-slate-600">App</span>
                <span className="text-sm text-slate-500">{time}</span>
              </p>
              <div className="mt-1 text-base leading-relaxed text-slate-900 sm:text-[17px]">
                {parseRecap(state.recap).map((l, i) =>
                  l.kind === "blank" ? (
                    <div key={i} className="h-2" />
                  ) : (
                    <p key={i} className={l.kind === "bullet" ? "flex gap-2 whitespace-pre-wrap pl-1" : l.kind === "headline" ? "text-lg" : l.kind === "section" ? "mt-1 whitespace-pre-wrap" : "whitespace-pre-wrap"}>
                      {l.kind === "bullet" && <span aria-hidden>•</span>}
                      <span>
                        {l.parts.map((p, j) => (p.bold ? <b key={j}>{p.text}</b> : <span key={j}>{p.text}</span>))}
                      </span>
                    </p>
                  ),
                )}
              </div>
            </div>
          </article>
          {state.fallback && <p className="text-sm text-slate-600">Written from a template (AI recap unavailable).</p>}
        </>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
        <p role="status" className={`text-base font-semibold sm:mr-auto ${copied === "fail" ? "text-red-800" : "text-emerald-700"}`}>
          {copied === "slack" && "✓ Copied for Slack — paste it in your channel"}
          {copied === "email" && "✓ Copied as email — paste into a new message"}
          {copied === "fail" && "Couldn't copy automatically — select the text and press ⌘C / Ctrl+C."}
        </p>
        <button
          onClick={() => copy("email")}
          disabled={!("recap" in state)}
          className="flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-lg font-bold text-indigo-800 ring-2 ring-indigo-800 hover:bg-indigo-50 disabled:opacity-40"
        >
          {copied === "email" ? <Check className="h-5 w-5" aria-hidden /> : <Mail className="h-5 w-5" aria-hidden />}
          {copied === "email" ? "Copied" : "Copy as email"}
        </button>
        <button
          data-autofocus
          onClick={() => copy("slack")}
          disabled={!("recap" in state)}
          className="flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-indigo-800 px-6 py-3 text-lg font-bold text-white shadow-md hover:bg-indigo-900 disabled:opacity-40"
        >
          {copied === "slack" ? <Check className="h-5 w-5" aria-hidden /> : <Copy className="h-5 w-5" aria-hidden />}
          {copied === "slack" ? "Copied" : "Copy for Slack"}
        </button>
      </div>
    </Modal>
  );
}
