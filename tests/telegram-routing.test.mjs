import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const bot = await readFile(new URL("supabase/functions/telegram/index.ts", root), "utf8");
const ai = await readFile(new URL("supabase/functions/telegram-ai/index.ts", root), "utf8");
const handlerStart = bot.indexOf("async function handle(");
const handler = bot.slice(handlerStart, bot.indexOf("\n\nDeno.serve(", handlerStart));

 test("account status and greetings work before a link; ordinary unlinked messages reach public AI", () => {
  const statusBranch = handler.indexOf('command === "/status" || isAccountLinkStatusQuestion(text)');
  const greetingBranch = handler.indexOf("if (isGreeting(text))");
  const unlinkedBranch = handler.indexOf("\n  if (!user) {");
  assert.ok(statusBranch >= 0 && greetingBranch >= 0 && unlinkedBranch >= 0);
  assert.ok(statusBranch < unlinkedBranch);
  assert.ok(greetingBranch < unlinkedBranch);
  assert.match(handler, /You can chat with the AI here/);
  assert.match(handler, /const answer = await ai\(null, publicQuestion, false, chat, text\)/);
});

test("linked Library, Kenyan case-law, and scheduled-case searches remain available", () => {
  assert.match(bot, /async function library\(text: string\)/);
  assert.match(bot, /async function caseSearch\(user: User, text: string\)/);
  assert.match(bot, /async function scheduledCases\(text: string\)/);
  assert.match(handler, /await caseSearch\(user, text\)/);
  assert.match(handler, /await scheduledCases\(text\)/);
  assert.match(handler, /const results = await library\(text\)/);
});

test("Telegram delivery validates Bot API failures and safely reports delivery errors", () => {
  assert.match(bot, /payload\?\.ok === false/);
  assert.match(bot, /console\.error\("Telegram API request rejected"/);
  assert.match(bot, /throw new Error\("Telegram delivery failed"\)/);
  assert.match(bot, /parse_mode: "HTML"/);
});

test("Telegram AI receives internal authorization and separates private linked identity from public chat IDs", () => {
  assert.match(bot, /x-lawhub-internal-key/);
  assert.match(bot, /x-lawhub-telegram-chat-id/);
  assert.match(bot, /x-lawhub-user-id/);
  assert.match(ai, /requestedUserId \|\| null/);
  assert.match(ai, /Never invent a provision, document, fee, address, deadline, Bill status, signing event, or source/);
  assert.match(ai, /No verified source text was retrieved/);
});

test("single-task deletion is exposed and scoped to the linked user's task", () => {
  assert.match(bot, /delete task 2/);
  assert.match(handler, /if \(parseTodoDeleteRequest\(text\)\)/);
  assert.match(bot, /\.delete\(\)\.eq\("id", target\.id\)\.eq\("user_id", user\.user_id\)/);
  assert.match(bot, /I remove one task at a time/);
  assert.match(bot, /titleMatches\.length > 1/);
});
