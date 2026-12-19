import { BolnaError, checkPhone, placeCall } from "@/lib/bolna";
import { newMockId } from "@/lib/mock";
import type { ActionItem } from "@/lib/types";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** POST { item: ActionItem, organizer?: string } (or a bare ActionItem) → { executionId, mock } */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Request body must be JSON: { item: ActionItem }" }, { status: 400 });
  }
  const raw = (body.item ?? body) as Partial<ActionItem>;
  const item: ActionItem = {
    id: str(raw.id),
    task: str(raw.task),
    owner: str(raw.owner),
    phone: str(raw.phone) || null,
    deadline: str(raw.deadline) || "No deadline",
    context: str(raw.context),
    meeting: str(raw.meeting) || "our recent meeting",
  };
  if (!item.task || !item.owner)
    return Response.json({ error: "Action item needs a task and an owner." }, { status: 400 });

  try {
    if (process.env.MOCK_CALLS === "true") {
      checkPhone(item); // same validation as a real call, so the demo behaves the same
      return Response.json({ executionId: newMockId(), mock: true });
    }
    const executionId = await placeCall(item, str(body.organizer) || undefined);
    return Response.json({ executionId, mock: false });
  } catch (e) {
    const status = e instanceof BolnaError ? e.status : 500;
    const error = (e as Error).message || "Failed to place call";
    console.error(`[call] ${item.owner}: ${error}`); // never log phone/key
    return Response.json({ error }, { status });
  }
}
