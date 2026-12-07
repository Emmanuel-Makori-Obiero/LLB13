import { makeId } from "./lib/uuid";
import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { ArrowLeft, BookOpen, Check, Copy, Highlighter, List, Loader2, Maximize2, Minimize2, Minus, Pause, Play, Plus, Send, Sparkles, Square, Type, X } from "lucide-react";
import { materialSourceUrl, readerUrl } from "./links";
import { isDocxMaterial, isLegacyPptMaterial, isPdfMaterial, isPptxMaterial, isTextMaterial } from "./lib/material-reader";
import { askAI, docxToHtml, extractText, type AIResult } from "./lib/ai";
import { extractPptxSlides, pptxSlidesToText, type PptxSlide } from "./lib/pptx";
import { Markdown } from "./Markdown";
import StorytellButton from "./StorytellButton";
import type { Material } from "./data/types";
import { downloadBlob, downloadPdf, downloadWord } from "./export";
import PdfNotesReader from "./PdfNotesReader";
import PdfNotebookReader from "./PdfNotebookReader";
import PptxVisualReader from "./PptxVisualReader";
import "./book-reader.css";
import "./book-review.css";

type Highlight = { id: string; text: string; createdAt: string };
type ChatLine = { role: "student" | "assistant"; text: string };
type Props = { material: Material; onClose: () => void; initialMode?: "preview" | "textbook" };

const prompts = [
  { label: "Layman's language", value: "Explain this passage in simple, plain-English language for a law student. Define difficult words and keep the legal meaning accurate." },
  { label: "Story mode", value: "Turn this passage into a memorable short story or real-life scenario. After the story, state the legal lesson in one clear paragraph." },
  { label: "Presentation", value: "Turn this passage into a presentation-ready explanation: give a short opening, 3 to 5 key points, and a closing takeaway." },
  { label: "Study guide", value: "Create a compact study guide from this passage with the rule, reasoning, example, and a quick recall question." },
];

const keyFor = (id: string) => `llb13-highlights:${id}`;
const readerStyleKeyFor = (id: string) => `llb13-reader-style:${id}`;
const readerPositionKeyFor = (id: string) => `llb13-reader-position:${id}`;

function BrowserAudiobook({ title, text, disabledReason, loading = false, onPrepare }: { title: string; text: string; disabledReason?: string; loading?: boolean; onPrepare?: () => void }) {
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);
  const playingRef = useRef(false);
  const indexRef = useRef(0);

  useEffect(() => {
    const keepSpeechAlive = () => {
      if (playingRef.current && !paused) {
        window.setTimeout(() => {
          if (playingRef.current && !window.speechSynthesis.paused) window.speechSynthesis.resume();
        }, 180);
      }
    };
    document.addEventListener("visibilitychange", keepSpeechAlive);
    return () => document.removeEventListener("visibilitychange", keepSpeechAlive);
  }, [paused]);

  const cleanText = text.replace(/\s+/g, " ").trim().slice(0, 50000);
  const speakNext = () => {
    const extraSlow = rate < 0.8;
    const chunkSize = extraSlow ? 220 : 900;
    const chunk = cleanText.slice(indexRef.current, indexRef.current + chunkSize).trim();
    if (!chunk) { setPlaying(false); setPaused(false); indexRef.current = 0; return; }
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = document.documentElement.lang || "en-GB";
    // Several Android voices clamp values below 0.8×. For those values, use the
    // slowest reliable voice rate and add real pauses between short phrases.
    utterance.rate = Math.max(0.8, rate);
    utterance.onend = () => {
      indexRef.current += chunk.length;
      if (!playingRef.current || window.speechSynthesis.paused) return;
      const pauseMs = extraSlow ? Math.round((0.8 / rate - 1) * 420) : 0;
      window.setTimeout(() => { if (playingRef.current && !window.speechSynthesis.paused) speakNext(); }, pauseMs);
    };
    utterance.onerror = () => { playingRef.current = false; setPlaying(false); setPaused(false); };
    window.speechSynthesis.speak(utterance);
  };
  const start = () => {
    if (!cleanText || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    indexRef.current = 0;
    playingRef.current = true; setPlaying(true); setPaused(false);
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title, artist: "Law Hub audiobook", album: "Library" });
      navigator.mediaSession.setActionHandler("play", resume);
      navigator.mediaSession.setActionHandler("pause", pause);
      navigator.mediaSession.setActionHandler("stop", stop);
    }
    window.setTimeout(speakNext, 30);
  };
  const pause = () => { window.speechSynthesis.pause(); setPaused(true); };
  const resume = () => { window.speechSynthesis.resume(); setPaused(false); };
  const stop = () => { window.speechSynthesis.cancel(); playingRef.current = false; setPlaying(false); setPaused(false); indexRef.current = 0; };

  const startOrPrepare = () => { if (!cleanText && onPrepare) onPrepare(); else start(); };
  return <div className="browser-audiobook" aria-label={`Audiobook controls for ${title}`}><div className="browser-audiobook-head"><div><span className="section-label">Audiobook mode</span><strong>Listen with your browser voice</strong></div><BookOpen size={16} /></div><p>{disabledReason || (rate < 0.8 ? "Extra-slow mode adds pauses between short phrases because some Android voices ignore rates below 0.8×." : "Uses your phone or computer’s built-in speech voice. No AI audio or tokens are used. It can continue while you switch apps; use the media controls or Stop to end it.")}</p><div className="browser-audiobook-controls"><button className="secondary-button" type="button" onClick={playing ? (paused ? resume : pause) : startOrPrepare} disabled={loading || (!cleanText && !onPrepare)}>{loading ? <><Loader2 size={13} className="browser-audiobook-spin" /> Preparing audio…</> : playing ? (paused ? <><Play size={13} /> Resume</> : <><Pause size={13} /> Pause</>) : <><Play size={13} /> {cleanText ? "Play audiobook" : "Prepare audiobook"}</>}</button><button className="secondary-button" type="button" onClick={stop} disabled={!playing}><Square size={12} /> Stop</button><label className="browser-audiobook-speed">Speed <input aria-label="Audiobook speed" type="range" min="0.2" max="1.5" step="0.1" value={rate} onChange={(event) => setRate(Number(event.target.value))} /><strong>{rate.toFixed(1)}×</strong></label></div></div>;
}

export default function BookReader({ material, onClose, initialMode = "preview" }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [mobileReading, setMobileReading] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(() => typeof window === "undefined" ? 800 : window.innerHeight);
  const [selectedText, setSelectedText] = useState("");
  const [highlights, setHighlights] = useState<Highlight[]>(() => {
    try { return JSON.parse(localStorage.getItem(keyFor(material.id)) || "[]") as Highlight[]; } catch { return []; }
  });
  const [activeHighlight, setActiveHighlight] = useState<string | null>(null);
  const [instruction, setInstruction] = useState(prompts[0].value);
  const [customPrompt, setCustomPrompt] = useState("");
  const [result, setResult] = useState<AIResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(125);
  const [readerHeight, setReaderHeight] = useState(560);
  const [chatInput, setChatInput] = useState("");
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [docxHtml, setDocxHtml] = useState("");
  const [textContent, setTextContent] = useState("");
  const [docxLoading, setDocxLoading] = useState(false);
  const [pdfText, setPdfText] = useState("");
  const [pdfTextLoading, setPdfTextLoading] = useState(false);
  const [pdfTextError, setPdfTextError] = useState("");
  const [pdfTextStatus, setPdfTextStatus] = useState("");
  const [pdfTextRequested, setPdfTextRequested] = useState(false);
  const [pptxSlides, setPptxSlides] = useState<PptxSlide[]>([]);
  const [pptxLoading, setPptxLoading] = useState(false);
  const [pptxError, setPptxError] = useState("");
  const [readerStyle, setReaderStyle] = useState<"classic" | "notebook">(() => {
    try { return localStorage.getItem(readerStyleKeyFor(material.id)) === "notebook" ? "notebook" : "classic"; } catch { return "classic"; }
  });
  const [savedPosition, setSavedPosition] = useState(() => {
    try { return Number(localStorage.getItem(readerPositionKeyFor(material.id)) || 0); } catch { return 0; }
  });
  const [bookReviewOpen, setBookReviewOpen] = useState(initialMode === "textbook");
  const docxReaderRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const updateViewport = () => setViewportHeight(window.innerHeight);
    updateViewport();
    window.addEventListener("resize", updateViewport);
    const media = window.matchMedia("(max-width: 720px)");
    const syncMobileMode = () => setMobileReading(media.matches);
    syncMobileMode();
    media.addEventListener?.("change", syncMobileMode);
    return () => {
      window.removeEventListener("resize", updateViewport);
      media.removeEventListener?.("change", syncMobileMode);
    };
  }, []);

  useEffect(() => {
    if (!mobileReading && !expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [expanded, mobileReading]);

  const sourceUrl = materialSourceUrl(material);
  const frame = readerUrl(material);
  const isDocx = isDocxMaterial(material);
  const isPptx = isPptxMaterial(material);
  const isLegacyPpt = isLegacyPptMaterial(material);
  const isText = isTextMaterial(material);

  useEffect(() => {
    if (!isDocx || !sourceUrl) return;
    let active = true;
    setDocxLoading(true);
    setDocxHtml("");
    void (async () => {
      try {
        const response = await fetch(sourceUrl);
        if (!response.ok) throw new Error(`Could not load the Word document (${response.status}).`);
        const raw = await docxToHtml(await response.blob());
        const parsed = new DOMParser().parseFromString(raw, "text/html");
        parsed.querySelectorAll("script,style,iframe,object,embed,form").forEach((node) => node.remove());
        parsed.querySelectorAll("*").forEach((node) => {
          [...node.attributes].forEach((attribute) => {
            if (attribute.name !== "href" || node.tagName !== "A") node.removeAttribute(attribute.name);
            else if (!/^https?:/i.test(attribute.value)) node.removeAttribute(attribute.name);
          });
        });
        if (active) setDocxHtml(parsed.body.innerHTML);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not render this Word document.");
      } finally {
        if (active) setDocxLoading(false);
      }
    })();
    return () => { active = false; };
  }, [isDocx, sourceUrl]);

  useEffect(() => {
    if (!isText || !sourceUrl) return;
    let active = true;
    setTextContent("");
    void fetch(sourceUrl).then(async (response) => {
      if (!response.ok) throw new Error(`Could not load the text book (${response.status}).`);
      const value = await response.text();
      if (active) setTextContent(value);
    }).catch((loadError) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "Could not render this text book.");
    });
    return () => { active = false; };
  }, [isText, sourceUrl]);

  useEffect(() => {
    if (!isPdfMaterial(material) || !sourceUrl || !pdfTextRequested) return;
    let active = true;
    setPdfText("");
    setPdfTextError("");
    setPdfTextStatus("Opening PDF text layer…");
    setPdfTextLoading(true);
    void (async () => {
      try {
        const response = await fetch(sourceUrl);
        if (!response.ok) throw new Error(`Could not load the PDF (${response.status}).`);
        const blob = await response.blob();
        const file = new File([blob], `${material.title.replace(/[^a-z0-9]+/gi, "-") || "library-book"}.pdf`, { type: "application/pdf" });
        const extracted = (await extractText(file, (completed, total) => {
          if (active) setPdfTextStatus(`Reading PDF pages ${completed} of ${total} for audiobook…`);
        })).trim();
        if (!extracted) throw new Error("No readable text was found in this PDF.");
        if (active) { setPdfText(extracted); setPdfTextStatus(`Audiobook ready · ${extracted.length.toLocaleString()} characters`); }
      } catch (cause) {
        if (active) { setPdfTextError(cause instanceof Error ? cause.message : "The PDF text could not be prepared."); setPdfTextStatus(""); }
      } finally {
        if (active) setPdfTextLoading(false);
      }
    })();
    return () => { active = false; };
  }, [material, sourceUrl, pdfTextRequested]);

  useEffect(() => {
    if (!isPptx || !sourceUrl) return;
    let active = true;
    setPptxSlides([]);
    setPptxError("");
    setPptxLoading(true);
    void (async () => {
      try {
        const response = await fetch(sourceUrl);
        if (!response.ok) throw new Error(`Could not load the PowerPoint presentation (${response.status}).`);
        const slides = await extractPptxSlides(await response.blob());
        if (active) setPptxSlides(slides);
      } catch (cause) {
        if (active) setPptxError(cause instanceof Error ? cause.message : "This PowerPoint presentation could not be read.");
      } finally {
        if (active) setPptxLoading(false);
      }
    })();
    return () => { active = false; };
  }, [isPptx, sourceUrl]);

  useEffect(() => {
    if (!docxHtml || !docxReaderRef.current || savedPosition <= 0) return;
    requestAnimationFrame(() => { if (docxReaderRef.current) docxReaderRef.current.scrollTop = savedPosition; });
  }, [docxHtml, savedPosition]);

  const persist = (next: Highlight[]) => {
    setHighlights(next);
    localStorage.setItem(keyFor(material.id), JSON.stringify(next));
  };

  const lastRememberedPosition = useRef(savedPosition);
  const rememberReadingPosition = (position: number) => {
    const next = Math.max(0, Math.round(position));
    if (next < 4) return;
    if (Math.abs(next - lastRememberedPosition.current) < 32) return;
    lastRememberedPosition.current = next;
    setSavedPosition(next);
    localStorage.setItem(readerPositionKeyFor(material.id), String(next));
  };

  const changeReaderStyle = (next: "classic" | "notebook") => {
    setReaderStyle(next);
    localStorage.setItem(readerStyleKeyFor(material.id), next);
  };

  const captureSelection = () => {
    const value = window.getSelection()?.toString().trim() || "";
    if (value.length > 8) setSelectedText(value);
  };

  const saveHighlight = () => {
    const passage = selectedText || customPrompt.trim();
    if (!passage) return;
    const item = { id: makeId(), text: passage, createdAt: new Date().toISOString() };
    persist([item, ...highlights]);
    setActiveHighlight(item.id);
    setSelectedText(passage);
  };

  const explain = async (event?: FormEvent) => {
    event?.preventDefault();
    const passage = selectedText || (activeHighlight ? highlights.find((h) => h.id === activeHighlight)?.text : "") || customPrompt.trim();
    if (!passage) { setError("Paste or highlight a passage first."); return; }
    setBusy(true); setError(""); setResult(null);
      const task = `${customPrompt.trim() && customPrompt.trim() !== passage ? customPrompt.trim() : instruction}\nAnswer directly in plain language first. Do not begin with a question and do not add a quiz or recall question unless I explicitly ask for one.`;
    try {
      const answer = await askAI({
        feature: "book_explain",
        mode: "general",
        messages: [{ role: "user", content: `${task}\n\nBook: ${material.title}\nPassage to work from:\n“${passage}”` }],
      });
      setResult(answer);
    } catch (e) { setError(e instanceof Error ? e.message : "The AI reader is unavailable right now."); }
    finally { setBusy(false); }
  };

  const sendChat = async (event?: FormEvent) => {
    event?.preventDefault();
    const message = chatInput.trim();
    const passage = selectedText || (activeHighlight ? highlights.find((h) => h.id === activeHighlight)?.text : "") || customPrompt.trim();
    if (!message) return;
    if (!passage) { setError("Paste or highlight a passage first so the chat has book text to discuss."); return; }
    setBusy(true); setError(""); setChatInput("");
    const next = [...chat, { role: "student" as const, text: message }];
    setChat(next);
    try {
      const answer = await askAI({
        feature: "book_chat",
        mode: "general",
        messages: [{ role: "user", content: `Explain first in plain language. Do not quiz me unless I ask. Book: ${material.title}\nPassage:\n“${passage}”\nConversation so far:\n${next.map((line) => `${line.role}: ${line.text}`).join("\n")}\nStudent's latest message: ${message}` }],
      });
      setChat((current) => [...current, { role: "assistant", text: answer.answer }]);
    } catch (e) { setError(e instanceof Error ? e.message : "The book chat is unavailable right now."); }
    finally { setBusy(false); }
  };

  const hasPassage = Boolean(selectedText || activeHighlight || customPrompt.trim());
  const isPdf = isPdfMaterial(material);
  const presentationText = pptxSlidesToText(pptxSlides);
  const audiobookText = docxHtml ? new DOMParser().parseFromString(docxHtml, "text/html").body.textContent || "" : isPptx ? presentationText : isPdf ? pdfText : textContent;
  const previewFrame = frame ? `${frame.split("#")[0]}#page=1&zoom=${zoom}` : "";
  const effectiveReaderHeight = mobileReading ? Math.max(300, viewportHeight - 138) : readerHeight;
  const resultName = `${material.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "book-explanation"}-plain-language`;
  const downloadResultMarkdown = () => result && downloadBlob(new Blob([`# ${material.title}\n\n${result.answer}`], { type: "text/markdown" }), `${resultName}.md`);
  const downloadResultPdf = () => result && downloadPdf(`${material.title} — Plain-language explanation`, result.answer, `${resultName}.pdf`);
  const downloadResultWord = () => result && downloadWord(`${material.title} — Plain-language explanation`, result.answer, `${resultName}.docx`);
  const analyzePresentation = async () => {
    if (!presentationText || busy) return;
    setBusy(true); setError(""); setResult(null);
    try {
      const answer = await askAI({
        feature: "pptx_analysis",
        mode: "general",
        messages: [{ role: "user", content: `Presentation: ${material.title}\nPresentation slides:\n${presentationText.slice(0, 40_000)}\n\nAnalyse the presentation in slide order. Explain the main message, key points, unclear or missing parts, and a short study takeaway. Ground every claim in the supplied slides.` }],
      });
      setResult(answer);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The presentation analysis is unavailable right now.");
    } finally { setBusy(false); }
  };

  if (bookReviewOpen) return <BookReviewMode title={material.title} html={docxHtml} textContent={textContent} sourceUrl={sourceUrl} isPdf={isPdf} onBack={() => setBookReviewOpen(false)} onSelection={setSelectedText} />;

  return (
    <div className={`book-reader ${expanded ? "book-reader-expanded" : ""} ${mobileReading ? "book-reader-mobile-reading" : ""} book-reader-style-${readerStyle}`}>
      <div className="reader-toolbar">
        <button className="secondary-button" onClick={onClose}><X size={14} /> Back to library</button>
        <div className="reader-heading"><strong>{material.title}</strong><span>{material.unit} · {material.topic}</span></div>
        <div className="reader-actions">
          <button className="secondary-button reader-expand-button" onClick={() => setExpanded((v) => !v)} title={expanded ? "Minimize reader" : "Maximize reader"}>
            {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}<span>{expanded ? "Minimize" : "Maximize"}</span>
          </button>
          <button className="secondary-button reader-mobile-mode-button" onClick={() => setMobileReading((value) => !value)} aria-pressed={mobileReading}>
            {mobileReading ? <Minimize2 size={14} /> : <BookOpen size={14} />}<span>{mobileReading ? "Study tools" : "Read full screen"}</span>
          </button>
          <button className="secondary-button reader-style-button" onClick={() => changeReaderStyle(readerStyle === "notebook" ? "classic" : "notebook")} aria-pressed={readerStyle === "notebook"} title="Change reading appearance">
            <BookOpen size={14} /><span>{readerStyle === "notebook" ? "Classic view" : "Notebook view"}</span>
          </button>
          <button className="secondary-button reader-review-button" onClick={() => setBookReviewOpen(true)} title="Open immersive Book Review mode">
            <Type size={14} /><span>Book Review</span>
          </button>
          {sourceUrl && <a className="primary-button reader-source-link" href={sourceUrl} target="_blank" rel="noreferrer">Open source</a>}
        </div>
        <BrowserAudiobook title={material.title} text={audiobookText || selectedText} loading={pdfTextLoading && !audiobookText && !selectedText} onPrepare={isPdf && !pdfTextRequested ? () => { setPdfTextError(""); setPdfTextStatus("Opening PDF text layer…"); setPdfTextRequested(true); } : undefined} disabledReason={audiobookText || selectedText ? undefined : pdfTextError || (isPdf && pdfTextRequested ? (pdfTextStatus || "Preparing this PDF for audiobook playback…") : isPdf ? "Prepare the PDF text only when you want audiobook playback." : "This book has no readable text loaded yet.")} />
      </div>

      <div className="book-reader-grid">
          <section className="book-reading-pane" style={{ height: `${effectiveReaderHeight + 84}px` }}>
          <div className="book-pane-head"><div><span className="section-label">{readerStyle === "notebook" ? "Notebook preview" : "Book preview"}</span><p className="field-hint">{savedPosition > 0 ? "Resuming where you last stopped. " : "Read here without opening another tab. "}Select a passage whenever you want to study it.</p></div><div className="reader-zoom-controls" aria-label="Preview size controls"><button className="secondary-button" onClick={() => setZoom((value) => Math.max(60, value - 10))} title="Zoom out"><Minus size={13} /></button><strong>{zoom}%</strong><button className="secondary-button" onClick={() => setZoom((value) => Math.min(200, value + 10))} title="Zoom in"><Plus size={13} /></button><label className="reader-height-control">Height <input type="range" min="360" max="900" step="20" value={readerHeight} onChange={(event) => setReaderHeight(Number(event.target.value))} /> <strong>{readerHeight}px</strong></label></div><BookOpen size={18} /></div>
          {isLegacyPpt ? (
            <div className="book-preview-wrap" style={{ height: `${effectiveReaderHeight}px` }}><div className="empty">Legacy .ppt files are not supported in the browser. Save the presentation as .pptx and upload it again.</div></div>
          ) : isPptx ? (
            <div className="book-preview-wrap pptx-reader" style={{ height: `${effectiveReaderHeight}px` }}>
              {sourceUrl ? <PptxVisualReader sourceUrl={sourceUrl} title={material.title} height={effectiveReaderHeight} /> : <div className="empty">No presentation file is available.</div>}
              {pptxError && <div className="pptx-text-status">Text extraction unavailable for audiobook/analysis: {pptxError}</div>}
              {!pptxLoading && !pptxError && !pptxSlides.length && <div className="pptx-accessible-text" aria-live="polite">The visual presentation is loading. The extracted slide text remains available to audiobook and presentation analysis.</div>}
            </div>
          ) : isDocx ? (
            <div className="book-preview-wrap" style={{ height: `${effectiveReaderHeight}px` }}>
              {docxLoading ? <div className="empty">Converting the Word document for in-app reading…</div> : docxHtml ? <article ref={docxReaderRef} className="docx-reader" tabIndex={0} aria-label={`Reading ${material.title}`} onScroll={(event) => rememberReadingPosition(event.currentTarget.scrollTop)} onMouseUp={captureSelection} dangerouslySetInnerHTML={{ __html: docxHtml }} /> : <div className="empty">The Word document could not be rendered. Try downloading a copy instead.</div>}
              <p className="reader-hint">Word document converted for in-app reading. Select text to explain or save a highlight.</p>
            </div>
          ) : isText ? (
            <div className="book-preview-wrap" style={{ height: `${effectiveReaderHeight}px` }}>
              {textContent ? <pre className="plain-text-reader" onMouseUp={captureSelection}>{textContent}</pre> : <div className="empty">{error || "Loading the text book…"}</div>}
            </div>
          ) : frame ? (
            <div className="book-preview-wrap" style={{ height: `${effectiveReaderHeight}px` }}>
              {isPdf ? readerStyle === "notebook"
                ? <PdfNotebookReader sourceUrl={sourceUrl} title={material.title} initialScrollTop={savedPosition} onScrollPosition={rememberReadingPosition} onMouseUp={captureSelection} />
                : <PdfNotesReader sourceUrl={sourceUrl} previewUrl={previewFrame} title={material.title} height={effectiveReaderHeight - 44} initialScrollTop={savedPosition} onScrollPosition={rememberReadingPosition} onMouseUp={captureSelection} />
                : <iframe src={previewFrame} title={`Preview ${material.title}`} referrerPolicy="no-referrer" />}
              {readerStyle !== "notebook" && <p className="reader-hint">Read the PDF in its normal preview. If it is a scanned document and you need selectable text, use “Scan for selectable text” above; scanning can take time on large books.</p>}
            </div>
          ) : <div className="empty">This material has no valid preview link.</div>}
        </section>

        <aside className="book-ai-pane">
          <div className="book-ai-head"><div><span className="section-label">AI reading desk</span><h2>Understand it better.</h2></div><Sparkles size={18} /></div>
          <p className="field-hint">Paste a passage from the preview below, or use a saved highlight. The answer will be based on the text you provide.</p>
          <div className="book-actions">
            <button className="secondary-button" onClick={saveHighlight} disabled={!hasPassage}><Highlighter size={14} /> Save passage</button>
            {isPptx && <button className="primary-button" onClick={() => void analyzePresentation()} disabled={!presentationText || pptxLoading || busy}><Sparkles size={14} /> {busy ? "Analysing…" : "Analyse presentation"}</button>}
            {selectedText && <button className="book-clear" onClick={() => setSelectedText("")}>Clear selection</button>}
          </div>
          {selectedText && <blockquote className="book-selection">{selectedText}</blockquote>}
          <textarea className="book-paste" rows={5} value={customPrompt} onChange={(e) => setCustomPrompt(e.target.value)} placeholder="Paste a passage here, or type a custom instruction if you have already selected text…" />
          <div className="book-prompts">
            {prompts.map((prompt) => <button key={prompt.label} className={`book-prompt ${instruction === prompt.value ? "on" : ""}`} onClick={() => setInstruction(prompt.value)}>{prompt.label}</button>)}
          </div>
          <button className="primary-button book-explain" onClick={() => void explain()} disabled={busy || !hasPassage}><Send size={14} /> {busy ? "Thinking…" : "Explain this passage"}</button>
          <form className="book-chat" onSubmit={(event) => void sendChat(event)}><div className="section-label">Talk about this passage</div><div className="book-chat-history">{chat.length === 0 ? <p className="field-hint">Ask a follow-up after you paste or highlight a passage. The assistant explains first and only quizzes you when you ask.</p> : chat.map((line, index) => <div className={`book-chat-line ${line.role}`} key={`${line.role}-${index}`}><strong>{line.role === "student" ? "You" : "AI"}</strong><Markdown text={line.text} /></div>)}</div><div className="book-chat-entry"><input value={chatInput} onChange={(event) => setChatInput(event.target.value)} placeholder="Ask: What does this mean in simple words?" /><button className="primary-button" type="submit" disabled={busy || !chatInput.trim()}><Send size={13} /></button></div></form>
          {error && <div className="connection-error">{error}</div>}
          {result && <div className="book-result"><div className="sa-basis"><span className={`sa-badge ${result.grounded ? "grounded" : "open"}`}>{result.grounded ? "From your passage" : "General context"}</span></div><div className="book-result-actions"><button className="secondary-button" onClick={downloadResultMarkdown}>Download .md</button><button className="secondary-button" onClick={downloadResultPdf}>Download PDF</button><button className="secondary-button" onClick={downloadResultWord}>Download Word</button></div><Markdown text={result.answer} /><StorytellButton title="Book explanation" source={result.answer} />{result.warnings.length > 0 && <ul className="sa-warnings">{result.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}</div>}
          <div className="book-highlights"><div className="section-label">Saved highlights · {highlights.length}</div>{highlights.length === 0 ? <p className="field-hint">Your saved passages will stay with this book on this device.</p> : highlights.map((highlight) => <div className={`book-highlight ${activeHighlight === highlight.id ? "on" : ""}`} key={highlight.id}><button onClick={() => { setActiveHighlight(highlight.id); setSelectedText(highlight.text); }}><Check size={13} />{highlight.text}</button><button className="book-delete" onClick={() => persist(highlights.filter((item) => item.id !== highlight.id))} aria-label="Delete highlight">×</button></div>)}</div>
        </aside>
      </div>
    </div>
  );
}

type BookReviewProps = {
  title: string;
  html: string;
  textContent: string;
  sourceUrl: string;
  isPdf: boolean;
  onBack: () => void;
  onSelection: (text: string) => void;
};

function BookReviewMode({ title, html, textContent, sourceUrl, isPdf, onBack, onSelection }: BookReviewProps) {
  const [theme, setTheme] = useState<"light" | "sepia" | "dark">("light");
  const [font, setFont] = useState<"serif" | "sans">("serif");
  const [fontSize, setFontSize] = useState(18);
  const [hud, setHud] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selected, setSelected] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const articleRef = useRef<HTMLElement | null>(null);
  const reviewRef = useRef<HTMLDivElement | null>(null);
  const chapters = useMemo(() => {
    if (!html) return [];
    const parsed = new DOMParser().parseFromString(html, "text/html");
    return [...parsed.querySelectorAll("h1,h2,h3")].map((node, index) => ({ index, title: node.textContent?.trim() || `Chapter ${index + 1}` }));
  }, [html]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onBack(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack]);

  const updateProgress = () => {
    const element = articleRef.current;
    if (!element) return;
    const range = Math.max(1, element.scrollHeight - element.clientHeight);
    setProgress(Math.min(100, Math.round((element.scrollTop / range) * 100)));
  };

  const handleTap = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button,input,textarea,a")) return;
    const width = reviewRef.current?.clientWidth || window.innerWidth;
    const x = event.clientX;
    if (x > width * .35 && x < width * .65) setHud((value) => !value);
    else if (articleRef.current) articleRef.current.scrollBy({ top: (x <= width * .35 ? -1 : 1) * articleRef.current.clientHeight * .82, behavior: "smooth" });
  };

  const captureReviewSelection = () => {
    const text = window.getSelection()?.toString().trim() || "";
    if (text.length > 4) { setSelected(text); onSelection(text); }
  };

  const jumpToChapter = (index: number) => {
    const target = articleRef.current?.querySelectorAll("h1,h2,h3")[index];
    if (target instanceof HTMLElement) target.scrollIntoView({ behavior: "smooth", block: "start" });
    setTocOpen(false);
  };

  const copySelection = async () => { if (selected) await navigator.clipboard?.writeText(selected); };

  return <div ref={reviewRef} className={`book-review-mode book-review-${theme} book-review-font-${font}`} onClick={handleTap}>
    <button className="book-review-exit" onClick={onBack} aria-label="Exit Book Review mode"><ArrowLeft size={17} /></button>
    {hud && <header className="book-review-hud" onClick={(event) => event.stopPropagation()}><div className="book-review-hud-left"><button onClick={onBack} aria-label="Back to reader"><ArrowLeft size={16} /></button><button onClick={() => setTocOpen((value) => !value)} aria-label="Open table of contents"><List size={16} /></button></div><strong>{title}</strong><button onClick={() => setHud(false)} aria-label="Hide reading controls"><X size={16} /></button></header>}
    {tocOpen && <aside className="book-review-toc" onClick={(event) => event.stopPropagation()}><div className="book-review-toc-head"><div><span>CONTENTS</span><strong>{title}</strong></div><button onClick={() => setTocOpen(false)} aria-label="Close table of contents"><X size={15} /></button></div>{chapters.length ? chapters.map((chapter) => <button key={chapter.index} onClick={() => jumpToChapter(chapter.index)}>{chapter.title}</button>) : <p>No headings were found in this source.</p>}</aside>}
    {!hud && <div className="book-review-hint">Tap the middle for controls</div>}
    <main className="book-review-stage">
      {html ? <article ref={articleRef} className="book-review-content" style={{ fontSize }} onScroll={updateProgress} onMouseUp={captureReviewSelection} dangerouslySetInnerHTML={{ __html: html }} /> : textContent ? <pre className="book-review-content plain-text-reader" style={{ fontSize }} onScroll={updateProgress} onMouseUp={captureReviewSelection}>{textContent}</pre> : isPdf && sourceUrl ? <PdfNotebookReader sourceUrl={sourceUrl} title={title} onMouseUp={captureReviewSelection} /> : <div className="book-review-empty"><BookOpen size={26} /><h2>Book Review mode</h2><p>This immersive view is ready for text-readable sources. Use Classic or Notebook view for the standard PDF preview.</p>{sourceUrl && <a className="primary-button" href={sourceUrl} target="_blank" rel="noreferrer">Open source in browser</a>}</div>}
    </main>
    {selected && <div className="book-review-selection" onClick={(event) => event.stopPropagation()}><button onClick={() => onSelection(selected)}><Highlighter size={14} /> Highlight</button><button onClick={() => setNoteOpen((value) => !value)}><Type size={14} /> Add note</button><button onClick={() => void copySelection()}><Copy size={14} /> Copy</button>{noteOpen && <div className="book-review-note"><textarea value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} placeholder="Write a note about this passage…" /><button onClick={() => setNoteOpen(false)}>Save note</button></div>}</div>}
    {hud && <footer className="book-review-progress" onClick={(event) => event.stopPropagation()}><span>{progress}% read</span><input aria-label="Reading progress" type="range" min="0" max="100" value={progress} onChange={(event) => { const next = Number(event.target.value); setProgress(next); if (articleRef.current) articleRef.current.scrollTop = (articleRef.current.scrollHeight - articleRef.current.clientHeight) * next / 100; }} /><span>{chapters.length ? `${chapters.length} sections` : "Book Review"}</span><button onClick={() => setHud(false)} aria-label="Hide controls"><X size={14} /></button></footer>}
    {hud && <div className="book-review-type-panel" onClick={(event) => event.stopPropagation()}><button aria-label="Decrease text size" onClick={() => setFontSize((value) => Math.max(14, value - 1))}>A−</button><button aria-label="Increase text size" onClick={() => setFontSize((value) => Math.min(28, value + 1))}>A+</button><button className={font === "serif" ? "active" : ""} onClick={() => setFont("serif")}>Serif</button><button className={font === "sans" ? "active" : ""} onClick={() => setFont("sans")}>Sans</button><button className={theme === "light" ? "active" : ""} onClick={() => setTheme("light")}>Light</button><button className={theme === "sepia" ? "active" : ""} onClick={() => setTheme("sepia")}>Sepia</button><button className={theme === "dark" ? "active" : ""} onClick={() => setTheme("dark")}>Dark</button></div>}
  </div>;
}
