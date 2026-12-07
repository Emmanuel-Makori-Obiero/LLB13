import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { boundedProviderTimeoutMs, combineProviderChains, DEFAULT_CHAIN, isTransientProviderFailure, modelRouteCooldownMs, orderCourseOutlineRoutes, providerCallTimeoutMs, reasoningAttemptVariants, shouldTryAlternateApiKey } from "../supabase/functions/ai/providers.ts";
import { failoverKeyCandidates, newestKeySlotsFirst, selectFastFailoverKey } from "../supabase/functions/_shared/keys.ts";

test("the AI provider chain uses current high-availability fallback model IDs", () => {
  const ids = DEFAULT_CHAIN.map(({ provider, model }) => `${provider}:${model}`);
  assert.equal(ids[0], "gemini:gemini-3.8-flash");
  assert.ok(ids.indexOf("gemini:gemini-3.1-flash-lite") < ids.indexOf("groq:openai/gpt-oss-20b"));
  assert.equal(ids[4], "groq:openai/gpt-oss-20b");
  assert.equal(ids[5], "groq:openai/gpt-oss-120b");
  assert.equal(ids[6], "openrouter:openrouter/free");
  assert.ok(!DEFAULT_CHAIN.some(({ provider }) => ["mistral", "cerebras"].includes(provider.toLowerCase())));
  for (const expected of [
    "gemini:gemini-3.8-flash",
    "groq:openai/gpt-oss-20b",
    "groq:openai/gpt-oss-120b",
    "openrouter:openrouter/free",
    "gemini:gemini-3.5-flash-lite",
  ]) assert.ok(ids.includes(expected), `missing ${expected}`);
  for (const retired of [
    "groq:llama-3.1-8b-instant",
    "groq:llama-3.3-70b-versatile",
    "gemini:gemini-3.5-flash",
    "gemini:gemini-2.5-flash",
    "gemini:gemini-2.5-flash-lite",
    "openrouter:deepseek/deepseek-v4-flash:free",
    "openrouter:openai/gpt-oss-120b:free",
    "openrouter:qwen/qwen3-32b:free",
  ]) assert.ok(!ids.includes(retired), `retired/invalid ID remains: ${retired}`);
  assert.equal(ids.indexOf("groq:openai/gpt-oss-20b") < ids.indexOf("groq:openai/gpt-oss-120b"), true);
  assert.equal(ids.indexOf("groq:openai/gpt-oss-120b") < ids.indexOf("openrouter:openrouter/free"), true, "OpenRouter is the final ordinary-text fallback");
  const identities = DEFAULT_CHAIN.map(({ provider, baseUrl, model, keyEnv }) =>
    `${provider}:${baseUrl}:${model}:${keyEnv}`,
  );
  assert.equal(new Set(identities).size, identities.length, "default chain must not contain duplicate routes");
});

test("configured duplicates are removed while alternate key sources are retained", () => {
  const first = DEFAULT_CHAIN[0];
  const duplicate = { ...first, baseUrl: `${first.baseUrl}/` };
  const alternateKey = { ...first, keyEnv: `${first.keyEnv}_SECONDARY` };
  const merged = combineProviderChains(
    [first, duplicate, alternateKey],
    [first, DEFAULT_CHAIN[1]],
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[0].keyEnv, first.keyEnv);
  assert.equal(merged[1].keyEnv, alternateKey.keyEnv);
  assert.equal(merged[2].model, DEFAULT_CHAIN[1].model);
});

test("custom chains cannot re-enable Mistral or Cerebras", () => {
  const disabled = ["Mistral", "CEREBRAS"].map((provider) => ({
    ...DEFAULT_CHAIN[0],
    provider,
    baseUrl: `https://${provider.toLowerCase()}.invalid/v1`,
  }));
  const merged = combineProviderChains(disabled, DEFAULT_CHAIN);
  assert.ok(merged.every(({ provider }) => !["mistral", "cerebras"].includes(provider.toLowerCase())));
});

test("one model attempt uses one key, and later provider models rotate through newer slots first", () => {
  const entries = [
    { slot: 0, value: "legacy" },
    { slot: 1, value: "older" },
    { slot: 7, value: "newest" },
  ];
  assert.deepEqual(newestKeySlotsFirst(entries).map(({ slot }) => slot), [7, 1, 0]);
  assert.deepEqual([0, 1, 2, 3].map((index) => selectFastFailoverKey(entries, index)?.slot), [7, 1, 0, 7]);
  assert.equal(selectFastFailoverKey([], 0), null);
});

test("each model route can fall through every configured API-key slot", () => {
  const entries = [
    { slot: 0, value: "legacy" },
    { slot: 1, value: "older" },
    { slot: 7, value: "newest" },
  ];
  assert.deepEqual(failoverKeyCandidates(entries, 0).map(({ slot }) => slot), [7, 1, 0]);
  assert.deepEqual(failoverKeyCandidates(entries, 1).map(({ slot }) => slot), [1, 0, 7]);
  assert.equal(shouldTryAlternateApiKey(401, true), true);
  assert.equal(shouldTryAlternateApiKey(403, true), true);
  assert.equal(shouldTryAlternateApiKey(402, true), true);
  assert.equal(shouldTryAlternateApiKey(429, true), true);
  for (const status of [0, 408, 425, 500, 502, 503, 504, 599]) {
    assert.equal(shouldTryAlternateApiKey(status, true), true, `should retry another key after ${status}`);
  }
  assert.equal(shouldTryAlternateApiKey(404, true), false);
  assert.equal(shouldTryAlternateApiKey(413, true), false);
  assert.equal(shouldTryAlternateApiKey(429, false), false);
  assert.equal(isTransientProviderFailure(0), true);
  assert.equal(isTransientProviderFailure(503), true);
  assert.equal(isTransientProviderFailure(429), false);
});

test("the Edge Function wires key-slot failover into the provider request loop", () => {
  const handler = readFileSync(new URL("../supabase/functions/ai/index.ts", import.meta.url), "utf8");
  assert.match(handler, /failoverKeyCandidates\(keys, cursor\)/);
  assert.match(handler, /orderCourseOutlineRoutes\(entries, preferred\)/);
  assert.match(handler, /providerCallTimeoutMs\(perCall, opts\.feature, ent\.provider, ent\.model\)/);
  assert.match(handler, /shouldTryAlternateApiKey\(res\.status, keyIndex < keyCandidates\.length - 1\)/);
  assert.match(handler, /isTransientProviderFailure\(res\.status\)/);
  assert.match(handler, /shouldTryAlternateApiKey\(0, keyIndex < keyCandidates\.length - 1\)/);
  assert.match(handler, /transientKeyRetries < 1/);
  assert.match(handler, /if \(retryWithNextKey\) continue;/);
  assert.match(handler, /invalidKeyUntil\.set\(credentialId/);
  assert.match(handler, /res\.status === 401 \|\| res\.status === 403/);
  assert.match(handler, /"X-Title": "LawHub"/);
  assert.match(handler, /"HTTP-Referer": "https:\/\/lawhub\.co\.ke"/);
  assert.doesNotMatch(handler, /"X-Title": "Group 13 Hub"/);
});

test("provider failure responses are generic and never expose route or key diagnostics", () => {
  const handler = readFileSync(new URL("../supabase/functions/ai/index.ts", import.meta.url), "utf8");
  assert.match(handler, /The configured AI providers are temporarily unavailable\. Please retry shortly\./);
  assert.doesNotMatch(handler, /Check provider keys, model IDs, and quota/);
});

test("a failed provider route advances to the next configured model/provider", () => {
  const handler = readFileSync(new URL("../supabase/functions/ai/index.ts", import.meta.url), "utf8");
  assert.match(
    handler,
    /if \(retryWithNextKey\) continue;\s*\n\s*}\s*\n\s*}\s*\n\s*throw Object\.assign\(new Error\("All AI providers are busy or unavailable"\)/,
    "the provider loop must not break out after exhausting one route",
  );
});

test("failed model routes cool down for later requests without delaying current-request failover", () => {
  assert.equal(modelRouteCooldownMs(429, 58), 60_000);
  assert.equal(modelRouteCooldownMs(401), 15 * 60_000);
  assert.equal(modelRouteCooldownMs(404), 30 * 60_000);
  assert.equal(modelRouteCooldownMs(503), 45_000);
  assert.equal(modelRouteCooldownMs(413), 0, "input-size failures should be retryable with smaller context");
});

test("ordinary provider calls are bounded between three and eight seconds", () => {
  assert.equal(boundedProviderTimeoutMs(20_000), 8_000);
  assert.equal(boundedProviderTimeoutMs(6_000), 6_000);
  assert.equal(boundedProviderTimeoutMs(1_000), 3_000);
  assert.equal(boundedProviderTimeoutMs(Number.NaN), 8_000);
});

test("large document requests get a longer but bounded model window", () => {
  assert.equal(boundedProviderTimeoutMs(undefined, 10_000), 15_000);
  assert.equal(boundedProviderTimeoutMs(8_000, 10_000), 15_000);
  assert.equal(boundedProviderTimeoutMs(30_000, 10_000), 18_000);
});

test("course outline prioritizes direct provider routes before slow free routers", () => {
  const ordered = orderCourseOutlineRoutes(DEFAULT_CHAIN);
  const ids = ordered.map(({ provider, model }) => `${provider}:${model}`);
  assert.ok(ids.indexOf("groq:openai/gpt-oss-120b") < ids.indexOf("openrouter:openrouter/free"));
  assert.ok(ids.indexOf("gemini:gemini-3.1-flash-lite") < ids.indexOf("openrouter:openrouter/free"));

  const preferred = orderCourseOutlineRoutes(DEFAULT_CHAIN, "openrouter:openrouter/free:OPENROUTER_API_KEY");
  assert.equal(preferred[0].model, "openrouter/free", "a previously successful planner route remains preferred");
});

test("course outline caps free OpenRouter timeouts so later fallbacks can run", () => {
  assert.equal(providerCallTimeoutMs(45_000, "course_outline", "openrouter", "openrouter/free"), 20_000);
  assert.equal(providerCallTimeoutMs(45_000, "course_outline", "openrouter", "google/gemma-4-31b-it:free"), 20_000);
  assert.equal(providerCallTimeoutMs(45_000, "course_outline", "groq", "openai/gpt-oss-120b"), 45_000);
  assert.equal(providerCallTimeoutMs(8_000, "chat", "openrouter", "openrouter/free"), 8_000);
});

test("exam analysis makes exactly one reasoning-mode attempt per model route", () => {
  assert.deepEqual(reasoningAttemptVariants("exam_analysis", "effort"), [false]);
  assert.deepEqual(reasoningAttemptVariants("exam_analysis", "openrouter"), [false]);
  assert.deepEqual(reasoningAttemptVariants("chat", "effort"), [true, false]);
  assert.deepEqual(reasoningAttemptVariants("chat", "none"), [false]);
});

test("course outline extraction gets a long timeout and no reasoning pass", () => {
  assert.equal(boundedProviderTimeoutMs(undefined, 40_000, "course_outline"), 45_000);
  assert.equal(boundedProviderTimeoutMs(5_000, 40_000, "course_outline"), 30_000);
  assert.equal(boundedProviderTimeoutMs(120_000, 40_000, "course_outline"), 60_000);
  assert.deepEqual(reasoningAttemptVariants("course_outline", "effort"), [false]);
});
