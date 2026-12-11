export type NewsArticle = {
  title: string;
  url: string;
  summary: string;
  publisher: string;
  publisherHost: string;
  publishedAt: string | null;
  imageUrl: string | null;
};

type Candidate = NewsArticle;

const VERIFIED_DOMAINS = [
  "nation.africa", "standardmedia.co.ke", "citizen.digital", "the-star.co.ke", "businessdailyafrica.com", "capitalfm.co.ke", "kbc.co.ke", "ntvkenya.co.ke", "ktnnews.co.ke", "theeastafrican.co.ke", "peopledaily.digital", "tuko.co.ke", "kenyans.co.ke", "theelephant.info", "thekenyatimes.com", "kenyanwallstreet.com", "mwakilishi.com", "mpasho.co.ke", "pulselive.co.ke", "nairobinews.nation.africa", "theexchange.africa", "reuters.com", "apnews.com", "bbc.com", "bbc.co.uk", "aljazeera.com", "dw.com", "france24.com", "rfi.fr", "voanews.com", "africanews.com", "allafrica.com", "theafricareport.com", "euronews.com", "sky.com", "theconversation.com", "afro.who.int", "who.int", "ilo.org", "theguardian.com", "nytimes.com", "washingtonpost.com", "cnn.com", "npr.org", "pbs.org", "abcnews.go.com", "cbsnews.com", "nbcnews.com", "cnbc.com", "ft.com", "bloomberg.com", "time.com", "politico.com", "economist.com", "forbes.com", "fortune.com", "marketwatch.com", "businessinsider.com", "techcrunch.com", "theverge.com", "wired.com", "arstechnica.com", "zdnet.com", "engadget.com", "technologyreview.com", "sciencemag.org", "nature.com", "scientificamerican.com", "statnews.com", "medicalnewstoday.com", "espn.com", "skysports.com", "theathletic.com", "olympics.com", "fifa.com", "insidehighered.com", "chronicle.com", "edweek.org", "educationweek.org", "health.go.ke", "education.go.ke", "mod.go.ke", "parliament.go.ke", "president.go.ke", "judiciary.go.ke", "knbs.or.ke", "centralbank.go.ke", "mmust.ac.ke",
];
const GOOGLE_NEWS = "news.google.com";
const FEED_TIMEOUT_MS = 4_500;
const MAX_FEED_BYTES = 250_000;

function safePublisher(value: string): string | null {
  try {
    const url = new URL(value);
    const rawHost = url.hostname.toLowerCase();
    const host = rawHost.startsWith("www.") ? rawHost.slice(4) : rawHost;
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    return VERIFIED_DOMAINS.find((domain) => host === domain || host.endsWith(`.${domain}`)) ?? null;
  } catch { return null; }
}

function safeGoogleArticle(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== GOOGLE_NEWS || !url.pathname.startsWith("/rss/articles/")) return null;
    return url.toString();
  } catch { return null; }
}

function decode(value: string): string {
  return value
    .replaceAll("<![CDATA[", "").replaceAll("]]>", "")
    .replaceAll("&amp;", "&").replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'").replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<").replaceAll("&gt;", ">")
    .replaceAll("&#39;", "'").trim();
}

function extractTag(block: string, tag: string): string {
  const lower = block.toLowerCase();
  const open = lower.indexOf(`<${tag.toLowerCase()}`);
  if (open < 0) return "";
  const contentStart = lower.indexOf(">", open);
  const close = lower.indexOf(`</${tag.toLowerCase()}>`, contentStart + 1);
  if (contentStart < 0 || close < 0) return "";
  return decode(block.slice(contentStart + 1, close)).replaceAll("<", " ").replaceAll(">", " ").trim();
}

function extractSourceUrl(block: string): string {
  const lower = block.toLowerCase();
  const open = lower.indexOf("<source");
  if (open < 0) return "";
  const end = lower.indexOf(">", open);
  if (end < 0) return "";
  const header = block.slice(open, end);
  const urlAt = header.toLowerCase().indexOf("url=");
  if (urlAt < 0) return "";
  const quote = header[urlAt + 4];
  if (quote !== String.fromCharCode(34) && quote !== "'") return "";
  const valueStart = urlAt + 5;
  const valueEnd = header.indexOf(quote, valueStart);
  return valueEnd > valueStart ? header.slice(valueStart, valueEnd) : "";
}

function extractAttribute(block: string, tags: string[]): string {
  for (const tag of tags) {
    const match = block.match(new RegExp(`<${tag}\\b[^>]*\\burl=["']([^"']+)["']`, "i"));
    if (match?.[1]) return match[1];
  }
  return "";
}

function safeImageUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port ? url.toString() : null;
  } catch { return null; }
}

function publisherImage(publisher: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(publisher)}&sz=128`;
}

export function parseNewsRss(xml: string): Candidate[] {
  const items: Candidate[] = [];
  const lower = xml.toLowerCase();
  let cursor = 0;
  while (items.length < 8) {
    const open = lower.indexOf("<item", cursor);
    if (open < 0) break;
    const contentStart = lower.indexOf(">", open);
    const close = lower.indexOf("</item>", contentStart + 1);
    if (contentStart < 0 || close < 0) break;
    const block = xml.slice(contentStart + 1, close);
    cursor = close + 7;

    const title = extractTag(block, "title");
    const publisher = safePublisher(extractSourceUrl(block));
    const url = safeGoogleArticle(extractTag(block, "link"));
    const rawDate = extractTag(block, "pubDate");
    const summary = extractTag(block, "description").slice(0, 420);
    if (!publisher || !url || title.length < 8) continue;
    const imageUrl = safeImageUrl(extractAttribute(block, ["media:content", "media:thumbnail", "enclosure"])) ?? publisherImage(publisher);
    items.push({
      title: title.slice(0, 220),
      url,
      summary,
      publisher,
      publisherHost: publisher,
      publishedAt: Number.isNaN(Date.parse(rawDate)) ? null : new Date(rawDate).toISOString(),
      imageUrl,
    });
  }
  return items;
}

async function fetchFeed(topic: string, locale: "KE" | "US"): Promise<Candidate[]> {
  const query = `${topic}${locale === "KE" ? " when:14d" : ""}`;
  const params = locale === "KE" ? "hl=en-KE&gl=KE&ceid=KE:en" : "hl=en-US&gl=US&ceid=US:en";
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&${params}`;
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/rss+xml,application/xml", "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });
    if (!response.ok || !response.body) return [];
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let bytes = 0;
    let xml = "";
    while (bytes < MAX_FEED_BYTES) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, MAX_FEED_BYTES - bytes);
      bytes += chunk.byteLength;
      xml += decoder.decode(chunk, { stream: bytes < MAX_FEED_BYTES });
      if (chunk.byteLength < value.byteLength) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
    xml += decoder.decode();
    return parseNewsRss(xml);
  } catch { return []; }
}

export async function retrieveNews(topic: string): Promise<NewsArticle[]> {
  const safeTopic = topic.trim().slice(0, 160) || "Kenya latest national news";
  const kenyan = await fetchFeed(safeTopic, "KE");
  if (kenyan.length) return kenyan;
  return await fetchFeed(safeTopic, "US");
}
