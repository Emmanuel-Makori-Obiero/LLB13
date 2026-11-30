import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isVerificationChallenge, officialLawUrl, parseResults } from "../supabase/functions/kenya-law-search/sources.ts";
import { legacyKenyaLawUrl } from "../src/lib/kenyaLawUrl.ts";

const worker = readFileSync(new URL("../supabase/functions/kenya-law-search/index.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/KenyaLawCasesPage.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/kenya-law.css", import.meta.url), "utf8");

test("case search accepts any official Kenya Law judgment link, including relative links", () => {
  const html = `
    <a href="/akn/ke/judgment/kehc/2024/13655/eng@2024-10-25">Example Constitutional Petition E001 of 2024 [2024] KEHC 13655 (KLR)</a>
    <a href="https://kenyalaw.org/akn/ke/judgment/kesc/2023/12/eng">Another Party v Republic [2023] KESC 12</a>
    <a href="https://new.kenyalaw.org/akn/ke/act/2010/constitution">Constitution of Kenya</a>
    <a href="https://notkenyalaw.org/akn/ke/judgment/kehc/2024/1/eng">Untrusted result</a>`;
  const results = parseResults(html);
  assert.equal(results.length, 2);
  assert.match(results[0].url, /^https:\/\/new\.kenyalaw\.org\/akn\/ke\/judgment\//);
  assert.match(results[1].url, /^https:\/\/kenyalaw\.org\/akn\/ke\/judgment\//);
  assert.equal(officialLawUrl("https://new.kenyalaw.org/akn/ke/act/2010/constitution"), null);
});

test("official judgment link falls back to the legacy Kenya Law hostname only", () => {
  const judgmentPath = "/akn/ke/judgment/keca/2023/353/eng@2023-03-31";
  assert.equal(legacyKenyaLawUrl(`https://new.kenyalaw.org${judgmentPath}`), `https://kenyalaw.org${judgmentPath}`);
  assert.equal(legacyKenyaLawUrl(`https://kenyalaw.org${judgmentPath}`), `https://kenyalaw.org${judgmentPath}`);
  assert.equal(legacyKenyaLawUrl("https://example.com/case"), "https://example.com/case");
});

test("case results exclude official download and pagination links", () => {
  const html = `
    <a href="/akn/ke/judgment/kehc/2024/13655/eng@2024-10-25">Example Constitutional Petition E001 of 2024 [2024] KEHC 13655 (KLR)</a>
    <a href="/akn/ke/judgment/kehc/2024/13655/eng@2024-10-25/source">Download</a>
    <a href="/akn/ke/judgment/kehc/2024/13655/eng@2024-10-25#page-2">Page 2</a>`;
  const results = parseResults(html);
  assert.equal(results.length, 1);
  assert.match(results[0].url, /13655\/eng@2024-10-25$/);
  assert.equal(officialLawUrl("https://new.kenyalaw.org/akn/ke/judgment/kehc/2024/13655/eng@2024-10-25/source"), null);
  assert.equal(officialLawUrl("https://new.kenyalaw.org/akn/ke/judgment/kehc/2024/13655/eng@2024-10-25#page-2"), null);
});

test("verification challenges are detected without matching ordinary judgment language", () => {
  assert.equal(isVerificationChallenge("Max challenge attempts exceeded. Please refresh the page to try again!"), true);
  assert.equal(isVerificationChallenge("<script>window.gokuProps = {}; window.awsWafCookieDomainList = [];</script>"), true);
  assert.equal(isVerificationChallenge("The court considered a challenge to the negligence finding."), false);
  const challengeGuard = worker.indexOf("isVerificationChallenge(html)");
  const extraction = worker.indexOf("text = extractJudgmentText(html)");
  assert.ok(challengeGuard >= 0 && challengeGuard < extraction, "challenge check must happen before judgment text is extracted");
});

test("searching lists cases without requesting a brief until a result is selected", () => {
  assert.doesNotMatch(page, /summarizeCase\(found\[0\]\)/);
  assert.match(page, /onClick=\{\(\) => void summarizeCase\(result\)\}/);
});

test("no-result and unreadable-source paths never substitute a hardcoded case or summary", () => {
  assert.doesNotMatch(worker, /FALLBACK_CASES|FALLBACK_DOCUMENTS|fallbackCases|fallbackText|citationUrlCandidates|resolveCitation/);
  assert.match(worker, /results:\s*discovered\.results/);
  assert.match(worker, /bestText\.length < 100[\s\S]*?422/);
  assert.match(worker, /nature=Judgment/);
});

test("mobile search reveals results and a visible case brief with a prominent official-source action", () => {
  const briefPosition = page.indexOf("{selectedCase && (");
  const resultsPosition = page.indexOf('{results.length > 0 && <section ref={resultsRef} className="kl-results"');
  assert.ok(briefPosition >= 0 && briefPosition < resultsPosition, "selected brief must render before the results list");
  const briefMarkup = page.slice(briefPosition, resultsPosition);
  assert.match(briefMarkup, /className="kl-official-source"[\s\S]*?Open official judgment/);
  assert.match(page, /briefRef\.current\?\.scrollIntoView\(\{ behavior, block: "start" \}\)/);
  assert.match(page, /resultsRef\.current\?\.scrollIntoView\(\{ behavior, block: "start" \}\)/);
  assert.match(page, /className="kl-search-progress" role="status" aria-live="polite"/);
  assert.match(page, /Searching official case indexes/);
  assert.match(page, /aria-expanded=\{mobileNavOpen\}/);
  assert.match(styles, /@media \(max-width: 700px\)[\s\S]*?\.kl-nav\.is-open \{ display: flex; \}/);
  assert.match(styles, /\.kl-official-source \{[^}]*min-height: 42px/);
  assert.match(styles, /\.kl-progress-track span \{[^}]*animation: kl-progress/);
});
