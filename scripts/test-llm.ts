// Smoke test for lib/llm.ts. Run: npm run test:llm  (reads .env.local)
import { chatJSON } from "../lib/llm.ts";

try {
  const out = await chatJSON<{ ok: boolean; sum: number }>(
    "You are a test endpoint. Always reply with a JSON object.",
    'Reply with {"ok": true, "sum": <the result of 2 + 3>}.',
  );
  console.log(`model: ${process.env.OPENROUTER_MODEL}`);
  console.log("result:", out);
  process.exit(out.ok === true && out.sum === 5 ? 0 : 1);
} catch (e) {
  console.error("LLM test failed:", (e as Error).message);
  process.exit(1);
}
