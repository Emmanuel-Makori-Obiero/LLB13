import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Download, FileUp, Loader2, Search, ScrollText, Bookmark } from "lucide-react";
import { extractText } from "./lib/ai";
import { supabase } from "./data/repository";
import seedBill from "./data/constitution-amendment-bill-2026.json";
import seedBill2025 from "./data/constitution-amendment-bill-2025.json";
import { parseUploadedBill, type Bill, type BillClause } from "./lib/billParser";
import "./constitution.css";
import "./bills.css";

type BillEntry = { id: string; kind: "clause" | "memorandum" | "proposed"; number?: number; title: string; target?: string; text: string };
const seeded = seedBill as Bill;
const seeded2025 = seedBill2025 as Bill;
const seededBills = [seeded, seeded2025];
const bookmarksKey = "llb13-bill-bookmarks-v1";

function loadBookmarks(): string[] {
  try { const value: unknown = JSON.parse(localStorage.getItem(bookmarksKey) || "[]"); return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []; } catch { return []; }
}
function rowToBill(row: Record<string, unknown>): Bill {
  return { id: String(row.id), title: String(row.title ?? ""), shortTitle: String(row.short_title ?? ""), billNumber: String(row.bill_number ?? ""), gazetteIssue: String(row.gazette_issue ?? ""), gazetteDate: String(row.gazette_date ?? ""), edition: String(row.edition ?? ""), source: String(row.source ?? ""), sourceUrl: String(row.source_url ?? ""), preamble: String(row.preamble ?? ""), memorandum: String(row.memorandum ?? ""), clauses: (row.clauses ?? []) as BillClause[], proposedText: (row.proposed_text ?? {}) as Bill["proposedText"], sourceText: String(row.source_text ?? ""), created_by: typeof row.created_by === "string" ? row.created_by : undefined };
}

export default function BillsPage({ isAdmin }: { isAdmin: boolean }) {
  const [bills, setBills] = useState<Bill[]>(seededBills);
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState(loadBookmarks);
  const [busy, setBusy] = useState(false);
  const [busyStep, setBusyStep] = useState("");
  const [message, setMessage] = useState("");
  const readerRef = useRef<HTMLElement>(null);
  const selectedBill = bills.find((bill) => bill.id === selectedBillId) ?? seeded;
  const showLibrary = selectedBillId === null;
  const entries = useMemo<BillEntry[]>(() => [
    ...selectedBill.clauses.map((clause) => ({ id: `clause-${clause.number}`, kind: "clause" as const, number: clause.number, title: clause.title, target: clause.target, text: clause.text })),
    { id: "memorandum", kind: "memorandum", title: "Memorandum of Objects and Reasons", text: selectedBill.memorandum },
    ...Object.entries(selectedBill.proposedText).map(([key, text]) => ({ id: `proposed-${key}`, kind: "proposed" as const, title: `Proposed text: ${key.replace(/([A-Z])/g, " $1")}`, text })),
    ...(selectedBill.sourceText ? [{ id: "source-text", kind: "memorandum" as const, title: "Complete preserved source text", text: selectedBill.sourceText }] : []),
  ], [selectedBill]);
  const normalized = query.trim().toLowerCase();
  const matchingEntries = normalized ? entries.filter((entry) => `${entry.number ?? ""} ${entry.title} ${entry.target ?? ""} ${entry.text}`.toLowerCase().includes(normalized)) : entries;
  const selectedEntry = selectedEntryId ? entries.find((entry) => entry.id === selectedEntryId) ?? null : null;

  const loadBills = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from("bills").select("id,title,short_title,bill_number,gazette_issue,gazette_date,edition,source,source_url,preamble,memorandum,clauses,proposed_text,source_text,created_by").order("updated_at", { ascending: false }).limit(100);
    if (error) { setMessage(`Could not load saved Bills: ${error.message}`); return; }
    const savedBills = (data ?? []).map((row) => rowToBill(row as Record<string, unknown>)).filter((bill) => !seededBills.some((seed) => bill.title === seed.title));
    setBills([...seededBills, ...savedBills]);
  };
  useEffect(() => { void loadBills(); }, []);

  const scrollReaderIntoView = () => { if (window.matchMedia("(max-width: 820px)").matches) window.setTimeout(() => readerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0); };
  const selectEntry = (entry: BillEntry) => { setSelectedEntryId(entry.id); scrollReaderIntoView(); };
  const toggleSaved = (entryId: string) => { const next = saved.includes(entryId) ? saved.filter((id) => id !== entryId) : [...saved, entryId]; setSaved(next); try { localStorage.setItem(bookmarksKey, JSON.stringify(next)); } catch { /* non-fatal */ } };

  const addBill = async (file?: File) => {
    if (!file || !supabase) return;
    setBusy(true); setMessage(""); setBusyStep("Extracting text from the selected Bill…");
    try {
      const text = (await extractText(file)).trim();
      setBusyStep("Structuring the numbered clauses…");
      const parsed = parseUploadedBill(text, file.name);
      if (!parsed.clauses.length) throw new Error("No numbered clauses were found in the Bill.");
      setBusyStep("Saving the structured Bill to the library…");
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Please sign in again before adding a Bill.");
      const { data, error } = await supabase.from("bills").insert({ title: parsed.title, short_title: parsed.shortTitle, bill_number: parsed.billNumber, gazette_issue: parsed.gazetteIssue, gazette_date: parsed.gazetteDate, edition: parsed.edition, source: parsed.source, source_url: parsed.sourceUrl, preamble: parsed.preamble, memorandum: parsed.memorandum, clauses: parsed.clauses, proposed_text: parsed.proposedText, source_text: parsed.sourceText ?? text, created_by: user.user.id }).select("id,title,short_title,bill_number,gazette_issue,gazette_date,edition,source,source_url,preamble,memorandum,clauses,proposed_text,source_text,created_by").single();
      if (error) throw new Error(error.message);
      const savedBill = rowToBill(data as Record<string, unknown>);
      setBills((current) => [savedBill, ...current.filter((bill) => bill.id !== savedBill.id)]); setSelectedBillId(savedBill.id); setSelectedEntryId(null); setMessage(`${savedBill.title} added with ${savedBill.clauses.length} structured clauses.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not add the Bill."); } finally { setBusy(false); setBusyStep(""); }
  };

  return <div className="constitution-page bills-page" aria-busy={busy}>
    {busy && <div className="acts-processing-overlay" role="status" aria-live="polite"><div className="acts-processing-card"><Loader2 className="acts-processing-spinner" size={32} /><h2>Adding and checking this Bill</h2><p>{busyStep || "Preparing the document…"}</p><small>Extraction preserves source wording; review the official Gazette before relying on it.</small></div></div>}
    <header className="constitution-hero bills-hero"><div className="constitution-hero-mark" aria-hidden="true"><ScrollText size={27} /></div><div className="constitution-hero-copy"><p className="constitution-kicker">BILLS OF KENYA</p><h1>Bills library</h1><p className="constitution-lede">Choose a Bill from the library, then read its clauses, memorandum, and proposed constitutional or statutory text.</p><div className="constitution-source-badge">{showLibrary ? `${bills.length} Bill${bills.length === 1 ? "" : "s"} available` : `${selectedBill.gazetteIssue} · ${selectedBill.gazetteDate}`}</div></div>{!showLibrary && <a className="constitution-source-download" href={selectedBill.sourceUrl} download><Download size={16} /> Original PDF</a>}</header>
    <div className="constitution-notice" role="note"><strong>Study edition:</strong> This reader preserves the supplied Gazette wording. It is not legal advice and does not establish that the proposal has become law.</div>
    {isAdmin && <section className="acts-admin card" aria-label="Add a Bill"><div><p className="constitution-kicker">ADMINISTRATOR</p><h2>Add a Bill</h2><p>Upload a readable Bill PDF or document. The extracted text is checked for a title, numbered clauses, and a memorandum before it can be saved.</p></div><label className="primary-button acts-upload"><FileUp size={15} /> {busy ? <><Loader2 size={14} className="acts-spin" /> Processing…</> : "Choose Bill file"}<input type="file" accept=".pdf,.doc,.docx,.txt,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void addBill(file); }} /></label>{message && <p className="acts-message" role="status">{message}</p>}</section>}
    {showLibrary ? <section className="legal-document-library" aria-labelledby="bills-library-heading">
      <div className="legal-library-heading"><div><p className="constitution-kicker">AVAILABLE DOCUMENTS</p><h2 id="bills-library-heading">Choose a Bill to read</h2><p>Open a document to read its clauses, memorandum, proposed text, and source references.</p></div><BookOpen size={28} aria-hidden="true" /></div>
      <div className="legal-document-grid">{bills.map((bill) => <button type="button" className="legal-document-card" key={bill.id} onClick={() => { setSelectedBillId(bill.id); setSelectedEntryId(null); setQuery(""); }}><span className="legal-document-icon"><BookOpen size={18} /></span><span className="legal-document-copy"><strong>{bill.shortTitle || bill.title}</strong><small>{bill.billNumber || bill.edition}</small><span>{bill.clauses.length} clauses</span></span><ArrowLeft className="legal-document-arrow" size={17} aria-hidden="true" /></button>)}</div>
    </section> : <>
      <button type="button" className="legal-library-back" onClick={() => { setSelectedBillId(null); setSelectedEntryId(null); setQuery(""); }}><ArrowLeft size={15} /> All Bills</button>
    <div className="acts-switcher">{bills.map((bill) => <button type="button" className={bill.id === selectedBill.id ? "is-active" : ""} key={bill.id} onClick={() => { setSelectedBillId(bill.id); setSelectedEntryId(null); setQuery(""); }}><BookOpen size={15} /><span><strong>{bill.shortTitle || bill.title}</strong><small>{bill.billNumber || bill.edition}</small></span></button>)}</div>
    <div className="constitution-workspace"><aside className="constitution-index" aria-label={`${selectedBill.title} contents`}><label className="constitution-search"><Search size={16} /><input value={query} onChange={(event) => { setQuery(event.target.value); setSelectedEntryId(null); }} placeholder="Find a clause or phrase" aria-label="Search Bill text" /></label><div className="constitution-index-toolbar"><span>CONTENTS · {selectedBill.clauses.length} CLAUSES</span><span>{saved.filter((id) => entries.some((entry) => entry.id === id)).length} saved</span></div>{matchingEntries.map((entry) => <button type="button" key={entry.id} className={selectedEntryId === entry.id ? "constitution-result is-active" : "constitution-result"} onClick={() => selectEntry(entry)}><span>{entry.kind === "clause" ? `Clause ${entry.number}` : entry.kind === "memorandum" ? "MEMORANDUM" : "PROPOSED TEXT"}</span><strong>{entry.title}</strong></button>)}</aside>
      <main className="constitution-reader" ref={readerRef}>{selectedEntry ? <section className="constitution-reading"><button type="button" className="constitution-back" onClick={() => setSelectedEntryId(null)}><ArrowLeft size={15} /> Contents</button><div className="constitution-article-head"><div><p className="constitution-kicker">{selectedEntry.kind === "clause" ? `CLAUSE ${selectedEntry.number} · ${selectedEntry.target}` : selectedEntry.kind === "memorandum" ? "EXPLANATORY MEMORANDUM" : "SOURCE CROSS-REFERENCE"}</p><h2>{selectedEntry.title}</h2></div><button type="button" className={saved.includes(selectedEntry.id) ? "constitution-save is-saved" : "constitution-save"} onClick={() => toggleSaved(selectedEntry.id)}><Bookmark size={18} fill={saved.includes(selectedEntry.id) ? "currentColor" : "none"} />{saved.includes(selectedEntry.id) ? "Saved" : "Save"}</button></div><div className="constitution-verbatim">{selectedEntry.text}</div><div className="constitution-reading-footer">Verbatim structured text from: {selectedBill.source}. Verify status and any subsequent amendments against the official Kenya Gazette.</div></section> : <section className="constitution-chapter-view"><div className="constitution-chapter-intro"><div><p className="constitution-kicker">{selectedBill.edition} · {selectedBill.clauses.length} CLAUSES</p><h2>{selectedBill.title}</h2><p>{selectedBill.preamble}</p></div><BookOpen size={28} aria-hidden="true" /></div><div className="constitution-article-list">{selectedBill.clauses.map((clause) => <button type="button" className="constitution-article-card" key={clause.number} onClick={() => selectEntry(entries.find((entry) => entry.id === `clause-${clause.number}`)!)}><span className="article-card-number">{clause.number}</span><span className="article-card-copy"><strong>{clause.title}</strong><small>{clause.target} · Open full clause</small></span></button>)}</div></section>}</main></div>
        </>}
    <footer className="constitution-attribution"><strong>Source and attribution</strong><span>{selectedBill.source}</span><span>{selectedBill.edition}</span><span>Bills are study materials, not legal advice.</span></footer>
  </div>;
}
