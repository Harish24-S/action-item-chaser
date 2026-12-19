"use client";
import { Fragment, useState } from "react";
import { isActive, type UIRow } from "@/lib/useRows";
import { StatusChip, rowAccent } from "@/components/StatusChip";

const E164 = /^\+[1-9]\d{7,14}$/;

type Props = {
  rows: UIRow[];
  onPatch: (id: string, p: Partial<UIRow>) => void;
  onRemove: (id: string) => void;
  onCall: (id: string) => void;
};

function Cell({ value, editable, onChange, className = "", placeholder, nowrap }: {
  value: string; editable: boolean; onChange: (v: string) => void; className?: string; placeholder?: string; nowrap?: boolean;
}) {
  if (!editable) return <span className={`${nowrap ? "whitespace-nowrap" : ""} ${className}`}>{value || "—"}</span>;
  if (nowrap)
    return (
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`-mx-2 -my-1 block w-full rounded-lg border border-transparent bg-transparent px-2 py-1 outline-none hover:border-zinc-200 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 ${className}`}
      />
    );
  return (
    <textarea
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
      className={`field-sizing-content -mx-2 -my-1 block w-full resize-none rounded-lg border border-transparent bg-transparent px-2 py-1 outline-none hover:border-zinc-200 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 ${className}`}
    />
  );
}

function CallButton({ row, onCall }: { row: UIRow; onCall: () => void }) {
  if (isActive(row.callStatus)) return null;
  const noPhone = !row.phone?.trim();
  const label = { idle: "Call", no_answer: "No answer – retry", failed: "Retry", done: "Redial" }[row.callStatus as string] ?? "Call";
  const style =
    row.callStatus === "no_answer"
      ? "bg-zinc-200 text-zinc-800 hover:bg-zinc-300"
      : row.callStatus === "done"
        ? "text-zinc-500 hover:bg-zinc-100"
        : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100";
  return (
    <button
      onClick={onCall}
      disabled={noPhone}
      title={noPhone ? "Add a phone number first" : undefined}
      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-base font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${style}`}
    >
      {label}
    </button>
  );
}

function Details({ row }: { row: UIRow }) {
  const r = row.result;
  const item = (label: string, value?: string) => (
    <div>
      <dt className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{label}</dt>
      <dd className="mt-1 text-lg text-zinc-800">{value || "—"}</dd>
    </div>
  );
  return (
    <dl className="grid gap-5 px-6 py-5 md:grid-cols-2">
      {r && <div className="md:col-span-2">{item("Summary", r.summary)}</div>}
      {r && item("Blocker", r.blocker || (r.status === "on_track" ? "None" : ""))}
      {r && item("New ETA", r.newEta || (r.status === "on_track" ? "Original deadline" : ""))}
      {item("Context from meeting", row.context)}
      {item("Meeting", row.meeting)}
      {(row.error || row.detail) && (
        <div className="md:col-span-2 text-base text-red-700">{row.error || `Call ended: ${row.detail}`}</div>
      )}
    </dl>
  );
}

export function ItemsTable({ rows, onPatch, onRemove, onCall }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  return (
    <div className="overflow-x-auto rounded-3xl bg-white shadow-sm ring-1 ring-zinc-200">
      <table className="w-full text-left text-lg">
        <thead className="border-b border-zinc-200 text-sm font-semibold uppercase tracking-wide text-zinc-500">
          <tr>
            <th className="w-10 px-3 py-4" />
            <th className="px-3 py-4">Task</th>
            <th className="px-3 py-4">Owner</th>
            <th className="px-3 py-4">Phone</th>
            <th className="px-3 py-4">Deadline</th>
            <th className="px-3 py-4">Status &amp; result</th>
            <th className="px-3 py-4" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const editable = row.callStatus === "idle";
            const phone = row.phone ?? "";
            const phoneWarn = !phone.trim() ? "Missing" : !E164.test(phone.replace(/[\s-]/g, "")) ? "Use +91… format" : "";
            const expanded = !!open[row.id];
            return (
              <Fragment key={row.id}>
                <tr className={`border-b border-l-4 border-zinc-100 align-top ${rowAccent(row)} ${expanded ? "bg-zinc-50" : ""}`}>
                  <td className="px-3 py-4">
                    <button
                      onClick={() => toggle(row.id)}
                      aria-label={expanded ? "Collapse row" : "Expand row"}
                      className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                    >
                      <span className={`inline-block transition ${expanded ? "rotate-90" : ""}`}>▶</span>
                    </button>
                  </td>
                  <td className="min-w-60 px-3 py-4 font-medium">
                    <Cell value={row.task} editable={editable} onChange={(v) => onPatch(row.id, { task: v })} />
                  </td>
                  <td className="min-w-32 px-3 py-4">
                    <Cell value={row.owner} editable={editable} onChange={(v) => onPatch(row.id, { owner: v })} />
                  </td>
                  <td className="min-w-44 px-3 py-4">
                    <Cell
                      value={phone}
                      editable={editable || row.callStatus === "no_answer" || row.callStatus === "failed"}
                      placeholder="+91…"
                      nowrap
                      className="font-mono text-base tabular-nums"
                      onChange={(v) => onPatch(row.id, { phone: v || null })}
                    />
                    {phoneWarn && <div className="mt-1 text-sm font-medium text-amber-700">⚠ {phoneWarn}</div>}
                  </td>
                  <td className="min-w-36 px-3 py-4">
                    <Cell value={row.deadline} editable={editable} onChange={(v) => onPatch(row.id, { deadline: v })} />
                  </td>
                  <td className="min-w-60 px-3 py-4">
                    <StatusChip row={row} />
                    {row.error && <div className="mt-1 text-sm text-red-700">{row.error}</div>}
                    {row.result && (
                      <button onClick={() => toggle(row.id)} className="mt-2 block text-left text-base leading-snug text-zinc-700 hover:text-zinc-950">
                        {row.result.summary || "—"}
                        {row.result.newEta && <span className="mt-1 block font-semibold">New ETA: {row.result.newEta}</span>}
                      </button>
                    )}
                  </td>
                  <td className="px-3 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <CallButton row={row} onCall={() => onCall(row.id)} />
                      {!isActive(row.callStatus) && (
                        <button
                          onClick={() => onRemove(row.id)}
                          aria-label="Delete row"
                          className="rounded-lg px-2 py-1.5 text-xl leading-none text-zinc-400 hover:bg-red-50 hover:text-red-600"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                {expanded && (
                  <tr className={`border-b border-l-4 border-zinc-100 bg-zinc-50 ${rowAccent(row)}`}>
                    <td colSpan={7}>
                      <Details row={row} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
