import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const telegram = readFileSync(new URL("../supabase/functions/telegram/index.ts", import.meta.url), "utf8");
const telegramAi = readFileSync(new URL("../supabase/functions/telegram-ai/index.ts", import.meta.url), "utf8");
const settings = readFileSync(new URL("../src/TelegramLinkPage.tsx", import.meta.url), "utf8");
const legalPage = readFileSync(new URL("../src/LegalProcessPage.tsx", import.meta.url), "utf8");
const help = telegram.match(/const USER_HELP = `([\s\S]*?)`;/)?.[1] ?? "";
const start = telegram.indexOf("async function handle(");
const handler = telegram.slice(start, telegram.indexOf("\n\nDeno.serve(", start));

test("public help covers ordinary features and omits admin-only actions", () => {
  assert.match(help, /Legal What-If — no account link needed/);
  assert.match(help, /\/whatif/);
  assert.match(help, /News — no account link needed/);
  assert.match(help, /\/news economics/);
  assert.match(help, /\/extractnews URL/);
  assert.match(help, /\/unlink/);
  assert.match(help, /\/deletehistory/);
  assert.doesNotMatch(help, /admin|leader requests|publish a club poster/i);
});

test("group privacy gate executes before account lookup", () => {
  const privacyGate = handler.indexOf('message.chat.type !== "private"');
  const accountLookup = handler.indexOf("await linked(chat)");
  assert.ok(privacyGate >= 0 && privacyGate < accountLookup);
  assert.match(handler, /Account linking and account-specific names or information are unavailable in group chats/);
});

test("unlinked users can use broad-topic news, article extraction, and public What-If", () => {
  const unauthenticatedGate = handler.indexOf("\n  if (!user) {");
  const newsRoute = handler.indexOf('command === "/news" || initialNewsIntent === "news"');
  const extractRoute = handler.indexOf('command === "/extractnews"');
  const whatIfRoute = handler.indexOf("const whatIf = text.match");
  assert.ok(extractRoute >= 0 && extractRoute < unauthenticatedGate);
  assert.ok(newsRoute >= 0 && newsRoute < unauthenticatedGate);
  assert.ok(whatIfRoute >= 0 && whatIfRoute < unauthenticatedGate);
  assert.match(handler, /currentNewsReply\(chat, user, text, text\)/);
  assert.match(handler, /Kenyan legal What-If: \$\{question\}/);
  assert.match(telegram, /includeConversationContext = true, chat\?: number, currentMessage\?: string/);
});

test("unlinked account and group requests never reach account-specific lookups", () => {
  const unauthenticatedGate = handler.indexOf("\n  if (!user) {");
  const accountSpecificResponse = handler.indexOf("I will not look up account or group details in an unlinked chat");
  const existingGroupRoute = handler.indexOf("const gr = await groups(user, text)");
  assert.ok(accountSpecificResponse > unauthenticatedGate);
  assert.ok(accountSpecificResponse < existingGroupRoute);
  assert.match(handler, /isGroupMembersRequest\(text\)/);
});

test("unlinking and deleting Telegram history are separate actions", () => {
  const unlinkRoute = handler.indexOf('command === "/unlink"');
  const deleteRoute = handler.indexOf('command === "/deletehistory"');
  assert.ok(unlinkRoute >= 0 && deleteRoute > unlinkRoute);
  assert.match(handler, /await unlink\(chat\)/);
  assert.match(handler, /from\("telegram_conversations"\)\.delete\(\)\.eq\("telegram_chat_id", chat\)/);
  assert.match(handler, /Your saved Telegram bot history for this private chat has been deleted/);
  assert.match(settings, /unlink_telegram_account/);
  assert.match(settings, /https:\/\/t\.me\/lawhub_ke_bot/);
  assert.doesNotMatch(handler, /command === "\/unlink" \|\| isNaturalUnlinkRequest/);
});

test("unlinked photo messages are refused before they can fall through to public AI", () => {
  const photoRefusal = handler.indexOf("if (hasPhoto && !user)");
  const unlinkedGate = handler.indexOf("\n  if (!user) {");
  assert.ok(photoRefusal >= 0 && photoRefusal < unlinkedGate);
  assert.match(handler, /I can’t process an uploaded photo from an unlinked chat/);
});

test("public AI calls require a private chat identifier and enforce a per-chat hourly limit", () => {
  assert.match(telegram, /x-lawhub-telegram-chat-id/);
  assert.match(telegramAi, /x-lawhub-telegram-chat-id/);
  assert.match(telegramAi, /This public assistant has reached its hourly question limit/);
  assert.match(telegramAi, /gte\("created_at", since\)/);
  assert.match(telegramAi, /requestedUserId \|\| null/);
});

test("Legal What-If page links to the public Telegram bot", () => {
  assert.match(legalPage, /https:\/\/t\.me\/lawhub_ke_bot/);
  assert.match(legalPage, /Open LawHub on Telegram/);
});
