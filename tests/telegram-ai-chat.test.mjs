import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const telegram = readFileSync(new URL("../supabase/functions/telegram/index.ts", import.meta.url), "utf8");
const telegramAi = readFileSync(new URL("../supabase/functions/telegram-ai/index.ts", import.meta.url), "utf8");
const telegramSettings = readFileSync(new URL("../src/TelegramLinkPage.tsx", import.meta.url), "utf8");
const legalPage = readFileSync(new URL("../src/LegalProcessPage.tsx", import.meta.url), "utf8");
const handler = telegram.slice(telegram.indexOf("async function handle("), telegram.indexOf("\n\nDeno.serve("));
const help = telegram.slice(telegram.indexOf("const USER_HELP"), telegram.indexOf("type NewsStory"));

test("public help shows ordinary features and no admin-only actions", () => {
  assert.match(help, /Legal What-If \(no account link needed\)/);
  assert.match(help, /\/whatif/);
  assert.match(help, /link your account first/);
  assert.match(help, /\/unlink/);
  assert.match(help, /\/deletehistory/);
  assert.doesNotMatch(help, /admin|leader requests|publish a club poster/i);
  assert.match(telegram, /function helpRequest\(text: string\)/);
  assert.match(handler, /helpRequest\(text\)/);
});

test("public greetings invite a legal question without revealing group identity", () => {
  assert.match(handler, /You can ask me a Kenyan legal question without linking an account/);
  assert.match(help, /Ask a Kenyan legal question here/);
  assert.match(telegramAi, /Never assume the user is in Group 13, belongs to a particular group, or follows a specific curriculum/);
  assert.match(telegramAi, /You have no access to LawHub accounts, groups, or member lists/);
});

test("unlinked /whatif and natural private questions use public legal mode", () => {
  assert.match(handler, /const whatIf = text\.match\(\/\^\\\/whatif/);
  assert.match(handler, /ai\(user, question, chat, inboundId, "legal"\)/);
  assert.match(handler, /if \(!user\) return send\(chat, null, aiMessage\(await ai\(null, text, chat, inboundId, "legal"\)\)\)/);
  assert.match(telegram, /x-lawhub-telegram-chat-id/);
  assert.match(telegram, /user \? query\.eq\("user_id", user\.user_id\) : query\.is\("user_id", null\)/);
  assert.match(telegram.slice(telegram.indexOf("async function ai("), telegram.indexOf("async function groups(")), /if \(user\) headers\["x-lawhub-user-id"\] = user\.user_id/);
});

test("public retrieval fails closed without multiple official sources and labels experiences separately", () => {
  assert.match(telegramAi, /TAVILY_API_KEY/);
  assert.match(telegramAi, /include_domains: domains/);
  assert.match(telegramAi, /official\.length < 2/);
  assert.match(telegramAi, /PERSONAL EXPERIENCE — ANECDOTAL ONLY/);
  assert.match(telegramAi, /People report|personal, date-specific anecdote/i);
  assert.match(telegramAi, /cite only sources included below/i);
  assert.match(telegramAi, /Do not invent Articles, sections, required documents, fees, offices, deadlines, or application procedures/);
});

test("office map links require an exact match to an official source name and address", () => {
  assert.match(telegramAi, /function verifiedOffice\(/);
  assert.match(telegramAi, /item\.kind === "official" && isOfficialUrl\(item\.url\)/);
  assert.match(telegramAi, /haystack\.includes\(nameNeedle\) && haystack\.includes\(addressNeedle\)/);
  assert.match(telegramAi, /google\.com\/maps\/search/);
  assert.match(telegram, /result\?\.map\?\.url/);
});

test("Telegram What-If links use the confirmed public bot URL", () => {
  assert.match(telegram, /https:\/\/t\.me\/lawhub_ke_bot/);
  assert.match(legalPage, /https:\/\/t\.me\/lawhub_ke_bot/);
  assert.match(legalPage, /Continue in Telegram/);
  assert.match(telegramSettings, /https:\/\/t\.me\/lawhub_ke_bot/);
  assert.match(telegramSettings, /Open @lawhub_ke_bot/);
});

test("study chat remains group-neutral and Library searches remain explicit", () => {
  assert.match(telegramAi, /different universities, courses, years, and study groups/);
  assert.match(telegramAi, /Never assume the user is in Group 13/);
  assert.match(telegram, /function libraryQuery\(text: string\): string \| null/);
  assert.match(handler, /const query = libraryQuery\(text\)/);
  assert.doesNotMatch(handler, /const results = await library\(text\)/);
});

test("public news requests search any topic and return story text, source links, and article images", () => {
  assert.match(help, /News \(no account link needed\)/);
  assert.match(telegram, /function newsRequest\(text: string\)/);
  assert.match(telegram, /topic: "news"/);
  assert.match(telegram, /include_images: true/);
  assert.match(telegram, /include_image_descriptions: true/);
  assert.match(telegram, /articleImages\(item\?\.images\)/);
  assert.match(telegram, /sendPhoto/);
  assert.match(telegram, /Latest news about \$\{topic\}/);
  const newsRoute = handler.indexOf("if (news) {");
  const unlinkedFallback = handler.indexOf("if (!user) return send(chat, null, aiMessage");
  assert.ok(newsRoute >= 0 && newsRoute < unlinkedFallback);
});

test("public article-link extraction requests article text and image URLs", () => {
  assert.match(telegram, /function extractNews\(urlValue: string\)/);
  assert.match(telegram, /tavilyRequest\("extract"/);
  assert.match(telegram, /include_published_date: true/);
  assert.match(telegram, /function publicArticleUrl\(/);
  assert.match(telegram, /publicArticleUrl\(image\?\.url \?\? image\)/);
  assert.match(telegram, /\/extractnews URL/);
});

test("case-law search is selected only for explicit search requests", () => {
  assert.match(handler, /search\|find\|look up\|show me\).*Kenyan\?/);
});

test("group chats are rejected before any Telegram account lookup", () => {
  const privacyGate = handler.indexOf('message?.chat?.type !== "private"');
  const accountLookup = handler.indexOf("await linked(chat)");
  const accountSpecificGroupRoute = handler.indexOf("const gr = await groups(user, text)");
  const authenticationGate = handler.indexOf("if (!user) return send(chat, null, aiMessage");
  assert.ok(privacyGate >= 0 && privacyGate < accountLookup);
  assert.ok(authenticationGate >= 0 && authenticationGate < accountSpecificGroupRoute);
  assert.match(handler, /Account linking and account-specific names or information are unavailable in group chats/);
});

test("unlinked users can delete this chat's history, and linked users can unlink", () => {
  const deleteCommand = handler.indexOf("const deleteHistoryRequested");
  const unlinkCommand = handler.indexOf("const unlinkRequested");
  const userHelp = handler.indexOf("USER_HELP");
  assert.ok(deleteCommand >= 0 && deleteCommand < userHelp);
  assert.ok(unlinkCommand >= 0 && unlinkCommand < userHelp);
  assert.match(handler, /from\("telegram_conversations"\)\.delete\(\)\.eq\("telegram_chat_id", chat\)/);
  assert.match(handler, /Your Telegram bot chat history for this conversation has been deleted/);
  assert.match(handler, /from\("telegram_links"\)\.delete\(\)\.eq\("telegram_chat_id", chat\)\.eq\("user_id", user\.user_id\)/);
  assert.match(telegramSettings, /<code>\/unlink<\/code>/);
  assert.match(telegramSettings, /<code>\/deletehistory<\/code>/);
  assert.match(telegramSettings, /private one-to-one chat with the bot/);
});
