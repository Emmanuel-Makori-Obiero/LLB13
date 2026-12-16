import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  findLegalDocument,
  formatLegalDocumentCatalogue,
  isLegalDocumentRequest,
  legalDocumentCatalogue,
  safeLegalSourceUrl,
} from "../supabase/functions/telegram/legal-documents.ts";

const APP = "https://lawhub.example";
const root = new URL("../", import.meta.url);

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, root), "utf8"));
}

function staticFetcher(assets = {}) {
  const calls = [];
  const fetcher = async (input) => {
    const url = new URL(String(input));
    calls.push(url.pathname);
    if (!(url.pathname in assets)) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify(assets[url.pathname]), { headers: { "content-type": "application/json" } });
  };
  fetcher.calls = calls;
  return fetcher;
}

function fakeDb({ acts = [], bills = [] } = {}) {
  const reads = [];
  const writes = [];
  return {
    reads,
    writes,
    from(table) {
      const builder = {
        select(columns) { reads.push({ table, operation: "select", columns }); return this; },
        order(column, options) { reads.push({ table, operation: "order", column, options }); return this; },
        limit(count) {
          reads.push({ table, operation: "limit", count });
          return Promise.resolve({ data: table === "acts" ? acts : table === "bills" ? bills : [], error: null });
        },
        insert() { writes.push("insert"); throw new Error("Write operations are forbidden in this read-only test"); },
        update() { writes.push("update"); throw new Error("Write operations are forbidden in this read-only test"); },
        upsert() { writes.push("upsert"); throw new Error("Write operations are forbidden in this read-only test"); },
        delete() { writes.push("delete"); throw new Error("Write operations are forbidden in this read-only test"); },
      };
      return builder;
    },
  };
}

test("Telegram routes exact legal requests and catalogues before generic AI without the old sync path", async () => {
  const index = await readFile(new URL("supabase/functions/telegram/index.ts", root), "utf8");
  const legalRoute = index.indexOf("const legalReply = await legalCatalogueRequest(text)");
  const publicFallback = index.indexOf("const publicQuestion =");
  assert.ok(legalRoute >= 0 && publicFallback > legalRoute);
  assert.match(index, /legalDocumentCatalogue\(db!, APP, "bills"\)/);
  assert.match(index, /formatLegalDocumentCatalogue\(bills, "bills"\)/);
  assert.doesNotMatch(index, /syncBundledLegislation|raw\.githubusercontent\.com/);
  assert.doesNotMatch(index, /saveLegalContext|telegram_context/);
  assert.equal(isLegalDocumentRequest("open clause 2 of the Constitution Amendment Bill"), true);
});

test("bundled 2025 and 2026 Bills appear in the Telegram catalogue with resolved camel-case sourceUrl links", async () => {
  const bill2025 = await readJson("src/data/constitution-amendment-bill-2025.json");
  const bill2026 = await readJson("src/data/constitution-amendment-bill-2026.json");
  assert.ok(Array.isArray(bill2026.clauses) && bill2026.clauses.length > 0);
  assert.ok(bill2026.clauses.every((clause) => clause.number !== undefined && typeof clause.text === "string"));

  const db = fakeDb({ bills: [{
    id: "stored-copy",
    title: bill2026.title,
    short_title: "",
    bill_number: bill2026.billNumber,
    edition: bill2026.edition,
    source_url: "",
    clauses: [],
  }] });
  const fetcher = staticFetcher({
    "/legal/constitution-amendment-bill-2025.json": bill2025,
    "/legal/constitution-amendment-bill-2026.json": bill2026,
  });
  const rows = await legalDocumentCatalogue(db, APP, "bills", fetcher);
  const output = formatLegalDocumentCatalogue(rows, "bills");

  assert.match(output, new RegExp(bill2025.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(output, new RegExp(bill2026.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(output, /https:\/\/lawhub\.example\/bills\/constitution-of-kenya-amendment-bill-2025-senate-13\.pdf/);
  assert.match(output, /https:\/\/lawhub\.example\/bills\/constitution-of-kenya-amendment-bill-2026\.pdf/);
  assert.match(output, /Constitution Amendment Bill, 2026/);
  assert.equal(rows.length, 2);
  assert.deepEqual(db.writes, []);
  assert.ok(db.reads.every((call) => ["select", "order", "limit"].includes(call.operation)));
});

test("exact lookup finds a no-database-row 2026 Bill clause using the checked-in JSON schema and cites its source", async () => {
  const bill = await readJson("src/data/constitution-amendment-bill-2026.json");
  const clause = bill.clauses[0];
  const db = fakeDb();
  const fetcher = staticFetcher({ "/legal/constitution-amendment-bill-2026.json": bill });
  const result = await findLegalDocument(db, APP, `What does clause ${clause.number} of ${bill.title} say?`, fetcher);

  assert.equal(result.result.documentTitle, bill.title);
  assert.equal(result.result.number, String(clause.number));
  assert.equal(result.result.text, clause.text);
  assert.match(result.response, /Source: <a href="https:\/\/lawhub\.example\/bills\/constitution-of-kenya-amendment-bill-2026\.pdf">/);
  assert.match(result.response, /Open the document in LawHub/);
  assert.deepEqual(db.writes, []);
});

test("exact Constitution Article lookup uses the stored Constitution schema and never substitutes another article", async () => {
  const constitution = await readJson("public/legal/constitution-2010.json");
  const firstArticle = constitution.chapters.flatMap((chapter) => chapter.articles ?? [])[0];
  const db = fakeDb();
  const fetcher = staticFetcher({ "/legal/constitution-2010.json": constitution });
  const result = await findLegalDocument(db, APP, `Article ${firstArticle.number} of the Constitution of Kenya, 2010`, fetcher);
  const missing = await findLegalDocument(db, APP, "Article 9999 of the Constitution", staticFetcher({ "/legal/constitution-2010.json": constitution }));

  assert.equal(result.result.number, String(firstArticle.number));
  assert.equal(result.result.text, firstArticle.text);
  assert.match(result.response, /Source:/);
  assert.match(missing.response, /will not substitute another article/i);
  assert.deepEqual(db.writes, []);
});

test("exact title ambiguity asks for clarification rather than choosing one Bill", async () => {
  const db = fakeDb({ bills: [
    { id: "bill-2025", title: "Constitution Amendment Bill, 2025", short_title: "Constitution Amendment Bill", bill_number: "Senate Bills No. 13", edition: "2025", clauses: [{ number: "1", text: "2025 text" }] },
    { id: "bill-2026", title: "Constitution Amendment Bill, 2026", short_title: "Constitution Amendment Bill", bill_number: "Senate Bills No. 7", edition: "2026", clauses: [{ number: "1", text: "2026 text" }] },
  ] });
  const result = await findLegalDocument(db, APP, "Clause 1 of Constitution Amendment Bill", staticFetcher());

  assert.equal(result.result, undefined);
  assert.match(result.response, /more than one Bill/i);
  assert.match(result.response, /Please specify the full title or edition/);
  assert.doesNotMatch(result.response, /2025 text|2026 text/);
  assert.deepEqual(db.writes, []);
});

test("provision matching distinguishes 2 from 2A and resolves relative snake-case source_url safely", async () => {
  const db = fakeDb({ acts: [
    { id: "sample", title: "Sample Code Act", short_title: "Sample Code Act", edition: "2026", source_url: "/documents/sample-code.pdf", sections: [{ number: "2A", text: "Exact lettered section text." }] },
  ] });
  const wrong = await findLegalDocument(db, APP, "Section 2 of Sample Code Act", staticFetcher());
  const exact = await findLegalDocument(db, APP, "Section 2A of Sample Code Act", staticFetcher());

  assert.equal(wrong.result, undefined);
  assert.match(wrong.response, /does not hold text for Section 2/i);
  assert.equal(exact.result.text, "Exact lettered section text.");
  assert.equal(exact.result.url, "https://lawhub.example/documents/sample-code.pdf");
  assert.deepEqual(db.writes, []);
});

test("unsafe source schemes and credential-bearing URLs fall back to the LawHub page", () => {
  assert.equal(safeLegalSourceUrl("javascript:alert(1)", APP, "/bills"), "https://lawhub.example/bills");
  assert.equal(safeLegalSourceUrl("https://student:secret@kenyalaw.org/doc", APP, "/acts"), "https://lawhub.example/acts");
  assert.equal(safeLegalSourceUrl("https://kenyalaw.org/doc", APP, "/acts"), "https://kenyalaw.org/doc");
});
