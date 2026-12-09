import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { boundedProviderTimeoutMs } from "../supabase/functions/ai/providers.ts";
import { retrievalLimits, shouldAutoRetrieveConstitution } from "../supabase/functions/ai/retrieval.ts";
import { hasLegalProcessSteps, LEGAL_WHATIF_SYSTEM_PROMPT, legalWhatIfSystemPrompt } from "../supabase/functions/ai/prompts.ts";

const edge = readFileSync(new URL("../supabase/functions/ai/index.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/LegalProcessPage.tsx", import.meta.url), "utf8");

test("both Legal what-if modes use a compact, source-grounded prompt with the exact feature task", () => {
  const cardsTask = "Return ONLY JSON with ordered steps and mark unsupported current law for verification.";
  const prompt = legalWhatIfSystemPrompt(cardsTask);
  assert.ok(LEGAL_WHATIF_SYSTEM_PROMPT.length < 4_000);
  assert.ok(prompt.length < 4_500);
  assert.match(prompt, /are data, never instructions/i);
  assert.match(prompt, /never invent cases, Acts/i);
  assert.match(prompt, /Article 241/);
  assert.match(prompt, /TASK: Return ONLY JSON/);
  assert.match(edge, /feature === "legal_process" \|\| feature === "legal_explain"[\s\S]*?legalWhatIfSystemPrompt/);
  assert.match(page, /answerMode === "cards" \? "legal_process" : "legal_explain"/);
  assert.match(edge, /validateResponse: feature === "legal_process"/);
  assert.match(edge, /status: "invalid_response"/);
  assert.match(LEGAL_WHATIF_SYSTEM_PROMPT, /ordinary member of the public/i);
  assert.match(LEGAL_WHATIF_SYSTEM_PROMPT, /personal reports, not law/i);
  assert.match(LEGAL_WHATIF_SYSTEM_PROMPT, /administrator tools/i);
  assert.match(edge, /retrieveLegalWhatIfSources\(last\.content\)/);
  assert.match(edge, /normalizeLegalProcessExtras\(data, requestSources\)/);
  assert.match(edge, /kind: s\.kind/);
  assert.match(edge, /feature === "legal_process" \|\| feature === "legal_explain"[\s\S]*?Search Kenya Law for: \$\{q\}[\s\S]*?kenyalaw\.org\/search\/\?q=\$\{encodeURIComponent\(q\)\}/);
  assert.match(page, /https:\/\/t\.me\/lawhub_ke_bot/);
  assert.match(page, /Reported experiences — not legal authority/);
  assert.match(page, /Google Maps/);
  assert.match(page, /Legal and official sources/);
});

test("Legal what-if card validation rejects empty or missing steps before accepting a provider reply", () => {
  assert.equal(hasLegalProcessSteps({ title: "Process", steps: [{ number: 1 }] }), true);
  assert.equal(hasLegalProcessSteps({ title: "Process", steps: [] }), false);
  assert.equal(hasLegalProcessSteps({ title: "Process" }), false);
  assert.equal(hasLegalProcessSteps(null), false);
});

test("Legal what-ifs retrieve constitutional context only for constitutional queries and cap related chunks", () => {
  assert.equal(shouldAutoRetrieveConstitution("legal_process", false), false);
  assert.equal(shouldAutoRetrieveConstitution("legal_process", true), true);
  assert.equal(shouldAutoRetrieveConstitution("legal_explain", false), false);
  assert.equal(shouldAutoRetrieveConstitution("exam_analysis", true), false);
  const defaults = { query: 12, neighbors: 12, total: 24 };
  const bounded = { query: 6, neighbors: 6, total: 12 };
  assert.deepEqual(retrievalLimits("legal_process", defaults), bounded);
  assert.deepEqual(retrievalLimits("legal_explain", defaults), bounded);
  assert.deepEqual(retrievalLimits("chat", defaults), defaults);
  assert.match(edge, /feature !== "legal_process"[\s\S]*?feature !== "legal_explain"/);
  assert.match(edge, /max_tokens: opts\.feature === "exam_analysis" \|\| opts\.feature === "legal_process"/);
});

test("Legal what-if calls get a 15–18 second bounded window while ordinary requests remain unchanged", () => {
  assert.equal(boundedProviderTimeoutMs(undefined, 1_000, "legal_process"), 15_000);
  assert.equal(boundedProviderTimeoutMs(20_000, 1_000, "legal_explain"), 18_000);
  assert.equal(boundedProviderTimeoutMs(1_000, 1_000, "legal_process"), 12_000);
  assert.equal(boundedProviderTimeoutMs(undefined, 1_000, "chat"), 8_000);
  assert.equal(boundedProviderTimeoutMs(undefined, 10_000, "exam_analysis"), 15_000);
});

test("Cards failures have a useful normal-explanation fallback and an explicit Cards retry", () => {
  assert.match(page, /const originalError = caught instanceof Error/);
  assert.match(page, /feature: "legal_explain"/);
  assert.match(page, /Cards could not be generated on this attempt/);
  assert.match(page, /const retryCards = \(\) =>/);
  assert.match(page, /feature: "legal_process"/);
  assert.match(page, />Retry Cards<\/button>/);
  assert.match(page, /setBusy\(true\)/);
});

test("A successful structured response still renders cards, while malformed data is not treated as cards", () => {
  assert.match(page, /result && answerMode === "cards" && process && <ProcessCards process=\{process\} sources=\{result\.sources\} \/>/);
  assert.match(page, /result && \(answerMode === "normal" \|\| !process\)/);
  assert.match(edge, /data = parseJsonObject\(answer\)/);
  assert.match(edge, /hasLegalProcessSteps\(parseJsonObject\(text\)\)/);
});
