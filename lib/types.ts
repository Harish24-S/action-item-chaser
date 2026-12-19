export type ActionItem = { id: string; task: string; owner: string; phone: string | null; deadline: string; context: string; meeting: string };
export type CallStatus = 'idle' | 'queued' | 'ringing' | 'in_progress' | 'processing' | 'done' | 'no_answer' | 'failed';
export type CallResult = { status: 'on_track' | 'at_risk' | 'blocked' | 'unknown'; blocker: string; newEta: string; summary: string };
export type Row = ActionItem & { executionId?: string; callStatus: CallStatus; result?: CallResult };
