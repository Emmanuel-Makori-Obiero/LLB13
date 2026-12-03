import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const seed = JSON.parse(read("src/data/constitution-amendment-bill-2026.json"));
const page = read("src/BillsPage.tsx");
const parser = read("src/lib/billParser.ts");
const app = read("src/App.tsx");
const actsPage = read("src/ActsPage.tsx");
const migration = read("supabase/migrations/20261203120000_bills_library.sql");
const pdf = path.join(root, "public/bills/constitution-of-kenya-amendment-bill-2026.pdf");

test("Bills seed contains the supplied metadata and source PDF", () => {
  assert.equal(seed.title, "The Constitution of Kenya (Amendment) Bill, 2026");
  assert.equal(seed.billNumber, "Senate Bills No. 7");
  assert.match(seed.gazetteIssue, /Kenya Gazette Supplement No\. 27/);
  assert.equal(seed.gazetteDate, "2nd March, 2026");
  assert.ok(fs.statSync(pdf).size > 100_000);
});

test("Bills seed has exactly five clauses in source order", () => {
  assert.equal(seed.clauses.length, 5);
  assert.deepEqual(seed.clauses.map((clause) => clause.number), [1, 2, 3, 4, 5]);
});

test("Bills clauses preserve Article 99, Article 193, and Elections Act sections 24 and 25 wording", () => {
  const text = seed.clauses.map((clause) => clause.text).join("\n");
  assert.match(text, /Article 99 of the Constitution is amended/);
  assert.match(text, /Article 193 of the Constitution is amended/);
  assert.match(text, /Section 24 of the Elections Act is amended/);
  assert.match(text, /Section 25 of the Elections Act is amended/);
  assert.match(text, /has, at any time within the five years/);
});

test("Bills seed contains memorandum and proposed constitutional/statutory text", () => {
  assert.match(seed.memorandum, /object of the legislative proposal/);
  assert.match(seed.memorandum, /conflict of interest/);
  assert.match(seed.proposedText.article99, /Qualifications and disqualifications/);
  assert.match(seed.proposedText.article193, /Qualifications for election/);
  assert.match(seed.proposedText.electionsAct24, /Section 24/);
  assert.match(seed.proposedText.electionsAct25, /Section 25/);
});

test("Bill parser preserves line content and detects uncertainty markers", () => {
  assert.match(parser, /normalizeBillText/);
  assert.match(parser, /preserveSourceText/);
  assert.match(parser, /detectBillUncertainty/);
  assert.match(parser, /unclear/);
  assert.match(parser, /Missing expected source marker/);
});

test("Bills page has typed Bill/ParsedBill flow and Supabase row mapping", () => {
  assert.match(parser, /export type ParsedBill/);
  assert.match(parser, /export type Bill = ParsedBill/);
  assert.match(page, /rowToBill/);
  assert.match(page, /from\("bills"\)/);
  assert.match(page, /clauses\.length !== 5/);
});

test("Bills route and navigation are present without removing existing law routes", () => {
  assert.match(app, /id: "bills", label: "Bills"/);
  assert.match(app, /view === "bills"/);
  assert.match(app, /ConstitutionPage/);
  assert.match(app, /ActsPage/);
  assert.match(app, /PenalCodePage/);
});

test("Bills and Acts open with document lists before their readers", () => {
  assert.match(page, /useState<string \| null>\(null\)/);
  assert.match(page, /legal-document-library/);
  assert.match(page, /Choose a Bill to read/);
  assert.match(page, /All Bills/);
  assert.match(actsPage, /useState<string \| null>\(null\)/);
  assert.match(actsPage, /Choose an Act to read/);
  assert.match(actsPage, /All Acts/);
});

test("Bill upload controls are only rendered for administrators", () => {
  assert.match(page, /\{isAdmin && <section className="acts-admin card"/);
  assert.match(page, /Choose Bill file/);
  assert.match(page, /created_by: user\.user\.id/);
  assert.match(migration, /public\.is_super_admin\(\)/);
});

test("Bills reader auto-scrolls on mobile when a clause is selected", () => {
  assert.match(page, /matchMedia\("\(max-width: 820px\)"\)/);
  assert.match(page, /scrollIntoView\(\{ behavior: "smooth", block: "start" \}\)/);
  assert.match(page, /ref=\{readerRef\}/);
});

test("Bills migration has table, JSON columns, RLS, index, and scoped storage policies", () => {
  assert.match(migration, /create table if not exists public\.bills/);
  assert.match(migration, /clauses jsonb/);
  assert.match(migration, /proposed_text jsonb/);
  assert.match(migration, /alter table public\.bills enable row level security/);
  assert.match(migration, /bills_updated_at_idx/);
  assert.match(migration, /bucket_id = 'materials'/);
  assert.match(migration, /name like 'bills\/%'/);
});
