// Small date helpers. "Today" is taken in APP_TIMEZONE (default Asia/Kolkata), not the server's UTC.

const TZ = process.env.APP_TIMEZONE || "Asia/Kolkata";
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** Today's date in the app timezone, as a UTC-midnight Date (safe for day arithmetic). */
export function today(): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date()); // YYYY-MM-DD
  return new Date(`${ymd}T00:00:00Z`);
}

/** e.g. "Fri, 25 Dec 2026" */
export function formatDate(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/**
 * Resolves a simple due spec to a readable date. Used for the hand-written fallback items only.
 * Supports: "today", "tomorrow", "fri", "next wed", or an ISO date "2027-01-02".
 */
export function resolveDue(spec: string, from: Date = today()): string {
  const s = spec.trim().toLowerCase();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return formatDate(new Date(`${s}T00:00:00Z`));
  if (s === "today") return formatDate(from);
  if (s === "tomorrow") return formatDate(addDays(from, 1));
  const m = s.match(/^(next\s+)?(sun|mon|tue|wed|thu|fri|sat)/);
  if (!m) return spec;
  const ahead = (DAYS.indexOf(m[2]) - from.getUTCDay() + 7) % 7 || 7;
  return formatDate(addDays(from, ahead + (m[1] ? 7 : 0)));
}
