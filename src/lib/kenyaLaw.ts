import { supabase } from "../data/repository";
import { searchCuratedUkCases } from "./ukCases";

export type KenyaLawCaseResult = {
  title: string;
  url: string;
  citation: string | null;
  source: string;
  jurisdiction: string;
  court?: string | null;
  year?: string | null;
  subjectTags?: string[];
};

export type CaseSearchScope = "all" | "kenya" | "uk";

export type CaseSearchOutcome = {
  results: KenyaLawCaseResult[];
  ukLiveUnavailable: boolean;
  ukResultsAreCuratedOnly: boolean;
};

export type KenyaLawCaseDocument = {
  title: string;
  url: string;
  text: string;
};

export type KenyaCauseListResult = {
  title: string;
  url: string;
  court: string;
  dateRange: string | null;
  source: "Kenya Law cause-list archive";
};

export const MAX_CASE_QUERY_LENGTH = 179;
const MOCK_KENYA_LAW = import.meta.env.DEV && import.meta.env.VITE_MOCK_KENYA_LAW === "true";
const MOCK_CASE_RESULTS: KenyaLawCaseResult[] = [
  {
    title: "MOCK — Constitutional Petition on Fair Administrative Action",
    url: "https://new.kenyalaw.org/akn/ke/judgment/mock/2025/1/eng@2025-01-15",
    citation: "[2025] Mock KELC 1",
    source: "Kenya Law",
    jurisdiction: "Kenya",
  },
];
const MOCK_CASE_DOCUMENTS: Record<string, KenyaLawCaseDocument> = {
  [MOCK_CASE_RESULTS[0].url]: {
    title: MOCK_CASE_RESULTS[0].title,
    url: MOCK_CASE_RESULTS[0].url,
    text: "This simulated Kenya Law judgment concerns a constitutional petition challenging an administrative decision. The court considered fair administrative action, procedural fairness, and the appropriate remedy. The simulated holding is that a decision-maker must give an affected person a meaningful opportunity to be heard and must provide reasons where the law requires them. The petition was partly allowed and each party bore its own costs. This document is a development-only test fixture, not a real judgment.",
  },
};
const mockDelay = () => new Promise((resolve) => setTimeout(resolve, 180));

export function normalizeCaseQuery(query: string) {
  const compact = query.trim().replace(/\s+/g, " ");
  if (compact.length <= MAX_CASE_QUERY_LENGTH) return compact;
  const clipped = compact.slice(0, MAX_CASE_QUERY_LENGTH + 1).replace(/\s+\S*$/, "").trim();
  return (clipped || compact.slice(0, MAX_CASE_QUERY_LENGTH)).slice(0, MAX_CASE_QUERY_LENGTH).trim();
}

const COMMON_LEGAL_TERMS = [
  "contract", "negligence", "defamation", "constitutional", "employment",
  "land", "succession", "judicial review", "criminal appeal", "tort",
  "impeachment", "jurisdiction", "discrimination", "dismissal", "privacy",
  "arbitration", "election", "murder", "fraud", "neighbour", "liability",
  "administrative", "inheritance", "negligent", "appeal", "evidence",
];

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const saved = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = saved;
    }
  }
  return row[b.length];
}

export function suggestCaseQueries(query: string): string[] {
  const normalized = query.trim().toLowerCase();
  const replacements: Record<string, string> = {
    titt: "tort", tirt: "tort", conract: "contract", contractt: "contract",
    neglegence: "negligence", negligencee: "negligence", constition: "constitutional",
    constituton: "constitutional", emplyment: "employment", employement: "employment",
    defamtion: "defamation", succesion: "succession", judical: "judicial review",
  };
  const direct = replacements[normalized];
  const clean = query.trim();
  const suggestions = direct ? [direct] : [];
  const terms = [...new Set(COMMON_LEGAL_TERMS.flatMap((term) => term.split(" ")).filter((term) => term.length >= 4))];
  const corrected = clean.replace(/\b[A-Za-z]{4,}\b/g, (word) => {
    const token = word.toLowerCase();
    const ranked = terms
      .filter((term) => Math.abs(term.length - token.length) <= (token.length >= 8 ? 2 : 1))
      .map((term) => ({ term, distance: editDistance(token, term) }))
      .filter((candidate) => candidate.distance > 0 && candidate.distance <= (token.length >= 8 ? 2 : 1))
      .sort((a, b) => a.distance - b.distance);
    if (!ranked.length || (ranked[1] && ranked[1].distance === ranked[0].distance)) return word;
    return word[0] === word[0].toUpperCase()
      ? ranked[0].term[0].toUpperCase() + ranked[0].term.slice(1)
      : ranked[0].term;
  });
  if (corrected.toLowerCase() !== normalized) suggestions.unshift(corrected);
  if (!direct && normalized.length >= 4) {
    for (const term of COMMON_LEGAL_TERMS) if (editDistance(normalized, term) <= Math.max(2, Math.floor(term.length / 4))) suggestions.push(term);
  }
  if (clean.length >= 3) {
    suggestions.push(`${clean} case`, `${clean} judgment`, `${clean} Kenya Law`);
  }
  return [...new Set(suggestions)].slice(0, 5);
}

function resultKey(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function mergeCaseResults(...groups: KenyaLawCaseResult[][]): KenyaLawCaseResult[] {
  const output: KenyaLawCaseResult[] = [];
  const urls = new Set<string>();
  const names = new Set<string>();
  const citations = new Set<string>();
  for (const result of groups.flat()) {
    const url = result.url.toLowerCase();
    const name = resultKey(result.title);
    const citation = resultKey(result.citation ?? "");
    if (urls.has(url) || names.has(name) || (citation && citations.has(citation))) continue;
    urls.add(url);
    names.add(name);
    if (citation) citations.add(citation);
    output.push(result);
  }
  return output;
}

function isUkResult(result: KenyaLawCaseResult): boolean {
  return /^(?:uk|united kingdom)$/i.test(result.jurisdiction.trim());
}

export async function searchKenyaLawDetailed(query: string, scope: CaseSearchScope = "all"): Promise<CaseSearchOutcome> {
  const safeQuery = normalizeCaseQuery(query);
  const curatedUk = scope === "kenya" ? [] : searchCuratedUkCases(safeQuery);
  if (MOCK_KENYA_LAW) {
    await mockDelay();
    const term = safeQuery.toLowerCase();
    const mockedKenya = scope === "uk" ? [] : MOCK_CASE_RESULTS.filter((item) => `${item.title} ${item.citation ?? ""}`.toLowerCase().includes(term));
    return { results: [...mockedKenya, ...curatedUk], ukLiveUnavailable: false, ukResultsAreCuratedOnly: false };
  }
  if (!supabase) {
    if (curatedUk.length) return { results: curatedUk, ukLiveUnavailable: scope !== "kenya", ukResultsAreCuratedOnly: true };
    throw new Error("Supabase is not configured.");
  }

  const localResults: KenyaLawCaseResult[] = [];
  if (scope !== "uk") {
    try {
      const localResponse = await fetch("/kenya-law-index.json", { cache: "no-store" });
      if (localResponse.ok) {
        const localData = await localResponse.json() as { results?: unknown };
        const term = safeQuery.toLowerCase();
        if (Array.isArray(localData.results)) {
          localResults.push(...(localData.results as KenyaLawCaseResult[]).filter((item) => `${item.title} ${item.citation ?? ""}`.toLowerCase().includes(term)));
        }
      }
    } catch {
      /* The optional local cache is absent; use the authenticated worker below. */
    }
    if (scope === "kenya" && localResults.length) return { results: mergeCaseResults(localResults).slice(0, 30), ukLiveUnavailable: false, ukResultsAreCuratedOnly: false };
  }

  let data: { results?: unknown; failedProviders?: unknown } | null = null;
  let error: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await supabase.functions.invoke("kenya-law-search", { body: { query: safeQuery, scope } });
    data = response.data;
    error = response.error;
    if (!error) break;
    const status = Number((error as { context?: Response })?.context?.status ?? 0);
    if (attempt === 0 && (status === 502 || status === 503 || status === 504)) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      continue;
    }
    break;
  }
  if (error) {
    if (scope === "kenya" && localResults.length) return { results: mergeCaseResults(localResults).slice(0, 30), ukLiveUnavailable: false, ukResultsAreCuratedOnly: false };
    if (scope !== "kenya" && (localResults.length || curatedUk.length)) {
      const fallbackKenya = mergeCaseResults(localResults);
      const fallbackUk = mergeCaseResults(curatedUk);
      return {
        results: scope === "uk" ? fallbackUk : [...fallbackKenya, ...fallbackUk],
        ukLiveUnavailable: true,
        ukResultsAreCuratedOnly: fallbackUk.length > 0,
      };
    }
    let message = "The case search is unavailable right now.";
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = String(body.error);
    } catch {
      /* Keep the friendly fallback. */
    }
    throw new Error(message);
  }
  const liveResults = Array.isArray(data?.results) ? data.results as KenyaLawCaseResult[] : [];
  const liveKenya = liveResults.filter((item) => item.jurisdiction === "Kenya");
  const liveUk = liveResults.filter(isUkResult);
  const mergedKenya = mergeCaseResults(liveKenya, localResults);
  const mergedUk = mergeCaseResults(liveUk, curatedUk);
  const failedProviders = Array.isArray(data?.failedProviders) ? data.failedProviders.map(String) : [];
  const ukLiveUnavailable = scope !== "kenya" && failedProviders.includes("The National Archives Find Case Law");
  const results = scope === "kenya"
    ? mergedKenya.slice(0, 30)
    : scope === "uk"
      ? mergedUk.slice(0, 30)
      : [...mergedKenya.slice(0, 30), ...mergedUk.slice(0, 30)];
  return { results, ukLiveUnavailable, ukResultsAreCuratedOnly: ukLiveUnavailable && liveUk.length === 0 && mergedUk.length > 0 };
}

export async function searchKenyaLaw(query: string, scope: CaseSearchScope = "all"): Promise<KenyaLawCaseResult[]> {
  return (await searchKenyaLawDetailed(query, scope)).results;
}

export async function searchKenyaCauseLists(query: string, dates?: { fromDate?: string; toDate?: string }): Promise<{
  results: KenyaCauseListResult[];
  judiciaryPortalUrl: string;
  officialSearchUrl: string;
  caveat: string;
}> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("kenya-law-search", { body: { query: normalizeCaseQuery(query), ...dates } });
  if (error) {
    let message = "The official cause-list search is unavailable right now.";
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = String(body.error);
    } catch {
      /* Keep the friendly fallback. */
    }
    throw new Error(message);
  }
  return {
    results: Array.isArray(data?.results) ? data.results as KenyaCauseListResult[] : [],
    judiciaryPortalUrl: String(data?.judiciaryPortalUrl ?? "https://causelist.court.go.ke/causelist"),
    officialSearchUrl: String(data?.officialSearchUrl ?? "https://kenyalaw.org/causelists/"),
    caveat: String(data?.caveat ?? "A cause list is a dated public court schedule, not a complete case register."),
  };
}

export async function fetchKenyaLawCase(url: string): Promise<KenyaLawCaseDocument> {
  if (MOCK_KENYA_LAW) {
    await mockDelay();
    const document = MOCK_CASE_DOCUMENTS[url];
    if (!document) throw new Error("The simulated judgment was not found.");
    return document;
  }
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("kenya-law-search", {
    body: { url },
  });
  if (error) {
    let message = "The official judgment could not be loaded.";
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = String(body.error);
    } catch {
      /* Keep the friendly fallback. */
    }
    throw new Error(message);
  }
  if (!data?.document?.text) throw new Error("The official judgment did not contain readable text.");
  return data.document as KenyaLawCaseDocument;
}
