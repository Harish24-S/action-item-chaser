"use client";
// Client state for the dashboard: rows + localStorage, placing calls, polling status.
import { useCallback, useEffect, useRef, useState } from "react";
import type { ActionItem, CallResult, CallStatus, Row } from "@/lib/types";
import { isValidPhone } from "@/lib/phone";

export type UIRow = Row & {
  error?: string;
  detail?: string;
  transcript?: string;
  /** Call length from Bolna, when it reports one. */
  durationSec?: number;
  // Client-side timestamps (ms), observed while polling: placed → connected → hung up → finished.
  startedAt?: number;
  connectedAt?: number;
  endedAt?: number;
  finishedAt?: number;
};

const KEY = "aic.rows.v1";
const RUN_KEY = "aic.run.v1";
const POLL_MS = 3000;
const ACTIVE: CallStatus[] = ["queued", "ringing", "in_progress", "processing"];
export const isActive = (s: CallStatus) => ACTIVE.includes(s);
/** Rows "Chase all" will (re)call. */
export const isCallable = (r: UIRow) => isValidPhone(r.phone) && ["idle", "no_answer", "failed"].includes(r.callStatus);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Bolna account concurrency is 2 (GET /user/me → concurrency.max). A 3rd simultaneous call is rejected,
// so Chase all waits for a free line. Rows in 'processing' have hung up and no longer hold a line.
const MAX_LIVE_CALLS = 2;
const ON_LINE: CallStatus[] = ["queued", "ringing", "in_progress"];
const LINE_WAIT_MS = 5 * 60_000;

async function json<T>(res: Response): Promise<T & { error?: string }> {
  try {
    return await res.json();
  } catch {
    return { error: `Server returned ${res.status}` } as T & { error?: string };
  }
}

function loadRows(): UIRow[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return []; // corrupt storage: start empty
  }
}

/** onSettled fires once when a call leaves the active states (result, no answer, failure). */
export function useRows({ onSettled }: { onSettled?: (row: UIRow) => void } = {}) {
  const onSettledRef = useRef(onSettled);
  useEffect(() => {
    onSettledRef.current = onSettled;
  });
  // The dashboard renders client-only (see app/page.tsx), so localStorage is safe here.
  const [rows, setRows] = useState<UIRow[]>(loadRows);
  const [chasing, setChasing] = useState(false);
  const chasingRef = useRef(false);
  const rowsRef = useRef(rows);
  // When the current round of calls started (Chase all, or a lone call when nothing else is running).
  const [runStart, setRunStartState] = useState<number | null>(() => Number(localStorage.getItem(RUN_KEY)) || null);
  const setRunStart = useCallback((t: number | null) => {
    setRunStartState(t);
    if (t) localStorage.setItem(RUN_KEY, String(t));
    else localStorage.removeItem(RUN_KEY);
  }, []);

  useEffect(() => {
    rowsRef.current = rows;
    localStorage.setItem(KEY, JSON.stringify(rows));
  }, [rows]);

  const patch = useCallback((id: string, p: Partial<UIRow>) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  }, []);

  const setItems = useCallback((items: ActionItem[]) => {
    setRows(items.map((i) => ({ ...i, callStatus: "idle" as CallStatus })));
    setRunStart(null);
  }, [setRunStart]);

  const remove = useCallback((id: string) => setRows((rs) => rs.filter((r) => r.id !== id)), []);
  const reset = useCallback(() => {
    setRows([]);
    setRunStart(null);
  }, [setRunStart]);

  const call = useCallback(
    async (id: string) => {
      const row = rowsRef.current.find((r) => r.id === id);
      if (!row) return;
      const now = Date.now();
      if (!chasingRef.current && !rowsRef.current.some((r) => isActive(r.callStatus))) setRunStart(now);
      if (!row.phone?.trim()) return patch(id, { callStatus: "failed", error: "Add a phone number first.", startedAt: now, finishedAt: now });
      patch(id, {
        callStatus: "queued", error: undefined, detail: undefined, result: undefined, executionId: undefined,
        transcript: undefined, durationSec: undefined,
        startedAt: now, connectedAt: undefined, endedAt: undefined, finishedAt: undefined,
      });
      try {
        const res = await fetch("/api/call", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ item: row }),
        });
        const data = await json<{ executionId?: string }>(res);
        if (!res.ok || !data.executionId) throw new Error(data.error || "Call could not be placed.");
        patch(id, { executionId: data.executionId });
      } catch (e) {
        const p: Partial<UIRow> = { callStatus: "failed", error: (e as Error).message, finishedAt: Date.now() };
        patch(id, p);
        onSettledRef.current?.({ ...row, ...p });
      }
    },
    [patch, setRunStart],
  );

  const chaseAll = useCallback(async () => {
    setChasing(true);
    chasingRef.current = true;
    setRunStart(Date.now());
    const targets = rowsRef.current.filter(isCallable).map((r) => r.id);
    for (let i = 0; i < targets.length; i++) {
      if (i > 0) await sleep(1000);
      const waitUntil = Date.now() + LINE_WAIT_MS;
      while (rowsRef.current.filter((r) => ON_LINE.includes(r.callStatus)).length >= MAX_LIVE_CALLS && Date.now() < waitUntil)
        await sleep(1000);
      await call(targets[i]);
    }
    chasingRef.current = false;
    setChasing(false);
  }, [call, setRunStart]);

  // Poll active rows every 3s; the interval only exists while something is active.
  const hasActive = rows.some((r) => r.executionId && isActive(r.callStatus));
  useEffect(() => {
    if (!hasActive) return;
    const tick = async () => {
      const active = rowsRef.current.filter((r) => r.executionId && isActive(r.callStatus));
      await Promise.all(
        active.map(async (r) => {
          try {
            const res = await fetch(`/api/status/${encodeURIComponent(r.executionId!)}`, { cache: "no-store" });
            const data = await json<{ callStatus?: CallStatus; result?: CallResult; detail?: string; transcript?: string; durationSec?: number }>(res);
            if (!res.ok || !data.callStatus) return patch(r.id, { error: data.error || "Status check failed — retrying." });
            const cs = data.callStatus;
            const now = Date.now();
            const p: Partial<UIRow> = {
              callStatus: cs, result: data.result, detail: data.detail, error: undefined,
              transcript: data.transcript, durationSec: data.durationSec,
            };
            if (cs === "in_progress" && !r.connectedAt) p.connectedAt = now;
            if (cs !== "in_progress" && r.connectedAt && !r.endedAt && !["queued", "ringing"].includes(cs)) p.endedAt = now;
            if (!isActive(cs) && !r.finishedAt) p.finishedAt = now;
            patch(r.id, p);
            if (!isActive(cs)) onSettledRef.current?.({ ...r, ...p });
          } catch {
            patch(r.id, { error: "Network error — retrying." });
          }
        }),
      );
    };
    tick();
    const t = setInterval(tick, POLL_MS);
    return () => clearInterval(t);
  }, [hasActive, patch]);

  return { rows, chasing, runStart, setItems, patch, remove, reset, call, chaseAll };
}
