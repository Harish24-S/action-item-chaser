import fs from "node:fs";
import path from "node:path";
import { resolveDue } from "./dates";

// Pre-extracted action items for the demo notes in data/sample-notes/ (first entry = first in "Load sample").
// /api/extract returns these (with { fallback: true }) whenever the LLM is unavailable.

type FallbackItem = { task: string; owner: string; due: string; context: string };
type Sample = { slug: string; title: string; items: FallbackItem[] };

export const SAMPLES: Sample[] = [
  {
    // Stage demo: 3 callable owners (Rahul, Priya, Arjun) + Meera, who is deliberately NOT in the team directory.
    // Dates pinned to the meeting (Sat 19 Dec 2026) so they don't drift with the demo day.
    slug: "demo-launch-sync",
    title: "Launch sync – FitTrack app v2",
    items: [
      { task: "Finalise payment gateway vendor shortlist with pricing comparison (Razorpay vs Cashfree)", owner: "Rahul", due: "2026-12-22", context: "Payment gateway choice is still open for the FitTrack v2 launch." },
      { task: "Get legal sign-off on T&Cs and privacy policy", owner: "Priya", due: "2026-12-23", context: "Needed before go-live; Wed EOD is the latest or the launch slips." },
      { task: "Deliver landing page copy and hero creatives", owner: "Arjun", due: "2026-12-25", context: "Designer bandwidth is tight this week." },
      { task: "Update the investor update deck with the launch timeline", owner: "Meera", due: "Next week", context: "Investors need the FitTrack v2 launch timeline." },
    ],
  },
  {
    slug: "q1-ops-review",
    title: "Q1 ops review",
    items: [
      { task: "Set up nightly auto-shutdown for the staging cluster", owner: "Arjun Mehta", due: "wed", context: "Infra costs are up ~18% QoQ, mostly from staging running overnight." },
      { task: "Get CloudLogs renewal quote and push for a 10% discount", owner: "Priya Sharma", due: "thu", context: "Contract auto-renews at list price on 1 Jan." },
      { task: "Write the postmortem for the 12 Dec payments outage", owner: "Rahul Verma", due: "tomorrow", context: "Three sev2s last month, all from the payments retry job." },
      { task: "Share the ops metrics dashboard link for feedback", owner: "Neha Iyer", due: "today", context: "Dashboard is ~80% done; Arjun and Rahul will review it." },
    ],
  },
  {
    slug: "product-launch-sync",
    title: "Product launch sync",
    items: [
      { task: "Lock pricing tier (₹499 vs ₹599)", owner: "Priya Sharma", due: "tomorrow", context: "Neha's launch assets are blocked on final pricing." },
      { task: "Deliver final hero illustrations and app store screenshots", owner: "Neha Iyer", due: "fri", context: "Needed for the 4 Jan Pulse v2 launch; waiting on pricing." },
      { task: "Run full regression on Android and iOS release candidates", owner: "Rahul Verma", due: "next wed", context: "RCs land Tuesday; launch is 4 Jan." },
      { task: "Fix push notification drops and load test at 10k rps", owner: "Arjun Mehta", due: "2026-12-31", context: "~2% drops under load; must be fixed before the go/no-go." },
    ],
  },
  {
    slug: "hiring-standup",
    title: "Hiring standup",
    items: [
      { task: "Run system design round with Kavya and send scorecard", owner: "Arjun Mehta", due: "thu", context: "Second SRE hire; 4 candidates in the pipeline." },
      { task: "Finalise senior FE job description and post on LinkedIn", owner: "Priya Sharma", due: "fri", context: "The senior FE req is open but the JD isn't posted yet." },
      { task: "Send top 5 design intern portfolios to the group", owner: "Neha Iyer", due: "mon", context: "30+ applications for the design intern role." },
      { task: "Rewrite the outdated take-home test", owner: "Rahul Verma", due: "wed", context: "Current test still uses the old API; new candidates start next week." },
    ],
  },
];

const words = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);

function sampleText(slug: string): string {
  try {
    return fs.readFileSync(path.join(process.cwd(), "data", "sample-notes", `${slug}.md`), "utf8");
  } catch {
    return "";
  }
}

/** Picks the sample that best matches the meeting title or note text. Always returns one. */
export function matchSample(notes: string, meeting = ""): Sample {
  const m = meeting.trim().toLowerCase();
  const byTitle = SAMPLES.find((s) => m && (s.title.toLowerCase() === m || s.slug === m));
  if (byTitle) return byTitle;
  const input = words(`${meeting} ${notes}`);
  let best = SAMPLES[0];
  let bestScore = -1;
  for (const s of SAMPLES) {
    const ref = words(`${s.title} ${sampleText(s.slug)}`);
    let score = 0;
    for (const w of input) if (ref.has(w)) score++;
    if (score > bestScore) [best, bestScore] = [s, score];
  }
  return best;
}

export function fallbackItems(sample: Sample) {
  return sample.items.map((i) => ({ task: i.task, owner: i.owner, deadline: resolveDue(i.due), context: i.context }));
}
