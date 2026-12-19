import { BolnaError, getExecution, parseExecution } from "@/lib/bolna";
import { mockStatus } from "@/lib/mock";

/** GET /api/status/:id → { callStatus, result?, detail?, transcript?, durationSec? } */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!id) return Response.json({ error: "Missing execution id." }, { status: 400 });

  if (id.startsWith("mock-")) return Response.json(mockStatus(id));

  try {
    return Response.json(parseExecution(await getExecution(id)));
  } catch (e) {
    const status = e instanceof BolnaError ? e.status : 500;
    const error = (e as Error).message || "Failed to fetch call status";
    console.error(`[status] ${id}: ${error}`);
    return Response.json({ error }, { status });
  }
}
