import { useState } from "react";
import { CheckCircle2, FileText, Loader2, ShieldAlert, Sparkles, Upload } from "lucide-react";
import { askAI, extractText, type AIResult } from "./lib/ai";
import "./writing-originality.css";

type Highlight = { quote?: string; reason?: string };
type OriginalityData = {
  ai_like_score: number;
  confidence: "low" | "medium" | "high";
  model_agreement?: string;
  score_range?: { lowest?: number; highest?: number };
  signals: string[];
  human_signals: string[];
  highlighted_passages: Highlight[];
  advice: string;
  disclaimer: string;
};

function readOriginality(data: unknown): OriginalityData | null {
  if (!data || typeof data !== "object") return null;
  const value = data as Partial<OriginalityData>;
  if (!Number.isFinite(value.ai_like_score) || !["low", "medium", "high"].includes(String(value.confidence))) return null;
  return {
    ai_like_score: Math.max(0, Math.min(100, Math.round(Number(value.ai_like_score)))),
    confidence: value.confidence as OriginalityData["confidence"],
    model_agreement: String(value.model_agreement ?? ""),
    score_range: value.score_range,
    signals: Array.isArray(value.signals) ? value.signals.map(String) : [],
    human_signals: Array.isArray(value.human_signals) ? value.human_signals.map(String) : [],
    highlighted_passages: Array.isArray(value.highlighted_passages) ? value.highlighted_passages.filter(Boolean) as Highlight[] : [],
    advice: String(value.advice ?? "Review the draft, sources, and revision history together."),
    disclaimer: String(value.disclaimer ?? "This is only an estimate of writing style, not proof that a computer was used."),
  };
}

function scoreLabel(score: number): string {
  if (score < 25) return "Mostly personal-writing signs";
  if (score < 50) return "Mixed or uncertain signs";
  if (score < 75) return "Possible computer assistance";
  return "Strong computer-generated writing signs";
}

export default function WritingOriginalityPage() {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AIResult | null>(null);

  const chooseFile = async (file?: File) => {
    if (!file) return;
    setReading(true);
    setError("");
    setResult(null);
    setFileName(file.name);
    try {
      const extracted = await extractText(file);
      setText(extracted.trim());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "This file could not be read.");
    } finally {
      setReading(false);
    }
  };

  const checkWriting = async () => {
    const submission = text.trim();
    if (submission.length < 300) {
      setError("Add at least 300 characters so the review has enough writing to examine.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await askAI({
        feature: "writing_originality",
        mode: "general",
        messages: [{ role: "user", content: `Review this student submission. Do not rewrite it.\n\nSUBMISSION:\n${submission.slice(0, 30_000)}` }],
      }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The originality review could not be completed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const review = result ? readOriginality(result.data) : null;
  return <div className="originality-page">
    <section className="originality-intro card card-pad">
      <div className="originality-icon"><Sparkles size={25} /></div>
      <div>
        <span className="section-label">Writing support, not punishment</span>
        <h2>Assignment Review</h2>
        <p>Upload or paste your law assignment and LawHub will assess its writing style, point out passages worth reviewing, and offer constructive advice. The percentage is only an estimate, not proof that a computer wrote the work.</p>
      </div>
    </section>

    <div className="originality-layout">
      <section className="card card-pad originality-form">
        <label className="originality-upload"><span><Upload size={16} /> Upload your assignment: PDF, DOCX, TXT, or Markdown</span><input type="file" accept=".pdf,.docx,.txt,.md,application/pdf,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => void chooseFile(event.target.files?.[0])} /></label>
        {fileName && <p className="originality-file"><FileText size={15} /> {fileName}</p>}
        <label className="originality-text-label">Or paste your assignment<textarea value={text} onChange={(event) => { setText(event.target.value); setResult(null); }} placeholder="Paste at least 300 characters of your assignment here…" rows={16} /></label>
        <div className="originality-actions"><span>{text.length.toLocaleString()} characters</span><button className="primary-button" type="button" onClick={() => void checkWriting()} disabled={busy || reading || text.trim().length < 300}>{busy ? <><Loader2 size={15} className="originality-spin" /> Assessing…</> : reading ? <><Loader2 size={15} className="originality-spin" /> Reading assignment…</> : <><Sparkles size={15} /> Assess assignment</>}</button></div>
        {error && <div className="connection-error" role="alert">{error}</div>}
        <div className="originality-safety"><ShieldAlert size={17} /><p>Do not use this score alone to accuse, fail, or discipline anyone. Compare drafts, sources, timestamps, and the writer’s explanation. Human writing can be flagged, and edited AI writing can be missed.</p></div>
      </section>

      <section className="card card-pad originality-result" aria-live="polite">
        {!review && !result && !busy && <div className="originality-empty"><Sparkles size={28} /><h2>Your assessment will appear here.</h2><p>Upload or paste an assignment, then choose Assess assignment.</p></div>}
        {busy && <div className="originality-empty"><Loader2 size={30} className="originality-spin" /><h2>Assessing your assignment…</h2><p>LawHub is comparing several independent assessments. This may take a short while.</p></div>}
        {result && !review && !busy && <div className="connection-error">The reviewers returned an incomplete review. Please try again with a longer passage.</div>}
        {review && <div className="originality-review">
          <div className="originality-score-head"><div><span className="section-label">Assignment writing estimate</span><div className="originality-score">{review.ai_like_score}%</div><h2>{scoreLabel(review.ai_like_score)}</h2></div><span className={`originality-confidence ${review.confidence}`}>{review.confidence} confidence</span></div>
          <div className="originality-meter"><span style={{ width: `${review.ai_like_score}%` }} /></div>
          <p className="originality-disclaimer">{review.disclaimer}</p>
          {review.model_agreement && <p className="originality-agreement"><CheckCircle2 size={15} /> {review.model_agreement}{review.score_range?.lowest !== undefined && ` · Assessments ranged from ${review.score_range.lowest}–${review.score_range.highest}%`}</p>}
          <div className="originality-columns"><div><h3>Writing features noticed</h3>{review.signals.length ? <ul>{review.signals.map((item) => <li key={item}>{item}</li>)}</ul> : <p>No strong computer-generated writing sign was found.</p>}</div><div><h3>Signs of personal writing</h3>{review.human_signals.length ? <ul>{review.human_signals.map((item) => <li key={item}>{item}</li>)}</ul> : <p>No strong personal-writing sign was found.</p>}</div></div>
          {review.highlighted_passages.length > 0 && <div className="originality-highlights"><h3>Passages to discuss</h3>{review.highlighted_passages.map((item, index) => <blockquote key={`${item.quote}-${index}`}><p>“{item.quote}”</p><footer>{item.reason}</footer></blockquote>)}</div>}
          <div className="originality-advice"><strong>Helpful next step</strong><p>{review.advice}</p></div>
        </div>}
      </section>
    </div>
  </div>;
}
