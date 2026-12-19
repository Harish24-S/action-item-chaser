import fs from "node:fs";
import path from "node:path";

export type TeamMember = { name: string; role: string; phone: string };

const DATA_DIR = path.join(process.cwd(), "data");

/** Loads TEAM_JSON (env, for Vercel where data/team.json is gitignored), then data/team.json, then data/team.example.json. */
export function loadTeam(): TeamMember[] {
  if (process.env.TEAM_JSON) {
    try {
      const parsed = JSON.parse(process.env.TEAM_JSON);
      if (Array.isArray(parsed)) return parsed as TeamMember[];
    } catch {
      console.warn("[team] TEAM_JSON is not valid JSON; falling back to data/team.json");
    }
  }
  for (const file of ["team.json", "team.example.json"]) {
    const p = path.join(DATA_DIR, file);
    if (!fs.existsSync(p)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
      if (Array.isArray(parsed)) return parsed as TeamMember[];
    } catch {
      // malformed file: try the next one
    }
  }
  return [];
}

const firstName = (s: string) =>
  s.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^\p{L}]/gu, "") ?? "";

/** Matches an owner name to a team member by full name, then first name (case-insensitive). */
export function findMember(owner: string, team: TeamMember[] = loadTeam()): TeamMember | null {
  const full = owner.trim().toLowerCase();
  if (!full) return null;
  const exact = team.find((m) => m.name.trim().toLowerCase() === full);
  if (exact) return exact;
  const first = firstName(owner);
  return team.find((m) => firstName(m.name) === first) ?? null;
}

export function matchPhone(owner: string, team?: TeamMember[]): string | null {
  return findMember(owner, team)?.phone ?? null;
}
