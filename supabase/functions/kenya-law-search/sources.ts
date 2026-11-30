export type CaseResult = {
  title: string;
  url: string;
  citation: string | null;
  source: string;
  jurisdiction: string;
  court?: string | null;
  year?: string | null;
};

export function decodeHtml(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x2F;|&#47;/g, "/")
    .replace(/&#x([\da-f]{1,6});/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&#(\d{1,7});/g, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 10)))
    .replace(/\s+/g, " ")
    .trim();
}

export function isVerificationChallenge(value: string): boolean {
  return /max challenge attempts exceeded|awswafcookiedomainlist|(?:window\.)?gokuprops|challenge-platform|verify you are human|please refresh.{0,60}try again/i.test(value);
}

export function isFindCaseLawJudgmentUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const segments = url.pathname.split("/").filter(Boolean);
    return url.protocol === "https:"
      && url.hostname.toLowerCase() === "caselaw.nationalarchives.gov.uk"
      && segments.length >= 3
      && /^(?:ew|uk)[a-z0-9-]+$/i.test(segments[0])
      && !segments.some((segment) => /^(?:atom\.xml|data\.xml|feed\.xml)$/i.test(segment));
  } catch {
    return false;
  }
}

export function isKenyaJudgmentSource(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:"
      && (host === "new.kenyalaw.org" || host === "kenyalaw.org" || host === "supremecourt.judiciary.go.ke");
  } catch {
    return false;
  }
}

export function officialLawUrl(value: string): string | null {
  try {
    const url = new URL(value.replace(/&amp;/gi, "&"), "https://new.kenyalaw.org");
    const candidate = url.searchParams.get("q") || url.searchParams.get("url") || url.searchParams.get("uddg") || url.href;
    const clean = new URL(candidate, url.origin);
    if (clean.protocol !== "https:" && clean.protocol !== "http:") return null;
    const host = clean.hostname.toLowerCase();
    const supported = host === "new.kenyalaw.org" || host === "kenyalaw.org"
      || host === "www.supremecourt.uk" || host === "supremecourt.uk"
      || host === "www.judiciary.uk" || host === "judiciary.uk"
      || host === "caselaw.nationalarchives.gov.uk"
      || host === "supremecourt.judiciary.go.ke"
      || host === "africanlii.org" || host === "www.africanlii.org"
      || host === "worldlii.org" || host === "www.worldlii.org";
    if (!supported) return null;
    if (host.includes("kenyalaw.org") && (!/\/akn\/ke\/judgment\//.test(clean.pathname) || /\/source\/?$/i.test(clean.pathname))) return null;
    if (host === "caselaw.nationalarchives.gov.uk" && !isFindCaseLawJudgmentUrl(clean.href)) return null;
    if (/^#(?:page-\d+|p=\d+)/i.test(clean.hash)) return null;
    clean.protocol = "https:";
    clean.hash = "";
    return clean.toString();
  } catch {
    return null;
  }
}

function sourceForUrl(value: string): { source: string; jurisdiction: string } {
  const host = new URL(value).hostname.toLowerCase();
  if (host.includes("kenyalaw.org") || host.includes("supremecourt.judiciary.go.ke")) return { source: "Kenya Law / Judiciary", jurisdiction: "Kenya" };
  if (host === "caselaw.nationalarchives.gov.uk") return { source: "The National Archives Find Case Law", jurisdiction: "UK" };
  if (host.includes("supremecourt.uk") || host.includes("judiciary.uk")) return { source: "UK judiciary", jurisdiction: "UK" };
  if (host.includes("africanlii.org")) return { source: "AfricanLII", jurisdiction: "Africa / comparative" };
  return { source: "WorldLII", jurisdiction: "International / comparative" };
}

export function parseResults(html: string, limit = 50): CaseResult[] {
  const results: CaseResult[] = [];
  const seen = new Set<string>();
  const anchorPattern = /<a\b[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(anchorPattern)) {
    const url = officialLawUrl(match[1]);
    if (!url || seen.has(url)) continue;
    const title = decodeHtml(match[2]);
    if (title.length < 8 || /cached|similar|translate/i.test(title) || /^(?:download(?:\s+pdf)?|pdf|html|page\s+\d+|next(?:\s+page)?|previous(?:\s+page)?)$/i.test(title)) continue;
    seen.add(url);
    const citationMatch = title.match(/(\[\d{4}\]\s+[A-Z]+\s+\d+\s+\(KLR\)|\b[A-Z]{2,8}\s+\d+\/\d{4}\b)/i);
    results.push({ title: title.slice(0, 240), url, citation: citationMatch?.[1] ?? null, ...sourceForUrl(url) });
    if (results.length === limit) break;
  }
  return results;
}

function decodeXml(value: string): string {
  return decodeHtml(value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"));
}

function xmlText(xml: string, tagName: string): string {
  const escapedName = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = xml.match(new RegExp(`<${escapedName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escapedName}>`, "i"));
  return match ? decodeXml(match[1]) : "";
}

function xmlAttributes(value: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of value.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)) {
    attributes[match[1].toLowerCase()] = decodeXml(match[3]);
  }
  return attributes;
}

function entryCitation(entry: string, title: string): string | null {
  const identifiers = [...entry.matchAll(/<(?:[\w.-]+:)?identifier\b([^>]*)>([\s\S]*?)<\/(?:[\w.-]+:)?identifier>/gi)];
  const neutral = identifiers.find((match) => /ukncn|neutral/i.test(match[1]));
  const identifier = decodeXml((neutral ?? identifiers[0])?.[2] ?? "");
  if (identifier) return identifier;
  return title.match(/\[\d{4}\]\s+[A-Z][A-Z0-9-]+\s+\d+/)?.[0] ?? null;
}

export function parseFindCaseLawFeed(xml: string, limit = 20): CaseResult[] {
  const results: CaseResult[] = [];
  const seen = new Set<string>();
  for (const match of xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)) {
    const entry = match[1];
    const title = xmlText(entry, "title");
    if (title.length < 5) continue;
    let url: string | null = null;
    for (const link of entry.matchAll(/<link\b([^>]*)\/?\s*>/gi)) {
      const attributes = xmlAttributes(link[1]);
      if (attributes.rel !== "alternate" || !attributes.href) continue;
      const candidate = officialLawUrl(attributes.href);
      if (candidate && isFindCaseLawJudgmentUrl(candidate)) { url = candidate; break; }
    }
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const published = xmlText(entry, "published") || xmlText(entry, "updated");
    const author = entry.match(/<author\b[^>]*>([\s\S]*?)<\/author>/i)?.[1] ?? "";
    results.push({
      title: title.slice(0, 240),
      url,
      citation: entryCitation(entry, title),
      source: "The National Archives Find Case Law",
      jurisdiction: "UK",
      court: xmlText(author, "name") || null,
      year: published.match(/\b(\d{4})\b/)?.[1] ?? null,
    });
    if (results.length >= limit) break;
  }
  return results;
}
