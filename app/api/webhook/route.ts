// Debug only: logs whatever Bolna posts so we can see the real payload shape.
export async function POST(req: Request) {
  const raw = await req.text();
  let pretty = raw;
  try {
    pretty = JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    // not JSON: log as-is
  }
  console.log(`[webhook] ${new Date().toISOString()}\n${pretty}`);
  return Response.json({ ok: true });
}
