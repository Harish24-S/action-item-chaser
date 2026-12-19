// Turns the Slack mrkdwn recap (from /api/recap) into email text/HTML and renderable lines.

export type RecapLine = { kind: "headline" | "section" | "bullet" | "text" | "blank"; parts: { text: string; bold: boolean }[] };

/** "*bold* rest" → [{bold}, {plain}] (Slack single-asterisk bold). */
export function inline(text: string): RecapLine["parts"] {
  const parts: RecapLine["parts"] = [];
  const re = /\*([^*\n]+)\*/g;
  let last = 0;
  for (let m; (m = re.exec(text)); last = re.lastIndex) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), bold: false });
    parts.push({ text: m[1], bold: true });
  }
  if (last < text.length) parts.push({ text: text.slice(last), bold: false });
  return parts;
}

export function parseRecap(recap: string): RecapLine[] {
  return recap.split("\n").map((raw, i) => {
    const line = raw.trimEnd();
    if (!line.trim()) return { kind: "blank", parts: [] };
    if (/^\s*[•\-*]\s+/.test(line) && !/^\*[^*]+\*/.test(line.trim())) return { kind: "bullet", parts: inline(line.replace(/^\s*[•\-*]\s+/, "")) };
    if (/^\p{Extended_Pictographic}/u.test(line.trim())) return { kind: "section", parts: inline(line.trim()) };
    return { kind: i === 0 ? "headline" : "text", parts: inline(line) };
  });
}

const plain = (l: RecapLine) => l.parts.map((p) => p.text).join("");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Email-ready version: subject from the headline, plain text body, and matching HTML. */
export function recapEmail(recap: string): { subject: string; text: string; html: string } {
  const lines = parseRecap(recap);
  const subject = plain(lines.find((l) => l.kind !== "blank") ?? { kind: "text", parts: [] }).replace(/[:.]\s*$/, "") || "Action-item check-in";
  const text = ["Hi all,", "", ...lines.map((l) => (l.kind === "bullet" ? `  - ${plain(l)}` : plain(l))), "", "Sent from Action-Item Chaser"].join("\n");
  const html = [
    "<p>Hi all,</p>",
    ...groupHtml(lines),
    "<p style=\"color:#64748b\">Sent from Action-Item Chaser</p>",
  ].join("\n");
  return { subject, text: `Subject: ${subject}\n\n${text}`, html };
}

function groupHtml(lines: RecapLine[]): string[] {
  const out: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) out.push(`<ul>${list.join("")}</ul>`);
    list = [];
  };
  const fmt = (l: RecapLine) => l.parts.map((p) => (p.bold ? `<b>${esc(p.text)}</b>` : esc(p.text))).join("");
  for (const l of lines) {
    if (l.kind === "bullet") list.push(`<li>${fmt(l)}</li>`);
    else {
      flush();
      if (l.kind !== "blank") out.push(`<p>${fmt(l)}</p>`);
    }
  }
  flush();
  return out;
}
