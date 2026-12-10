type SupabaseLike = { from: (table: string) => any };

type LegalRequest = { locator: "section" | "article" | "clause"; number: number; documentQuery: string; explain: boolean };
type LegalResult = { kind: string; documentTitle: string; locator: string; number: number; text: string; url: string; exact: boolean };
type LegalOverview = { response?: string; explanationContext?: string };

const normalize = (value: unknown) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const escape = (value: string) => value.replace(/[&<>"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[x] ?? x));

export function parseLegalDocumentRequest(input: string): LegalRequest | null {
  const match = input.match(/\b(section|article|clause)\s*(?:no\.?|number)?\s*(\d{1,4})\b/i);
  if (!match) return null;
  const locator = match[1].toLowerCase() as LegalRequest["locator"];
  const number = Number(match[2]);
  if (!Number.isInteger(number) || number < 1) return null;
  const documentQuery = input.replace(match[0], " ").replace(/\b(?:what does|what is|explain|tell me|say|provide|mean|of|in|the|a|an|please|can you|could you|does|this|that|about)\b/gi, " ").replace(/\s+/g, " ").trim();
  return { locator, number, documentQuery, explain: /\b(?:explain|meaning|mean|simplify|simple terms|interpret)\b/i.test(input) };
}

export function isLegalDocumentRequest(input: string): boolean {
  return Boolean(parseLegalDocumentRequest(input)) && /\b(?:bill|constitution|act|statute|law|code|legislation|clause|article|section)\b/i.test(input);
}

export function isBillOverviewRequest(input: string): boolean {
  return /\bbills?\b/i.test(input) && /\b(?:how many|number of|list|which|what|available|have|explain|summari[sz]e|tell me about|teach me about|what is)\b/i.test(input);
}

function scoreDocument(query: string, title: string, shortTitle = "") {
  const wanted = normalize(query).split(" ").filter((x) => x.length > 2 && !["bill", "act", "statute", "constitution"].includes(x));
  const haystack = `${normalize(title)} ${normalize(shortTitle)}`;
  return wanted.reduce((score, word) => score + (haystack.includes(word) ? (haystack.startsWith(word) ? 5 : 3) : 0), 0);
}

function link(app: string, path: string) {
  try { return new URL(path, app).toString(); } catch { return `${app.replace(/\/$/, "")}/${path.replace(/^\//, "")}`; }
}

let staticCache: Promise<any> | null = null;
async function staticArchive(app: string) {
  if (!staticCache) staticCache = Promise.all([
    fetch(link(app, "/legal/constitution-2010.json"), { signal: AbortSignal.timeout(5000) }).then((r) => r.ok ? r.json() : null).catch(() => null),
    fetch(link(app, "/legal/legal-statutes-archive.json"), { signal: AbortSignal.timeout(5000) }).then((r) => r.ok ? r.json() : []).catch(() => []),
    fetch(link(app, "/legal/judicature-act.json"), { signal: AbortSignal.timeout(5000) }).then((r) => r.ok ? r.json() : null).catch(() => null),
  ]).then(([constitution, archive, judicature]) => ({ constitution, acts: [...(Array.isArray(archive) ? archive : []), ...(judicature ? [judicature] : [])] }));
  return staticCache;
}

function constitutionArticle(document: any, number: number) {
  for (const chapter of document?.chapters ?? []) for (const article of chapter.articles ?? []) if (Number(article.number) === number) return article;
  return null;
}

function sectionFrom(rows: any[], number: number) {
  return rows.find((row) => Number(row?.number) === number) ?? null;
}

function shortenExact(text: string) {
  const cleaned = String(text ?? "").replace(/\u0000/g, "").trim();
  return cleaned.length > 3000 ? `${cleaned.slice(0, 2990).trimEnd()}\n[…The exact text continues in LawHub.]` : cleaned;
}

export async function findLegalDocument(db: SupabaseLike, app: string, input: string): Promise<{ response: string; result?: LegalResult } | null> {
  const request = parseLegalDocumentRequest(input);
  if (!request || !isLegalDocumentRequest(input)) return null;
  const query = normalize(request.documentQuery);
  const hasNamedConstitution = /\bconstitution\b/.test(query);
  const hasNamedBill = /\bbill\b/.test(query);
  const hasNamedAct = /\b(?:act|statute|law|code|legislation)\b/.test(query);
  const wantsConstitution = hasNamedConstitution || (!hasNamedBill && !hasNamedAct && request.locator === "article");
  const wantsBill = hasNamedBill || (!hasNamedConstitution && !hasNamedAct && request.locator === "clause");
  const wantsAct = hasNamedAct || (!hasNamedConstitution && !hasNamedBill && request.locator === "section");

  if (wantsConstitution && !wantsBill && !wantsAct) {
    const archive = await staticArchive(app);
    const article = constitutionArticle(archive.constitution, request.number);
    if (!article) return { response: `I could not find Article ${request.number} in the Constitution of Kenya in the verified LawHub text. Try another article number or ask me to search a named Act or Bill.` };
    const result: LegalResult = { kind: "Constitution", documentTitle: "Constitution of Kenya, 2010", locator: "Article", number: request.number, text: shortenExact(article.text), url: link(app, "/constitution"), exact: true };
    return { result, response: formatLegalResult(result, request.explain) };
  }

  if (wantsBill && !wantsConstitution) {
    const { data } = await db.from("bills").select("id,title,short_title,bill_number,clauses,source_url").order("updated_at", { ascending: false }).limit(100);
    const rows = (data ?? []).map((row: any) => ({ row, score: scoreDocument(query, row.title, row.short_title) })).filter((x: any) => x.score > 0).sort((a: any, b: any) => b.score - a.score);
    if (!rows.length) return { response: `I could not identify a Bill matching “${escape(request.documentQuery)}”. Try the full Bill name, for example “Basic Education Bill”.` };
    const top = rows[0].row;
    const clause = sectionFrom(Array.isArray(top.clauses) ? top.clauses : [], request.number);
    if (!clause) return { response: `I found <b>${escape(top.title)}</b>, but it has no stored clause ${request.number}. Try another clause number.` };
    const result: LegalResult = { kind: "Bill", documentTitle: String(top.title), locator: "Clause", number: request.number, text: shortenExact(clause.text), url: link(app, "/bills"), exact: true };
    return { result, response: formatLegalResult(result, request.explain) };
  }

  const [dbActs, archive] = await Promise.all([
    db.from("acts").select("id,title,short_title,sections,source_url").order("updated_at", { ascending: false }).limit(100),
    staticArchive(app),
  ]);
  const candidates = [...(dbActs.data ?? []), ...(archive.acts ?? [])].map((row: any) => ({ row, score: scoreDocument(query, row.title, row.short_title) })).filter((x: any) => x.score > 0).sort((a: any, b: any) => b.score - a.score);
  if (!candidates.length) return { response: `I could not identify an Act or statute matching “${escape(request.documentQuery)}”. Try its full title, such as “Judicature Act”.` };
  const top = candidates[0].row;
  const section = sectionFrom(Array.isArray(top.sections) ? top.sections : [], request.number);
  if (!section) return { response: `I found <b>${escape(top.title)}</b>, but it has no stored section ${request.number}. Try another section number.` };
  const result: LegalResult = { kind: "Act/statute", documentTitle: String(top.title), locator: "Section", number: request.number, text: shortenExact(section.text), url: String(top.source_url || "").startsWith("http") ? String(top.source_url) : link(app, "/acts"), exact: true };
  return { result, response: formatLegalResult(result, request.explain) };
}

export async function billOverview(db: SupabaseLike, app: string, input: string): Promise<LegalOverview | null> {
  if (!isBillOverviewRequest(input)) return null;
  const { data, error } = await db.from("bills").select("id,title,short_title,bill_number,clauses,preamble,memorandum,source_text,source_url").order("updated_at", { ascending: false }).limit(100);
  if (error) throw error;
  const bills = data ?? [];
  if (/\b(?:how many|number of)\b/i.test(input)) {
    return { response: `LawHub currently has <b>${bills.length}</b> Bill${bills.length === 1 ? "" : "s"} in its Bills library.${bills.length ? `\n\n${bills.map((bill: any, index: number) => `${index + 1}. ${escape(String(bill.title))}`).join("\n")}` : ""}\n\n<a href="${escape(link(app, "/bills"))}">Open the Bills library</a>` };
  }
  if (/\b(?:list|which|what|available|have)\b/i.test(input) && !/\b(?:explain|summari[sz]e|tell me about|teach me about)\b/i.test(input)) {
    return { response: bills.length ? `<b>Bills available in LawHub</b>\n\n${bills.map((bill: any, index: number) => `${index + 1}. <b>${escape(String(bill.title))}</b>${bill.bill_number ? ` — ${escape(String(bill.bill_number))}` : ""}`).join("\n")}\n\n<a href="${escape(link(app, "/bills"))}">Open the Bills library</a>` : `There are no Bills in the LawHub library yet.\n\n<a href="${escape(link(app, "/bills"))}">Open the Bills library</a>` };
  }
  const query = normalize(input.replace(/\b(?:can you|please|explain|summari[sz]e|tell me about|teach me about|what is|the|a|an|bill)\b/gi, " "));
  const ranked = bills.map((row: any) => ({ row, score: scoreDocument(query, row.title, row.short_title) })).sort((a: any, b: any) => b.score - a.score);
  if (!ranked.length || ranked[0].score === 0) return { response: `Tell me which Bill you want explained. The Bills library currently contains: ${bills.map((bill: any) => `<b>${escape(String(bill.title))}</b>`).join(", ") || "no Bills"}.` };
  const bill = ranked[0].row;
  const clauses = Array.isArray(bill.clauses) ? bill.clauses : [];
  const context = [
    `Verified Bill title: ${bill.title}`,
    `Bill number: ${bill.bill_number || "not recorded"}`,
    `Preamble: ${String(bill.preamble || "Not recorded").slice(0, 3500)}`,
    `Memorandum: ${String(bill.memorandum || "Not recorded").slice(0, 5000)}`,
    `Stored clause headings: ${clauses.slice(0, 120).map((clause: any) => `${clause.number}: ${clause.title || ""}`).join("; ")}`,
    `Stored Bill text excerpt: ${String(bill.source_text || clauses.map((clause: any) => `${clause.number}. ${clause.text}`).join("\n\n")).slice(0, 16000)}`,
    `Verified LawHub Bill page: ${link(app, "/bills")}`,
  ].join("\n");
  return { explanationContext: context };
}

function formatLegalResult(result: LegalResult, explain: boolean) {
  const explanation = explain ? "\n\nThis is the exact text stored in LawHub. If you want, ask me to explain it in simpler terms." : "";
  return `<b>${escape(result.documentTitle)}</b>\n${result.locator} ${result.number}\n\n<pre>${escape(result.text)}</pre>${explanation}\n\n<a href="${escape(result.url)}">Open the document in LawHub</a>`;
}
