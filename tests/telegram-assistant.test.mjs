import test from "node:test";
import assert from "node:assert/strict";
import { replaceVerifiedOfficeMapMarkers } from "../supabase/functions/ai/legalWhatIfSources.ts";
import {
  formatTelegramSourceList,
  hasExplicitGroupContext,
  htmlToTelegramPlainText,
  isAccountLinkStatusQuestion,
  isAllowedTelegramNewsImageUrl,
  isGreeting,
  isGroupMembersRequest,
  isNaturalUnlinkRequest,
  isPrivateTelegramAccountCommand,
  classifyTelegramNewsIntent,
  isReferentialFollowup,
  parseTelegramCommand,
  sanitizeHistory,
  splitTelegramText,
  topicOnlySearchQuery,
} from "../supabase/functions/telegram/shared.ts";
import {
  isAllowedArticleImage,
  isAllowedNewsUrl,
  isCurrentNewsRequest,
  currentNewsSources,
  isProceduralLegalQuestion,
  extractTelegramNewsArticle,
  newsSearchQuery,
  parseGoogleNewsRss,
  resolveGoogleNewsArticleUrl,
  retrieveTelegramPublicSources,
} from "../supabase/functions/telegram-ai/sources.ts";

test("ordinary greeting and linked-account questions are recognized deterministically", () => {
  assert.equal(isGreeting("hello how are you?"), true);
  assert.equal(isGreeting("Good morning!"), true);
  assert.equal(isGreeting("hello, explain clause 2"), false);
  assert.equal(isAccountLinkStatusQuestion("Are you linked to my account?"), true);
  assert.equal(isAccountLinkStatusQuestion("Is this bot connected to LawHub?"), true);
  assert.equal(isAccountLinkStatusQuestion("How do I link my account?"), false);
  assert.equal(parseTelegramCommand("/unlink@lawhub_ke_bot"), "/unlink");
  assert.equal(isPrivateTelegramAccountCommand("/unlink", true), true);
  assert.equal(isPrivateTelegramAccountCommand("/unlink@lawhub_ke_bot", false), false);
  assert.equal(isPrivateTelegramAccountCommand("/link LH-ABCDEF1234", true), true);
  assert.equal(parseTelegramCommand("/start LH-ABCDEF1234"), "/start");
  assert.equal(isNaturalUnlinkRequest("I want to unlink it and start again"), true);
  assert.equal(isNaturalUnlinkRequest("How do I disconnect this Telegram chat?"), true);
  assert.equal(isNaturalUnlinkRequest("Explain how to unlink contract clauses"), false);
});

test("group-member matcher requires an explicit group context", () => {
  assert.equal(isGroupMembersRequest("In summary, what does it mean to people in schools?"), false);
  assert.equal(isGroupMembersRequest("What does this Bill mean to members of parliament?"), false);
  assert.equal(isGroupMembersRequest("What does the Bill say about group members?"), false);
  assert.equal(isGroupMembersRequest("Show me the study group members"), true);
  assert.equal(isGroupMembersRequest("Who is in my group?"), true);
  assert.equal(isGroupMembersRequest("List members in the LawHub group"), true);
  assert.equal(hasExplicitGroupContext("people in schools"), false);
  assert.equal(hasExplicitGroupContext("show me the study group members"), true);
  assert.equal(isReferentialFollowup("In summary, what does it mean to people in schools?"), true);
});

test("current-news intent is distinct from group news", () => {
  assert.equal(classifyTelegramNewsIntent("Latest news"), "news");
  assert.equal(classifyTelegramNewsIntent("Headlines about Ruto"), "news");
  assert.equal(classifyTelegramNewsIntent("Latest bill signed"), "news");
  assert.equal(classifyTelegramNewsIntent("Show me the latest group news"), "group-announcements");
  assert.equal(classifyTelegramNewsIntent("Show group announcements"), "group-announcements");
});

test("conversation history is bounded and direct identifiers are redacted", () => {
  const history = sanitizeHistory([
    { role: "user", content: "The Basic Education Bill, clause 2" },
    { role: "assistant", content: "Clause 2 defines the terms used." },
    { role: "user", content: "My email is student@example.com and my ID number is 123456789." },
    { role: "user", content: "/link ABCD1234" },
  ], 6, 1000);
  assert.equal(history.length, 3);
  assert.match(history[0].content, /Basic Education Bill/);
  assert.doesNotMatch(history[2].content, /student@example\.com|123456789|ABCD1234/);
  assert.match(history[2].content, /private detail/i);
});

test("Telegram output is plain text with live URLs and bounded chunks", () => {
  const plain = htmlToTelegramPlainText('<b>Source</b><br><a href="https://example.org/law">Open law</a>');
  assert.match(plain, /Source/);
  assert.match(plain, /Open law \(https:\/\/example\.org\/law\)/);
  assert.match(htmlToTelegramPlainText("[Nairobi Huduma Centre — Google Maps](https://www.google.com/maps/dir/?api=1&destination=Nairobi)"), /Google Maps \(https:\/\/www\.google\.com\/maps/);
  const chunks = splitTelegramText(`${"clause text ".repeat(900)} final`, 3600);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => Array.from(chunk).length <= 3600));
  assert.match(chunks.at(-1), /final$/);
});

test("public search topics retain legal actors while omitting personal identifiers", () => {
  const topic = topicOnlySearchQuery("Did Ruto sign the Basic Education Bill? My name is Alice Obiero, email alice@example.com, ID number 123456789");
  assert.match(topic, /Ruto/);
  assert.match(topic, /Basic Education Bill/);
  assert.doesNotMatch(topic, /Alice|Obiero|alice@example\.com|123456789/);
  assert.match(newsSearchQuery("latest news about Ruto"), /Ruto/);
  assert.doesNotMatch(newsSearchQuery("latest news about Ruto"), /Kenya/i);
  assert.match(newsSearchQuery("/news economics"), /economics/i);
  assert.match(newsSearchQuery("/news technology"), /technology/i);
  assert.match(newsSearchQuery("/news Apple"), /Apple/);
  assert.match(newsSearchQuery("/news Donald Trump"), /Donald Trump/);
  assert.match(newsSearchQuery("/news Lionel Messi"), /Lionel Messi/);
  assert.match(newsSearchQuery("Latest bill signed"), /bill.*signed/i);
  assert.doesNotMatch(newsSearchQuery("Latest bill signed"), /Kenya/i);
  assert.match(newsSearchQuery("summarize that", [{ role: "user", content: "Ruto signed the Basic Education Bill" }]), /Ruto.*Basic.*Education.*Bill/);
  assert.match(newsSearchQuery("Summarize and explain it", [{ role: "user", content: "What does clause 4 of the Basic Education Bill say?" }]), /clause.*Basic.*Education.*Bill/i);
});

test("news retrieval limits sources to known publishers and safe HTTPS images", () => {
  assert.equal(isAllowedNewsUrl("https://nation.africa/kenya/news/article"), true);
  assert.equal(isAllowedNewsUrl("https://www.theguardian.com/world/2026/dec/10/example"), true);
  assert.equal(isAllowedNewsUrl("https://www.theeastafrican.co.ke/tea/news/east-africa/example-123"), true);
  assert.equal(isAllowedNewsUrl("https://assets.citizen.digital/images/bill-signing.jpg"), true);
  assert.equal(isAllowedNewsUrl("https://nation.africa.example.com/fake"), false);
  assert.equal(isAllowedNewsUrl("https://theguardian.com.example.com/fake"), false);
  assert.equal(isAllowedNewsUrl("http://nation.africa/article"), false);
  assert.equal(isAllowedTelegramNewsImageUrl("https://images.nation.africa/image.jpg"), true);
  assert.equal(isAllowedArticleImage("https://images.nation.africa/image.jpg", "https://nation.africa/article"), true);
  assert.equal(isAllowedArticleImage("https://evil.example/image.jpg", "https://nation.africa/article"), false);
  assert.equal(isCurrentNewsRequest("What is the latest news on the Bill?"), true);
  const mixedSources = [{ kind: "library", title: "Grit" }, { kind: "news_report", title: "Current report" }];
  assert.deepEqual(currentNewsSources("Latest news", mixedSources), [mixedSources[1]]);
  assert.deepEqual(currentNewsSources("Explain Grit", mixedSources), mixedSources);
  assert.equal(isProceduralLegalQuestion("How do I replace my national ID?"), true);
  assert.equal(isProceduralLegalQuestion("How do I get a first ID?"), true);
});

test("source citations include dates and safe links, omitting unsafe or missing URLs", () => {
  const formatted = formatTelegramSourceList([
    { tag: "S1", title: "Official Bill status", url: "https://parliament.go.ke/bill", publishedAt: "2026-12-09T10:00:00Z" },
    { tag: "S2", title: "Unsafe source", url: "http://example.org/bill", publishedAt: "2026-12-09" },
    { tag: "S3", title: "Missing link" },
  ]);
  assert.match(formatted, /S1: Official Bill status \(2026-12-09\)/);
  assert.match(formatted, /https:\/\/parliament\.go\.ke\/bill/);
  const experience = formatTelegramSourceList([{ tag: "S4", title: "User report", url: "https://reddit.com/r/Kenya/example", kind: "public_experience" }]);
  assert.match(experience, /unverified personal account/);
  assert.doesNotMatch(formatted, /Unsafe source|Missing link|http:\/\//);
});

test("Google Maps directions are emitted only for office and town names found in an official source", () => {
  const source = { tag: "S1", title: "Huduma Centre Locations", ref: "https://hudumakenya.go.ke/centres", content: "Huduma Centre Nairobi is open to applicants.", kind: "official_service" };
  const mapped = replaceVerifiedOfficeMapMarkers("Where to go: [[KENYA_MAP: Huduma Centre|Nairobi|S1]]", [source]);
  assert.match(mapped, /Google Maps/);
  assert.match(mapped, /https:\/\/www\.google\.com\/maps\/dir/);
  assert.match(mapped, /official source/);
  const unsupported = replaceVerifiedOfficeMapMarkers("Where to go: [[KENYA_MAP: Huduma Centre|Mombasa|S1]]", [source]);
  assert.match(unsupported, /Tell me your county or town/);
  assert.doesNotMatch(unsupported, /google\.com\/maps/);
});

test("Google News results must identify an allowlisted publisher and publication date", () => {
  const rss = `<?xml version="1.0"?><rss><channel><item><title>President signs the Basic Education Bill</title><link>https://news.google.com/rss/articles/CBMiExample?oc=5</link><guid>item-1</guid><pubDate>Wed, 09 Dec 2026 10:00:00 GMT</pubDate><source url="https://nation.africa">Nation Africa</source><description><![CDATA[The President signed the bill after Parliament passed it.]]></description></item><item><title>Unverified report</title><link>https://news.google.com/rss/articles/CBMiFake?oc=5</link><pubDate>Wed, 09 Dec 2026 10:00:00 GMT</pubDate><source url="https://fake-news.example">Unknown</source><description>Text.</description></item></channel></rss>`;
  const parsed = parseGoogleNewsRss(rss);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].publisher, "Nation Africa");
  assert.equal(parsed[0].publishedAt, "2026-12-09T10:00:00.000Z");
  assert.match(parsed[0].title, /Basic Education Bill/);
});

test("Google News article IDs resolve only to the listed publisher and yield safe publisher photos", async () => {
  const articleId = "CBMiExampleArticleId";
  const rssUrl = `https://news.google.com/rss/articles/${articleId}?oc=5`;
  const articleUrl = "https://citizen.digital/article/president-signs-the-bill";
  const imageUrl = "https://assets.citizen.digital/images/bill-signing.jpg";
  const timestamp = Math.floor(Date.now() / 1000);
  const feed = `<rss><channel><item><title>President signs the bill</title><link>${rssUrl}</link><pubDate>${new Date().toUTCString()}</pubDate><source url="https://citizen.digital">Citizen Digital</source><description><![CDATA[The President signed the education bill into law after Parliament passed it.]]></description></item></channel></rss>`;
  const rpcPayload = JSON.stringify(["garturlres", articleUrl, 1]);
  const rpcResponse = `)]}'\n\n${JSON.stringify([["wrb.fr", "Fbv4je", rpcPayload, null, null, null, "generic"]])}`;
  const calls = [];
  const fetcher = async (input) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    calls.push(url.toString());
    if (url.pathname === "/rss/search") return new Response(feed, { headers: { "content-type": "application/rss+xml" } });
    if (url.pathname === `/rss/articles/${articleId}`) {
      return new Response(`<html><div data-n-a-sg="signed-value" data-n-a-ts="${timestamp}"></div></html>`);
    }
    if (url.pathname === "/_/DotsSplashUi/data/batchexecute") return new Response(rpcResponse);
    if (url.hostname === "citizen.digital") {
      return new Response(`<html><head><title>President signs the bill</title><meta property="og:image" content="${imageUrl}"></head><article>${"The verified report confirms the signing ceremony. ".repeat(8)}</article></html>`, { headers: { "content-type": "text/html" } });
    }
    return new Response("Not found", { status: 404 });
  };

  const result = await retrieveTelegramPublicSources("latest news", [], fetcher);
  assert.equal(result.sources[0].url, articleUrl);
  assert.equal(result.images[0].url, imageUrl);
  assert.equal(result.images[0].articleUrl, articleUrl);
  assert.equal(calls.filter((url) => url.includes("batchexecute")).length, 1);
  assert.equal(await resolveGoogleNewsArticleUrl(rssUrl, "nation.africa", fetcher), null);
});

test("direct article extraction returns verified publisher text and image without calling search", async () => {
  const articleUrl = "https://reuters.com/world/example-story";
  const imageUrl = "https://reuters.com/world/image.jpg";
  let calls = 0;
  const fetcher = async (input) => {
    calls += 1;
    assert.equal(new URL(typeof input === "string" ? input : input.url).toString(), articleUrl);
    return new Response(`<html><head><title>Example article</title><meta property="og:image" content="${imageUrl}"></head><article>${"Verified article text. ".repeat(14)}</article></html>`, { headers: { "content-type": "text/html" } });
  };
  const result = await retrieveTelegramPublicSources(`/extractnews ${articleUrl}`, [], fetcher);
  assert.equal(calls, 1);
  assert.equal(result.sources[0].kind, "news_report");
  assert.equal(result.sources[0].url, articleUrl);
  assert.match(result.sources[0].content, /Verified article text/);
  assert.equal(result.images[0].url, imageUrl);
  assert.equal(result.images[0].articleUrl, articleUrl);
  assert.equal(isCurrentNewsRequest(`/extractnews ${articleUrl}`), true);
});

test("direct article extraction rejects non-HTTPS and unapproved publishers before fetching", async () => {
  let calls = 0;
  const fetcher = async () => { calls += 1; return new Response("Not found", { status: 404 }); };
  assert.equal(await extractTelegramNewsArticle("https://fake-news.example/article", fetcher), null);
  assert.equal(await extractTelegramNewsArticle("http://nation.africa/article", fetcher), null);
  assert.equal(calls, 0);
});
