import { retrieveOfficialLegalSources, retrievePublicExperienceSources, type RetrievedLegalWhatIfSource } from "../ai/legalWhatIfSources.ts";
import { isAllowedTelegramNewsImageUrl, isReferentialFollowup, topicOnlySearchQuery, VERIFIED_TELEGRAM_NEWS_DOMAINS, type ChatTurn } from "../telegram/shared.ts";

export type TelegramPublicSource = {
  title: string;
  url: string;
  content: string;
  kind: "legal_authority" | "official_service" | "public_experience" | "news_report";
  publishedAt: string | null;
  imageUrl?: string | null;
};

type NewsHit = { title: string; url: string; publisher: string; publisherHost: string; publishedAt: string | null; snippet: string };
type FetchedArticle = { url: string; title: string; content: string; imageUrl: string | null };

export const VERIFIED_NEWS_DOMAINS = VERIFIED_TELEGRAM_NEWS_DOMAINS;

const GOOGLE_NEWS_HOST = "news.google.com";
const USER_AGENT = "Mozilla/5.0 (compatible; LawHubTelegramAssistant/1.0; +https://llb-13.vercel.app/)";
const GOOGLE_NEWS_USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SEARCH_TIMEOUT_MS = 12_000;
const PAGE_TIMEOUT_MS = 10_000;
const GOOGLE_RESOLVE_TIMEOUT_MS = 10_000;
const MAX_GOOGLE_ARTICLE_RESOLVES = 2;
const MAX_FEED_BYTES = 350_000;
const MAX_PAGE_BYTES = 300_000;
const MAX_PAGE_TEXT = 4_200;

const LATEST_RE = /\b(latest|breaking|today|this week|current|recent|news|headlines?|what happened|just (?:signed|passed|announced)|new bill|new act)\b/i;
const LEGAL_RE = /\b(kenya|kenyan|law|legal|constitution|article|section|clause|bill|act|statute|court|case|government|parliament|president|ruto|huduma|id|identity card|national id|identification)\b/i;
const NEWS_RE = /\b(news|headlines?|latest|breaking|today|this week|recent|just (?:signed|passed|announced)|ruto|president|bill|act|parliament)\b/i;

function decodeEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x([\da-f]{1,6});/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .replace(/&#(\d{1,7});/g, (_match, decimal: string) => {
      const code = Number.parseInt(decimal, 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    });
}

function tagText(block: string, name: string): string {
  const match = block.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}\\s*>`, "i"));
  return match ? decodeEntities(match[1]).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "";
}

function tagAttribute(block: string, name: string, attribute: string): string {
  const match = block.match(new RegExp(`<${name}\\b([^>]*)>`, "i"));
  if (!match) return "";
  const value = match[1].match(new RegExp(`\\b${attribute}\\s*=\\s*(["'])(.*?)\\1`, "i"))?.[2];
  return value ? decodeEntities(value).trim() : "";
}

function hostAllowed(hostname: string, domains: readonly string[]): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export function isAllowedNewsUrl(value: string): boolean {
  return isAllowedTelegramNewsImageUrl(value);
}

function isGoogleNewsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port
      && (url.hostname === GOOGLE_NEWS_HOST || url.hostname.endsWith(`.${GOOGLE_NEWS_HOST}`));
  } catch {
    return false;
  }
}

export function isAllowedArticleImage(value: string, articleUrl: string): boolean {
  try { return isAllowedTelegramNewsImageUrl(new URL(value, articleUrl).toString()) && isAllowedTelegramNewsImageUrl(articleUrl); }
  catch { return false; }
}

export function newsSearchQuery(question: string, history: ChatTurn[] = []): string {
  const previousUserQuestion = history.filter((turn) => turn.role === "user").at(-1)?.content ?? "";
  const combined = isReferentialFollowup(question) && previousUserQuestion
    ? `${previousUserQuestion} ${question}`
    : question;
  const topic = topicOnlySearchQuery(combined, true);
  if (!topic) return "Kenya latest national news";
  return topic.slice(0, 220).trim();
}

export function parseGoogleNewsRss(xml: string): NewsHit[] {
  const hits: NewsHit[] = [];
  for (const match of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item\s*>/gi)) {
    const block = match[1];
    const sourceHost = tagAttribute(block, "source", "url");
    const link = tagText(block, "link");
    const title = tagText(block, "title");
    const publisher = tagText(block, "source");
    const rawDate = tagText(block, "pubDate");
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const publishedAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null;
    let hostname = "";
    try { hostname = new URL(sourceHost).hostname; } catch { continue; }
    if (!hostAllowed(hostname, VERIFIED_NEWS_DOMAINS) || !isGoogleNewsUrl(link) || title.length < 8) continue;
    const summary = tagText(block, "description");
    hits.push({ title: title.slice(0, 220), url: link, publisher: publisher.slice(0, 100), publisherHost: hostname.toLowerCase(), publishedAt, snippet: summary.slice(0, 900) });
    if (hits.length >= 15) break;
  }
  return hits;
}

function plainArticleText(html: string): string {
  const article = html.match(/<article\b[^>]*>([\s\S]*?)<\/article\s*>/i)?.[1]
    ?? html.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i)?.[1]
    ?? html;
  return decodeEntities(article
    .replace(/<(script|style|noscript|svg|iframe|nav|footer|header|aside)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(?:p|div|li|h[1-6]|br|section|article)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " "))
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function pageTitle(html: string, fallback: string): string {
  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1];
  return (title ? decodeEntities(title).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : fallback).slice(0, 220) || fallback;
}

function imageFromPage(html: string, articleUrl: string): string | null {
  const meta = html.match(/<meta\b[^>]*(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["'][^>]*>/i)
    ?? html.match(/<meta\b[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/i);
  if (!meta?.[1]) return null;
  try {
    const url = new URL(decodeEntities(meta[1]), articleUrl).toString();
    return isAllowedArticleImage(url, articleUrl) ? url : null;
  } catch {
    return null;
  }
}

async function readBounded(response: Response, maximum: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  while (total < maximum) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    const bounded = value.byteLength > maximum - total ? value.slice(0, maximum - total) : value;
    parts.push(bounded);
    total += bounded.byteLength;
    if (bounded.byteLength < value.byteLength) {
      try { await reader.cancel(); } catch { /* bounded prefix is enough */ }
      break;
    }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
  return new TextDecoder().decode(bytes);
}

function samePublisherHost(hostname: string, publisherHost: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  const publisher = publisherHost.toLowerCase().replace(/^www\./, "");
  return host === publisher || host.endsWith(`.${publisher}`);
}

function isExpectedPublisherUrl(value: string, publisherHost: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port
      && hostAllowed(url.hostname, VERIFIED_NEWS_DOMAINS)
      && samePublisherHost(url.hostname, publisherHost);
  } catch {
    return false;
  }
}

export async function resolveGoogleNewsArticleUrl(
  value: string,
  publisherHost: string,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const source = new URL(value);
    if (!isGoogleNewsUrl(source.toString())) return null;
    const parts = source.pathname.split("/").filter(Boolean);
    const articleId = parts.at(-1) ?? "";
    if (parts.at(-2) !== "articles" || !/^[a-z0-9_-]{10,500}$/i.test(articleId)) return null;

    const page = await fetcher(`https://news.google.com/rss/articles/${articleId}`, {
      headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": GOOGLE_NEWS_USER_AGENT },
      signal: AbortSignal.timeout(GOOGLE_RESOLVE_TIMEOUT_MS),
    });
    if (!page.ok) return null;
    const html = await readBounded(page, 800_000);
    const signature = html.match(/data-n-a-sg=["']([^"']+)["']/i)?.[1];
    const timestamp = html.match(/data-n-a-ts=["'](\d+)["']/i)?.[1];
    if (!signature || !timestamp) return null;

    const request = JSON.stringify([
      "garturlreq",
      [["X", "X", ["X", "X"], null, null, 1, 1, "US:en", null, 1, null, null, null, null, null, 0, 1], "X", "X", 1, [1, 1, 1], 1, 1, null, 0, 0, null, 0],
      articleId,
      Number(timestamp),
      signature,
    ]);
    const rpc = await fetcher("https://news.google.com/_/DotsSplashUi/data/batchexecute?rpcids=Fbv4je", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent": GOOGLE_NEWS_USER_AGENT,
        Referer: "https://news.google.com/",
      },
      body: `f.req=${encodeURIComponent(JSON.stringify([[ ["Fbv4je", request, null, "generic"] ]]))}`,
      signal: AbortSignal.timeout(GOOGLE_RESOLVE_TIMEOUT_MS),
    });
    if (!rpc.ok) return null;
    const response = await readBounded(rpc, 40_000);
    const marker = 'garturlres\\",\\"';
    const start = response.indexOf(marker);
    if (start < 0) return null;
    const valueStart = start + marker.length;
    const end = response.indexOf('\\",', valueStart);
    if (end <= valueStart) return null;
    const resolved = response.slice(valueStart, end)
      .replaceAll("\\u003d", "=")
      .replaceAll("\\u0026", "&")
      .replaceAll("\\/", "/");
    const publisherUrl = new URL(resolved).toString();
    return isExpectedPublisherUrl(publisherUrl, publisherHost) ? publisherUrl : null;
  } catch {
    return null;
  }
}

async function fetchNewsFeed(query: string, latest: boolean, fetcher: typeof fetch): Promise<NewsHit[]> {
  const effectiveQuery = latest ? `${query} when:14d` : query;
  const feedUrls = [
    `https://news.google.com/rss/search?q=${encodeURIComponent(effectiveQuery)}&hl=en-KE&gl=KE&ceid=KE:en`,
    `https://news.google.com/rss/search?q=${encodeURIComponent(effectiveQuery)}&hl=en-US&gl=US&ceid=US:en`,
    ...(latest ? [
      `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-KE&gl=KE&ceid=KE:en`,
      `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`,
    ] : []),
  ];
  const maxAgeMs = latest ? 14 * 86400000 : 90 * 86400000;
  const now = Date.now();
  for (const url of feedUrls) {
    try {
      const response = await fetcher(url, { headers: { Accept: "application/rss+xml,application/xml,text/xml", "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS) });
      if (!response.ok) continue;
      const hits = parseGoogleNewsRss(await readBounded(response, MAX_FEED_BYTES));
      const recentHits = hits.filter((hit) => {
        if (!hit.publishedAt) return !latest;
        const age = now - new Date(hit.publishedAt).getTime();
        return age >= -86400000 && age <= maxAgeMs;
      });
      if (recentHits.length) return latest
        ? recentHits.sort((left, right) => new Date(right.publishedAt ?? 0).getTime() - new Date(left.publishedAt ?? 0).getTime())
        : recentHits;
      if (latest && hits.length) {
        const datedHits = hits.filter((hit) => hit.publishedAt)
          .sort((left, right) => new Date(right.publishedAt ?? 0).getTime() - new Date(left.publishedAt ?? 0).getTime());
        if (datedHits.length) return datedHits;
      }
    } catch { /* try the next regional feed */ }
  }
  return [];
}

async function fetchPublisherArticle(hit: NewsHit, fetcher: typeof fetch): Promise<FetchedArticle | null> {
  let current = isGoogleNewsUrl(hit.url)
    ? await resolveGoogleNewsArticleUrl(hit.url, hit.publisherHost, fetcher)
    : hit.url;
  if (!current || !isExpectedPublisherUrl(current, hit.publisherHost)) return null;
  for (let redirect = 0; redirect <= 4; redirect += 1) {
    if (!isExpectedPublisherUrl(current, hit.publisherHost)) return null;
    let response: Response;
    try {
      response = await fetcher(current, {
        redirect: "manual",
        headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
      });
    } catch {
      return null;
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirect === 4) return null;
      try { current = new URL(location, current).toString(); } catch { return null; }
      if (!isExpectedPublisherUrl(current, hit.publisherHost)) return null;
      continue;
    }
    if (!response.ok || !isExpectedPublisherUrl(current, hit.publisherHost)) return null;
    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    if (!(contentType.includes("text/html") || contentType.includes("application/xhtml+xml"))) return null;
    let html = "";
    try { html = await readBounded(response, MAX_PAGE_BYTES); } catch { return null; }
    const content = plainArticleText(html).slice(0, MAX_PAGE_TEXT);
    if (content.length < 180) return null;
    return { url: current, title: pageTitle(html, hit.title), content, imageUrl: imageFromPage(html, current) };
  }
  return null;
}

export async function extractTelegramNewsArticle(value: string, fetcher: typeof fetch = fetch): Promise<FetchedArticle | null> {
  try {
    const url = new URL(value);
    if (!isAllowedTelegramNewsImageUrl(url.toString())) return null;
    const publisherHost = url.hostname.toLowerCase().replace(/^www\./, "");
    const hit: NewsHit = {
      title: url.pathname.split("/").filter(Boolean).at(-1)?.replace(/[-_]+/g, " ") || "News article",
      url: url.toString(),
      publisher: publisherHost,
      publisherHost,
      publishedAt: null,
      snippet: "",
    };
    return await fetchPublisherArticle(hit, fetcher);
  } catch {
    return null;
  }
}

function requestedArticleUrl(question: string): string | null {
  if (!/^\s*https?:\/\//i.test(question) && !/\/extractnews\b|\b(?:extract|summari[sz]e|read)\b/i.test(question)) return null;
  const value = question.match(/https?:\/\/[^\s<>]+/i)?.[0]?.replace(/[.,;!?)}\]]+$/, "");
  if (!value) return null;
  try {
    const url = new URL(value);
    return isAllowedTelegramNewsImageUrl(url.toString()) ? url.toString() : null;
  } catch {
    return null;
  }
}

function toTelegramSource(source: RetrievedLegalWhatIfSource): TelegramPublicSource {
  return {
    title: source.title,
    url: source.ref,
    content: source.content.slice(0, 3000),
    kind: source.kind === "legal_authority" || source.kind === "public_experience" ? source.kind : "official_service",
    publishedAt: source.publishedAt ?? null,
  };
}

export function isCurrentNewsRequest(question: string): boolean {
  return LATEST_RE.test(question) || /\/extractnews\b|^\s*https?:\/\//i.test(question);
}

export function currentNewsSources<T extends { kind: string }>(question: string, sources: T[]): T[] {
  return isCurrentNewsRequest(question) ? sources.filter((source) => source.kind === "news_report") : sources;
}

export function isProceduralLegalQuestion(question: string): boolean {
  return /\b(?:how (?:do|can|to)|what (?:do|should) i (?:do|take|carry)|replace|renew|apply for|obtain|get (?:a|an|my)|register|reject|oppose|challenge|petition|appeal|complain|report|file|submit)\b/i.test(question)
    && LEGAL_RE.test(question);
}

export async function retrieveTelegramPublicSources(
  question: string,
  history: ChatTurn[] = [],
  fetcher: typeof fetch = fetch,
): Promise<{ sources: TelegramPublicSource[]; images: Array<{ url: string; title: string; articleUrl: string; publishedAt: string | null }> }> {
  const previousUserQuestion = history.filter((turn) => turn.role === "user").at(-1)?.content ?? "";
  const searchQuestion = isReferentialFollowup(question) && previousUserQuestion
    ? `${previousUserQuestion} ${question}`
    : question;
  const query = newsSearchQuery(question, history);
  const articleUrl = requestedArticleUrl(searchQuestion);
  const latest = LATEST_RE.test(searchQuestion) || Boolean(articleUrl);
  const needsOfficial = LEGAL_RE.test(searchQuestion) || isProceduralLegalQuestion(searchQuestion);
  const needsNews = NEWS_RE.test(searchQuestion) || Boolean(articleUrl);
  const [official, experiences, newsHits, extractedArticle] = await Promise.all([
    needsOfficial ? retrieveOfficialLegalSources(searchQuestion, fetcher).catch(() => []) : Promise.resolve([]),
    isProceduralLegalQuestion(searchQuestion) ? retrievePublicExperienceSources(searchQuestion, fetcher).catch(() => []) : Promise.resolve([]),
    needsNews && !articleUrl ? fetchNewsFeed(query, latest, fetcher) : Promise.resolve([]),
    articleUrl ? extractTelegramNewsArticle(articleUrl, fetcher).catch(() => null) : Promise.resolve(null),
  ]);
  const sourceRows: TelegramPublicSource[] = [...official, ...experiences].map(toTelegramSource);
  const images: Array<{ url: string; title: string; articleUrl: string; publishedAt: string | null }> = [];
  if (extractedArticle) {
    sourceRows.push({ title: extractedArticle.title, url: extractedArticle.url, content: extractedArticle.content, kind: "news_report", publishedAt: null });
    if (extractedArticle.imageUrl) images.push({ url: extractedArticle.imageUrl, title: extractedArticle.title, articleUrl: extractedArticle.url, publishedAt: null });
  }
  const newsSelected: NewsHit[] = [];
  const countByPublisher = new Map<string, number>();
  for (const hit of newsHits) {
    const count = countByPublisher.get(hit.publisherHost) ?? 0;
    if (count >= 2) continue;
    newsSelected.push(hit);
    countByPublisher.set(hit.publisherHost, count + 1);
    if (newsSelected.length >= 8) break;
  }
  const fetched: Array<FetchedArticle | null> = Array(newsSelected.length).fill(null);
  for (let index = 0; index < Math.min(newsSelected.length, MAX_GOOGLE_ARTICLE_RESOLVES); index += 1) {
    fetched[index] = await fetchPublisherArticle(newsSelected[index], fetcher);
  }
  const seen = new Set(sourceRows.map((source) => source.url));
  for (let index = 0; index < newsSelected.length; index += 1) {
    const article = fetched[index];
    const hit = newsSelected[index];
    if (article) {
      if (seen.has(article.url)) continue;
      seen.add(article.url);
      sourceRows.push({ title: article.title, url: article.url, content: article.content, kind: "news_report", publishedAt: hit.publishedAt });
      if (article.imageUrl && images.length < 3) images.push({ url: article.imageUrl, title: article.title, articleUrl: article.url, publishedAt: hit.publishedAt });
    } else if (hit.snippet.length >= 60 && !seen.has(hit.url)) {
      seen.add(hit.url);
      sourceRows.push({ title: `${hit.title} — ${hit.publisher}`, url: hit.url, content: hit.snippet, kind: "news_report", publishedAt: hit.publishedAt });
    }
  }
  const orderedSources = isCurrentNewsRequest(searchQuestion)
    ? [...sourceRows.filter((source) => source.kind === "news_report"), ...sourceRows.filter((source) => source.kind !== "news_report")]
    : sourceRows;
  return { sources: orderedSources.slice(0, 10), images };
}
