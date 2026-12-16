type SupabaseLike = { from: (table: string) => any };
type LegalLocator = "section" | "article" | "clause";
type LegalRequest = { locator: LegalLocator; number: string; documentQuery: string; explain: boolean };
type LegalResult = { kind: string; documentTitle: string; locator: string; number: string; text: string; url: string; lawhubUrl: string; exact: true };
type LegalOverview = { response?: string; explanationContext?: string };
type Archive = { constitution: any; acts: any[]; bills: any[] };
type CatalogueKind = "acts" | "bills";

const FALLBACK_APP = "https://llb-13.vercel.app";
const normalize = (value: unknown) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const normalizeLocator = (value: unknown) => String(value ?? "").toLowerCase().replace(/\s+/g, "");
const escape = (value: string) => value.replace(/[&<>"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[x] ?? x));
const staticArchiveCache = new WeakMap<Function, Map<string, Promise<Archive>>>();

export function parseLegalDocumentRequest(input: string): LegalRequest | null {
  const match = input.match(/\b(section|article|clause)\s*(?:no\.?|number)?\s*(\d{1,4}(?:[a-z]|\(\d+[a-z]?\))*)(?=$|[^\w])/i);
  if (!match) return null;
  const locator = match[1].toLowerCase() as LegalLocator;
  const number = match[2].toLowerCase();
  const documentQuery = input
    .replace(match[0], " ")
    .replace(/^\s*(?:(?:what\s+does|what\s+is|please|can\s+you|could\s+you|open|read|show|find|get|tell\s+me|explain)\b\s*)+/i, "")
    .replace(/^\s*of\s+/i, "")
    .replace(/\s+(?:say|mean|provide)\s*\??\s*$/i, "")
    .replace(/[?.,;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { locator, number, documentQuery, explain: /\b(?:explain|meaning|simplify|simple terms|interpret)\b/i.test(input) };
}

export function isLegalDocumentRequest(input: string): boolean {
  return Boolean(parseLegalDocumentRequest(input));
}

export function isBillOverviewRequest(input: string): boolean {
  return /\bbills?\b/i.test(input) && /\b(?:how many|number of|list|which|what|available|have|explain|summari[sz]e|tell me about|teach me about|what is)\b/i.test(input);
}

function lawhubUrl(app: string, path: string): string {
  try {
    const base = new URL(app);
    if (base.protocol === "https:") return new URL(path, base).toString();
  } catch { /* use the configured safe fallback below */ }
  return new URL(path, FALLBACK_APP).toString();
}

export function safeLegalSourceUrl(value: unknown, app: string, fallbackPath: string): string {
  const fallback = lawhubUrl(app, fallbackPath);
  const raw = String(value ?? "").trim();
  if (!raw || raw.startsWith("//")) return fallback;
  try {
    const parsed = new URL(raw, app);
    if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password || parsed.port) return fallback;
    return parsed.toString();
  } catch {
    return fallback;
  }
}

function asRows(value: any): any[] {
  if (Array.isArray(value)) return value;
  return value && typeof value === "object" ? [value] : [];
}

async function staticArchive(app: string, fetcher: typeof fetch = fetch): Promise<Archive> {
  let byApp = staticArchiveCache.get(fetcher);
  if (!byApp) {
    byApp = new Map<string, Promise<Archive>>();
    staticArchiveCache.set(fetcher, byApp);
  }
  const cacheKey = app || FALLBACK_APP;
  let cached = byApp.get(cacheKey);
  if (!cached) {
    const readJson = async (path: string, fallback: any) => {
      try {
        const response = await fetcher(lawhubUrl(app, path), { signal: AbortSignal.timeout(5000) });
        return response.ok ? await response.json() : fallback;
      } catch {
        return fallback;
      }
    };
    cached = Promise.all([
      readJson("/legal/constitution-2010.json", null),
      readJson("/legal/legal-statutes-archive.json", []),
      readJson("/legal/judicature-act.json", null),
      readJson("/legal/constitution-amendment-bill-2025.json", null),
      readJson("/legal/constitution-amendment-bill-2026.json", null),
    ]).then(([constitution, statuteArchive, judicature, bill2025, bill2026]) => ({
      constitution,
      acts: [...asRows(statuteArchive), ...asRows(judicature)],
      bills: [...asRows(bill2025), ...asRows(bill2026)],
    }));
    byApp.set(cacheKey, cached);
  }
  return cached;
}

function identity(row: any, kind: CatalogueKind): string {
  const title = normalize(row?.title);
  const edition = normalize(row?.edition);
  const discriminator = kind === "bills"
    ? normalize(row?.bill_number || row?.billNumber)
    : normalize(row?.chapter);
  return `${title}|${discriminator}|${edition}`;
}

function mergeRows(rows: any[], kind: CatalogueKind): any[] {
  const merged = new Map<string, any>();
  for (const row of rows) {
    if (!row || !String(row.title ?? "").trim()) continue;
    const key = identity(row, kind);
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { ...row });
      continue;
    }
    const combined = { ...row, ...existing };
    for (const field of kind === "bills" ? ["clauses"] : ["sections", "schedules"]) {
      if ((!Array.isArray(existing[field]) || existing[field].length === 0) && Array.isArray(row[field])) combined[field] = row[field];
    }
    for (const field of ["source_url", "sourceUrl", "source", "short_title", "shortTitle", "bill_number", "billNumber", "edition", "chapter"]) {
      if ((combined[field] === undefined || combined[field] === null || combined[field] === "") && row[field] !== undefined) combined[field] = row[field];
    }
    merged.set(key, combined);
  }
  return [...merged.values()];
}

async function readDatabaseRows(db: SupabaseLike, kind: CatalogueKind): Promise<any[]> {
  const table = kind === "acts" ? "acts" : "bills";
  const columns = kind === "acts"
    ? "id,title,short_title,chapter,edition,source,source_url,sections,schedules"
    : "id,title,short_title,bill_number,gazette_issue,gazette_date,edition,source,source_url,preamble,memorandum,clauses,proposed_text,source_text";
  const { data, error } = await db.from(table).select(columns).order("updated_at", { ascending: false }).limit(500);
  if (error) throw error;
  return data ?? [];
}

async function allDocuments(db: SupabaseLike, app: string, kind: CatalogueKind, fetcher: typeof fetch = fetch): Promise<any[]> {
  const [databaseRows, archive] = await Promise.all([readDatabaseRows(db, kind), staticArchive(app, fetcher)]);
  const bundledRows = kind === "acts" ? archive.acts : archive.bills;
  return mergeRows([...databaseRows, ...bundledRows], kind);
}

function titleMatches(query: string, row: any): boolean {
  const wanted = normalize(query);
  return Boolean(wanted) && (normalize(row?.title) === wanted || normalize(row?.short_title ?? row?.shortTitle) === wanted);
}

function titleLabel(row: any): string {
  const title = String(row?.title ?? "").trim();
  const details = [row?.bill_number ?? row?.billNumber, row?.chapter, row?.edition].map((value) => String(value ?? "").trim()).filter(Boolean);
  return details.length ? `${title} (${details.join("; ")})` : title;
}

function ambiguityResponse(kind: string, matches: any[]): string {
  const options = matches.map((row) => `• <b>${escape(titleLabel(row))}</b>`).join("\n");
  return `I found more than one ${kind} matching that exact title. Please specify the full title or edition; I will not choose one for you.\n\n${options}`;
}

function exactProvision(rows: any[], number: string): any | null {
  const wanted = normalizeLocator(number);
  return rows.find((row) => normalizeLocator(row?.number) === wanted) ?? null;
}

function provisionText(row: any): string {
  return String(row?.text ?? row?.content ?? "").replace(/\u0000/g, "").trim();
}

function shortenExact(text: string): string {
  const cleaned = String(text ?? "").trim();
  return cleaned.length > 3000 ? `${cleaned.slice(0, 2990).trimEnd()}\n[…The exact text continues in LawHub.]` : cleaned;
}

function formatLegalResult(result: LegalResult, explain: boolean): string {
  const explanation = explain ? "\n\nThis is the exact text stored in LawHub. Ask a follow-up if you want a plain-language explanation; I will keep it separate from the quoted wording." : "";
  return `<b>${escape(result.documentTitle)}</b>\n${escape(result.locator)} ${escape(result.number)}\n\n<pre>${escape(result.text)}</pre>${explanation}\n\nSource: <a href="${escape(result.url)}">Open cited source</a>\n<a href="${escape(result.lawhubUrl)}">Open the document in LawHub</a>`;
}

export async function legalDocumentCatalogue(db: SupabaseLike, app: string, kind: CatalogueKind, fetcher: typeof fetch = fetch): Promise<any[]> {
  const rows = await allDocuments(db, app, kind, fetcher);
  const fallback = kind === "acts" ? "/acts" : "/bills";
  const seen = new Set<string>();
  return rows.filter((row) => {
    const title = String(row?.title ?? "").trim();
    const key = normalize(title);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((row) => ({
    ...row,
    short_title: row.short_title || row.shortTitle || "",
    bill_number: row.bill_number || row.billNumber || "",
    gazette_date: row.gazette_date || row.gazetteDate || "",
    source_url: safeLegalSourceUrl(row.source_url || row.sourceUrl, app, fallback),
  }));
}

export function formatLegalDocumentCatalogue(rows: any[], kind: CatalogueKind): string {
  const heading = kind === "acts" ? "Available Acts" : "Available Bills";
  const rendered = rows.map((row, index) => {
    const title = `<b>${escape(String(row.title ?? "Untitled legal document"))}</b>`;
    if (kind === "acts") {
      return `${index + 1}. ${title}${row.short_title ? ` — ${escape(String(row.short_title))}` : ""}${row.chapter ? `\nChapter: ${escape(String(row.chapter))}` : ""}${row.source_url ? `\n<a href="${escape(String(row.source_url))}">Source</a>` : ""}`;
    }
    return `${index + 1}. ${title}${row.short_title ? ` — ${escape(String(row.short_title))}` : ""}${row.bill_number ? `\nBill number: ${escape(String(row.bill_number))}` : ""}${row.gazette_date ? ` · Gazette: ${escape(String(row.gazette_date))}` : ""}${row.source_url ? `\n<a href="${escape(String(row.source_url))}">Source</a>` : ""}`;
  }).join("\n\n");
  return `<b>${heading} (${rows.length})</b>\n${rendered || `No ${kind === "acts" ? "Acts" : "Bills"} are currently stored.`}`;
}

export async function findLegalDocument(
  db: SupabaseLike,
  app: string,
  input: string,
  fetcher: typeof fetch = fetch,
): Promise<{ response: string; result?: LegalResult } | null> {
  const request = parseLegalDocumentRequest(input);
  if (!request) return null;
  const query = request.documentQuery;
  const normalizedQuery = normalize(query);
  const hasNamedConstitution = /\bconstitution\b/i.test(query);
  const hasNamedBill = /\bbill\b/i.test(query);
  const hasNamedAct = /\b(?:act|statute|code|legislation)\b/i.test(query) || (!hasNamedBill && !hasNamedConstitution && /\blaw\b/i.test(query));
  const mismatch = (expected: string) => ({ response: `That locator does not match the document type requested. Use a Constitution article, an Act section, or a Bill clause; for this request, specify ${expected}.` });

  if (request.locator === "article") {
    if (hasNamedBill || hasNamedAct) return mismatch("the Constitution title and an Article number");
    const archive = await staticArchive(app, fetcher);
    const article = exactProvision(
      (archive.constitution?.chapters ?? []).flatMap((chapter: any) => Array.isArray(chapter.articles) ? chapter.articles : []),
      request.number,
    );
    const text = provisionText(article);
    if (!article || !text) return { response: `I could not verify Article ${escape(request.number)} in the Constitution text held by LawHub. I will not substitute another article.` };
    const result: LegalResult = {
      kind: "Constitution",
      documentTitle: String(archive.constitution.title ?? "Constitution of Kenya, 2010"),
      locator: "Article",
      number: String(article.number),
      text: shortenExact(text),
      url: safeLegalSourceUrl(archive.constitution.source_url || archive.constitution.sourceUrl, app, "/constitution"),
      lawhubUrl: lawhubUrl(app, "/constitution"),
      exact: true,
    };
    return { result, response: formatLegalResult(result, request.explain) };
  }

  if (!normalizedQuery) {
    return { response: `Please include the exact document title with the ${request.locator} number. Say “list Acts” or “list Bills” to see titles held in LawHub.` };
  }

  if (request.locator === "clause") {
    if (hasNamedAct || (hasNamedConstitution && !hasNamedBill)) return mismatch("a Bill title and a Clause number");
    const documents = await allDocuments(db, app, "bills", fetcher);
    const matches = documents.filter((row) => titleMatches(query, row));
    if (matches.length > 1) return { response: ambiguityResponse("Bill", matches) };
    if (!matches.length) return { response: `I could not identify a Bill with the exact title “${escape(query)}” in LawHub. Ask “list Bills” to see the available titles; I will not substitute a similar Bill.` };
    const bill = matches[0];
    const clause = exactProvision(Array.isArray(bill.clauses) ? bill.clauses : [], request.number);
    const text = provisionText(clause);
    if (!clause || !text) return { response: `I found <b>${escape(String(bill.title))}</b>, but LawHub does not hold text for Clause ${escape(request.number)} of that exact Bill. I will not substitute another clause.` };
    const result: LegalResult = {
      kind: "Bill",
      documentTitle: String(bill.title),
      locator: "Clause",
      number: String(clause.number),
      text: shortenExact(text),
      url: safeLegalSourceUrl(bill.source_url || bill.sourceUrl, app, "/bills"),
      lawhubUrl: lawhubUrl(app, "/bills"),
      exact: true,
    };
    return { result, response: formatLegalResult(result, request.explain) };
  }

  if (hasNamedBill || hasNamedConstitution) return mismatch("an Act title and a Section number");
  const documents = await allDocuments(db, app, "acts", fetcher);
  const matches = documents.filter((row) => titleMatches(query, row));
  if (matches.length > 1) return { response: ambiguityResponse("Act", matches) };
  if (!matches.length) return { response: `I could not identify an Act with the exact title “${escape(query)}” in LawHub. Ask “list Acts” to see the available titles; I will not substitute a similar Act.` };
  const act = matches[0];
  const section = exactProvision(Array.isArray(act.sections) ? act.sections : [], request.number);
  const text = provisionText(section);
  if (!section || !text) return { response: `I found <b>${escape(String(act.title))}</b>, but LawHub does not hold text for Section ${escape(request.number)} of that exact Act. I will not substitute another section.` };
  const result: LegalResult = {
    kind: "Act/statute",
    documentTitle: String(act.title),
    locator: "Section",
    number: String(section.number),
    text: shortenExact(text),
    url: safeLegalSourceUrl(act.source_url || act.sourceUrl, app, "/acts"),
    lawhubUrl: lawhubUrl(app, "/acts"),
    exact: true,
  };
  return { result, response: formatLegalResult(result, request.explain) };
}

export async function billOverview(db: SupabaseLike, app: string, input: string, fetcher: typeof fetch = fetch): Promise<LegalOverview | null> {
  if (!isBillOverviewRequest(input)) return null;
  const bills = await legalDocumentCatalogue(db, app, "bills", fetcher);
  const titleList = bills.length ? bills.map((bill: any) => `<b>${escape(String(bill.title))}</b>`).join(", ") : "no Bills";
  if (/\b(?:how many|number of)\b/i.test(input)) {
    return { response: `LawHub currently holds <b>${bills.length}</b> Bill${bills.length === 1 ? "" : "s"}, including bundled Bills.${bills.length ? `\n\n${bills.map((bill: any, index: number) => `${index + 1}. ${escape(String(bill.title))}`).join("\n")}` : ""}\n\n<a href="${escape(lawhubUrl(app, "/bills"))}">Open the Bills library</a>` };
  }
  if (/\b(?:list|which|what|available|have)\b/i.test(input) && !/\b(?:explain|summari[sz]e|tell me about|teach me about)\b/i.test(input)) {
    return { response: bills.length ? `<b>Bills available in LawHub</b>\n\n${bills.map((bill: any, index: number) => `${index + 1}. <b>${escape(String(bill.title))}</b>${bill.bill_number ? ` — ${escape(String(bill.bill_number))}` : ""}`).join("\n\n")}\n\n<a href="${escape(lawhubUrl(app, "/bills"))}">Open the Bills library</a>` : `There are no Bills in the LawHub library yet.\n\n<a href="${escape(lawhubUrl(app, "/bills"))}">Open the Bills library</a>` };
  }
  const query = input.replace(/\b(?:can you|please|explain|summari[sz]e|tell me about|teach me about|what is|the|a|an|bill)\b/gi, " ").replace(/\s+/g, " ").trim();
  const matches = bills.filter((bill: any) => titleMatches(query, bill));
  if (matches.length > 1) return { response: ambiguityResponse("Bill", matches) };
  if (!matches.length) return { response: `Tell me the exact Bill title you want explained. Available titles include: ${titleList}.` };
  const bill = matches[0];
  const clauses = Array.isArray(bill.clauses) ? bill.clauses : [];
  const context = [
    `Verified Bill title: ${bill.title}`,
    `Bill number: ${bill.bill_number || bill.billNumber || "not recorded"}`,
    `Preamble: ${String(bill.preamble || "Not recorded").slice(0, 3500)}`,
    `Memorandum: ${String(bill.memorandum || "Not recorded").slice(0, 5000)}`,
    `Stored clause headings: ${clauses.slice(0, 120).map((clause: any) => `${clause.number}: ${clause.title || ""}`).join("; ")}`,
    `Stored Bill text excerpt: ${String(bill.source_text || clauses.map((clause: any) => `${clause.number}. ${clause.text}`).join("\n\n")).slice(0, 16000)}`,
    `Verified LawHub Bill page: ${lawhubUrl(app, "/bills")}`,
  ].join("\n");
  return { explanationContext: context };
}
