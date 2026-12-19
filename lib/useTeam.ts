"use client";
import { useCallback, useState } from "react";

export type Member = { id: string; name: string; role: string; phone: string };

const KEY = "aic.team.v1";

function load(): Member[] {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(t) ? t.filter((m) => typeof m?.name === "string") : [];
  } catch {
    return [];
  }
}

/** Browser-side team directory. Empty = the server's data/team.json is used for matching. */
export function useTeam() {
  const [team, setTeam] = useState<Member[]>(load);
  const save = useCallback((next: Member[]) => {
    setTeam(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  }, []);
  return [team, save] as const;
}
