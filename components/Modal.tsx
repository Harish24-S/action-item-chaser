"use client";
import { useEffect, useRef, type ReactNode } from "react";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Accessible dialog shell: Esc and backdrop close it, focus moves in (to [data-autofocus] or the
 * first control), Tab stays inside, and focus returns to the opener on close.
 * `side` renders a right-hand drawer instead of a centred card.
 */
export function Modal({ label, onClose, children, side, className = "" }: {
  label: string; onClose: () => void; children: ReactNode; side?: boolean; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const el = ref.current;
    (el?.querySelector<HTMLElement>("[data-autofocus]") ?? el?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      }
      if (e.key !== "Tab" || !el) return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      const wrapTo = e.shiftKey ? (document.activeElement === first ? last : null) : document.activeElement === last ? first : null;
      if (wrapTo) {
        e.preventDefault();
        wrapTo.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 flex bg-slate-900/60 ${side ? "justify-end" : "items-center justify-center p-4 sm:p-6"}`}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={
          side
            ? `flex h-full w-full max-w-md animate-[drawer-in_200ms_ease-out] flex-col bg-white shadow-2xl ${className}`
            : `flex max-h-[90vh] w-full max-w-2xl flex-col gap-4 rounded-xl bg-white p-5 shadow-2xl sm:p-8 ${className}`
        }
      >
        {children}
      </div>
    </div>
  );
}
