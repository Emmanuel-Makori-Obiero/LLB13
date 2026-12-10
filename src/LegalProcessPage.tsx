import { useState } from "react";
import { ArrowRight, CheckCircle2, ClipboardList, ExternalLink, Loader2, Scale, Send, ShieldAlert } from "lucide-react";
import { askAI, type AIResult } from "./lib/ai";
import { Markdown } from "./Markdown";
import "./legal-process.css";

type ProcessStep = {
  number: number;
  title: string;
  action: string;
  why: string;
  requirements: string[];
  authority: string[];
  next: string;
  status?: "verified" | "check";
};
type ProcessExperience = { summary: string; reportedWhen: string; sourceTag: string; sourceTitle: string; sourceUrl: string };
type ProcessOffice = { name: string; locality: string; reason: string; sourceTag: string; sourceTitle: string; sourceUrl: string; mapUrl: string };
type ProcessData = { title: string; shortAnswer: string; assumptions: string[]; steps: ProcessStep[]; experiences: ProcessExperience[]; offices: ProcessOffice[]; warnings: string[]; studyQuestions: string[] };
type Source = AIResult["sources"][number];

const TELEGRAM_URL = "https://t.me/lawhub_ke_bot";
const examples = [
  "I want to open a small clothing business in Nairobi. What legal process should I follow?",
  "What if I want to terminate an employee fairly and lawfully?",
  "I want to buy land in Kenya. Show me the legal steps and documents.",
  "What if the police arrest me? Explain the lawful process and my rights.",
];

function readProcess(data: unknown): ProcessData | null {
  if (!data || typeof data !== "object") return null;
  const value = data as Partial<ProcessData>;
  if (!Array.isArray(value.steps)) return null;
  return {
    title: String(value.title ?? "Legal process guide"),
    shortAnswer: String(value.shortAnswer ?? ""),
    assumptions: Array.isArray(value.assumptions) ? value.assumptions.map(String) : [],
    steps: value.steps.filter(Boolean).map((step, index) => {
      const item = step as Partial<ProcessStep>;
      return { number: Number(item.number ?? index + 1), title: String(item.title ?? `Step ${index + 1}`), action: String(item.action ?? ""), why: String(item.why ?? ""), requirements: Array.isArray(item.requirements) ? item.requirements.map(String) : [], authority: Array.isArray(item.authority) ? item.authority.map(String) : [], next: String(item.next ?? ""), status: item.status === "verified" ? "verified" : "check" };
    }),
    experiences: Array.isArray(value.experiences) ? value.experiences.filter(Boolean).map((entry) => {
      const item = entry as Partial<ProcessExperience>;
      return { summary: String(item.summary ?? ""), reportedWhen: String(item.reportedWhen ?? "Date not stated on the page"), sourceTag: String(item.sourceTag ?? ""), sourceTitle: String(item.sourceTitle ?? "Public report"), sourceUrl: String(item.sourceUrl ?? "") };
    }) : [],
    offices: Array.isArray(value.offices) ? value.offices.filter(Boolean).map((entry) => {
      const item = entry as Partial<ProcessOffice>;
      return { name: String(item.name ?? ""), locality: String(item.locality ?? ""), reason: String(item.reason ?? ""), sourceTag: String(item.sourceTag ?? ""), sourceTitle: String(item.sourceTitle ?? "Official source"), sourceUrl: String(item.sourceUrl ?? ""), mapUrl: String(item.mapUrl ?? "") };
    }) : [],
    warnings: Array.isArray(value.warnings) ? value.warnings.map(String) : [],
    studyQuestions: Array.isArray(value.studyQuestions) ? value.studyQuestions.map(String) : [],
  };
}

function CitationText({ text, sources }: { text: string; sources: Source[] }) {
  const parts = text.split(/(\[S\d+\])/g);
  return <>{parts.map((part, index) => {
    const match = part.match(/^\[(S\d+)\]$/);
    const source = match ? sources.find((entry) => entry.tag === match[1]) : undefined;
    if (!source) return <span key={`${part}-${index}`}>{part}</span>;
    return source.ref && /^https:\/\//i.test(source.ref)
      ? <a key={`${part}-${index}`} href={source.ref} target="_blank" rel="noreferrer" title={source.title}>{part}</a>
      : <span key={`${part}-${index}`} title={source.title}>{part}</span>;
  })}</>;
}

function ProcessCards({ process, sources }: { process: ProcessData; sources: Source[] }) {
  return <div className="legal-process-result">
    <div className="legal-process-result-head"><div><span className="section-label"><ClipboardList size={15} /> Process map</span><h2>{process.title}</h2></div><span className="legal-process-badge"><Scale size={14} /> Public guide</span></div>
    {process.shortAnswer && <p className="legal-process-lead">{process.shortAnswer}</p>}
    {process.assumptions.length > 0 && <div className="legal-process-assumptions"><strong>Assumptions to confirm</strong><ul>{process.assumptions.map((item) => <li key={item}>{item}</li>)}</ul></div>}
    <div className="legal-process-flow-label"><span>Read from left to right</span><ArrowRight size={15} /><span>each arrow means “then do this”</span></div>
    <div className="legal-process-flow">{process.steps.map((step, index) => <div className="legal-process-node" key={`${step.number}-${step.title}`}>
      <article className="legal-process-card">
        <div className="legal-process-card-top"><span className="legal-process-number">{String(step.number).padStart(2, "0")}</span><span className={`legal-process-status ${step.status === "verified" ? "verified" : "check"}`}>{step.status === "verified" ? <><CheckCircle2 size={12} /> Source found</> : <><ShieldAlert size={12} /> Check current rules</>}</span></div>
        <h3>{step.title}</h3>
        <div className="legal-process-field"><strong>Do this</strong><p>{step.action}</p></div>
        <div className="legal-process-field"><strong>Why it matters</strong><p>{step.why}</p></div>
        {step.requirements.length > 0 && <div className="legal-process-field"><strong>What you may need</strong><ul>{step.requirements.map((item) => <li key={item}>{item}</li>)}</ul></div>}
        {step.authority.length > 0 && <div className="legal-process-authority"><strong>Legal or official source</strong>{step.authority.map((item) => <p key={item}><CitationText text={item} sources={sources} /></p>)}</div>}
        {step.next && <div className="legal-process-next"><span>Next</span>{step.next}</div>}
      </article>
      {index < process.steps.length - 1 && <div className="legal-process-arrow" aria-hidden="true"><ArrowRight size={18} /></div>}
    </div>)}</div>
    {process.offices.length > 0 && <section className="legal-process-offices" aria-label="Official offices and maps"><strong>Official office directions</strong>{process.offices.map((office, index) => <div className="legal-process-office" key={`${office.name}-${office.locality}-${index}`}><div><b>{office.name}</b><span>{office.locality}{office.reason ? ` — ${office.reason}` : ""}</span></div><div className="legal-process-office-links">{/^https:\/\//i.test(office.mapUrl) && <a href={office.mapUrl} target="_blank" rel="noreferrer">Google Maps <ExternalLink size={13} /></a>}{/^https:\/\//i.test(office.sourceUrl) && <a href={office.sourceUrl} target="_blank" rel="noreferrer">Official page <ExternalLink size={13} /></a>}</div></div>)}</section>}
    {process.experiences.length > 0 && <section className="legal-process-experiences" aria-label="Publicly reported experiences"><strong>Reported experiences — not legal authority</strong><p className="legal-process-experience-note">These are individual public reports. They do not establish official requirements, fees, or waiting times.</p>{process.experiences.map((experience, index) => <article className="legal-process-experience" key={`${experience.sourceUrl}-${index}`}><p>{experience.summary}</p><div><span>{experience.reportedWhen}</span>{/^https:\/\//i.test(experience.sourceUrl) && <a href={experience.sourceUrl} target="_blank" rel="noreferrer">{experience.sourceTitle} {experience.sourceTag} <ExternalLink size={13} /></a>}</div></article>)}</section>}
    {process.warnings.length > 0 && <div className="legal-process-warnings"><strong>Before relying on this</strong><ul>{process.warnings.map((item) => <li key={item}>{item}</li>)}</ul></div>}
    {process.studyQuestions.length > 0 && <div className="legal-process-study"><strong>Questions to check</strong><ul>{process.studyQuestions.map((item) => <li key={item}>{item}</li>)}</ul></div>}
  </div>;
}

function SourceList({ sources }: { sources: Source[] }) {
  if (!sources.length) return null;
  const experienceSources = sources.filter((source) => source.kind === "public_experience");
  const officialSources = sources.filter((source) => source.kind === "legal_authority" || source.kind === "official_service");
  const otherSources = sources.filter((source) => source.kind === "library" || !source.kind);
  const renderGroup = (title: string, items: Source[]) => items.length > 0 && <div className="legal-process-source-group"><div className="section-label">{title}</div>{items.map((source) => <div className="sa-source" key={source.tag}><sup className="md-cite">{source.tag}</sup>{source.ref && /^https?:\/\//i.test(source.ref) ? <a href={source.ref} target="_blank" rel="noreferrer">{source.title} ↗</a> : <span>{source.title}{source.ref ? `, ${source.ref}` : ""}</span>}{source.publishedAt && <small>Page date: {source.publishedAt}</small>}{source.retrievedAt && <small>Retrieved: {source.retrievedAt}</small>}</div>)}</div>;
  return <div className="sa-sources legal-process-sources">{renderGroup("Legal and official sources", officialSources)}{renderGroup("Other retrieved materials", otherSources)}{renderGroup("Public reports — not legal authority", experienceSources)}</div>;
}

export default function LegalProcessPage() {
  const [question, setQuestion] = useState("");
  const [answerMode, setAnswerMode] = useState<"cards" | "normal">("cards");
  const [result, setResult] = useState<AIResult | null>(null);
  const [error, setError] = useState("");
  const [fallbackNotice, setFallbackNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setBusy(true); setError(""); setFallbackNotice(""); setResult(null);
    try {
      setResult(await askAI({ feature: answerMode === "cards" ? "legal_process" : "legal_explain", mode: "general", messages: [{ role: "user", content: text }] }));
    } catch (caught) {
      const originalError = caught instanceof Error ? caught.message : "The legal process guide is unavailable.";
      if (answerMode === "cards") {
        try {
          const fallback = await askAI({ feature: "legal_explain", mode: "general", messages: [{ role: "user", content: text }] });
          setAnswerMode("normal");
          setResult(fallback);
          setFallbackNotice("Cards could not be generated on this attempt, so we showed a source-grounded explanation instead. You can retry Cards below.");
        } catch (fallbackError) {
          const fallbackMessage = fallbackError instanceof Error ? fallbackError.message : "The explanation fallback also failed.";
          setError(`Cards could not be generated. ${originalError} ${fallbackMessage}`);
        }
      } else {
        setError(originalError);
      }
    }
    finally { setBusy(false); }
  };
  const retryCards = () => {
    if (!question.trim() || busy) return;
    setAnswerMode("cards");
    setError("");
    setFallbackNotice("");
    setResult(null);
    setBusy(true);
    void askAI({ feature: "legal_process", mode: "general", messages: [{ role: "user", content: question.trim() }] })
      .then(setResult)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Cards are still unavailable. Please try again."))
      .finally(() => setBusy(false));
  };
  const process = result ? readProcess(result.data) : null;
  return <div className="legal-process-page">
    <div className="legal-process-intro card card-pad"><div className="legal-process-icon"><Scale size={25} /></div><div className="legal-process-intro-copy"><span className="section-label">Practical Kenyan-law orientation</span><h2>Ask a legal what-if.</h2><p>Describe a real-life situation and get clear next steps with links to relevant laws and public-service pages when available. Publicly reported experiences are labelled separately. This guide is not a substitute for a lawyer or current official advice.</p><a className="legal-process-telegram" href={TELEGRAM_URL} target="_blank" rel="noreferrer"><Send size={15} /> Open LawHub on Telegram <ExternalLink size={13} /></a></div></div>
    <div className="legal-process-layout"><form className="legal-process-form card card-pad" onSubmit={submit}><label>What are you trying to do?<textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Example: I want to open a small clothing business in Nairobi. What legal process should I follow?" rows={6} /></label><div className="legal-process-answer-mode"><span className="field-hint">How should I answer?</span><div className="legal-process-mode-buttons"><button type="button" className={answerMode === "cards" ? "selected" : ""} onClick={() => setAnswerMode("cards")}><ClipboardList size={15} /><span><strong>Cards with arrows</strong><small>Short step-by-step process</small></span></button><button type="button" className={answerMode === "normal" ? "selected" : ""} onClick={() => setAnswerMode("normal")}><Scale size={15} /><span><strong>Normal explanation</strong><small>Full written answer</small></span></button></div></div><div className="legal-process-examples"><span className="field-hint">Try an example</span>{examples.map((example) => <button type="button" key={example} onClick={() => setQuestion(example)}>{example}</button>)}</div><button className="primary-button" type="submit" disabled={busy || !question.trim()}>{busy ? <><Loader2 size={15} className="legal-process-spin" /> {answerMode === "cards" ? "Building cards…" : "Writing explanation…"}</> : <><ClipboardList size={15} /> Answer my question</>}</button><p className="field-hint">The guide checks relevant laws and public-service pages. It marks missing current rules for verification instead of guessing.</p></form><section className="card card-pad legal-process-output">{error && <div className="connection-error">{error}{answerMode === "cards" && <button type="button" className="secondary-button" onClick={retryCards} disabled={busy || !question.trim()}>Retry Cards</button>}</div>}{fallbackNotice && <div className="legal-process-fallback" role="status">{fallbackNotice} <button type="button" className="secondary-button" onClick={retryCards} disabled={busy || !question.trim()}>Retry Cards</button></div>}{!result && !error && !fallbackNotice && <div className="legal-process-empty"><ArrowRight size={25} /><h2>Your answer will appear here.</h2><p>Choose Cards with arrows or Normal explanation, then ask your legal what-if.</p></div>}{result && answerMode === "cards" && process && <ProcessCards process={process} sources={result.sources} />}{result && (answerMode === "normal" || !process) && <div><div className="legal-process-badge">{result.grounded ? "Source-grounded" : "General orientation"}</div><Markdown text={result.answer} /></div>}<SourceList sources={result?.sources ?? []} /></section></div>
  </div>;
}
