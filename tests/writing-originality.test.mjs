import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/WritingOriginalityPage.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/writing-originality.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const ai = readFileSync(new URL("../src/lib/ai.ts", import.meta.url), "utf8");
const handler = readFileSync(new URL("../supabase/functions/ai/index.ts", import.meta.url), "utf8");

test("frontend exposes the writing_originality AI feature and supported uploads", () => {
  assert.match(ai, /writing_originality/);
  assert.match(page, /\.pdf/);
  assert.match(page, /\.docx/);
  assert.match(page, /\.txt/);
  assert.match(page, /\.md/);
  assert.match(page, /extractText\(file\)/);
});

test("review requires enough text and shows a percentage and confidence", () => {
  assert.match(page, /submission\.length < 300/);
  assert.match(page, /at least 300 characters/);
  assert.match(page, /Upload your assignment/);
  assert.match(page, /Assess assignment/);
  assert.match(page, /review\.ai_like_score\}%/);
  assert.match(page, /review\.confidence/);
  assert.match(page, /highlighted_passages/);
});

test("review clearly explains that a score is not proof and provides passage feedback", () => {
  assert.match(page, /not proof that a computer wrote the work/);
  assert.match(page, /Do not use this score alone to accuse, fail, or discipline/);
  assert.match(page, /Passages to discuss/);
  assert.match(page, /item\.reason/);
  assert.match(handler, /not proof that a computer was used/);
  assert.match(handler, /Quote only short passages actually present/);
});

test("the review is an independent Assignment Review entry", () => {
  assert.match(app, /id: "assignment-review", label: "Assignment review"/);
  assert.match(app, /ids: \[[^\]]*"assignment-review"/);
  assert.match(app, /view === "assignment-review"/);
  assert.match(app, /WritingOriginalityPage/);
});

test("backend obtains up to three independent opinions and excludes used routes", () => {
  assert.match(handler, /for \(let panelIndex = 0; panelIndex < 3; panelIndex \+= 1\)/);
  assert.match(handler, /oneKeyPerRoute: true/);
  assert.match(handler, /deadlineMs: 24_000/);
  assert.match(handler, /excludeProviderModels: excludedProviderModels/);
  assert.match(handler, /excludedProviderModels\.add\(`\$\{panelResult\.provider\}:\$\{panelResult\.model\}`\)/);
  assert.match(handler, /route_excluded/);
  assert.match(handler, /hasOriginalityReview\(parseJsonObject\(text\)\)/);
});

test("backend combines scores into a range and confidence level", () => {
  assert.match(handler, /Math\.round\(scores\.reduce/);
  assert.match(handler, /score_range: \{ lowest: Math\.min\(\.\.\.scores\), highest: Math\.max\(\.\.\.scores\) \}/);
  assert.match(handler, /reviews\.length < 3 \? "low"/);
  assert.match(handler, /model_agreement/);
});

test("provider credentials stay in the server-side function", () => {
  assert.doesNotMatch(page, /GEMINI_API_KEY|GROQ_API_KEY|OPENROUTER_API_KEY/);
  assert.match(ai, /args\.feature !== "writing_originality"/);
  assert.match(handler, /secretKeyEntries/);
});

test("originality page has responsive result, meter, upload, and safety styles", () => {
  assert.match(css, /originality-meter/);
  assert.match(css, /originality-highlights/);
  assert.match(css, /originality-safety/);
  assert.match(css, /@media\(max-width:850px\)/);
});
