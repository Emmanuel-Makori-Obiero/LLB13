import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("Telegram routes legal-document questions to exact source lookup before AI", async () => {
  const bot = await readFile(new URL("supabase/functions/telegram/index.ts", root), "utf8");
  const helper = await readFile(new URL("supabase/functions/telegram/legal-documents.ts", root), "utf8");
  const lookup = bot.indexOf("async function legislationText(text: string, chat?: number, user?: User)");
  const photoRoute = bot.indexOf("if (hasPhoto) return send(chat, user.user_id, await postClubPoster");
  const aiFallback = bot.indexOf("Reason carefully about this Kenyan legal question");
  assert.ok(lookup >= 0 && photoRoute > lookup && aiFallback > lookup);
  assert.match(bot, /from\("acts"\)\.select\("title,short_title,source_url,sections"\)/);
  assert.match(bot, /from\("bills"\)\.select\("title,short_title,source_url,clauses"\)/);
  assert.match(bot, /saveLegalContext\(chat, user/);
  assert.match(bot, /async function legalFollowUp\(/);
  assert.match(helper, /findLegalDocument\(/);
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
