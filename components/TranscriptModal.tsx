"use client";
import { X } from "lucide-react";
import type { UIRow } from "@/lib/useRows";
import { Modal } from "@/components/Modal";

/** Shows the call transcript ("Speaker: text" lines get the speaker in bold). */
export function TranscriptModal({ row, onClose }: { row: UIRow; onClose: () => void }) {
  const lines = (row.transcript ?? "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
  return (
    <Modal label={`Transcript: call with ${row.owner}`} onClose={onClose}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">Call transcript</h2>
            <p className="text-base text-slate-600">
              {row.owner} · {row.task}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close transcript" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>
        <div className="flex flex-col gap-3 overflow-y-auto rounded-xl bg-slate-50 p-4 text-base leading-relaxed ring-1 ring-slate-200 sm:p-5">
          {lines.map((l, i) => {
            const m = /^([A-Za-z][\w ]{0,20}):\s*(.*)$/.exec(l);
            return (
              <p key={i}>
                {m ? (
                  <>
                    <span className="font-bold text-indigo-800">{m[1]}:</span> {m[2]}
                  </>
                ) : (
                  l
                )}
              </p>
            );
          })}
        </div>
    </Modal>
  );
}
