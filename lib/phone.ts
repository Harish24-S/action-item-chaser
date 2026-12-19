// Client-side phone rules for the demo: Indian mobile numbers, +91 followed by 10 digits.
// (The server's checkPhone in lib/bolna.ts stays generic E.164.)
export const PHONE_HINT = "+91 followed by 10 digits";

export const normalisePhone = (p: string) => p.replace(/[\s()-]/g, "");

/** Tidies common inputs on blur: "98000 00001" → "+919800000001", "919800000001" → "+919800000001". */
export function tidyPhone(p: string): string {
  const n = normalisePhone(p);
  if (/^\d{10}$/.test(n)) return `+91${n}`;
  if (/^91\d{10}$/.test(n)) return `+${n}`;
  return n;
}

export const isValidPhone = (p?: string | null) => !!p && /^\+91\d{10}$/.test(normalisePhone(p));

export function phoneProblem(p?: string | null): "missing" | "invalid" | null {
  if (!p?.trim()) return "missing";
  return isValidPhone(p) ? null : "invalid";
}
