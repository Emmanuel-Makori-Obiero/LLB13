export type CaseResult = {
  title: string;
  url: string;
  citation: string | null;
  source: string;
  jurisdiction: string;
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
    .replace(/\s+/g, " ")
    .trim();
}

export function isVerificationChallenge(value: string): boolean {
  return /max challenge attempts exceeded|awswafcookiedomainlist|(?:window\.)?gokuprops|challenge-platform|verify you are human|please refresh.{0,60}try again/i.test(value);
}

export function officialLawUrl(value: string): string | null {
  try {
    const url = new URL(value.replace(/&amp;/gi, "&"), "https://new.kenyalaw.org");
    const candidate = url.searchParams.get("q") || url.searchParams.get("url") || url.searchParams.get("uddg") || url.href;
    const clean = new URL(candidate, url.origin);
    if (clean.protocol !== "https:" && clean.protocol !== "http:") return null;
    const host = clean.hostname.toLowerCase();
    const supported = host === "new.kenyalaw.org" || host === "kenyalaw.org"
      || host === "www.bailii.org" || host === "bailii.org"
      || host === "www.supremecourt.uk" || host === "supremecourt.uk"
      || host === "www.judiciary.uk" || host === "judiciary.uk"
      || host === "caselaw.nationalarchives.gov.uk"
      || host === "supremecourt.judiciary.go.ke"
      || host === "africanlii.org" || host === "www.africanlii.org"
      || host === "worldlii.org" || host === "www.worldlii.org";
    if (!supported) return null;
    if (host.includes("kenyalaw.org") && (!/\/akn\/ke\/judgment\//.test(clean.pathname) || /\/source\/?$/i.test(clean.pathname))) return null;
    if (host.includes("bailii.org") && !/\/(uk|ie|ewca|ewhc|sc|ukhl|uksc)\//i.test(clean.pathname)) return null;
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
  if (host.includes("kenyalaw.org")) return { source: "Kenya Law", jurisdiction: "Kenya" };
  if (host.includes("bailii.org")) return { source: "BAILII", jurisdiction: "UK / Ireland" };
  if (host.includes("supremecourt.uk") || host.includes("judiciary.uk") || host.includes("nationalarchives.gov.uk")) return { source: "UK judiciary / National Archives", jurisdiction: "United Kingdom" };
  if (host.includes("supremecourt.judiciary.go.ke")) return { source: "Kenya Judiciary", jurisdiction: "Kenya" };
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
