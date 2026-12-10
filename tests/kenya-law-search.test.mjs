import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isFindCaseLawJudgmentUrl, isKenyaJudgmentSource, isVerificationChallenge, officialLawUrl, parseFindCaseLawFeed, parseResults } from "../supabase/functions/kenya-law-search/sources.ts";
import { legacyKenyaLawUrl } from "../src/lib/kenyaLawUrl.ts";
import { CURATED_UK_CASES, searchCuratedUkCases } from "../src/lib/ukCases.ts";
import { buildCaseSearchSources } from "../supabase/functions/kenya-law-search/searchSources.ts";

const worker = readFileSync(new URL("../supabase/functions/kenya-law-search/index.ts", import.meta.url), "utf8");
const searchSources = readFileSync(new URL("../supabase/functions/kenya-law-search/searchSources.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/KenyaLawCasesPage.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/kenya-law.css", import.meta.url), "utf8");

test("Telegram internal case searches validate the service key and linked user", () => {
  assert.match(worker, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(worker, /request\.headers\.get\("x-lawhub-internal-key"\) === serviceKey/);
  assert.match(worker, /request\.headers\.get\("x-lawhub-user-id"\)/);
  assert.match(worker, /auth\.admin\.getUserById\(userId\)/);
  assert.match(worker, /Please sign in before searching case law/);
  assert.ok(worker.indexOf('request.headers.get("x-lawhub-internal-key") === serviceKey') < worker.indexOf("auth.admin.getUserById(userId)"));
});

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
  const resultsPosition = page.indexOf("{results.length > 0 && (");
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

test("Find Case Law Atom parsing returns only official judgment metadata and links", () => {
  const atom = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry>
    <title>Example negligence appeal [2026] UKSC 7</title>
    <link rel="alternate" href="https://caselaw.nationalarchives.gov.uk/uksc/2026/7" />
    <author><name>Supreme Court</name></author>
    <published>2026-04-11T09:00:00Z</published>
    <tna:identifier type="ukncn">[2026] UKSC 7</tna:identifier>
  </entry><entry><title>Untrusted result</title><link rel="alternate" href="https://example.org/case/1" /></entry></feed>`;
  const results = parseFindCaseLawFeed(atom);
  assert.equal(results.length, 1);
  assert.equal(results[0].title, "Example negligence appeal [2026] UKSC 7");
  assert.equal(results[0].url, "https://caselaw.nationalarchives.gov.uk/uksc/2026/7");
  assert.equal(results[0].citation, "[2026] UKSC 7");
  assert.equal(results[0].year, "2026");
  assert.equal(results[0].court, "Supreme Court");
  assert.equal(results[0].source, "The National Archives Find Case Law");
  assert.equal(results[0].jurisdiction, "UK");
});

test("UK source URL validation rejects search endpoints and non-UK hosts", () => {
  assert.equal(isFindCaseLawJudgmentUrl("https://caselaw.nationalarchives.gov.uk/uksc/2026/7"), true);
  assert.equal(isFindCaseLawJudgmentUrl("https://caselaw.nationalarchives.gov.uk/atom.xml?query=negligence"), false);
  assert.equal(officialLawUrl("https://caselaw.nationalarchives.gov.uk/atom.xml?query=negligence"), null);
  assert.equal(officialLawUrl("https://www.bailii.org/uk/cases/UKHL/1932/100.html"), null);
  assert.equal(officialLawUrl("https://example.org/uksc/2026/7"), null);
});

test("UK search uses the official Atom API and does not fetch UK judgment text for AI", () => {
  assert.match(searchSources, /caselaw\.nationalarchives\.gov\.uk\/atom\.xml/);
  assert.match(searchSources, /searchParams\.set\("query", query\)/);
  assert.doesNotMatch(worker, /site:bailii\.org/);
  assert.match(worker, /uk_ai_summary_not_licensed/);
  assert.match(page, /if \(!isKenyaCase\(selected\)\) return/);
  assert.match(page, /Open original judgment · UK AI summaries await licence confirmation/);
  assert.match(page, /not affiliated with or endorsed by The National Archives/);
  assert.match(page, /Contains information licensed under the Open Justice - Licence v2\.0\./);
});

test("BAILII-backed UK results provide an official archive fallback", () => {
  assert.match(page, /function isBailiiUrl/);
  assert.match(page, /function officialUkSearchUrl/);
  assert.match(page, /Search official UK archive/);
  assert.match(page, /BAILII may show an anti-bot check/);
  assert.match(page, /Try original BAILII source/);
  assert.match(styles, /\.kl-result-action-primary/);
});

test("scope source construction makes upstream call counts explicit", () => {
  const kenya = buildCaseSearchSources("negligence", "kenya");
  const uk = buildCaseSearchSources("negligence", "uk");
  const all = buildCaseSearchSources("negligence", "all");
  assert.equal(kenya.length, 4, "Kenya scope uses only Kenyan discovery providers");
  assert.equal(uk.length, 1, "UK scope uses one live Find Case Law query");
  assert.equal(all.length, 5, "All scope combines the four Kenya calls and one UK call");
  assert.equal(uk[0].name, "The National Archives Find Case Law");
  assert.equal(all.filter((source) => source.format === "atom").length, 1);
  assert.ok(kenya.every((source) => source.format === "html"));
});

test("scope filtering and merge contract preserve Kenya-first ordering", () => {
  assert.match(worker, /const results = scope === "uk"\s*\n\s*\? ukResults\.slice\(0, 30\)\s*\n\s*: scope === "kenya"\s*\n\s*\? kenyaResults\.slice\(0, 30\)\s*\n\s*: \[\.\.\.kenyaResults\.slice\(0, 25\), \.\.\.ukResults\.slice\(0, 25\)\]/);
  assert.match(worker, /const scope = body\.scope === "kenya" \|\| body\.scope === "uk" \? body\.scope : "all"/);
  assert.match(worker, /failedProviders/);
});

test("live UK failure is surfaced as curated-only rather than described as live success", () => {
  assert.match(page, /Live UK search was unavailable for this query/);
  assert.match(page, /curated metadata-only results; live UK search did not succeed/);
  assert.match(page, /ukResultsAreCuratedOnly/);
  assert.match(readFileSync(new URL("../src/lib/kenyaLaw.ts", import.meta.url), "utf8"), /ukLiveUnavailable/);
  assert.match(readFileSync(new URL("../src/lib/kenyaLaw.ts", import.meta.url), "utf8"), /ukResultsAreCuratedOnly: ukLiveUnavailable && liveUk\.length === 0/);
});

test("successful live UK results are not labelled curated-only", () => {
  const client = readFileSync(new URL("../src/lib/kenyaLaw.ts", import.meta.url), "utf8");
  assert.match(client, /const ukLiveUnavailable = scope !== "kenya" && failedProviders\.includes\("The National Archives Find Case Law"\)/);
  assert.match(client, /ukResultsAreCuratedOnly: ukLiveUnavailable && liveUk\.length === 0 && mergedUk\.length > 0/);
});

test("All scope surfaces matched UK authorities before the Kenya-first result list", () => {
  assert.match(page, /const ukMatches = results\.filter\(isUkCase\)/);
  assert.match(page, /UK matches found/);
  assert.match(page, /All sources keeps Kenya results first/);
  assert.match(page, /ukMatches\.slice\(0, 4\)\.map/);
  assert.match(styles, /\.kl-uk-match-strip/);
});

test("AI judgment-text retrieval fails closed for non-Kenyan sources and redirects", () => {
  assert.equal(isKenyaJudgmentSource("https://new.kenyalaw.org/akn/ke/judgment/kehc/2024/1/eng"), true);
  assert.equal(isKenyaJudgmentSource("https://supremecourt.judiciary.go.ke/judgments/"), true);
  assert.equal(isKenyaJudgmentSource("https://caselaw.nationalarchives.gov.uk/uksc/2017/5"), false);
  assert.equal(isKenyaJudgmentSource("https://www.worldlii.org/uk/cases/UKHL/1932/100.html"), false);
  assert.equal(isKenyaJudgmentSource("https://africanlii.org/judgments/uk/1932/100"), false);
  assert.match(worker, /redirect: "manual"/);
  assert.match(worker, /non_kenyan_redirect_blocked/);
  assert.match(worker, /isKenyaJudgmentSource\(judgment\.url \|\| currentUrl\)/);
  assert.match(page, /if \(!isKenyaCase\(selected\)\) return/);
  assert.match(page, /results\.map\(\(result\) => !isKenyaCase\(result\) \?/);
});

test("the curated UK starter list finds Donoghue and Caparo for negligence without judgment text", () => {
  const results = searchCuratedUkCases("negligence");
  assert.ok(results.some((result) => result.title.includes("Donoghue v Stevenson")));
  assert.ok(results.some((result) => result.title.includes("Caparo Industries plc v Dickman")));
  assert.ok(results.every((result) => result.jurisdiction === "UK" && result.url.startsWith("https://www.bailii.org/")));
  const catalogue = readFileSync(new URL("../src/lib/ukCases.ts", import.meta.url), "utf8");
  assert.doesNotMatch(catalogue, /official judgment text|<html|<body/i);
});

test("the curated UK catalogue covers foundational subjects and links only to judgment sources", () => {
  assert.equal(CURATED_UK_CASES.length, 15);
  assert.ok(searchCuratedUkCases("corporate personality").some((result) => result.title.includes("Salomon")));
  assert.ok(searchCuratedUkCases("burden of proof").some((result) => result.title.includes("Woolmington")));
  assert.ok(searchCuratedUkCases("joint enterprise").some((result) => result.title === "R v Jogee"));
  assert.ok(searchCuratedUkCases("article 50").some((result) => result.title.includes("Miller")));
  assert.ok(CURATED_UK_CASES.every((result) => result.jurisdiction === "UK" && /^https:\/\//.test(result.url)));
  assert.equal(
    searchCuratedUkCases("joint enterprise")[0].url,
    "https://supremecourt.uk/uploads/uksc_2015_0015_judgment_e9dab4a097.pdf",
  );
});
