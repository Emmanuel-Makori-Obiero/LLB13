import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Bookmark, BookOpen, Download, FileUp, Loader2, Search, ScrollText, Trash2 } from "lucide-react";
import { askAI, extractText } from "./lib/ai";
import { buildActStructureAuditMessage, parseActStructureAudit, parseUploadedAct, type ActSchedule, type ActSection, type ActStructureAudit } from "./lib/actParser";
import { supabase } from "./data/repository";
import seedAct from "./data/judicature-act.json";
import archiveActs from "./data/legal-statutes-archive.json";
import "./constitution.css";
import "./acts.css";

type Act = { id: string; title: string; shortTitle: string; chapter: string; edition: string; source: string; sourceUrl: string; assentDate: string; commencementDate: string; preamble: string; sections: ActSection[]; schedules: ActSchedule[]; created_by?: string; ocr?: boolean };
const seeded = seedAct as Act;
const seededActs = [seeded, ...(archiveActs as Act[])];
const bookmarksKey = "llb13-act-bookmarks-v1";

function readBookmarks(): Record<string, number[]> {
  try { const value = JSON.parse(localStorage.getItem(bookmarksKey) || "{}"); return value && typeof value === "object" ? value : {}; } catch { return {}; }
}
export default function ActsPage({ isAdmin }: { isAdmin: boolean }) {
  const [acts, setActs] = useState<Act[]>(seededActs);
  const [selectedActId, setSelectedActId] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState<number | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState(readBookmarks);
  const [busy, setBusy] = useState(false);
  const [busyStep, setBusyStep] = useState("");
  const [message, setMessage] = useState("");
  const readerRef = useRef<HTMLElement>(null);
  const selectedAct = acts.find((act) => act.id === selectedActId) ?? seeded;
  const showLibrary = selectedActId === null;

  const loadActs = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from("acts").select("id,title,short_title,chapter,edition,source,source_url,assent_date,commencement_date,preamble,sections,schedules,created_by").order("updated_at", { ascending: false }).limit(100);
    if (error) { setMessage(`Could not load saved Acts: ${error.message}`); return; }
    const remote = (data ?? []).map((row) => ({ id: row.id, title: row.title, shortTitle: row.short_title, chapter: row.chapter, edition: row.edition, source: row.source, sourceUrl: row.source_url, assentDate: row.assent_date, commencementDate: row.commencement_date, preamble: row.preamble, sections: row.sections, schedules: row.schedules, created_by: row.created_by })) as Act[];
    setActs([...seededActs, ...remote.filter((act) => !seededActs.some((seed) => seed.title === act.title))]);
  };
  useEffect(() => { void loadActs(); }, []);

  const normalized = query.trim().toLowerCase();
  const matchingSections = useMemo(() => normalized ? selectedAct.sections.filter((section) => `${section.number} ${section.title} ${section.text}`.toLowerCase().includes(normalized)) : selectedAct.sections, [normalized, selectedAct]);
  const section = selectedSection === null ? null : selectedAct.sections.find((item) => item.number === selectedSection) ?? null;
  const bookmarks = saved[selectedAct.id] ?? [];
  const toggleSaved = (number: number) => { const next = bookmarks.includes(number) ? bookmarks.filter((value) => value !== number) : [...bookmarks, number].sort((a, b) => a - b); const all = { ...saved, [selectedAct.id]: next }; setSaved(all); localStorage.setItem(bookmarksKey, JSON.stringify(all)); };
  const scrollReaderIntoView = () => {
    if (window.matchMedia("(max-width: 820px)").matches) {
      window.setTimeout(() => readerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    }
  };
  const selectSection = (item: ActSection) => { setSelectedSection(item.number); setSelectedSchedule(null); scrollReaderIntoView(); };
  const selectSchedule = (number: string) => { setSelectedSchedule(number); setSelectedSection(null); scrollReaderIntoView(); };
  const resetSelection = () => { setSelectedSection(null); setSelectedSchedule(null); };
  const addAct = async (file?: File) => {
    if (!file || !supabase) return;
    setBusy(true); setBusyStep("Extracting text from the selected file…"); setMessage("");
    try {
      const text = (await extractText(file)).trim();
      if (!text) throw new Error("No readable text was found. Upload a text-based PDF or a clear scanned PDF.");
      setBusyStep("Structuring numbered provisions and schedules…");
      const parsed = parseUploadedAct(text, file.name);
      if (!parsed.sections.length) throw new Error("No numbered sections were detected. Check the Act’s formatting and try again.");
      setBusyStep("AI is cross-checking the extracted section outline…");
      let audit: ActStructureAudit | null = null;
      try {
        const result = await askAI({
          feature: "acts_validation",
          mode: "general",
          messages: [{ role: "user", content: buildActStructureAuditMessage(text, parsed.sections, parsed.schedules) }],
        });
        audit = parseActStructureAudit(result.data ?? result.answer);
      } catch {
        // The advisory check must not prevent a readable Act from being saved during an AI outage.
      }
      setBusyStep("Saving the structured Act to the library…");
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Please sign in again before adding an Act.");
      const { data, error } = await supabase.from("acts").insert({ title: parsed.title, short_title: parsed.shortTitle, chapter: parsed.chapter, edition: parsed.edition, source: parsed.source, source_url: parsed.sourceUrl, assent_date: parsed.assentDate, commencement_date: parsed.commencementDate, preamble: parsed.preamble, sections: parsed.sections, schedules: parsed.schedules, created_by: user.user.id }).select("id,title,short_title,chapter,edition,source,source_url,assent_date,commencement_date,preamble,sections,schedules,created_by").single();
      if (error) throw new Error(error.message);
      const savedAct = { id: data.id, title: data.title, shortTitle: data.short_title, chapter: data.chapter, edition: data.edition, source: data.source, sourceUrl: data.source_url, assentDate: data.assent_date, commencementDate: data.commencement_date, preamble: data.preamble, sections: data.sections, schedules: data.schedules, created_by: data.created_by } as Act;
      const auditNote = audit?.status === "review"
        ? ` AI structure check flagged items for manual review: ${audit.summary || audit.issues.join("; ") || "the section outline may need checking"}.`
        : audit
          ? ` AI structure check: ${audit.summary || "no obvious outline issue found"}.`
          : " AI structure check was unavailable; please verify the extracted outline manually.";
      setActs((current) => [savedAct, ...current.filter((act) => act.id !== savedAct.id)]); setSelectedActId(savedAct.id); resetSelection(); setMessage(`${savedAct.title} added with ${savedAct.sections.length} sections.${auditNote} AI review is advisory and does not verify legal accuracy, currency, or authenticity.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not add the Act."); } finally { setBusy(false); setBusyStep(""); }
  };
  const deleteAct = async (act: Act) => { if (!supabase || act.id === seeded.id || !window.confirm(`Delete ${act.title}?`)) return; const { error } = await supabase.from("acts").delete().eq("id", act.id); if (error) setMessage(error.message); else { setActs((current) => current.filter((item) => item.id !== act.id)); setSelectedActId(null); resetSelection(); setMessage("Act deleted."); } };

  return <div className="constitution-page acts-page" aria-busy={busy}>{busy && <div className="acts-processing-overlay" role="status" aria-live="polite" aria-atomic="true"><div className="acts-processing-card"><Loader2 className="acts-processing-spinner" size={32} aria-hidden="true" /><h2>Adding and checking this Act</h2><p>{busyStep || "Preparing the document…"}</p><small>The AI check is an advisory structure review, not proof of legal accuracy or current law.</small></div></div>}<header className="constitution-hero acts-hero"><div className="constitution-hero-mark" aria-hidden="true"><ScrollText size={27} /></div><div className="constitution-hero-copy"><p className="constitution-kicker">STATUTES OF KENYA</p><h1>Acts library</h1><p className="constitution-lede">Read Acts by section and Schedule. Each source remains arranged in its original order for careful legal study.</p><div className="constitution-source-badge">{acts.length} Act{acts.length === 1 ? "" : "s"} available</div></div>{!showLibrary && selectedAct.sourceUrl && <a className="constitution-source-download" href={selectedAct.sourceUrl} download><Download size={16} /> Original PDF</a>}</header>
    <div className="constitution-notice" role="note"><strong>Study edition:</strong> Read the supplied or uploaded edition as arranged here. Always check the current official consolidated text before relying on an Act in practice. Scanned archive documents are OCR-assisted and should be checked against the original PDF.</div>
    {isAdmin && <section className="acts-admin card" aria-label="Add an Act"><div><p className="constitution-kicker">ADMINISTRATOR</p><h2>Add an Act</h2><p>Upload a readable PDF or document. The platform extracts numbered sections and schedules and saves the structured Act for members.</p></div><label className="primary-button acts-upload"><FileUp size={15} /> {busy ? <><Loader2 size={14} className="acts-spin" /> Processing…</> : "Choose Act file"}<input type="file" accept=".pdf,.doc,.docx,.txt,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void addAct(file); }} /></label>{message && <p className="acts-message" role="status" aria-live="polite">{message}</p>}</section>}
    {showLibrary ? <section className="legal-document-library" aria-labelledby="acts-library-heading">
      <div className="legal-library-heading"><div><p className="constitution-kicker">AVAILABLE DOCUMENTS</p><h2 id="acts-library-heading">Choose an Act to read</h2><p>Open a document to view its sections, schedules, source text, and study tools.</p></div><BookOpen size={28} aria-hidden="true" /></div>
      <div className="legal-document-grid">{acts.map((act) => <button type="button" className="legal-document-card" key={act.id} onClick={() => { setSelectedActId(act.id); resetSelection(); setQuery(""); }}><span className="legal-document-icon"><BookOpen size={18} /></span><span className="legal-document-copy"><strong>{act.shortTitle || act.title}</strong><small>{act.chapter || act.edition}</small><span>{act.sections.length} readable sections{act.schedules.length ? ` · ${act.schedules.length} schedules` : ""}</span></span><ArrowLeft className="legal-document-arrow" size={17} aria-hidden="true" /></button>)}</div>
    </section> : <>
      <button type="button" className="legal-library-back" onClick={() => { setSelectedActId(null); resetSelection(); setQuery(""); }}><ArrowLeft size={15} /> All Acts</button>
    <div className="acts-switcher">{acts.map((act) => <button type="button" className={act.id === selectedAct.id ? "is-active" : ""} key={act.id} onClick={() => { setSelectedActId(act.id); resetSelection(); setQuery(""); }}><BookOpen size={15} /><span><strong>{act.shortTitle || act.title}</strong><small>{act.chapter || act.edition}</small></span>{isAdmin && act.id !== seeded.id && <Trash2 size={14} onClick={(event) => { event.stopPropagation(); void deleteAct(act); }} />}</button>)}</div>
    <div className="constitution-workspace"><aside className="constitution-index" aria-label={`${selectedAct.title} contents`}><label className="constitution-search"><Search size={16} /><input value={query} onChange={(event) => { setQuery(event.target.value); resetSelection(); }} placeholder="Find a section or phrase" aria-label={`Search ${selectedAct.title}`} /></label><div className="constitution-index-toolbar"><span>CONTENTS · {selectedAct.sections.length} SECTIONS</span><span>{bookmarks.length} saved</span></div>{!normalized && <><button type="button" className={!section && !selectedSchedule ? "constitution-prelude is-active" : "constitution-prelude"} onClick={resetSelection}><span>Long title and dates</span><span className="constitution-count">Act overview</span></button><div className="constitution-chapter-list">{selectedAct.sections.map((item) => <button type="button" key={item.number} className={selectedSection === item.number ? "constitution-chapter is-active" : "constitution-chapter"} onClick={() => selectSection(item)}><span className="constitution-chapter-number">SECTION {item.number}</span><span className="constitution-chapter-title">{item.title}</span><span className="constitution-count">{item.text ? "Read provision" : "Deleted / spent"}</span></button>)}</div>{selectedAct.schedules.map((item) => <button type="button" className={selectedSchedule === item.number ? "constitution-schedule-link is-active" : "constitution-schedule-link"} key={item.number} onClick={() => selectSchedule(item.number)}>{item.title}</button>)}</>}{normalized && <><p className="constitution-results-note">{matchingSections.length} matching section{matchingSections.length === 1 ? "" : "s"}</p>{matchingSections.map((item) => <button type="button" key={item.number} className={selectedSection === item.number ? "constitution-result is-active" : "constitution-result"} onClick={() => selectSection(item)}><span>Section {item.number}</span><strong>{item.title}</strong></button>)}</>}</aside>
      <main className="constitution-reader" ref={readerRef}>{selectedSchedule ? <section className="constitution-reading"><button type="button" className="constitution-back" onClick={resetSelection}><ArrowLeft size={15} /> Contents</button><p className="constitution-kicker">SUPPLEMENTARY TEXT</p><h2>{selectedAct.schedules.find((item) => item.number === selectedSchedule)?.title}</h2><div className="constitution-verbatim">{selectedAct.schedules.find((item) => item.number === selectedSchedule)?.text}</div></section> : section ? <section className="constitution-reading"><button type="button" className="constitution-back" onClick={resetSelection}><ArrowLeft size={15} /> {selectedAct.shortTitle || selectedAct.title}</button><div className="constitution-article-head"><div><p className="constitution-kicker">{selectedAct.chapter || "ACT"}</p><h2>Section {section.number}</h2><h3>{section.title}</h3></div><button type="button" className={bookmarks.includes(section.number) ? "constitution-save is-saved" : "constitution-save"} onClick={() => toggleSaved(section.number)}><Bookmark size={18} fill={bookmarks.includes(section.number) ? "currentColor" : "none"} />{bookmarks.includes(section.number) ? "Saved" : "Save"}</button></div><div className="constitution-verbatim">{section.text || section.title}</div><div className="constitution-reading-footer">Verbatim structured text from: {selectedAct.edition || selectedAct.source}. Verify the current official edition before relying on it.</div></section> : normalized ? <section className="constitution-empty"><Search size={24} /><h2>{matchingSections.length ? "Choose a section" : "No matching sections"}</h2><p>{matchingSections.length ? "Select a result to read the complete provision." : "Try a section number, heading, or phrase from the Act."}</p></section> : <section className="constitution-reading"><p className="constitution-kicker">{selectedAct.chapter || "ACT"} · {selectedAct.edition}</p><h2>{selectedAct.title}</h2><h3>{selectedAct.shortTitle}</h3><div className="constitution-verbatim">{selectedAct.preamble || "No long title was captured in this edition."}</div><div className="acts-metadata"><span>Assent: {selectedAct.assentDate || "Not stated"}</span><span>Commencement: {selectedAct.commencementDate || "Not stated"}</span><span>{selectedAct.source}</span></div></section>}</main></div>    </>}
    <footer className="constitution-attribution"><strong>Source and attribution</strong><span>{selectedAct.source}</span><span>{selectedAct.edition}</span><span>Acts are study materials, not legal advice.</span></footer></div>;
}
