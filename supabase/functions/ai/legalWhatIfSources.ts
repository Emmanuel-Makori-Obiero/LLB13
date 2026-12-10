export type LegalWhatIfSourceKind = "legal_authority" | "official_service" | "public_experience";

export type RetrievedLegalWhatIfSource = {
  title: string;
  ref: string;
  content: string;
  kind: LegalWhatIfSourceKind;
  retrievedAt: string;
  publishedAt?: string | null;
};

type SearchCategory = "legal_authority" | "official_service" | "public_experience";
type SearchTarget = { category: SearchCategory; query: string };
type SearchHit = { title: string; url: string; category: SearchCategory };

const EXPERIENCE_DOMAINS = ["reddit.com", "quora.com"];
const REQUEST_TIMEOUT_MS = 4_000;
const MAX_SEARCH_HTML_BYTES = 250_000;
const MAX_PAGE_HTML_BYTES = 120_000;
const MAX_PAGE_CHARS = 2_800;
const USER_AGENT = "Mozilla/5.0 (compatible; LawHubLegalGuide/1.0; +https://kenyalaw.org/)";

const SEARCH_STOP_WORDS = new Set([
  "a", "about", "after", "all", "am", "an", "and", "are", "as", "at", "be", "been", "before", "being", "can", "could", "do", "does", "for", "from", "get", "give", "guide", "have", "help", "how", "i", "if", "in", "is", "it", "me", "my", "need", "of", "on", "or", "please", "should", "steps", "tell", "that", "the", "this", "to", "want", "was", "what", "when", "where", "which", "who", "with", "would", "you", "your",
]);

const ALLOWED_TITLE_WORDS = new Set([
  "Kenya", "Kenyan", "Constitution", "Article", "Articles", "Act", "Bill", "Bills", "Clause", "Section", "Parliament", "President", "Ruto", "William", "Basic", "Education", "Huduma", "NRB", "National", "Registration", "Bureau", "Identity", "Identification", "Government", "Public", "Participation", "Court", "Judiciary", "ID", "Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Nyeri", "Kakamega", "Garissa", "Meru", "Machakos", "Kiambu",
]);

function decodeEntities(value: string): string {
  return value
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

function toPlainText(html: string): string {
  return decodeEntities(html
    .replace(/<(script|style|noscript|svg|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(?:p|div|li|h[1-6]|tr|section|article|br)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " "))
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isOfficialHost(host: string): boolean {
  const normalized = host.toLowerCase().replace(/^www\./, "");
  return normalized === "kenyalaw.org"
    || normalized.endsWith(".kenyalaw.org")
    || normalized.endsWith(".go.ke")
    || normalized === "judiciary.go.ke"
    || normalized.endsWith(".judiciary.go.ke");
}

function isExperienceHost(host: string): boolean {
  const normalized = host.toLowerCase().replace(/^www\./, "");
  return EXPERIENCE_DOMAINS.some((domain) => normalized === domain || normalized.endsWith(`.${domain}`));
}

export function isAllowedLegalWhatIfUrl(value: string, category: SearchCategory): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    const host = url.hostname.toLowerCase();
    if (category === "public_experience") return isExperienceHost(host);
    if (!isOfficialHost(host)) return false;
    if (category === "legal_authority") return host.includes("kenyalaw.org") || host.endsWith("judiciary.go.ke");
    return true;
  } catch {
    return false;
  }
}

export function topicOnlySearchQuery(question: string): string {
  const withoutDirectIdentifiers = question
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
    .replace(/\b(?:my name is|name is|i am|i'm)\s+[A-Z][A-Z'-]+(?:\s+[A-Z][A-Z'-]+)?/gi, " ")
    .replace(/\b(?:\+?\d[\d\s().-]{7,}\d)\b/g, " ")
    .replace(/\b\d{6,}\b/g, " ")
    .replace(/\b[A-Z]{1,3}\d{5,12}\b/gi, " ")
    .replace(/\b(?:my|national)\s+(?:identity\s+)?(?:id\s+)?(?:number|no\.?|serial)\s*(?:is|:)?\s*[A-Z0-9-]+/gi, " ");
  const words = withoutDirectIdentifiers.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
  const terms = words.filter((word) => {
    const lower = word.toLowerCase();
    if (SEARCH_STOP_WORDS.has(lower)) return false;
    if (/^[A-Z][a-z]{2,}$/.test(word) && !ALLOWED_TITLE_WORDS.has(word)) return false;
    return true;
  }).slice(0, 10);
  return [...terms, "Kenya"].join(" ").slice(0, 160).trim();
}

export function buildLegalWhatIfSearchTargets(question: string): SearchTarget[] {
  if (/\bwhat can (?:you|this bot|this feature|law ?hub) do\b|\b(?:your|law ?hub) (?:features|capabilities)\b/i.test(question)) return [];
  const topic = topicOnlySearchQuery(question);
  if (!topic || topic === "Kenya") return [];
  return [
    { category: "legal_authority", query: `site:kenyalaw.org/akn/ke/act ${topic}` },
    { category: "official_service", query: `${topic} official government service site:go.ke OR site:ecitizen.go.ke OR site:hudumakenya.go.ke` },
    { category: "public_experience", query: `${topic} experience site:reddit.com/r/Kenya OR site:quora.com` },
  ];
}

function unwrapSearchHref(rawHref: string, engine: "google" | "bing"): string | null {
  const decodedHref = decodeEntities(rawHref).replace(/&amp;/gi, "&");
  try {
    const base = engine === "google" ? "https://www.google.com" : "https://www.bing.com";
    const link = new URL(decodedHref, base);
    if (engine === "google" && /(^|\.)google\./i.test(link.hostname)) {
      const target = link.searchParams.get("q") || link.searchParams.get("url");
      if (link.pathname === "/url" && target) return new URL(target, base).toString();
    }
    if (engine === "bing" && /(^|\.)bing\.com$/i.test(link.hostname)) {
      const token = link.searchParams.get("u");
      if (token?.startsWith("a1")) {
        const encoded = token.slice(2).replace(/-/g, "+").replace(/_/g, "/");
        const decoded = atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "="));
        return decoded.startsWith("http") ? decoded : null;
      }
      const target = link.searchParams.get("url") || link.searchParams.get("q");
      if (target && link.pathname.includes("/ck/a")) return new URL(target, base).toString();
      if (link.pathname.includes("/ck/a")) return null;
    }
    return link.toString();
  } catch {
    return null;
  }
}

export function parseLegalWhatIfSearchResults(html: string, category: SearchCategory, engine: "google" | "bing"): SearchHit[] {
  const hits: SearchHit[] = [];
  const seen = new Set<string>();
  const anchors = /<a\b([^>]*?)href\s*=\s*(["'])(.*?)\2([^>]*)>([\s\S]*?)<\/a\s*>/gi;
  for (const match of html.matchAll(anchors)) {
    const href = unwrapSearchHref(match[3], engine);
    if (!href || !isAllowedLegalWhatIfUrl(href, category)) continue;
    try {
      const url = new URL(href);
      url.hash = "";
      const clean = url.toString();
      if (seen.has(clean)) continue;
      const title = toPlainText(match[5]).replace(/\s+/g, " ").trim();
      if (title.length < 6 || /^(?:cached|translate|more|next|previous|sign in|images|videos)$/i.test(title)) continue;
      seen.add(clean);
      hits.push({ title: title.slice(0, 180), url: clean, category });
      if (hits.length >= 8) break;
    } catch {
      // Ignore malformed or unsafe candidate URLs.
    }
  }
  return hits;
}

function titleFromHtml(html: string, fallback: string): string {
  const match = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  return (match ? toPlainText(match[1]).replace(/\s+/g, " ").trim() : fallback).slice(0, 180) || fallback;
}

function publishedDateFromHtml(html: string): string | null {
  const meta = html.match(/<meta\b[^>]*(?:property|name)=["'](?:article:published_time|datepublished|date|pubdate)["'][^>]*content=["']([^"']+)["'][^>]*>/i)
    ?? html.match(/<meta\b[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:article:published_time|datepublished|date|pubdate)["'][^>]*>/i);
  const time = html.match(/<time\b[^>]*datetime=["']([^"']+)["']/i);
  const candidate = meta?.[1] ?? time?.[1];
  if (!candidate) return null;
  const parsed = new Date(candidate);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

async function fetchWithTimeout(fetcher: typeof fetch, url: string, init: RequestInit): Promise<Response> {
  return await fetcher(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

async function readBodyWithinLimit(response: Response, limit: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < limit) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    const remaining = limit - total;
    const chunk = value.byteLength > remaining ? value.slice(0, remaining) : value;
    chunks.push(chunk);
    total += chunk.byteLength;
    if (chunk.byteLength < value.byteLength) {
      try { await reader.cancel(); } catch { /* The bounded prefix is enough. */ }
      break;
    }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function fetchAllowedPage(hit: SearchHit, fetcher: typeof fetch): Promise<RetrievedLegalWhatIfSource | null> {
  let current = hit.url;
  for (let redirect = 0; redirect <= 3; redirect += 1) {
    if (!isAllowedLegalWhatIfUrl(current, hit.category)) return null;
    let response: Response;
    try {
      response = await fetchWithTimeout(fetcher, current, {
        redirect: "manual",
        headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": USER_AGENT },
      });
    } catch {
      return null;
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirect === 3) return null;
      try { current = new URL(location, current).toString(); } catch { return null; }
      continue;
    }
    const type = response.headers.get("content-type")?.toLowerCase() ?? "";
    if (!response.ok || !(type.includes("text/html") || type.includes("application/xhtml+xml"))) return null;
    let html = "";
    try { html = await readBodyWithinLimit(response, MAX_PAGE_HTML_BYTES); } catch { return null; }
    const content = toPlainText(html).slice(0, MAX_PAGE_CHARS);
    if (content.length < 160) return null;
    const retrievedAt = new Date().toISOString().slice(0, 10);
    return {
      title: titleFromHtml(html, hit.title),
      ref: current,
      content,
      kind: hit.category,
      retrievedAt,
      publishedAt: publishedDateFromHtml(html),
    };
  }
  return null;
}

async function searchEngine(engine: "google" | "bing", query: string, category: SearchCategory, fetcher: typeof fetch): Promise<SearchHit[]> {
  const url = engine === "google"
    ? `https://www.google.com/search?gbv=1&num=10&q=${encodeURIComponent(query)}`
    : `https://www.bing.com/search?count=10&q=${encodeURIComponent(query)}`;
  try {
    const response = await fetchWithTimeout(fetcher, url, {
      headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": USER_AGENT },
    });
    if (!response.ok) return [];
    return parseLegalWhatIfSearchResults(await readBodyWithinLimit(response, MAX_SEARCH_HTML_BYTES), category, engine);
  } catch {
    return [];
  }
}

export async function retrieveOfficialLegalSources(question: string, fetcher: typeof fetch = fetch): Promise<RetrievedLegalWhatIfSource[]> {
  const targets = buildLegalWhatIfSearchTargets(question).filter((target) => target.category !== "public_experience");
  if (!targets.length) return [];
  const resultsByTarget = await Promise.all(targets.map(async (target) => {
    const engines = await Promise.all([
      searchEngine("google", target.query, target.category, fetcher),
      searchEngine("bing", target.query, target.category, fetcher),
    ]);
    return engines.flat();
  }));
  const uniqueHits = new Map<string, SearchHit>();
  for (const hit of resultsByTarget.flat()) if (!uniqueHits.has(hit.url)) uniqueHits.set(hit.url, hit);
  const hits = [...uniqueHits.values()];
  const selected = [
    ...hits.filter((hit) => hit.category === "legal_authority").slice(0, 3),
    ...hits.filter((hit) => hit.category === "official_service").slice(0, 4),
  ];
  const pages = await Promise.all(selected.map((hit) => fetchAllowedPage(hit, fetcher)));
  const uniquePages = new Map<string, RetrievedLegalWhatIfSource>();
  for (const page of pages) if (page && !uniquePages.has(page.ref)) uniquePages.set(page.ref, page);
  return [...uniquePages.values()].slice(0, 6);
}

export async function retrievePublicExperienceSources(question: string, fetcher: typeof fetch = fetch): Promise<RetrievedLegalWhatIfSource[]> {
  const target = buildLegalWhatIfSearchTargets(question).find((item) => item.category === "public_experience");
  if (!target) return [];
  const engines = await Promise.all([
    searchEngine("google", target.query, target.category, fetcher),
    searchEngine("bing", target.query, target.category, fetcher),
  ]);
  const unique = new Map<string, SearchHit>();
  for (const hit of engines.flat()) if (!unique.has(hit.url)) unique.set(hit.url, hit);
  const pages = await Promise.all([...unique.values()].slice(0, 2).map((hit) => fetchAllowedPage(hit, fetcher)));
  const uniquePages = new Map<string, RetrievedLegalWhatIfSource>();
  for (const page of pages) if (page && !uniquePages.has(page.ref)) uniquePages.set(page.ref, page);
  return [...uniquePages.values()].slice(0, 2);
}

export async function retrieveLegalWhatIfSources(question: string, fetcher: typeof fetch = fetch): Promise<RetrievedLegalWhatIfSource[]> {
  const targets = buildLegalWhatIfSearchTargets(question);
  if (!targets.length) return [];
  const searchResults = await Promise.all(targets.map(async (target) => {
    const results = await Promise.all([
      searchEngine("google", target.query, target.category, fetcher),
      searchEngine("bing", target.query, target.category, fetcher),
    ]);
    const unique = new Map<string, SearchHit>();
    for (const hit of results.flat()) if (!unique.has(hit.url)) unique.set(hit.url, hit);
    return [...unique.values()];
  }));
  const limits: Record<SearchCategory, number> = { legal_authority: 2, official_service: 3, public_experience: 2 };
  const selected: SearchHit[] = [];
  for (const category of ["legal_authority", "official_service", "public_experience"] as const) {
    const hits = searchResults.flat().filter((hit) => hit.category === category);
    selected.push(...hits.slice(0, limits[category]));
  }
  const pages = await Promise.all(selected.map((hit) => fetchAllowedPage(hit, fetcher)));
  const uniquePages = new Map<string, RetrievedLegalWhatIfSource>();
  for (const page of pages) if (page && !uniquePages.has(page.ref)) uniquePages.set(page.ref, page);
  return [...uniquePages.values()].slice(0, 7);
}

export type CitedLegalWhatIfSource = {
  tag: string;
  title: string;
  author?: string | null;
  ref: string | null;
  content: string;
  kind?: LegalWhatIfSourceKind | "library";
  retrievedAt?: string;
  publishedAt?: string | null;
};

function foldEvidence(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function evidenceSupports(source: CitedLegalWhatIfSource, phrase: string): boolean {
  const normalizedPhrase = foldEvidence(phrase);
  if (normalizedPhrase.length < 3) return false;
  return foldEvidence(`${source.title} ${source.content}`).includes(normalizedPhrase);
}

function experienceSummarySupported(source: CitedLegalWhatIfSource, summary: string): boolean {
  const ignored = new Set(["about", "after", "also", "been", "being", "because", "before", "could", "didnt", "doesnt", "from", "going", "have", "having", "here", "just", "more", "only", "people", "really", "said", "says", "their", "there", "these", "they", "think", "this", "those", "through", "very", "what", "when", "where", "which", "while", "would"]);
  const terms = [...new Set(foldEvidence(summary).split(" ").filter((term) => term.length >= 4 && !ignored.has(term)))];
  if (terms.length < 2) return false;
  const evidence = foldEvidence(`${source.title} ${source.content}`);
  const matches = terms.filter((term) => evidence.includes(term)).length;
  return matches >= Math.min(2, Math.ceil(terms.length * 0.4));
}

function readSourceTag(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^\[?(S\d+)\]?$/i);
  return match ? match[1].toUpperCase() : null;
}

function safeLabel(value: unknown, limit: number): string {
  return typeof value === "string" ? value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, limit) : "";
}

export function googleMapsDirectionsUrl(place: string): string | null {
  if (/[<>\r\n]/.test(place)) return null;
  const query = place.replace(/\s+/g, " ").trim();
  if (query.length < 3 || query.length > 180) return null;
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("destination", query);
  return url.toString();
}

export function normalizeLegalProcessExtras(value: unknown, sources: CitedLegalWhatIfSource[]): Record<string, unknown> {
  const data = value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
  const sourceByTag = new Map(sources.map((source) => [source.tag.toUpperCase(), source]));
  const experienceTags = new Set(sources.filter((source) => source.kind === "public_experience").map((source) => source.tag.toUpperCase()));
  const referencesExperience = (text: unknown) => typeof text === "string" && [...text.matchAll(/\[(S\d+)\]/gi)].some((match) => experienceTags.has(match[1].toUpperCase()));
  if (Array.isArray(data.steps)) {
    data.steps = data.steps.map((step) => {
      if (!step || typeof step !== "object") return step;
      const row = { ...(step as Record<string, unknown>) };
      for (const field of ["authority", "requirements"] as const) {
        if (Array.isArray(row[field])) row[field] = (row[field] as unknown[]).filter((item) => !referencesExperience(item));
      }
      return row;
    });
  }
  const experiences = Array.isArray(data.experiences) ? data.experiences.slice(0, 2).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const raw = item as Record<string, unknown>;
    const sourceTag = readSourceTag(raw.source ?? raw.sourceTag);
    const source = sourceTag ? sourceByTag.get(sourceTag) : undefined;
    const summary = safeLabel(raw.summary, 420);
    if (!source || source.kind !== "public_experience" || !source.ref || summary.length < 20 || !experienceSummarySupported(source, summary)) return [];
    return [{ summary: `This is an unverified personal account: ${summary}`, reportedWhen: source.publishedAt ?? "Date not stated on the page", sourceTag: `[${source.tag}]`, sourceTitle: source.title, sourceUrl: source.ref }];
  }) : [];
  const offices = Array.isArray(data.offices) ? data.offices.slice(0, 3).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const raw = item as Record<string, unknown>;
    const sourceTag = readSourceTag(raw.source ?? raw.sourceTag);
    const source = sourceTag ? sourceByTag.get(sourceTag) : undefined;
    const name = safeLabel(raw.name ?? raw.office, 100);
    const locality = safeLabel(raw.locality ?? raw.location, 100);
    const reason = safeLabel(raw.reason ?? raw.action, 240);
    if (!source || !source.ref || source.kind !== "official_service") return [];
    if (!name || !locality || !evidenceSupports(source, name) || !evidenceSupports(source, locality)) return [];
    const mapUrl = googleMapsDirectionsUrl(`${name}, ${locality}, Kenya`);
    if (!mapUrl) return [];
    return [{ name, locality, reason, sourceTag: `[${source.tag}]`, sourceTitle: source.title, sourceUrl: source.ref, mapUrl }];
  }) : [];
  return { ...data, experiences, offices };
}

export function replaceVerifiedOfficeMapMarkers(answer: string, sources: CitedLegalWhatIfSource[]): string {
  const sourceByTag = new Map(sources.map((source) => [source.tag.toUpperCase(), source]));
  return answer.replace(/\[\[KENYA_MAP:\s*([^|\]]{2,120})\|\s*([^|\]]{2,120})\|\s*(\[?S\d+\]?)\s*\]\]/gi, (_marker, rawName: string, rawLocality: string, rawSourceTag: string) => {
    const name = safeLabel(rawName, 100);
    const locality = safeLabel(rawLocality, 100);
    const sourceTag = readSourceTag(rawSourceTag);
    const source = sourceTag ? sourceByTag.get(sourceTag) : undefined;
    if (!source || !source.ref || source.kind !== "official_service" || !evidenceSupports(source, name) || !evidenceSupports(source, locality)) {
      return "Tell me your county or town so I can look for a nearby office in an official source.";
    }
    const url = googleMapsDirectionsUrl(`${name}, ${locality}, Kenya`);
    return url ? `[${name}, ${locality} — Google Maps](${url}) ([official source](${source.ref}))` : "Tell me your county or town so I can look for a nearby office in an official source.";
  });
}

export function keepCorrectlyClassifiedSources(sources: RetrievedLegalWhatIfSource[]): RetrievedLegalWhatIfSource[] {
  return sources.filter((source) => {
    if (source.kind !== "official_service") return true;
    try { return !new URL(source.ref).hostname.toLowerCase().includes("kenyalaw.org"); } catch { return false; }
  });
}
