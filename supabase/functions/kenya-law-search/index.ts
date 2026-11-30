import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { decodeHtml, isKenyaJudgmentSource, isVerificationChallenge, officialLawUrl, parseFindCaseLawFeed, parseResults, type CaseResult } from "./sources.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

type CauseListResult = {
  title: string;
  url: string;
  court: string;
  dateRange: string | null;
  source: "Kenya Law cause-list archive";
};

function parseCauseLists(html: string, query: string): CauseListResult[] {
  const results: CauseListResult[] = [];
  const seen = new Set<string>();
  const terms = query.toLowerCase().split(/\s+/).filter((term) =>
    term.length >= 4 && !["find", "search", "look", "list", "case", "cases", "court", "courts", "cause", "causelists", "listings", "any", "there", "is", "today", "tomorrow", "upcoming", "nairobi", "milimani", "where", "what", "have", "this", "week"].includes(term)
  );
  const anchorPattern = /<a[^>]+href=["'](\/akn\/ke\/doc\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(anchorPattern)) {
    const title = decodeHtml(match[2]);
    if (!/cause\s*list|causelist/i.test(title)) continue;
    const normalized = title.toLowerCase();
    if (terms.length && !terms.some((term) => normalized.includes(term))) continue;
    const url = `https://kenyalaw.org${match[1]}`;
    if (seen.has(url)) continue;
    seen.add(url);
    const dateRange = title.match(/\b\d{1,2}\s+[A-Za-z]+\s+\d{4}(?:\s+to\s+\d{1,2}\s+[A-Za-z]+\s+\d{4})?/i)?.[0] ?? null;
    const court = title.split(/\s+[–-]\s+(?:Daily|Weekly|Monthly) Cause List/i)[0].trim();
    results.push({ title: title.slice(0, 260), url, court, dateRange, source: "Kenya Law cause-list archive" });
    if (results.length >= 12) break;
  }
  return results;
}

function causeListDates(value: string | null): { start: string; end: string } | null {
  if (!value) return null;
  const matches = [...value.matchAll(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/g)];
  const months: Record<string, string> = {
    january: "01", february: "02", march: "03", april: "04", may: "05", june: "06",
    july: "07", august: "08", september: "09", october: "10", november: "11", december: "12",
  };
  const dates = matches.map((match) => `${match[3]}-${months[match[2].toLowerCase()] ?? "01"}-${String(match[1]).padStart(2, "0")}`);
  return dates.length ? { start: dates[0], end: dates[dates.length - 1] } : null;
}

function causeListOverlaps(result: CauseListResult, fromDate?: string, toDate?: string) {
  if (!fromDate && !toDate) return true;
  const dates = causeListDates(result.dateRange);
  if (!dates) return false;
  return dates.end >= (fromDate ?? "0000-01-01") && dates.start <= (toDate ?? "9999-12-31");
}

function causeListSearch(query: string) {
  const normalized = query.toLowerCase();
  const highCourt = /high\s+court|constitutional|commercial|civil|environment|family|judicial review|anti-?corruption/i.test(normalized);
  const magistrate = /magistrate|chief magistrate|criminal|small claims/i.test(normalized);
  const courtRoutes = normalized.includes("court of appeal") ? ["KECA"]
    : normalized.includes("employment") || normalized.includes("labour") ? ["KEELRC"]
      : normalized.includes("environment and land") ? ["KEELC"]
        : highCourt && !magistrate ? ["KEHC"]
          : magistrate && !highCourt ? ["KEMC"] : ["KEHC", "KEMC"];
  const routes = ["https://kenyalaw.org/causelists/", ...courtRoutes.map((code) => `https://kenyalaw.org/causelists/${code}/` )];
  return routes;
}

async function discoverCauseLists(query: string, fromDate?: string, toDate?: string): Promise<{ results: CauseListResult[]; providers: string[] }> {
  const providers: string[] = [];
  const all: CauseListResult[] = [];
  const seen = new Set<string>();
  for (const url of causeListSearch(query)) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "Mozilla/5.0 (compatible; Group13CaseFinder/1.0; +https://kenyalaw.org/)" },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) continue;
      providers.push("Kenya Law cause-list archive");
      for (const result of parseCauseLists(await response.text(), query)) {
        if (!causeListOverlaps(result, fromDate, toDate)) continue;
        if (!seen.has(result.url)) { seen.add(result.url); all.push(result); }
      }
    } catch {
      /* The other official route may still respond. */
    }
  }
  return { results: all.slice(0, 12), providers: [...new Set(providers)] };
}

function extractJudgmentText(html: string) {
  const main = html.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? html;
  return decodeHtml(main.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, " ")).slice(0, 60000);
}

type CaseSearchScope = "all" | "kenya" | "uk";

async function discoverResults(query: string, scope: CaseSearchScope): Promise<{ results: CaseResult[]; providers: string[]; failedProviders: string[] }> {
  const sources = [
    ...(scope !== "uk" ? [
      { name: "Kenya Law public search", url: `https://kenyalaw.org/search/api/documents/?search=${encodeURIComponent(query)}&page=1&ordering=-score&mode=text`, format: "html" as const },
      { name: "Kenya Law", url: `https://www.google.com/search?gbv=1&num=10&q=${encodeURIComponent(`site:new.kenyalaw.org/akn/ke/judgment ${query}`)}`, format: "html" as const },
      { name: "Kenya Law related", url: `https://www.bing.com/search?count=10&q=${encodeURIComponent(`site:kenyalaw.org/akn/ke/judgment ${query}`)}`, format: "html" as const },
      { name: "Kenya Judiciary", url: `https://www.google.com/search?gbv=1&num=10&q=${encodeURIComponent(`site:supremecourt.judiciary.go.ke ${query}`)}`, format: "html" as const },
    ] : []),
    ...(scope !== "kenya" ? (() => {
      const url = new URL("https://caselaw.nationalarchives.gov.uk/atom.xml");
      url.searchParams.set("query", query);
      url.searchParams.set("per_page", "15");
      url.searchParams.set("page", "1");
      return [{ name: "The National Archives Find Case Law", url: url.toString(), format: "atom" as const }];
    })() : []),
  ];
  const responses = await Promise.allSettled(sources.map(async (source) => {
    const response = await fetch(source.url, {
      headers: { Accept: "application/atom+xml,application/xml;q=0.9,text/html,application/xhtml+xml", "User-Agent": "Mozilla/5.0 (compatible; LawHubCaseFinder/1.0; +https://kenyalaw.org/)" },
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw new Error(`${source.name}: ${response.status}`);
    const body = await response.text();
    if (source.format === "atom") return { name: source.name, results: parseFindCaseLawFeed(body, 15) };
    let searchableHtml = body;
    if (source.name === "Kenya Law public search") {
      try {
        const payload = JSON.parse(body) as { results_html?: string };
        searchableHtml = payload.results_html ?? "";
      } catch {
        searchableHtml = "";
      }
    }
    return { name: source.name, results: parseResults(searchableHtml, 25) };
  }));
  const providers: string[] = [];
  const failedProviders: string[] = [];
  const kenyaResults: CaseResult[] = [];
  const ukResults: CaseResult[] = [];
  const seen = new Set<string>();
  for (const item of responses) {
    if (item.status === "rejected") {
      const failedIndex = responses.indexOf(item);
      if (failedIndex >= 0) failedProviders.push(sources[failedIndex].name);
      continue;
    }
    providers.push(item.value.name);
    for (const result of item.value.results) {
      const isKenya = result.jurisdiction === "Kenya";
      const isUk = result.jurisdiction === "UK" || result.jurisdiction === "United Kingdom";
      if ((scope === "kenya" && !isKenya) || (scope === "uk" && !isUk)) continue;
      if (seen.has(result.url)) continue;
      seen.add(result.url);
      if (isKenya) kenyaResults.push(result);
      if (isUk) ukResults.push(result);
    }
  }
  const results = scope === "uk"
    ? ukResults.slice(0, 30)
    : scope === "kenya"
      ? kenyaResults.slice(0, 30)
      : [...kenyaResults.slice(0, 25), ...ukResults.slice(0, 25)];
  return { results, providers: [...new Set(providers)], failedProviders: [...new Set(failedProviders)] };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "POST a case query." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) return json({ error: "Supabase is not configured on the server." }, 503);
  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: request.headers.get("Authorization") ?? "" } },
  });
  const { data } = await userClient.auth.getUser();
  if (!data.user) return json({ error: "Please sign in before searching case law." }, 401);

  let body: { query?: unknown; url?: unknown; fromDate?: unknown; toDate?: unknown; scope?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send a JSON body containing a query." }, 400);
  }
  const requestedUrl = body.url ? officialLawUrl(String(body.url)) : null;
  if (body.url && !requestedUrl) return json({ error: "Only supported legal judgment repository links can be opened." }, 400);
  if (requestedUrl) {
    const requestedHost = new URL(requestedUrl).hostname.toLowerCase();
    if (requestedHost === "caselaw.nationalarchives.gov.uk" || requestedHost === "judiciary.uk" || requestedHost.endsWith(".judiciary.uk") || requestedHost === "supremecourt.uk" || requestedHost.endsWith(".supremecourt.uk")) {
      return json({ error: "UK judgment text is not processed for AI summaries in Law Hub until The National Archives confirms the required licence. You can open the original judgment directly.", code: "uk_ai_summary_not_licensed" }, 403);
    }
    if (!isKenyaJudgmentSource(requestedUrl)) {
      return json({ error: "AI case briefs currently process Kenyan judgment sources only. Open other judgments at their original source.", code: "non_kenyan_ai_summary_not_supported" }, 403);
    }
    const isKenya = true;
    const candidates = isKenya ? [
      requestedUrl,
      `${requestedUrl.replace(/\/$/, "")}/source`,
      requestedUrl.replace("https://kenyalaw.org/", "https://new.kenyalaw.org/"),
      `${requestedUrl.replace(/\/$/, "")}/source`.replace("https://kenyalaw.org/", "https://new.kenyalaw.org/"),
    ] : [requestedUrl];
    let bestText = "";
    let bestHtml = "";
    for (const candidate of candidates) {
      try {
        let currentUrl = candidate;
        let judgment: Response | null = null;
        for (let redirectCount = 0; redirectCount <= 5; redirectCount += 1) {
          if (!isKenyaJudgmentSource(currentUrl)) {
            return json({ error: "The judgment source redirected outside Kenya Law/Judiciary, so Law Hub did not retrieve or summarize it.", code: "non_kenyan_redirect_blocked" }, 403);
          }
          judgment = await fetch(currentUrl, {
            headers: {
              Accept: "text/html,application/xhtml+xml",
              "User-Agent": "Mozilla/5.0 (compatible; LawHubCaseFinder/1.0; +https://kenyalaw.org/)",
            },
            redirect: "manual",
            signal: AbortSignal.timeout(12000),
          });
          if (judgment.status < 300 || judgment.status >= 400) break;
          const location = judgment.headers.get("location");
          if (!location) break;
          const nextUrl = new URL(location, currentUrl).toString();
          if (!isKenyaJudgmentSource(nextUrl)) {
            return json({ error: "The judgment source redirected outside Kenya Law/Judiciary, so Law Hub did not retrieve or summarize it.", code: "non_kenyan_redirect_blocked" }, 403);
          }
          if (redirectCount === 5) {
            return json({ error: "The judgment source redirected too many times, so Law Hub did not retrieve or summarize it.", code: "redirect_limit_exceeded" }, 403);
          }
          currentUrl = nextUrl;
        }
        if (!judgment || (judgment.status >= 300 && judgment.status < 400)) continue;
        if (!isKenyaJudgmentSource(judgment.url || currentUrl)) {
          return json({ error: "The judgment response came from an unsupported source, so Law Hub did not retrieve or summarize it.", code: "non_kenyan_redirect_blocked" }, 403);
        }
        const contentType = judgment.headers.get("content-type")?.toLowerCase() ?? "";
        let html = "";
        let text = "";
        if (isKenya && judgment.status === 202) {
          return json({ error: "Kenya Law is requesting browser verification, so Law Hub cannot extract this judgment right now. No AI brief was generated. Choose another result, or add an accessible judgment PDF or text to your Library.", code: "source_verification_required" }, 422);
        }
        if (contentType.includes("application/pdf") || /\.pdf(?:$|[?#])/i.test(candidate)) {
          if (!judgment.ok) continue;
          const pdf = await import("npm:pdf-parse@1.1.1");
          const parsed = await pdf.default(new Uint8Array(await judgment.arrayBuffer()));
          text = String(parsed.text ?? "").replace(/\s+/g, " ").trim().slice(0, 60000);
        } else {
          html = await judgment.text();
          if (isVerificationChallenge(html)) {
            return json({ error: "The official source is requesting browser verification, so Law Hub cannot extract this judgment right now. No AI brief was generated. Choose another result, or add an accessible judgment PDF or text to your Library.", code: "source_verification_required" }, 422);
          }
          if (!judgment.ok) continue;
          text = extractJudgmentText(html);
        }
        if (text.length > bestText.length) { bestText = text; bestHtml = html; }
        if (text.length > 900) break;
      } catch {
        /* Try the source representation next. */
      }
    }
    if (bestText.length < 100) {
      return json({ error: "The official judgment did not provide readable text. Choose another result, or add an accessible judgment PDF or text to your Library; no substitute case summary was generated." }, 422);
    }
    const titleMatch = bestHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    return json({ document: { title: titleMatch ? decodeHtml(titleMatch[1]) : "Kenya Law judgment", url: requestedUrl, text: bestText } });
  }

  const query = String(body.query ?? "").trim().replace(/\s+/g, " ");
  if (query.length < 3) return json({ error: "Enter at least three characters to search." }, 400);
  if (query.length > 180) return json({ error: "Keep the case query under 180 characters." }, 400);
  if (/\b(cause\s*list|causelist|court\s+schedule|scheduled\s+(case|hearing)|milimani\b|court\s+case(?:s)?\s+(today|tomorrow|upcoming)|case(?:s)?\s+(today|tomorrow|upcoming)\s+(at|in)\s+milimani)\b/i.test(query)) {
    const fromDate = typeof body.fromDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.fromDate) ? body.fromDate : undefined;
    const toDate = typeof body.toDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.toDate) ? body.toDate : undefined;
    const discovered = await discoverCauseLists(query, fromDate, toDate);
    return json({
      query,
      results: discovered.results,
      resultType: "cause-list",
      source: discovered.providers.length ? "Official Kenya Law cause-list archive" : "No official cause-list provider responded",
      degraded: discovered.providers.length === 0,
      judiciaryPortalUrl: "https://causelist.court.go.ke/causelist",
      officialSearchUrl: `https://kenyalaw.org/causelists/?q=${encodeURIComponent(query)}`,
      searchedDateRange: fromDate || toDate ? { fromDate: fromDate ?? null, toDate: toDate ?? null } : null,
      caveat: "A cause list is a public court schedule for the stated date range. It is not a complete case register and a missing or present listing should be verified against the Judiciary portal and the linked official document.",
    });
  }
  const scope = body.scope === "kenya" || body.scope === "uk" ? body.scope : "all";
  const discovered = await discoverResults(query, scope);
  return json({
    query,
    results: discovered.results,
    source: discovered.results.length
      ? `Live case links discovered across ${scope === "all" ? "Kenyan and UK" : scope === "kenya" ? "Kenyan" : "UK"} sources using ${discovered.providers.join(" / ")}${discovered.failedProviders.length ? `; unavailable providers: ${discovered.failedProviders.join(" / ")}` : ""}`
      : discovered.providers.length
        ? "Search providers responded, but no verified official judgment link was found."
        : "No public search provider responded; try the official Kenya Law advanced search.",
    degraded: discovered.providers.length === 0 || discovered.failedProviders.length > 0,
    scope,
    providers: discovered.providers,
    failedProviders: discovered.failedProviders,
    officialSearchUrl: scope === "uk"
      ? `https://caselaw.nationalarchives.gov.uk/?query=${encodeURIComponent(query)}`
      : `https://new.kenyalaw.org/search/?show-advanced-tab=1&nature=Judgment&q=${encodeURIComponent(query)}`,
  });
});
