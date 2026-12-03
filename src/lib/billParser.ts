export type BillClause = {
  number: number;
  title: string;
  target: string;
  text: string;
};

export type ProposedText = {
  article99: string;
  article193: string;
  electionsAct24: string;
  electionsAct25: string;
};

export type ParsedBill = {
  id: string;
  title: string;
  shortTitle: string;
  billNumber: string;
  gazetteIssue: string;
  gazetteDate: string;
  edition: string;
  source: string;
  sourceUrl: string;
  preamble: string;
  memorandum: string;
  clauses: BillClause[];
  proposedText: ProposedText;
};

export type Bill = ParsedBill & { created_by?: string; created_at?: string; updated_at?: string };

const REQUIRED_MARKERS = [
  "Article 99",
  "Article 193",
  "Section 24",
  "Section 25",
  "county governor",
];

export function normalizeBillText(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function detectBillUncertainty(text: string): string[] {
  const normalized = normalizeBillText(text);
  const warnings: string[] = [];
  for (const marker of REQUIRED_MARKERS) {
    if (!normalized.toLocaleLowerCase().includes(marker.toLocaleLowerCase())) warnings.push(`Missing expected source marker: ${marker}`);
  }
  if (!/\b[1-5]\.\s/.test(normalized)) warnings.push("Could not confidently detect all numbered clauses.");
  if (!/memorandum of objects and reasons/i.test(normalized)) warnings.push("Memorandum of Objects and Reasons was not detected.");
  if (/\[unclear\]|\[illegible\]|\?{3,}/i.test(normalized)) warnings.push("The source contains an uncertain or unreadable passage.");
  return warnings;
}

export function preserveSourceText(source: string, extracted: string): { text: string; warnings: string[] } {
  const sourceText = normalizeBillText(source);
  const extractedText = normalizeBillText(extracted);
  const warnings = detectBillUncertainty(extractedText);
  if (!extractedText) warnings.push("No readable Bill text was extracted.");
  if (sourceText && extractedText && !sourceText.includes(extractedText.slice(0, Math.min(80, extractedText.length)))) {
    warnings.push("The extracted text does not begin with the supplied source text; review before saving.");
  }
  return { text: extractedText, warnings };
}

export function parseUploadedBill(text: string, filename = "uploaded-bill"): ParsedBill {
  const normalized = normalizeBillText(text);
  const warnings = detectBillUncertainty(normalized);
  if (warnings.length) throw new Error(`Bill extraction needs review: ${warnings.join(" ")}`);
  const clauses = Array.from(normalized.matchAll(/(?:^|\n)\s*([1-5])\.\s+([^\n]+)\n([\s\S]*?)(?=\n\s*[1-5]\.\s+|\n\s*MEMORANDUM OF OBJECTS|$)/g))
    .map((match) => ({ number: Number(match[1]), title: match[2].trim(), target: match[2].trim(), text: match[3].trim() }));
  return {
    id: filename.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    title: filename.replace(/\.[^.]+$/, ""),
    shortTitle: filename.replace(/\.[^.]+$/, ""),
    billNumber: "",
    gazetteIssue: "",
    gazetteDate: "",
    edition: "",
    source: filename,
    sourceUrl: "",
    preamble: normalized.match(/A Bill for[\s\S]*?ENACTED by the Parliament of Kenya, as follows―?/i)?.[0] ?? "",
    memorandum: normalized.match(/MEMORANDUM OF OBJECTS AND REASONS[\s\S]*$/i)?.[0] ?? "",
    clauses,
    proposedText: { article99: "", article193: "", electionsAct24: "", electionsAct25: "" },
  };
}
