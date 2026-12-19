# CLAUDE.md — Action-Item Chaser (Bolna hackathon)

Read this file at the start of every session. Keep it short. Detailed progress goes in `docs/PROGRESS.md`, not here.

## What we are building
A web app where a user pastes meeting notes → an LLM extracts action items (task, owner, deadline, context) → owners are matched to phone numbers from a team directory → user clicks "Chase all" → Bolna voice agent calls each owner and asks if they are on track → call results (status, blocker, new ETA, summary) appear on a live dashboard as green / amber / red rows → "Send recap" produces a text summary.

Hackathon: 2–3 hours total. Optimise for a reliable live demo, not completeness.

## Stack (do not change without asking)
- Next.js (App Router) + TypeScript + Tailwind, deployed on Vercel
- LLM for extraction + recap: OpenRouter (OpenAI-compatible). Plain `fetch` to `POST https://openrouter.ai/api/v1/chat/completions`, header `Authorization: Bearer <OPENROUTER_API_KEY>`, optional headers `HTTP-Referer` (app URL) and `X-Title: Action-Item Chaser`. Model from `OPENROUTER_MODEL` (never hardcode). No SDK. All LLM calls go through `lib/llm.ts`.
- Voice: Bolna API (`https://api.bolna.ai`), key in `BOLNA_API_KEY`, agent in `BOLNA_AGENT_ID`
- No database. Rows live in React state + `localStorage`. Call status comes from polling Bolna's execution API through our own route.

## Architecture
```
app/page.tsx                 single-page UI: paste notes → table → Chase all → live status
app/api/extract/route.ts     POST notes → LLM (OpenRouter) → ActionItem[] (JSON). Falls back to sample data if no key / error
app/api/call/route.ts        POST ActionItem → Bolna POST /call with user_data → returns execution_id
app/api/status/[id]/route.ts GET → Bolna execution by id → normalised CallResult
app/api/webhook/route.ts     POST from Bolna → console.log raw payload (for debugging only)
app/api/recap/route.ts       POST rows → LLM (OpenRouter) → short recap text
lib/llm.ts                   chatJSON(system, user) and chatText(system, user) via OpenRouter; 20s timeout; strips ```json fences; one retry on invalid JSON
lib/types.ts                 ActionItem, CallResult, Row types
lib/bolna.ts                 all Bolna fetch calls + parseExecution() (single place that reads payload shape)
lib/team.ts                  loads team directory, fuzzy-matches owner name → phone
data/team.example.json       sample directory; real data/team.json is gitignored
data/sample-notes/*.md       3 sample meeting notes for demo
bolna/agent-prompt.md        the system prompt pasted into the Bolna agent
docs/PROGRESS.md             step log, decisions, open issues
docs/bolna-payload-sample.json  real execution payload captured from a test call
```

## Key types
```ts
type ActionItem = { id: string; task: string; owner: string; phone: string | null; deadline: string; context: string; meeting: string };
type CallStatus = 'idle' | 'queued' | 'ringing' | 'in_progress' | 'processing' | 'done' | 'no_answer' | 'failed';
type CallResult = { status: 'on_track' | 'at_risk' | 'blocked' | 'unknown'; blocker: string; newEta: string; summary: string };
type Row = ActionItem & { executionId?: string; callStatus: CallStatus; result?: CallResult };
```

## Bolna facts (verified — trust these over memory)
- Place call: `POST https://api.bolna.ai/call`, header `Authorization: Bearer <BOLNA_API_KEY>`, body `{ agent_id, recipient_phone_number (E.164, e.g. +919876543210), user_data: {...} }`. Omit `from_phone_number` to use Bolna's default number. Response includes `execution_id`.
- `user_data` keys fill `{variable}` placeholders in the agent prompt.
- Get execution: check current Bolna docs (https://www.bolna.ai/docs) for the exact path before coding; do not guess.
- Extractions are NESTED: `extracted_data["<Category>"]["<Field>"]` and each value is an object with `objective` / `subjective`, not a plain string. Legacy flat keys and `custom_extractions` return null. Our category name is `Followup`, fields `status`, `blocker`, `new_eta`, `summary`.
- Extraction runs after the call ends, so there is a delay between "call completed" and data available. UI must show a "processing" state.
- Only `lib/bolna.ts#parseExecution` may read the payload shape. When the real sample in `docs/bolna-payload-sample.json` exists, it is the source of truth.

## Rules
- MOCK MODE: if `MOCK_CALLS=true`, `/api/call` and `/api/status` simulate calls (ringing → in_progress → processing → done with random realistic results over ~15s). Build and test UI in mock mode; we only have $5 of Bolna credit.
- Never log or commit API keys or phone numbers. `.env.local` and `data/team.json` are gitignored.
- Keep files small. No new dependencies without a reason in PROGRESS.md.
- Every API route returns `{ error }` with a useful message on failure; UI shows it, never crashes.
- After finishing each step: run `npm run build`, fix errors, then append a 3–5 line entry to `docs/PROGRESS.md` (what was done, what's next, open issues). Do NOT expand this CLAUDE.md except for the "Current state" line below.

## Current state
UI step 4 done — blockers-first sort, CSV export, Slack-style recap (copy for Slack/email), presenter mode (P), How-it-works footer; pushed to GitHub main (not deployed by us). Next: Followup extraction on the Bolna agent, deploy, then one live call. (Update this single line after each step.)
