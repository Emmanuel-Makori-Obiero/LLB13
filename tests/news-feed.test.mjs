import test from "node:test";
import assert from "node:assert/strict";
import { parseNewsRss } from "../supabase/functions/news-feed/newsSources.ts";

const googleArticle = "https://news.google.com/rss/articles/CBMiU2h0dHBzOi8vZXhhbXBsZS5jb20vYXJ0aWNsZS1pZA?oc=5";

test("news RSS keeps dated items from allowlisted HTTPS publishers", () => {
  const xml = `<rss><channel><item>
    <title><![CDATA[Kenya publishes a public service update]]></title>
    <link>${googleArticle}</link>
    <pubDate>Thu, 10 Dec 2026 08:00:00 GMT</pubDate>
    <source url="https://nation.africa/">Nation</source>
    <description><![CDATA[The publisher reports a new public service update for residents.]]></description>
  </item></channel></rss>`;
  const items = parseNewsRss(xml);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Kenya publishes a public service update");
  assert.equal(items[0].publisherHost, "nation.africa");
  assert.equal(items[0].publishedAt, "2026-12-10T08:00:00.000Z");
  assert.match(items[0].imageUrl, /google\.com\/s2\/favicons\?domain=nation\.africa/);
});

test("news RSS rejects publishers outside the HTTPS allowlist and non-Google links", () => {
  const xml = `<rss><channel>
    <item><title>Kenya update from unknown source</title><link>${googleArticle}</link><source url="https://unknown.example/">Unknown</source></item>
    <item><title>Kenya update link not from Google News</title><link>https://nation.africa/news/story</link><source url="https://nation.africa/">Nation</source></item>
  </channel></rss>`;
  assert.deepEqual(parseNewsRss(xml), []);
});
