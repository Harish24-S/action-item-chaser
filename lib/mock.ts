// MOCK_CALLS simulation. Id format: mock-<createdAtMs>-<scenario>-<rand>, so /api/status
// can work out progress statelessly from the id alone.
import type { CallResult, CallStatus } from "@/lib/types";

const SCENARIOS: CallResult[] = [
  {
    status: "blocked",
    blocker: "Waiting on finance to approve the vendor PO; Priya could escalate it.",
    newEta: "Wed, 30 Dec 2026",
    summary: "Blocked on PO approval from finance; can finish two days after it clears.",
  },
  {
    status: "at_risk",
    blocker: "Two other launches this week are eating into time.",
    newEta: "Mon, 28 Dec 2026",
    summary: "Running a few days late due to competing launches; new date Monday.",
  },
  {
    status: "on_track",
    blocker: "",
    newEta: "",
    summary: "On track; draft is mostly done and will be shared before the deadline.",
  },
];

let counter = 0;

export function newMockId(now = Date.now()): string {
  const scenario = counter++ % SCENARIOS.length;
  return `mock-${now}-${scenario}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Progress over ~15s. Each scenario finishes a little later so rows don't move in lockstep. */
export function mockStatus(id: string, now = Date.now()): { callStatus: CallStatus; result?: CallResult } {
  const m = /^mock-(\d+)-(\d+)-/.exec(id);
  if (!m) return { callStatus: "done", result: SCENARIOS[2] }; // old/unknown mock id
  const scenario = Number(m[2]) % SCENARIOS.length;
  const t = (now - Number(m[1])) / 1000 - scenario * 1.5; // stagger
  if (t < 2) return { callStatus: "queued" };
  if (t < 5) return { callStatus: "ringing" };
  if (t < 11) return { callStatus: "in_progress" };
  if (t < 15) return { callStatus: "processing" };
  return { callStatus: "done", result: SCENARIOS[scenario] };
}
