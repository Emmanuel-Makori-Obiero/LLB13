import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isCaseLawSearch, librarySearchTerms, normalizeCaseSearchQuery, rankLibraryMaterials, scheduledCaseLocationQuery, scheduledCaseWindow } from "../supabase/functions/telegram/search.ts";

const telegram = readFileSync(new URL("../supabase/functions/telegram/index.ts", import.meta.url), "utf8");
const caseWorker = readFileSync(new URL("../supabase/functions/kenya-law-search/index.ts", import.meta.url), "utf8");

const papers = [
  { id: "tort-paper", title: "GPR 3101 Torts 1 First Semester Examinations", type: "Past Paper", unit: "Torts 1", course_code: "GPR 3101", exam_session: "First Semester 2025/2026", exam_year: 2025, sharing_scope: "all" },
  { id: "constitution-paper", title: "Constitutional Law Examination", type: "Past Paper", unit: "Constitutional Law", course_code: "GPR 3102", exam_session: "First Semester 2025/2026", exam_year: 2025, sharing_scope: "all" },
  { id: "tort-notes", title: "Torts revision notes", type: "Lecture Notes", unit: "Torts 1", course_code: "GPR 3101", exam_year: 2025, sharing_scope: "all" },
];

test("natural past-paper phrasing normalizes away filler but retains paper, topic, code, and year filters", () => {
  assert.equal(librarySearchTerms("search on past papers on torts GPR 3101 2025").join(" "), "past paper torts gpr 3101 2025");
  const results = rankLibraryMaterials(papers, librarySearchTerms("search on past papers on torts GPR 3101 2025"));
  assert.deepEqual(results.map((paper) => paper.id), ["tort-paper"]);
});

test("Library ranking requires all meaningful filters and ranks exact titles before weaker matches", () => {
  const ranked = rankLibraryMaterials(papers, librarySearchTerms("find past papers on torts"));
  assert.deepEqual(ranked.map((paper) => paper.id), ["tort-paper"]);
  assert.deepEqual(rankLibraryMaterials(papers, librarySearchTerms("find materials on negligence")), []);
});

test("every Library intent keeps the topical anchor and rejects generic descriptor matches", () => {
  const materials = [
    ...papers,
    { id: "constitution-notes", title: "Constitutional Authority notes", type: "Lecture Notes", unit: "Constitutional Law", topic: "Article 2" },
    { id: "contract-notes", title: "Contract formation notes", type: "Lecture Notes", unit: "Contract Law", topic: "Offer and acceptance" },
    { id: "criminal-guide", title: "Criminal law guide", type: "Guide", unit: "Criminal Law", topic: "Defences" },
  ];
  assert.deepEqual(rankLibraryMaterials(materials, librarySearchTerms("find me notes on torts")).map((item) => item.id), ["tort-notes"]);
  assert.deepEqual(rankLibraryMaterials(materials, librarySearchTerms("search contract law lecture notes")).map((item) => item.id), ["contract-notes"]);
  assert.deepEqual(rankLibraryMaterials(materials, librarySearchTerms("show constitutional law past papers")).map((item) => item.id), ["constitution-paper"]);
  assert.deepEqual(rankLibraryMaterials(materials, librarySearchTerms("find notes")).map((item) => item.id), []);
});

test("Kenya Case Laws requests reduce to the legal topic and are classified separately from study explanations", () => {
  assert.equal(isCaseLawSearch("find cases on negligence"), true);
  assert.equal(normalizeCaseSearchQuery("find cases on negligence"), "negligence");
  assert.equal(isCaseLawSearch("explain negligence in Kenyan law"), false);
});

test("scheduled court searches extract Nairobi and use the official cause-list endpoint", () => {
  assert.equal(scheduledCaseLocationQuery("Is there any case in a Nairobi court tomorrow?"), "Nairobi cause list");
  assert.match(telegram, /async function scheduledCases\(text: string\)/);
  assert.match(telegram, /functions\/v1\/kenya-law-search/);
  assert.match(telegram, /async function caseSearch\(user: User, text: string\)/);
  assert.match(telegram, /"x-lawhub-internal-key": KEY/);
  assert.match(telegram, /"x-lawhub-user-id": user\.user_id/);
  assert.match(telegram, /https:\/\/causelist\.court\.go\.ke\/causelist/);
  assert.doesNotMatch(caseWorker.slice(caseWorker.indexOf("function parseCauseLists"), caseWorker.indexOf("function causeListDates")), /"nairobi",\s*"milimani"/);
});

test("scheduled date ranges support today, tomorrow, this week, next week, months, weekdays, and broad upcoming requests", () => {
  const now = new Date("2026-12-09T12:00:00Z");
  assert.deepEqual(scheduledCaseWindow("cases tomorrow", now), { fromDate: "2026-12-10", toDate: "2026-12-10" });
  assert.deepEqual(scheduledCaseWindow("tomorrow or this week", now), { fromDate: "2026-12-10", toDate: "2026-12-13" });
  assert.deepEqual(scheduledCaseWindow("this week", now), { fromDate: "2026-12-09", toDate: "2026-12-13" });
  assert.deepEqual(scheduledCaseWindow("next week", now), { fromDate: "2026-12-14", toDate: "2026-12-20" });
  assert.deepEqual(scheduledCaseWindow("upcoming cases", now), { fromDate: "2026-12-09", toDate: "2027-01-08" });
  assert.deepEqual(scheduledCaseWindow("between 2026-12-11 and 2026-12-15", now), { fromDate: "2026-12-11", toDate: "2026-12-15" });
});

test("Kenya Law internal access remains server-only and keeps the signed-in-user check", () => {
  assert.match(caseWorker, /request\.headers\.get\("x-lawhub-internal-key"\) === serviceKey/);
  assert.match(caseWorker, /serviceClient\.auth\.admin\.getUserById\(userId\)/);
  assert.match(caseWorker, /if \(!data\.user\) return json\(\{ error: "Please sign in before searching case law\." \}, 401\)/);
  assert.match(telegram, /async function caseSearch\(user: User, text: string\)/);
  assert.match(telegram, /body: JSON\.stringify\(\{ query, scope: "kenya" \}\)/);
});
