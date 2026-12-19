"use client";
import { Fragment, useState } from "react";
import { ChevronRight, FileText, Phone, PhoneOff, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { PHONE_HINT, isValidPhone, phoneProblem, tidyPhone } from "@/lib/phone";
import { clock } from "@/lib/time";
import { TranscriptModal } from "@/components/TranscriptModal";
import { isActive, type UIRow } from "@/lib/useRows";
import { StatusChip, lookFor, rowAccent } from "@/components/StatusChip";

type Props = {
  rows: UIRow[];
  onPatch: (id: string, p: Partial<UIRow>) => void;
  onRemove: (id: string) => void;
  onCall: (id: string) => void;
  /** Rows whose result just landed: flash them in their colour. */
  flash?: Record<string, boolean>;
  /** Known people (Team drawer + owners already in the table) for owner suggestions and phone fill. */
  directory?: { name: string; phone: string }[];
};

const flashStyle = (row: UIRow, on?: boolean): React.CSSProperties | undefined =>
  on ? ({ "--flash": lookFor(row).flash ?? "#e0e7ff", animation: "flash 2.4s ease-out" } as React.CSSProperties) : undefined;

const phoneEditable = (r: UIRow) => ["idle", "no_answer", "failed"].includes(r.callStatus);
const OWNER_LIST = "owner-suggestions";

/** Looks like plain text; click (or Tab) to edit. */
function Cell({ value, editable, onChange, onBlur, className = "", placeholder, nowrap, label, id, list }: {
  value: string; editable: boolean; onChange: (v: string) => void; onBlur?: (v: string) => void; className?: string;
  placeholder?: string; nowrap?: boolean; label: string; id?: string; list?: string;
}) {
  if (!editable) return <span className={`${nowrap ? "whitespace-nowrap" : ""} ${className}`}>{value || "—"}</span>;
  const cls = `-mx-2 -my-1 block w-[calc(100%+1rem)] cursor-text rounded-lg border border-transparent bg-transparent px-2 py-1 outline-none hover:border-dashed hover:border-slate-400 hover:bg-white focus:border-solid focus:border-indigo-600 focus:bg-white focus:ring-4 focus:ring-indigo-100 ${className}`;
  const common = { id, "aria-label": label, title: `Click to edit ${label.toLowerCase()}`, value, placeholder };
  if (nowrap)
    return <input {...common} list={list} autoComplete="off" onChange={(e) => onChange(e.target.value)} onBlur={(e) => onBlur?.(e.target.value)} className={cls} />;
  return (
    <textarea
      {...common}
      rows={1}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
      onBlur={(e) => onBlur?.(e.target.value)}
      className={`field-sizing-content resize-none ${cls}`}
    />
  );
}

function PhoneCell({ row, onPatch, ctx }: { row: UIRow; onPatch: Props["onPatch"]; ctx: string }) {
  const phone = row.phone ?? "";
  const problem = phoneProblem(phone);
  const editable = phoneEditable(row);
  const id = `phone-${ctx}-${row.id}`;
  return (
    <>
      <Cell
        id={id}
        label={`Phone for ${row.owner || "owner"}`}
        value={phone}
        editable={editable}
        placeholder="+91…"
        nowrap
        className="font-mono tabular-nums"
        onChange={(v) => onPatch(row.id, { phone: v || null })}
        onBlur={(v) => v && onPatch(row.id, { phone: tidyPhone(v) })}
      />
      {problem && (
        <button
          type="button"
          onClick={() => document.getElementById(id)?.focus()}
          disabled={!editable}
          title={problem === "missing" ? "No phone number: this row is skipped by Chase all" : `Use ${PHONE_HINT}: this row is skipped by Chase all`}
          className="mt-1 inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-sm font-bold text-red-800 ring-1 ring-red-300 hover:bg-red-100"
        >
          <TriangleAlert className="h-3.5 w-3.5" aria-hidden /> {problem === "missing" ? "Add phone" : "Fix phone"}
        </button>
      )}
    </>
  );
}

function OwnerCell({ row, onPatch, directory }: { row: UIRow; onPatch: Props["onPatch"]; directory: Props["directory"] }) {
  return (
    <Cell
      label="Owner"
      value={row.owner}
      editable={row.callStatus === "idle"}
      nowrap
      list={OWNER_LIST}
      onChange={(v) => {
        // Picking a known person fills in their phone too.
        const hit = directory?.find((d) => d.name.toLowerCase() === v.trim().toLowerCase() && isValidPhone(d.phone));
        onPatch(row.id, hit ? { owner: v, phone: hit.phone } : { owner: v });
      }}
    />
  );
}

function CallButton({ row, onCall }: { row: UIRow; onCall: () => void }) {
  if (isActive(row.callStatus)) return null;
  const noPhone = !isValidPhone(row.phone);
  const label = { idle: "Call", no_answer: "Retry", failed: "Retry", done: "Redial" }[row.callStatus as string] ?? "Call";
  const Icon = row.callStatus === "no_answer" ? PhoneOff : row.callStatus === "idle" ? Phone : RotateCcw;
  const style =
    row.callStatus === "no_answer"
      ? "bg-slate-200 text-slate-900 hover:bg-slate-300"
      : row.callStatus === "done"
        ? "text-slate-600 hover:bg-slate-100"
        : "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-100";
  return (
    <button
      onClick={onCall}
      disabled={noPhone}
      title={noPhone ? `Add a valid phone (${PHONE_HINT}) first` : undefined}
      aria-label={`${label} ${row.owner || "owner"}`}
      className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-base font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${style}`}
    >
      <Icon className="h-4 w-4" aria-hidden /> {label}
    </button>
  );
}

function Actions({ row, onCall, onRemove }: { row: UIRow; onCall: () => void; onRemove: () => void }) {
  return (
    <div className="flex items-center justify-end gap-1">
      <CallButton row={row} onCall={onCall} />
      {!isActive(row.callStatus) && (
        <button onClick={onRemove} aria-label={`Delete "${row.task}"`} className="presenter-hide rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700">
          <Trash2 className="h-5 w-5" aria-hidden />
        </button>
      )}
    </div>
  );
}

function Result({ row, onToggle }: { row: UIRow; onToggle: () => void }) {
  return (
    <>
      {row.error && <p className="mt-1 text-sm font-medium text-red-800">{row.error}</p>}
      {row.result && (
        <button onClick={onToggle} className="mt-2 block text-left text-base leading-snug text-slate-700 hover:text-slate-950">
          {row.result.summary || "—"}
          {row.result.newEta && <span className="mt-1 block font-bold text-slate-900">New ETA: {row.result.newEta}</span>}
        </button>
      )}
    </>
  );
}

/** Call length: Bolna's figure when present, else what we observed while polling. */
function callDuration(row: UIRow): string {
  if (row.durationSec) return clock(row.durationSec * 1000);
  if (row.connectedAt && row.endedAt) return clock(row.endedAt - row.connectedAt);
  return "";
}

function Details({ row, onTranscript }: { row: UIRow; onTranscript: (row: UIRow) => void }) {
  const r = row.result;
  const item = (label: string, value: React.ReactNode, span = false) => (
    <div className={span ? "md:col-span-2" : ""}>
      <dt className="text-sm font-bold uppercase tracking-wide text-slate-600">{label}</dt>
      <dd className="mt-1 text-base text-slate-900">{value || "—"}</dd>
    </div>
  );
  const etaChanged = !!r?.newEta && r.newEta.trim().toLowerCase() !== row.deadline.trim().toLowerCase();
  const duration = callDuration(row);
  return (
    <dl className="grid gap-4 px-4 py-4 sm:px-6 md:grid-cols-2">
      {r && item("Summary", r.summary, true)}
      {r && item("Blocker", r.blocker || (r.status === "on_track" ? "None" : ""))}
      {r &&
        item(
          "New ETA",
          etaChanged ? (
            <span className="flex flex-wrap items-baseline gap-x-2">
              <s className="text-slate-500 decoration-red-500 decoration-2">{row.deadline}</s>
              <span className="font-bold">{r.newEta}</span>
            </span>
          ) : (
            r.newEta || `${row.deadline} (unchanged)`
          ),
        )}
      {duration && item("Call duration", <span className="font-mono tabular-nums">{duration}</span>)}
      {row.transcript && (
        <div className="flex items-end">
          <button onClick={() => onTranscript(row)} className="flex items-center gap-2 text-base font-semibold text-indigo-800 underline-offset-4 hover:underline">
            <FileText className="h-5 w-5" aria-hidden /> View transcript
          </button>
        </div>
      )}
      {item("Context from meeting", row.context, true)}
      {(row.error || row.detail) && <div className="text-base text-red-800 md:col-span-2">{row.error || `Call ended: ${row.detail}`}</div>}
    </dl>
  );
}

function Toggle({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={open ? "Hide details" : "Show details"}
      aria-expanded={open}
      className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
    >
      <ChevronRight className={`h-5 w-5 transition ${open ? "rotate-90" : ""}`} aria-hidden />
    </button>
  );
}

/** Narrow screens: one card per action item. */
function RowCard({ row, open, flash, onToggle, onPatch, onRemove, onCall, onTranscript, directory }: {
  directory: Props["directory"];
  row: UIRow; open: boolean; flash?: boolean; onToggle: () => void; onPatch: Props["onPatch"]; onRemove: () => void; onCall: () => void;
  onTranscript: (row: UIRow) => void;
}) {
  const editable = row.callStatus === "idle";
  return (
    <article style={flashStyle(row, flash)} className={`flex flex-col rounded-xl border-l-4 bg-white shadow-sm ring-1 ring-slate-200 ${rowAccent(row)}`}>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <StatusChip row={row} />
          <Actions row={row} onCall={onCall} onRemove={onRemove} />
        </div>
        <div className="text-lg font-semibold">
          <Cell label="Task" value={row.task} editable={editable} onChange={(v) => onPatch(row.id, { task: v })} />
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-base">
          <div className="min-w-0">
            <dt className="text-sm font-bold uppercase tracking-wide text-slate-600">Owner</dt>
            <dd><OwnerCell row={row} onPatch={onPatch} directory={directory} /></dd>
          </div>
          <div className="min-w-0">
            <dt className="text-sm font-bold uppercase tracking-wide text-slate-600">Deadline</dt>
            <dd><Cell label="Deadline" value={row.deadline} editable={editable} onChange={(v) => onPatch(row.id, { deadline: v })} /></dd>
          </div>
          <div className="presenter-hide col-span-2 min-w-0">
            <dt className="text-sm font-bold uppercase tracking-wide text-slate-600">Phone</dt>
            <dd><PhoneCell row={row} onPatch={onPatch} ctx="card" /></dd>
          </div>
        </dl>
        <Result row={row} onToggle={onToggle} />
        <button onClick={onToggle} aria-expanded={open} className="-mb-1 mt-auto flex items-center gap-1 self-start text-base font-semibold text-indigo-800">
          <ChevronRight className={`h-4 w-4 transition ${open ? "rotate-90" : ""}`} aria-hidden />
          {open ? "Hide details" : "Details"}
        </button>
      </div>
      {open && <div className="border-t border-slate-100 bg-slate-50"><Details row={row} onTranscript={onTranscript} /></div>}
    </article>
  );
}

export function ItemsTable({ rows, onPatch, onRemove, onCall, flash = {}, directory = [] }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [transcriptFor, setTranscriptFor] = useState<UIRow | null>(null);
  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  return (
    <>
      <div className="grid gap-3 md:grid-cols-2 xl:hidden">
        {rows.map((row) => (
          <RowCard
            key={row.id}
            row={row}
            open={!!open[row.id]}
            flash={flash[row.id]}
            onTranscript={setTranscriptFor}
            directory={directory}
            onToggle={() => toggle(row.id)}
            onPatch={onPatch}
            onRemove={() => onRemove(row.id)}
            onCall={() => onCall(row.id)}
          />
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-xl bg-white shadow-sm ring-1 ring-slate-200 xl:block">
        <table className="w-full text-left text-base">
          <thead className="border-b border-slate-200 bg-slate-50 text-sm font-bold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="w-10 px-3 py-3" />
              <th className="px-3 py-3">Task</th>
              <th className="px-3 py-3">Owner</th>
              <th className="presenter-hide px-3 py-3">Phone</th>
              <th className="px-3 py-3">Deadline</th>
              <th className="px-3 py-3">Status &amp; result</th>
              <th className="px-3 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const editable = row.callStatus === "idle";
              const expanded = !!open[row.id];
              return (
                <Fragment key={row.id}>
                  <tr style={flashStyle(row, flash[row.id])} className={`border-b border-l-4 border-slate-100 align-top ${rowAccent(row)} ${expanded ? "bg-slate-50" : ""}`}>
                    <td className="px-3 py-4"><Toggle open={expanded} onClick={() => toggle(row.id)} /></td>
                    <td className="min-w-56 px-3 py-4 font-semibold">
                      <Cell label="Task" value={row.task} editable={editable} onChange={(v) => onPatch(row.id, { task: v })} />
                    </td>
                    <td className="min-w-36 px-3 py-4">
                      <OwnerCell row={row} onPatch={onPatch} directory={directory} />
                    </td>
                    <td className="presenter-hide min-w-40 px-3 py-4"><PhoneCell row={row} onPatch={onPatch} ctx="table" /></td>
                    <td className="min-w-40 px-3 py-4">
                      <Cell label="Deadline" value={row.deadline} editable={editable} onChange={(v) => onPatch(row.id, { deadline: v })} />
                    </td>
                    <td className="min-w-56 px-3 py-4">
                      <StatusChip row={row} />
                      <Result row={row} onToggle={() => toggle(row.id)} />
                    </td>
                    <td className="px-3 py-4">
                      <Actions row={row} onCall={() => onCall(row.id)} onRemove={() => onRemove(row.id)} />
                    </td>
                  </tr>
                  {expanded && (
                    <tr className={`border-b border-l-4 border-slate-100 bg-slate-50 ${rowAccent(row)}`}>
                      <td colSpan={7}><Details row={row} onTranscript={setTranscriptFor} /></td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {transcriptFor && <TranscriptModal row={transcriptFor} onClose={() => setTranscriptFor(null)} />}
      <datalist id={OWNER_LIST}>
        {directory.map((d) => (
          <option key={d.name} value={d.name} />
        ))}
      </datalist>
    </>
  );
}
