"use client";
// Client state for the dashboard: rows + localStorage, placing calls, polling status.
import { useCallback, useEffect, useRef, useState } from "react";
import type { ActionItem, CallResult, CallStatus, Row } from "@/lib/types";

export type UIRow = Row & { error?: string; detail?: string };

const KEY = "aic.rows.v1";
const POLL_MS = 3000;
const ACTIVE: CallStatus[] = ["queued", "ringing", "in_progress", "processing"];
export const isActive = (s: CallStatus) => ACTIVE.includes(s);
/** Rows "Chase all" will (re)call. */
export const isCallable = (r: UIRow) => !!r.phone?.trim() && ["idle", "no_answer", "failed"].includes(r.callStatus);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

export function useRows() {
  // The dashboard renders client-only (see app/page.tsx), so localStorage is safe here.
  const [rows, setRows] = useState<UIRow[]>(loadRows);
  const [chasing, setChasing] = useState(false);
  const rowsRef = useRef(rows);

  useEffect(() => {
    rowsRef.current = rows;
    localStorage.setItem(KEY, JSON.stringify(rows));
  }, [rows]);

  const patch = useCallback((id: string, p: Partial<UIRow>) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  }, []);

  const setItems = useCallback((items: ActionItem[]) => {
    setRows(items.map((i) => ({ ...i, callStatus: "idle" as CallStatus })));
  }, []);

  const remove = useCallback((id: string) => setRows((rs) => rs.filter((r) => r.id !== id)), []);
  const reset = useCallback(() => setRows([]), []);

  const call = useCallback(
    async (id: string) => {
      const row = rowsRef.current.find((r) => r.id === id);
      if (!row) return;
      if (!row.phone?.trim()) return patch(id, { callStatus: "failed", error: "Add a phone number first." });
      patch(id, { callStatus: "queued", error: undefined, detail: undefined, result: undefined, executionId: undefined });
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
        patch(id, { callStatus: "failed", error: (e as Error).message });
      }
    },
    [patch],
  );

  const chaseAll = useCallback(async () => {
    setChasing(true);
    const targets = rowsRef.current.filter(isCallable).map((r) => r.id);
    for (let i = 0; i < targets.length; i++) {
      if (i > 0) await sleep(1000);
      await call(targets[i]);
    }
    setChasing(false);
  }, [call]);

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
            const data = await json<{ callStatus?: CallStatus; result?: CallResult; detail?: string }>(res);
            if (!res.ok || !data.callStatus) return patch(r.id, { error: data.error || "Status check failed — retrying." });
            patch(r.id, { callStatus: data.callStatus, result: data.result, detail: data.detail, error: undefined });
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

  return { rows, chasing, setItems, patch, remove, reset, call, chaseAll };
}
