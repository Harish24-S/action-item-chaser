import fs from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { SAMPLES } from "@/lib/samples";
import { organizerName } from "@/lib/bolna";

/** GET → { mock, organizer, samples: [{ slug, title, notes }] } — read at request time, not build time. */
export async function GET() {
  await connection();
  const samples = SAMPLES.map((s) => {
    let notes = "";
    try {
      notes = fs.readFileSync(path.join(process.cwd(), "data", "sample-notes", `${s.slug}.md`), "utf8");
    } catch {
      // missing file: sample shows with empty notes
    }
    return { slug: s.slug, title: s.title, notes };
  });
  return Response.json({ mock: process.env.MOCK_CALLS === "true", organizer: organizerName(), samples });
}
