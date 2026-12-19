"use client";
import { X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type Toast = {
  id: string; title: string; body: string; Icon?: LucideIcon; tone: string;
  /** What to do about it (error toasts). */
  next?: string;
  /** Toasts with the same group merge into one with a counter (e.g. 5 × "balance low"). */
  group?: string;
  count?: number;
};

/** Bottom-right stack of result notifications. Dashboard owns the list and the timers. */
export function Toasts({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:inset-x-auto sm:right-6 sm:bottom-6">
      {toasts.map((t, i) => (
        <div
          key={t.id}
          role="status"
          // Phones: only the newest toast, so the stack doesn't cover the rows.
          className={`${i < toasts.length - 1 ? "hidden sm:flex" : "flex"} pointer-events-auto w-full max-w-md animate-[toast-in_250ms_ease-out] items-start gap-3 rounded-xl border-l-4 bg-white p-4 shadow-lg ring-1 ring-slate-200 ${t.tone}`}
        >
          {t.Icon && <t.Icon className="mt-0.5 h-6 w-6 shrink-0" aria-hidden />}
          <div className="min-w-0 flex-1 text-base text-slate-800">
            <p>
              <span className="font-bold text-slate-900">{t.title}</span>
              {t.count && t.count > 1 && <span className="ml-1 rounded-full bg-slate-100 px-1.5 text-sm font-bold text-slate-700">×{t.count}</span>}
              {t.body && <> — {t.body}</>}
            </p>
            {t.next && <p className="mt-1 text-sm font-semibold text-slate-700">Next: {t.next}</p>}
          </div>
          <button onClick={() => onDismiss(t.id)} aria-label={`Dismiss: ${t.title}`} className="rounded p-0.5 text-slate-400 hover:text-slate-800">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
