"use client";
import { useState } from "react";
import { Download, Pencil, Plus, Trash2, TriangleAlert, Users, X } from "lucide-react";
import { Modal } from "@/components/Modal";
import type { Member } from "@/lib/useTeam";
import { PHONE_HINT, isValidPhone, phoneProblem, tidyPhone } from "@/lib/phone";

type Draft = { id: string | null; name: string; role: string; phone: string };
const EMPTY: Draft = { id: null, name: "", role: "", phone: "" };

const field =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-100";

/** Side drawer to manage the browser's team directory (used to match owners → phones on extract). */
export function TeamDrawer({ team, onChange, onClose, fromRows }: {
  team: Member[];
  onChange: (t: Member[]) => void;
  onClose: () => void;
  /** Owner/phone pairs from the current action items, offered as a one-click import. */
  fromRows: { name: string; phone: string }[];
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [touched, setTouched] = useState(false);

  const known = new Set(team.map((m) => m.name.trim().toLowerCase()));
  const importable = fromRows.filter((r) => r.name && !known.has(r.name.trim().toLowerCase()));

  const save = () => {
    setTouched(true);
    if (!draft) return;
    const phone = draft.phone.trim() ? tidyPhone(draft.phone) : "";
    if (!draft.name.trim() || (phone && !isValidPhone(phone))) return;
    const m: Member = { id: draft.id ?? crypto.randomUUID(), name: draft.name.trim(), role: draft.role.trim(), phone };
    onChange(draft.id ? team.map((x) => (x.id === draft.id ? m : x)) : [...team, m]);
    setDraft(null);
    setTouched(false);
  };

  const importRows = () =>
    onChange([...team, ...importable.map((r) => ({ id: crypto.randomUUID(), name: r.name, role: "", phone: r.phone }))]);

  const nameErr = touched && draft && !draft.name.trim() ? "Name is required" : "";
  const phoneErr = touched && draft && draft.phone.trim() && !isValidPhone(tidyPhone(draft.phone)) ? `Use ${PHONE_HINT}` : "";

  return (
    <Modal label="Team directory" onClose={onClose} side>
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <Users className="h-6 w-6 text-indigo-800" aria-hidden /> Team directory
        </h2>
        <button onClick={onClose} aria-label="Close team directory" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-6 w-6" aria-hidden />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-base text-slate-700 ring-1 ring-slate-200">
          {team.length
            ? "Used when extracting: people here are added to the server directory, and win if a name is in both."
            : "Empty: only the server's directory is used. Add people here to add or correct numbers in this browser."}
        </p>

        {team.length === 0 && !draft && (
          <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 px-4 py-8 text-center">
            <Users className="h-10 w-10 text-slate-400" aria-hidden />
            <p className="text-lg font-semibold">No one here yet</p>
            <p className="text-base text-slate-600">Add teammates so owners get the right phone number automatically.</p>
          </div>
        )}

        <ul className="flex flex-col gap-2">
          {team.map((m) => {
            const problem = phoneProblem(m.phone);
            return (
              <li key={m.id} className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold">{m.name}</p>
                  <p className="truncate text-sm text-slate-600">{m.role || "No role"}</p>
                  {problem ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-sm font-semibold text-red-800 ring-1 ring-red-300">
                      <TriangleAlert className="h-3.5 w-3.5" aria-hidden /> {problem === "missing" ? "Add phone" : "Fix phone"}
                    </span>
                  ) : (
                    <p className="font-mono text-sm tabular-nums text-slate-800">{m.phone}</p>
                  )}
                </div>
                <button
                  onClick={() => {
                    setDraft({ id: m.id, name: m.name, role: m.role, phone: m.phone });
                    setTouched(false);
                  }}
                  aria-label={`Edit ${m.name}`}
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Pencil className="h-5 w-5" aria-hidden />
                </button>
                <button
                  onClick={() => onChange(team.filter((x) => x.id !== m.id))}
                  aria-label={`Remove ${m.name}`}
                  className="rounded-lg p-2 text-slate-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-5 w-5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>

        {draft ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            className="flex flex-col gap-3 rounded-xl bg-indigo-50/60 p-4 ring-1 ring-indigo-200"
            aria-label={draft.id ? "Edit team member" : "Add team member"}
          >
            <p className="text-base font-bold">{draft.id ? "Edit member" : "New member"}</p>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-slate-700">Name</span>
              <input data-autofocus autoFocus className={field} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Priya Sharma" aria-invalid={!!nameErr} />
              {nameErr && <span className="text-sm font-semibold text-red-800">{nameErr}</span>}
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-slate-700">Role</span>
              <input className={field} value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} placeholder="Product Manager" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-slate-700">Phone</span>
              <input
                className={`${field} font-mono`}
                inputMode="tel"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                onBlur={(e) => setDraft({ ...draft, phone: tidyPhone(e.target.value) })}
                placeholder="+919876543210"
                aria-invalid={!!phoneErr}
                aria-describedby="team-phone-hint"
              />
              <span id="team-phone-hint" className={`text-sm ${phoneErr ? "font-semibold text-red-800" : "text-slate-600"}`}>
                {phoneErr || PHONE_HINT}
              </span>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDraft(null)} className="rounded-xl px-4 py-2 text-base font-semibold text-slate-700 hover:bg-white">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-indigo-800 px-5 py-2 text-base font-bold text-white hover:bg-indigo-900">
                {draft.id ? "Save" : "Add"}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setDraft(EMPTY);
                setTouched(false);
              }}
              className="flex items-center gap-2 rounded-xl bg-indigo-800 px-4 py-2.5 text-base font-bold text-white hover:bg-indigo-900"
            >
              <Plus className="h-5 w-5" aria-hidden /> Add member
            </button>
            {importable.length > 0 && (
              <button onClick={importRows} className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-base font-semibold text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-50">
                <Download className="h-5 w-5" aria-hidden /> Import {importable.length} from action items
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
