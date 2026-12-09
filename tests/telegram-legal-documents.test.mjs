import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("Telegram routes legal-document questions to exact source lookup before AI", async () => {
  const bot = await readFile(new URL("supabase/functions/telegram/index.ts", root), "utf8");
  const helper = await readFile(new URL("supabase/functions/telegram/legal-documents.ts", root), "utf8");
  assert.match(bot, /findLegalDocument\(db!, APP, text\)/);
  assert.ok(bot.indexOf("findLegalDocument(db!, APP, text)") < bot.indexOf("if (hasPhoto)"));
  assert.match(helper, /from\("bills"\)\.select\("id,title,short_title,bill_number,clauses,source_url"\)/);
  assert.match(helper, /from\("acts"\)\.select\("id,title,short_title,sections,source_url"\)/);
  assert.match(helper, /constitution-2010\.json/);
  assert.match(helper, /legal-statutes-archive\.json/);
  assert.match(helper, /shortenExact\(clause\.text\)/);
  assert.match(helper, /shortenExact\(section\.text\)/);
  assert.match(helper, /shortenExact\(article\.text\)/);
  assert.match(helper, /isBillOverviewRequest/);
  assert.match(helper, /bills currently has|LawHub currently has/);
  assert.match(helper, /explanationContext/);
  assert.match(bot, /billOverview\(db!, APP, text\)/);
  assert.match(bot, /billInfo\.explanationContext/);
});

test("Telegram legal lookup distinguishes Bill clauses, Act sections, and Constitution Articles", async () => {
  const helper = await readFile(new URL("supabase/functions/telegram/legal-documents.ts", root), "utf8");
  assert.match(helper, /locator: "section" \| "article" \| "clause"/);
  assert.match(helper, /hasNamedConstitution/);
  assert.match(helper, /hasNamedBill/);
  assert.match(helper, /hasNamedAct/);
  assert.match(helper, /constitutionArticle/);
  assert.match(helper, /sectionFrom/);
  assert.match(helper, /Open the document in LawHub/);
});
