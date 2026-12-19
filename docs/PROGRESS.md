# Progress log

## Step 1 — Scaffold (2026-12-19)
- Next.js 16 (App Router) + TS + Tailwind 4 scaffolded; folder structure from CLAUDE.md with 501 stubs for all API routes and `lib/bolna.ts`.
- Done: `lib/types.ts`, `lib/team.ts` (team.json → team.example.json fallback, full-name then first-name match), `lib/llm.ts` (OpenRouter chatJSON/chatText, 20s timeout, response_format fallback, fence stripping, one JSON retry), `.env.example`, 3 sample notes, `npm run test:llm`.
- Decisions: no new deps — test script runs on Node 24's built-in TS support (`node --env-file=.env.local scripts/test-llm.ts`); `scripts/` excluded from tsconfig. `outputFileTracingIncludes` ships `data/` with API routes on Vercel.
- Open: `data/team.json` is gitignored so it won't reach Vercel — decide how real numbers get there (e.g. env var) before deploying. `cacheComponents` is on by default in Next 16; watch for caching surprises in routes. `docs/bolna-payload-sample.json` to be captured from a real test call.
- Next: Step 2 — `/api/extract` + paste-notes UI.
- Step 1 follow-up: `.env.local` filled (OpenRouter key, model `anthropic/claude-haiku-5.5` — cheapest listed, supports response_format). `npm run test:llm` → `{ ok: true, sum: 5 }`. `data/team.json` created as a copy of the example (fake numbers — replace with real ones before live calls).

## Step 2 — Extraction (2026-12-19)
- Done: 3 messy sample notes (`q1-ops-review`, `product-launch-sync`, `hiring-standup`; replaced Step 1 placeholders). `POST /api/extract { notes, meeting }` → `{ items: ActionItem[], fallback, fallbackReason? }`; prompt gets today's date + team names (never phones), resolves relative deadlines to "Fri, 25 Dec 2026"; output validated, items without task dropped, phone via `lib/team.ts`.
- Fallback: on missing key / LLM error / invalid JSON / zero items → hand-written items from `lib/samples.ts` for the best-matching sample (meeting title, else word overlap), `fallback: true`. New `lib/dates.ts` (today in `APP_TIMEZONE`, default Asia/Kolkata).
- Tested with curl: all 3 samples via LLM (4–6 items each, owners + phones + dates correct); fallback via a dev server with an invalid key (`.claude/launch.json` → `dev-no-llm`); empty notes / bad JSON → 400 `{ error }`.
- Open: LLM sometimes adds soft items ("review dashboard", "send invite") with "No deadline" — fine for demo. Non-sample notes + LLM failure return the closest sample's items (UI should show a "sample data" banner when `fallback: true`).
- Next: Step 3 — UI (paste notes, sample picker, items table).

## Step 3 — Bolna calling (2026-12-19)
- Done: `bolna/agent-prompt.md` (system prompt with `{owner_name} {task} {deadline} {meeting} {context} {organizer_name}`, welcome line, `Followup` extraction fields status/blocker/new_eta/summary). `lib/bolna.ts#placeCall` → `POST /call` with `user_data`, E.164 check, 15s timeout, readable errors for 401/403/402/balance, 400, trial-unverified number, 404, 429. `POST /api/call { item, organizer? }` → `{ executionId, mock }`; `MOCK_CALLS=true` returns `mock-<uuid>`.
- Organizer name: request `organizer` → env `ORGANIZER_NAME` → "your team lead" (added to `.env.example`).
- Tested with curl: mock success + 400s (no phone, no task, bad JSON); real path via `dev-bad-bolna` launch config (invalid key → Bolna 403 → "rejected the API key"); bad phone → 400. No real call placed yet.
- Open: paste prompt + extraction into the Bolna dashboard and set `BOLNA_AGENT_ID`; Bolna's docs don't document the insufficient-balance response, so that mapping is a keyword guess. Get-execution path is `GET /executions/{execution_id}` (wait for `completed`, not `call-disconnected`).
- Next: `/api/status/[id]` + mock simulation, then UI.

## Step 4 — Call status (2026-12-19)
- Bolna API (docs read 2026-12-19): `GET https://api.bolna.ai/executions/{execution_id}`, `Authorization: Bearer`. `status` enum: scheduled, queued, rescheduled, initiated, ringing, in-progress, call-disconnected, completed, balance-low, busy, no-answer, canceled, failed, stopped, error. `extracted_data` is only filled at `completed` (~2–3 min after disconnect). `termination_reason` (e.g. no_answer, voicemail_reached, invalid_number, insufficient_balance) wins over `status` when they disagree.
- Mapping: scheduled/queued/rescheduled→queued; initiated/ringing→ringing; in-progress→in_progress; call-disconnected→processing; completed→done only once `extracted_data.Followup` exists (else processing; after 5 min with nothing → done/unknown); busy/no-answer→no_answer; canceled/failed/stopped/error/balance-low→failed. Agent `done` → CallResult `on_track` (type has no `done`).
- Done: `lib/bolna.ts` getExecution + parseExecution (nested Followup, objective→subjective→string, case-insensitive keys, returns optional `detail` for failures). `lib/mock.ts`: id `mock-<ms>-<scenario>-<rand>`, stateless ~15s progression, rotating blocked/at_risk/on_track, staggered 1.5s. `/api/status/[id]` → `{ callStatus, result?, detail? }`. `/api/webhook` logs pretty JSON, returns 200.
- Tested: 15 parseExecution cases (script in scratchpad); 3 mock calls polled to done with all three results; webhook JSON + non-JSON logged; real path without key → clear 500.
- Open: real payload not captured yet (`docs/bolna-payload-sample.json`) — verify Followup nesting on first real call. `BOLNA_API_KEY` still empty.
- Next: UI (paste notes → table → Chase all → live status, polling every ~3s).
- Step 4 follow-up: `BOLNA_API_KEY` added and checked (agent "Ananya" found, prompt has all 6 variables, executions API answers). Agent has NO extraction configured yet (`extraction_details: null`) — add the `Followup` category from `bolna/agent-prompt.md` §3 before the first real call, or results will come back `unknown`.

## Step 5 — UI (2026-12-19)
- Done: `app/page.tsx` loads `components/Dashboard.tsx` client-only (rows + notes draft live in localStorage, so no SSR/hydration mismatch). Components: `NotesPanel` (meeting name, notes, Load sample, Extract with spinner + error), `ItemsTable` (inline-editable task/owner/phone/deadline while idle, phone warning, delete, per-row Call / Retry / "No answer – retry" / Redial, expandable details), `StatusChip` (green/amber/red + pulsing "Analysing call…"), `SummaryBar` (on track / at risk / blocked + calls in progress). `lib/useRows.ts`: state + localStorage (`aic.rows.v1`), Chase all (sequential, 1s apart, skips rows without phone or already done), polling every 3s only while rows are active. New `GET /api/config` → `{ mock, organizer, samples }` (MOCK badge, sample dropdown).
- Fix: mock `/api/call` now runs the same E.164 check as real calls (`checkPhone` in `lib/bolna.ts`); before, "98000" "succeeded" in mock mode.
- Layout: side-by-side at ≥1536px; stacked below that with a shorter notes box and auto-scroll to the table after extract (checked at 1280×800 and 1600×1000, no horizontal overflow). Light theme only (dark-mode CSS removed) for projectors.
- Tested in browser, MOCK mode: all 3 samples extracted (6/5/4 items) and chased to done; blocked/at_risk/on_track colours + summary counts; expand row; delete row; missing phone skipped by Chase all; invalid phone → "Call failed" + message → fix → Retry; results survive reload; Reset clears rows + storage. No console errors besides the expected 400s.
- Open: mock never produces `no_answer`, so the grey "No answer – retry" button is only exercised by real calls. "Send recap" not built yet.
- Next: `/api/recap` + "Send recap" button, then one real Bolna call to capture `docs/bolna-payload-sample.json`.

## Step 6 — Recap (2026-12-19)
- Done: `POST /api/recap { rows }` → `{ recap, fallback, fallbackReason? }`. `lib/recap.ts` reduces rows to task/owner/deadline/outcome/blocker/newEta/summary (no phone numbers reach the LLM) and builds a template recap. LLM (`chatText`) writes Slack mrkdwn: bold headline, then 🔴 Blocked (blocker + who can help), 🟠 At risk (new ETA), 🟢 On track, ⚪ Not confirmed; ~120 words max. Any LLM error → template.
- UI: "📝 Send recap" appears only when no call is in flight and at least one is done; `components/RecapModal.tsx` (spinner, recap text, Copy, Close, Esc/backdrop to close, "template" note on fallback). Copy falls back to `execCommand("copy")` when the clipboard API is blocked, else tells the user to ⌘C.
- Tested: LLM recap (73 words, correct order, named the helper); template recap via `dev-no-llm` (401 → fallback); empty rows → 400; in browser, button hidden mid-chase and shown after, modal + Copy ✓ + Esc.
- Open: real Bolna call still not done; `docs/bolna-payload-sample.json` still missing.
- Next: one real Bolna test call (set `MOCK_CALLS=false`, real number in `data/team.json`, add Followup extraction to the agent), then deploy to Vercel.
