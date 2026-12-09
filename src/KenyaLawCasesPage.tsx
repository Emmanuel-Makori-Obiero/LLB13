import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, BookOpen, Loader2, Menu, Moon, Search, Sun, X } from "lucide-react";
import { askAI } from "./lib/ai";
import { fetchKenyaLawCase, MAX_CASE_QUERY_LENGTH, normalizeCaseQuery, searchKenyaLawDetailed, suggestCaseQueries, type CaseSearchScope, type KenyaLawCaseResult } from "./lib/kenyaLaw";
import { legacyKenyaLawUrl } from "./lib/kenyaLawUrl";
import { Markdown } from "./Markdown";
import { useTheme } from "./theme";
import { CartoonIllustration } from "./cartoon-illustrations";
import "./kenya-law.css";

const courts = [
  { name: "Supreme Court", code: "KESC", note: "Final appellate authority" },
  { name: "Court of Appeal", code: "KECA", note: "Appellate decisions" },
  { name: "High Court", code: "KEHC", note: "Constitutional and other matters" },
  { name: "Employment and Labour Relations Court", code: "KEELRC", note: "Employment and labour disputes" },
  { name: "Environment and Land Court", code: "KEELC", note: "Land and environmental matters" },
  { name: "Magistrates’ Courts", code: "KEMC", note: "Subordinate-court decisions" },
  { name: "Kadhi’s Courts", code: "KEKC", note: "Personal-status matters" },
  { name: "Small Claims Court", code: "SCC", note: "Small civil claims" },
];

const MOCK_KENYA_LAW = import.meta.env.DEV && import.meta.env.VITE_MOCK_KENYA_LAW === "true";

function isBailiiUrl(url: string): boolean {
  try { return new URL(url).hostname.toLowerCase().endsWith("bailii.org"); } catch { return false; }
}

function officialUkSearchUrl(result: KenyaLawCaseResult): string {
  const search = [result.title, result.citation ?? ""].filter(Boolean).join(" ");
  return `https://caselaw.nationalarchives.gov.uk/?query=${encodeURIComponent(search)}`;
}

function mockCaseBrief(document: { title: string; url: string }) {
  return `## What happened?

This is simulated feedback for **${document.title}**. The mock judgment concerns a constitutional petition challenging an administrative decision.

## Why was the case brought?

The petitioner challenged the decision on the basis that the process was not procedurally fair and sought an appropriate constitutional remedy.

## What issues did the judge decide?

- Whether the affected person received a meaningful opportunity to be heard.
- Whether the decision-maker was required to give reasons.
- What remedy and costs order were appropriate.

## What did the judge say, and why?

The simulated court held that fair administrative action requires a meaningful opportunity to be heard. Where the law requires reasons, the decision-maker should provide them so the affected person can understand and challenge the decision.

## What was the outcome?

The simulated petition was partly allowed. Each party bore its own costs.

## Key legal principles

- Procedural fairness is part of fair administrative action.
- A hearing must be meaningful, not merely formal.
- Reasons help an affected person understand and review an administrative decision.

## Tort-law connection

No direct tort-law connection is stated in this simulated judgment.

## Citation and source

${document.title} — [Open the simulated Kenya Law source](${document.url})

*Development mock only: this feedback is simulated and must not be relied on as a real judgment or legal advice.*`;
}

export default function KenyaLawCasesPage() {
  const isKenyaCase = (result: KenyaLawCaseResult) => /^kenya$/i.test(result.jurisdiction.trim());
  const isUkCase = (result: KenyaLawCaseResult) => /^(?:uk|united kingdom)$/i.test(result.jurisdiction.trim());
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<CaseSearchScope>("all");
  const [results, setResults] = useState<KenyaLawCaseResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ukSearchNotice, setUkSearchNotice] = useState("");
  const [selectedCase, setSelectedCase] = useState<KenyaLawCaseResult | null>(null);
  const [summary, setSummary] = useState("");
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const briefRef = useRef<HTMLElement | null>(null);
  const resultsRef = useRef<HTMLElement | null>(null);
  const ukMatches = results.filter(isUkCase);

  useEffect(() => {
    if (!selectedCase || !window.matchMedia("(max-width: 700px)").matches) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    briefRef.current?.scrollIntoView({ behavior, block: "start" });
  }, [selectedCase]);

  useEffect(() => {
    if (!results.length || selectedCase || !window.matchMedia("(max-width: 700px)").matches) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    resultsRef.current?.scrollIntoView({ behavior, block: "start" });
  }, [results, selectedCase]);

  const searchOfficialCases = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = normalizeCaseQuery(query);
    if (!term) return;
    setQuery(term);
    setBusy(true);
    setError("");
    setUkSearchNotice("");
    setResults([]);
    setSelectedCase(null);
    setSummary("");
    setSummaryError("");
    setSuggestions([]);
    try {
      const outcome = await searchKenyaLawDetailed(term, scope);
      setResults(outcome.results);
      setUkSearchNotice(outcome.ukResultsAreCuratedOnly
        ? "Live UK search was unavailable for this query. The UK matches shown are curated metadata-only results; live UK search did not succeed."
        : "");
      if (!outcome.results.length) {
        setSuggestions(suggestCaseQueries(term));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The case search is unavailable right now.");
    } finally {
      setBusy(false);
    }
  };

  const summarizeCase = async (selected: KenyaLawCaseResult) => {
    if (!isKenyaCase(selected)) return;
    setSelectedCase(selected);
    setSummary("");
    setSummaryError("");
    setSummaryBusy(true);
    try {
      const document = await fetchKenyaLawCase(selected.url);
      const result = MOCK_KENYA_LAW
        ? { answer: mockCaseBrief(document) }
        : await askAI({
        feature: "case_brief",
        mode: "general",
        messages: [{
          role: "user",
          content: `Prepare a careful Kenyan case-law study brief using ONLY the official judgment text below. Do not invent facts, arguments, authorities, quotations, or holdings. If the judgment does not state something clearly, write "Not clearly stated in the judgment." Use exactly these headings and answer each in plain language:\n\n## What happened?\nSummarise the material facts and procedural history.\n\n## Why was the case brought?\nExplain why the claimant/appellant/petitioner sued or appealed and what relief was sought.\n\n## What issues did the judge decide?\nList the legal questions.\n\n## What did the judge say, and why?\nExplain the holding and the court's reasoning, separating the parties' arguments from the court's own findings.\n\n## What was the outcome?\nState the orders, remedy, costs, and whether the case was allowed, dismissed, or partly allowed.\n\n## Key legal principles\nList the principles a Kenyan law student should remember, with statutory or constitutional provisions only when stated in the judgment.\n\n## Tort-law connection\nExplain how the decision relates to torts, or say that no direct tort-law connection is stated.\n\n## Citation and source\nGive the case citation from the judgment and link to the official source: ${document.url}\n\nOfficial judgment title: ${document.title}\n\nOfficial judgment text:\n${document.text.slice(0, 48000)}`,
        }],
        });
      setSummary(result.answer);
    } catch (cause) {
      setSummaryError(cause instanceof Error ? cause.message : "The case could not be summarized right now.");
    } finally {
      setSummaryBusy(false);
    }
  };

  const searchSuggestedCase = async (suggestion: string) => {
    const term = normalizeCaseQuery(suggestion);
    setQuery(term);
    setBusy(true);
    setError("");
    setUkSearchNotice("");
    setResults([]);
    setSelectedCase(null);
    setSummary("");
    setSummaryError("");
    setSuggestions([]);
    try {
      const outcome = await searchKenyaLawDetailed(term, scope);
      setResults(outcome.results);
      setUkSearchNotice(outcome.ukResultsAreCuratedOnly
        ? "Live UK search was unavailable for this query. The UK matches shown are curated metadata-only results; live UK search did not succeed."
        : "");
      if (!outcome.results.length) {
        setSuggestions(suggestCaseQueries(term));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The case search is unavailable right now.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="kl-page" id="top">
      <header className="kl-header">
        <a className="kl-brand" href="/" aria-label="home">
          <img className="kl-brand-mark" src="/brand/llb13-law-hub-logo.png" alt="" />
          <span><strong>LAW HUB</strong><small>LAW SCHOOL HUB</small></span>
        </a>
        <button
          type="button"
          className="kl-nav-toggle"
          aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileNavOpen}
          aria-controls="kl-public-navigation"
          onClick={() => setMobileNavOpen((open) => !open)}
        >
          {mobileNavOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          <span>{mobileNavOpen ? "Close" : "Menu"}</span>
        </button>
        <nav id="kl-public-navigation" className={`kl-nav${mobileNavOpen ? " is-open" : ""}`} aria-label="Public navigation">
          <button type="button" className="kl-back" onClick={() => { setMobileNavOpen(false); if (window.history.length > 1) window.history.back(); else window.location.assign("/"); }}><ArrowLeft size={14} /> Back</button>
          <a href="/" onClick={() => setMobileNavOpen(false)}>Home</a>
          <a href="/features" onClick={() => setMobileNavOpen(false)}>All features</a>
          <button type="button" className="kl-theme-toggle" onClick={() => { toggleTheme(); setMobileNavOpen(false); }}>{theme === "dark" ? <Sun size={14} /> : <Moon size={14} />} {theme === "dark" ? "Light mode" : "Dark mode"}</button>
          <a href="/login" onClick={() => setMobileNavOpen(false)}>Sign in</a>
        </nav>
      </header>

      <div className="kl-main">
        <section className="kl-intro" aria-labelledby="kl-title">
          <p className="kl-eyebrow">SOURCE-BASED CASE DISCOVERY</p>
          <h1 id="kl-title">Read the cases.<br /><strong>Go to the source.</strong></h1>
          <p className="kl-lede">Search Kenya and UK cases by name, citation, or topic. Choose a Kenyan judgment for an optional source-grounded AI brief, or open a UK judgment at its original source.</p>
          <form className="kl-search" onSubmit={(event) => void searchOfficialCases(event)} role="search">
            <Search size={19} aria-hidden="true" />
            <label className="kl-sr-only" htmlFor="kl-case-query">Search Kenyan and UK cases by case name, citation, or topic</label>
            <input id="kl-case-query" type="search" value={query} maxLength={MAX_CASE_QUERY_LENGTH} onChange={(event) => setQuery(normalizeCaseQuery(event.target.value))} placeholder="Case name, citation, or topic (e.g. negligence)" required />
            <label className="kl-scope">Search in<select value={scope} onChange={(event) => setScope(event.target.value as CaseSearchScope)}><option value="all">All sources</option><option value="kenya">Kenya</option><option value="uk">UK</option></select></label>
            <button type="submit" disabled={busy}>{busy ? <><Loader2 className="kl-spin" size={16} /> Searching</> : <>Find cases <Search size={16} /></>}</button>
          </form>
          {busy && <div className="kl-search-progress" role="status" aria-live="polite"><Loader2 className="kl-spin" size={26} aria-hidden="true" /><div className="kl-search-progress-copy"><strong>Searching official case indexes</strong><span>Finding judgments related to “{query}”…</span><div className="kl-progress-track" aria-hidden="true"><span /></div></div></div>}
          <p className="kl-search-count" aria-live="polite">{query.length}/{MAX_CASE_QUERY_LENGTH} characters</p>
          <p className="kl-search-note">“All sources” searches Kenya Law and the official UK Find Case Law service. UK coverage is not exhaustive and does not include Scotland or Northern Ireland. UK results open at their source; Law Hub does not fetch UK judgment text for AI summaries while the required National Archives licence is unconfirmed.</p>
          {error && <p className="kl-error" role="alert">{error}</p>}
          {ukSearchNotice && <p className="kl-search-warning" role="status">{ukSearchNotice}</p>}
          {ukMatches.length > 0 && scope === "all" && (
            <aside className="kl-uk-match-strip" aria-label="UK matches found">
              <div>
                <strong>UK matches found</strong>
                <span>All sources keeps Kenya results first, but these UK authorities matched your search.</span>
              </div>
              <div className="kl-uk-match-links">
                {ukMatches.slice(0, 4).map((result) => <a key={result.url} href={result.url} target="_blank" rel="noopener noreferrer">{result.title}<ArrowUpRight size={13} aria-hidden="true" /></a>)}
              </div>
            </aside>
          )}
          {selectedCase && (
            <section ref={briefRef} className="kl-brief" aria-live="polite" aria-labelledby="kl-brief-title">
              <div className="kl-results-head kl-brief-head">
                <div>
                  <p className="kl-eyebrow">STRUCTURED CASE BRIEF</p>
                  <h2 id="kl-brief-title">{selectedCase.title}</h2>
                </div>
                <a className="kl-official-source" href={legacyKenyaLawUrl(selectedCase.url)} target="_blank" rel="noopener noreferrer">
                  Open official judgment <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              </div>
              {summaryBusy && <div className="kl-brief-loading"><Loader2 className="kl-spin" size={18} /> Reading the official judgment and preparing the brief…</div>}
              {summaryError && <p className="kl-error" role="alert">{summaryError}</p>}
                  {summary && <div className="kl-brief-body"><Markdown text={summary} /></div>}
                </section>
              )}
          {results.length > 0 && (
            <section ref={resultsRef} className="kl-results" aria-live="polite" aria-labelledby="kl-results-title">
              <div className="kl-results-head"><div><p className="kl-eyebrow">RESEARCH OUTPUT</p><h2 id="kl-results-title">Relevant judgments.</h2></div><span>{results.length} result{results.length === 1 ? "" : "s"}</span></div>
              <div className="kl-result-list">
                {results.map((result) => !isKenyaCase(result) ? (
                  <div className="kl-result-button kl-external-result" key={result.url}>
                    <span><strong>{result.title}</strong><div className="kl-badges"><small>{result.source}</small><small>{result.jurisdiction}</small>{result.citation && <small>{result.citation}</small>}{result.court && <small>{result.court}</small>}{result.year && <small>{result.year}</small>}</div><em>{isUkCase(result) && isBailiiUrl(result.url) ? "BAILII may show an anti-bot check · use the official search option below" : isUkCase(result) ? "Open original judgment · UK AI summaries await licence confirmation" : "Open source · AI briefs are currently available for Kenyan judgments only"}</em><div className="kl-result-actions">{isUkCase(result) && isBailiiUrl(result.url) && <a className="kl-result-action kl-result-action-primary" href={officialUkSearchUrl(result)} target="_blank" rel="noopener noreferrer">Search official UK archive <ArrowUpRight size={14} aria-hidden="true" /></a>}<a className="kl-result-action" href={result.url} target="_blank" rel="noopener noreferrer">{isBailiiUrl(result.url) ? "Try original BAILII source" : "Open source"} <ArrowUpRight size={14} aria-hidden="true" /></a></div></span><ArrowUpRight className="kl-result-row-icon" size={17} aria-hidden="true" />
                  </div>
                ) : (
                  <button type="button" className={`kl-result-button${selectedCase?.url === result.url ? " active" : ""}`} key={result.url} onClick={() => void summarizeCase(result)} disabled={summaryBusy}>
                    <span><strong>{result.title}</strong><div className="kl-badges"><small>{result.source}</small><small>{result.jurisdiction}</small>{result.citation && <small>{result.citation}</small>}{result.court && <small>{result.court}</small>}{result.year && <small>{result.year}</small>}</div><em>{selectedCase?.url === result.url && summaryBusy ? "Reading judgment and preparing AI brief…" : selectedCase?.url === result.url && summaryError ? "Source unreadable — choose another case" : selectedCase?.url === result.url && summary ? "AI case brief shown above" : "Extract case facts + generate AI brief"}</em></span>
                    <BookOpen size={17} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
          )}
          {results.length === 0 && !busy && !error && query.trim().length >= 3 && (
            <div className="kl-no-results">
              <CartoonIllustration kind="case-trail" label="A case file and judgment trail" />
              <p>No matching verified judgment links were found. Try a different case name or topic, or search the official collection directly.</p>
              {scope !== "uk" && <p><a className="kl-advanced" href={`https://new.kenyalaw.org/search/?show-advanced-tab=1&nature=Judgment&q=${encodeURIComponent(normalizeCaseQuery(query))}`} target="_blank" rel="noopener noreferrer">Open Kenya Law advanced search <ArrowUpRight size={14} /></a></p>}
              {scope !== "kenya" && <p><a className="kl-advanced" href={`https://caselaw.nationalarchives.gov.uk/?query=${encodeURIComponent(normalizeCaseQuery(query))}`} target="_blank" rel="noopener noreferrer">Open Find Case Law search <ArrowUpRight size={14} /></a></p>}
              {suggestions.length > 0 && <div className="kl-suggestions"><strong>Similar searches — check the spelling:</strong>{suggestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => void searchSuggestedCase(suggestion)}>{suggestion}</button>)}</div>}
            </div>
          )}
        </section>

        <section className="kl-courts" aria-labelledby="kl-courts-title">
          <div className="kl-section-head">
            <div><p className="kl-eyebrow">BROWSE BY COURT</p><h2 id="kl-courts-title">Follow the judgment trail.</h2></div>
            <p>Each route opens the current official collection on Kenya Law.</p>
          </div>
          <div className="kl-court-list">
            {courts.map((court) => (
              <a key={court.code} href={`https://kenyalaw.org/judgments/${court.code}/`} target="_blank" rel="noopener noreferrer">
                <span><strong>{court.name}</strong><small>{court.note}</small></span>
                <ArrowUpRight size={17} aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>

        <section className="kl-courts" aria-labelledby="kl-other-sources-title">
          <div className="kl-section-head">
            <div><p className="kl-eyebrow">OTHER RESEARCH SOURCES</p><h2 id="kl-other-sources-title">Compare carefully.</h2></div>
            <p>The UK archive is official but incomplete; confirm each authority in its original source.</p>
          </div>
          <div className="kl-court-list">
            <a href="https://caselaw.nationalarchives.gov.uk/" target="_blank" rel="noopener noreferrer"><span><strong>The National Archives · Find Case Law</strong><small>Official judgments for England and Wales, the UK Supreme Court and the Privy Council; historical and court coverage varies.</small></span><ArrowUpRight size={17} aria-hidden="true" /></a>
            <a href="https://africanlii.org/judgments/" target="_blank" rel="noopener noreferrer"><span><strong>AfricanLII · regional and comparative law</strong><small>Search participating African collections. Kenya's national decisions route to Kenya Law.</small></span><ArrowUpRight size={17} aria-hidden="true" /></a>
            <a href="https://www.worldlii.org/" target="_blank" rel="noopener noreferrer"><span><strong>WorldLII · international legal information</strong><small>Cross-jurisdiction discovery; confirm Kenyan authorities on the official source.</small></span><ArrowUpRight size={17} aria-hidden="true" /></a>
            <a href="https://caselaw.nationalarchives.gov.uk/courts-and-coverage" target="_blank" rel="noopener noreferrer"><span><strong>UK court coverage and limitations</strong><small>Find Case Law does not cover every UK court or historic judgment, and excludes Scotland and Northern Ireland.</small></span><ArrowUpRight size={17} aria-hidden="true" /></a>
            <a href="https://judiciary.ecitizen.go.ke/" target="_blank" rel="noopener noreferrer"><span><strong>Kenya Judiciary eCitizen services</strong><small>Case status, filing and order services—not a substitute for published judgments.</small></span><ArrowUpRight size={17} aria-hidden="true" /></a>
          </div>
        </section>

        <section className="kl-constitution" aria-labelledby="kl-constitution-title">
          <div>
            <p className="kl-constitution-label">THE SUPREME LAW</p>
            <h2 id="kl-constitution-title">Begin with the Constitution.</h2>
            <p>Article 2 establishes the Constitution’s supremacy and its binding force across Kenya’s two levels of government.</p>
          </div>
          <a href="https://kenyalaw.org/akn/ke/act/2010/constitution" target="_blank" rel="noopener noreferrer">Read the Constitution of Kenya <ArrowUpRight size={16} /></a>
        </section>

        <section className="kl-study-note" aria-labelledby="kl-study-title">
          <div><p className="kl-eyebrow">FOR YOUR STUDY</p><h2 id="kl-study-title">Bring the authority into your notes.</h2></div>
          <p>Keep the case name, citation and source link with your notes. Kenyan cases can be opened here for an optional AI brief. UK cases open at the original source; Law Hub will not send their judgment text to AI until the required National Archives licence is confirmed.</p>
        </section>
      </div>

      <footer className="kl-footer">
        <a className="kl-brand" href="/" aria-label="home"><img className="kl-brand-mark" src="/brand/llb13-law-hub-logo.png" alt="" /><span><strong>LAW HUB</strong><small>LAW SCHOOL HUB</small></span></a>
        <span>Law Hub is independent and is not affiliated with or endorsed by The National Archives. National Archives Find Case Law information is used under the Open Justice Licence v2.0. Original judgments remain with their publishers; Law Hub links to them and does not bypass access controls. Contains information licensed under the Open Justice - Licence v2.0.</span>
        <a href="#top">Back to top ↑</a>
      </footer>
    </main>
  );
}
