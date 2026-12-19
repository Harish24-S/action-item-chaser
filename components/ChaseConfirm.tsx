"use client";
import { PhoneCall, X } from "lucide-react";
import { Modal } from "@/components/Modal";
import { isCallable, type UIRow } from "@/lib/useRows";

// Rough planning numbers for the confirm dialog (a follow-up call is short; Bolna bills per minute).
const MIN_PER_CALL = 1;
const USD_PER_MIN = 0.1;

export function ChaseConfirm({ rows, mock, onConfirm, onClose }: {
  rows: UIRow[]; mock: boolean; onConfirm: () => void; onClose: () => void;
}) {
  const targets = rows.filter(isCallable);
  const people = new Set(targets.map((r) => r.owner.trim().toLowerCase())).size;
  const done = rows.filter((r) => r.callStatus === "done").length;
  const noPhone = rows.filter((r) => !isCallable(r) && r.callStatus !== "done").length;
  const minutes = targets.length * MIN_PER_CALL;
  const cost = (minutes * USD_PER_MIN).toFixed(2);
  const title = people === targets.length
    ? `Call ${people} ${people === 1 ? "person" : "people"} now?`
    : `Make ${targets.length} calls to ${people} people now?`;

  return (
    <Modal label={title} onClose={onClose} className="max-w-lg">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{title}</h2>
          <p className="mt-1 text-lg text-slate-700">
            {mock ? (
              <>Mock mode: calls are simulated, no phones ring and nothing is charged.</>
            ) : (
              <>
                Est. ~{minutes} min of calls (~${cost})
              </>
            )}
          </p>
        </div>
        <button onClick={onClose} aria-label="Cancel" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-6 w-6" aria-hidden />
        </button>
      </div>

      <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto">
        {targets.map((r) => (
          <li key={r.id} className="flex items-baseline gap-2 rounded-lg bg-slate-50 px-3 py-2 text-base ring-1 ring-slate-200">
            <span className="shrink-0 font-semibold">{r.owner}</span>
            <span className="truncate text-slate-600">· {r.task}</span>
          </li>
        ))}
      </ul>

      {(done > 0 || noPhone > 0) && (
        <p className="text-base text-slate-600">
          Skipping{done > 0 && ` ${done} already done`}
          {done > 0 && noPhone > 0 && " and"}
          {noPhone > 0 && ` ${noPhone} without a valid phone`}.
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button onClick={onClose} className="rounded-xl px-5 py-3 text-lg font-semibold text-slate-700 hover:bg-slate-100">
          Cancel
        </button>
        <button
          data-autofocus
          onClick={onConfirm}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-800 px-6 py-3 text-lg font-bold text-white shadow-md hover:bg-indigo-900"
        >
          <PhoneCall className="h-5 w-5" aria-hidden /> Call {targets.length} now
        </button>
      </div>
    </Modal>
  );
}
