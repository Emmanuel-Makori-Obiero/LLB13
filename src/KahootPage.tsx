import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock3, Copy, Eye, Flag, Gavel, Hash, Play, Plus, Radio, SkipForward, Sparkles, Trash2, Trophy, Users, Volume2, X } from "lucide-react";
import { supabase } from "./data/repository";
import { askAI, listMyMaterials } from "./lib/ai";
import { draftHasContent, kahootDraftStorageKey, parseKahootDraft, serializeKahootDraft } from "./lib/kahootDraft";
import { AnimalAvatar, AvatarPicker, avatarLabel, stableAvatarId, type AnimalAvatarId } from "./cartoon-illustrations";
import "./kahoot.css";

type KahootQuestion = { id: string; position: number; prompt: string; choices: string[]; time_seconds: number; explanation?: string | null; correct_index?: number };
type KahootRoom = { id: string; title: string; topic: string | null; share_code: string; status: "waiting" | "active" | "finished"; current_question: number; question_started_at: string | null; created_at: string; host_id: string };
type KahootPlayer = { id: string; user_id: string; nickname: string; score: number; joined_at: string };
type KahootAnswer = { player_id: string; question_id: string; selected_index: number; is_correct: boolean; points: number };
type DraftQuestion = { prompt: string; choices: string[]; correct_index: number; explanation: string; time_seconds: number };

const emptyQuestion = (): DraftQuestion => ({ prompt: "", choices: ["", "", "", ""], correct_index: 0, explanation: "", time_seconds: 20 });
const db = () => { if (!supabase) throw new Error("Supabase is not configured."); return supabase; };
const errorText = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;
const questionColumns = "id,position,prompt,choices,time_seconds,explanation,correct_index";

async function loadRoom(roomId: string) {
  const client = db();
  const [{ data: room, error: roomError }, { data: questions, error: questionError }, { data: players, error: playerError }, { data: answers, error: answerError }] = await Promise.all([
    client.from("kahoot_rooms").select("id,title,topic,share_code,status,current_question,question_started_at,created_at,host_id").eq("id", roomId).single(),
    client.from("kahoot_questions").select(questionColumns).eq("room_id", roomId).order("position").limit(25),
    client.from("kahoot_players").select("id,user_id,nickname,score,joined_at").eq("room_id", roomId).order("score", { ascending: false }).order("joined_at").limit(100),
    client.from("kahoot_answers").select("player_id,question_id,selected_index,is_correct,points").eq("room_id", roomId).limit(2000),
  ]);
  const error = roomError || questionError || playerError || answerError;
  if (error || !room) throw new Error(error?.message || "Could not load the Kahoot room.");
  return { room: room as KahootRoom, questions: (questions ?? []) as KahootQuestion[], players: (players ?? []) as KahootPlayer[], answers: (answers ?? []) as KahootAnswer[] };
}

export default function KahootPage({ userId, displayName = "Player", selectedMaterialId = "", selectedMaterialTitle = "" }: { userId: string | null; displayName?: string; selectedMaterialId?: string; selectedMaterialTitle?: string }) {
  const initialCode = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("kahoot")?.toUpperCase() ?? "" : "";
  const [mode, setMode] = useState<"landing" | "host" | "join" | "room">(initialCode ? "join" : "landing");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [useSource, setUseSource] = useState(Boolean(selectedMaterialId));
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [room, setRoom] = useState<KahootRoom | null>(null);
  const [liveQuestions, setLiveQuestions] = useState<KahootQuestion[]>([]);
  const [players, setPlayers] = useState<KahootPlayer[]>([]);
  const [answers, setAnswers] = useState<KahootAnswer[]>([]);
  const [code, setCode] = useState(initialCode);
  const [nickname, setNickname] = useState(displayName);
  const [avatarId, setAvatarId] = useState<AnimalAvatarId>(() => {
    if (typeof window === "undefined") return stableAvatarId(displayName);
    return (window.localStorage.getItem(`lawhub-kahoot-avatar:${userId || "guest"}`) as AnimalAvatarId | null) || stableAvatarId(userId || displayName);
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [effectiveUserId, setEffectiveUserId] = useState(userId);
  const hydratedDraftKey = useRef<string | null>(null);
  useEffect(() => setEffectiveUserId(userId), [userId]);
  useEffect(() => setUseSource(Boolean(selectedMaterialId)), [selectedMaterialId]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `lawhub-kahoot-avatar:${effectiveUserId || "guest"}`;
    const saved = window.localStorage.getItem(key) as AnimalAvatarId | null;
    if (saved) setAvatarId(saved);
  }, [effectiveUserId]);
  useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem(`lawhub-kahoot-avatar:${effectiveUserId || "guest"}`, avatarId);
  }, [avatarId, effectiveUserId]);
  const draftKey = kahootDraftStorageKey(effectiveUserId);
  useEffect(() => {
    if (typeof window === "undefined" || hydratedDraftKey.current === draftKey || roomId) return;
    hydratedDraftKey.current = draftKey;
    const restored = parseKahootDraft(window.localStorage.getItem(draftKey));
    if (restored) {
      setTitle(restored.title);
      setTopic(restored.topic);
      setQuestions(restored.questions);
      setNotice("Your unfinished Kahoot draft was restored.");
    }
  }, [draftKey, roomId]);
  useEffect(() => {
    if (typeof window === "undefined" || hydratedDraftKey.current !== draftKey || mode !== "host") return;
    const draft = { version: 2 as const, title, topic, questions, updatedAt: new Date().toISOString() };
    if (draftHasContent(draft)) window.localStorage.setItem(draftKey, serializeKahootDraft(draft));
  }, [draftKey, mode, questions, title, topic]);
  useEffect(() => {
    if (!effectiveUserId || roomId || typeof window === "undefined") return;
    try {
      const saved = JSON.parse(window.localStorage.getItem(`lawhub-kahoot-host:${effectiveUserId}`) || "null") as { id?: string; shareCode?: string } | null;
      if (saved?.id && (!initialCode || saved.shareCode === initialCode)) { setRoomId(saved.id); setMode("room"); }
    } catch { /* Ignore an invalid stale recovery entry. */ }
  }, [effectiveUserId, initialCode, roomId]);

  const refresh = useCallback(async (id = roomId) => { if (!id) return; try { const next = await loadRoom(id); setRoom(next.room); setLiveQuestions(next.questions); setPlayers(next.players); setAnswers(next.answers); } catch (error) { setNotice(errorText(error, "Could not refresh this room.")); } }, [roomId]);
  useEffect(() => { if (!roomId) return; void refresh(roomId); const timer = window.setInterval(() => void refresh(roomId), 5000); const channel = supabase?.channel(`kahoot-${roomId}`).on("postgres_changes", { event: "*", schema: "public", table: "kahoot_rooms", filter: `id=eq.${roomId}` }, () => void refresh(roomId)).on("postgres_changes", { event: "*", schema: "public", table: "kahoot_players", filter: `room_id=eq.${roomId}` }, () => void refresh(roomId)).on("postgres_changes", { event: "*", schema: "public", table: "kahoot_answers", filter: `room_id=eq.${roomId}` }, () => void refresh(roomId)); if (channel) void channel.subscribe(); return () => { window.clearInterval(timer); if (channel) void db().removeChannel(channel); }; }, [roomId, refresh]);
  useEffect(() => { if (!room || room.status !== "active" || !room.question_started_at) { setRemaining(0); return; } const update = () => { const question = liveQuestions[room.current_question]; setRemaining(Math.max(0, (question?.time_seconds ?? 20) - Math.floor((Date.now() - Date.parse(room.question_started_at!)) / 1000))); }; update(); const timer = window.setInterval(update, 250); return () => window.clearInterval(timer); }, [room, liveQuestions]);
  useEffect(() => { setSelected(null); }, [room?.current_question]);

  const current = room ? liveQuestions[room.current_question] : null;
  const isHost = Boolean(room && effectiveUserId && room.host_id === effectiveUserId);
  useEffect(() => {
    if (!room || !isHost || !effectiveUserId || typeof window === "undefined") return;
    window.localStorage.setItem(`lawhub-kahoot-host:${effectiveUserId}`, JSON.stringify({ id: room.id, shareCode: room.share_code }));
    const nextUrl = `/arena?kahoot=${room.share_code}`;
    if (window.location.pathname + window.location.search !== nextUrl) window.history.replaceState({}, "", nextUrl);
  }, [effectiveUserId, isHost, room]);

  const me = players.find((player) => player.user_id === effectiveUserId);
  const myAnswer = me && current ? answers.find((answer) => answer.player_id === me.id && answer.question_id === current.id) : undefined;
  const shareUrl = room ? `${window.location.origin}/arena?kahoot=${room.share_code}` : "";
  const invoke = async (name: string, args: Record<string, unknown>) => { const { data, error } = await db().rpc(name, args); if (error) throw new Error(error.message); return data as { id?: string; room_id?: string; share_code?: string }; };
  const create = async () => { if (!userId || !title.trim() || questions.length < 1 || questions.length > 25 || questions.some((question) => !question.prompt.trim() || question.choices.some((choice) => !choice.trim()))) { setNotice("Sign in and complete 1–25 questions with four choices each."); return; } setBusy(true); setNotice(""); try { const result = await invoke("create_kahoot_room", { p_title: title.trim(), p_topic: topic.trim() || null, p_questions: questions }); const id = result.id ?? result.room_id; if (!id) throw new Error("The room was created without an id."); setRoomId(id); setMode("room"); if (typeof window !== "undefined") window.localStorage.removeItem(draftKey); await refresh(id); } catch (error) { setNotice(errorText(error, "Could not create the room.")); } finally { setBusy(false); } };
  const ensureParticipant = async () => {
    if (effectiveUserId) return effectiveUserId;
    const client = db();
    const existing = await client.auth.getSession();
    if (existing.data.session?.user?.id) { setEffectiveUserId(existing.data.session.user.id); return existing.data.session.user.id; }
    const created = await client.auth.signInAnonymously();
    if (created.error || !created.data.user) throw new Error(created.error?.message || "Guest joining is unavailable right now.");
    setEffectiveUserId(created.data.user.id);
    return created.data.user.id;
  };
  const join = async () => { if (!code.trim() || !nickname.trim()) { setNotice("Enter a room code and choose a nickname."); return; } setBusy(true); try { await ensureParticipant(); const result = await invoke("join_kahoot_room", { p_share_code: code.trim().toUpperCase(), p_nickname: nickname.trim() }); const id = result.id ?? result.room_id; if (!id) throw new Error("The room could not be joined."); setRoomId(id); setMode("room"); } catch (error) { setNotice(errorText(error, "Could not join the room.")); } finally { setBusy(false); } };
  const hostAction = async (name: string) => { if (!roomId) return; setBusy(true); try { await invoke(name, { p_room_id: roomId }); await refresh(roomId); } catch (error) { setNotice(errorText(error, "That room action could not be completed.")); } finally { setBusy(false); } };
  const deleteRoom = async () => {
    if (!roomId || !isHost) return;
    setBusy(true);
    try {
      await invoke("delete_kahoot_room", { p_room_id: roomId });
      if (effectiveUserId) window.localStorage.removeItem(`lawhub-kahoot-host:${effectiveUserId}`);
      setRoomId(null); setRoom(null); setLiveQuestions([]); setPlayers([]); setAnswers([]); setMode("landing");
      window.history.replaceState({}, "", "/arena");
      setNotice("The Kahoot room was deleted.");
    } catch (error) { setNotice(errorText(error, "The room could not be deleted.")); }
    finally { setBusy(false); }
  };
  const answer = async (index: number) => { if (!roomId || !current || !me || myAnswer || remaining <= 0) return; setSelected(index); setBusy(true); try { await invoke("submit_kahoot_answer", { p_room_id: roomId, p_question_id: current.id, p_selected_index: index }); await refresh(roomId); } catch (error) { const message = errorText(error, "Your answer could not be recorded."); setNotice(message === "This answer is not open" ? "This question is no longer accepting answers. Wait for the host to open the current question." : message); } finally { setBusy(false); } };
  const updateQuestion = (index: number, patch: Partial<DraftQuestion>) => setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  const generateWithAI = async () => {
    setAiBusy(true); setNotice("");
    try {
      let docIds: string[] | undefined;
      let grounding = "No readable Library material was selected, so create general Kenyan-law practice questions without invented citations or quotations.";
      if (useSource && selectedMaterialId) {
        try {
          const documents = await listMyMaterials();
          const document = documents.find((item) => item.scope === "library" && String(item.material_id || "") === selectedMaterialId);
          if (document) { docIds = [document.id]; grounding = `Use only the readable selected Library material: ${selectedMaterialTitle || document.title}. Do not add claims, authorities, quotations or book content that is not supported by it.`; }
          else grounding = "The selected Library material has no readable indexed document, so create general Kenyan-law practice questions and do not pretend to have read it.";
        } catch {
          grounding = "The selected Library material could not be verified as readable, so create general Kenyan-law practice questions and do not pretend to have read it.";
        }
      }
      const result = await askAI({
        feature: "kahoot",
        mode: docIds?.length ? "library" : "general",
        docIds,
        messages: [{ role: "user", content: `Create exactly ${questionCount} multiple-choice questions for a Kenyan law study competition. Topic: ${topic.trim() || title.trim() || "general legal practice"}. ${grounding} Keep every question legally careful and suitable for revision, not legal advice. Each item must have exactly four distinct answer choices, one correct answer, a short explanation, and time_seconds of 20. Return JSON only in this shape: {"title":"","questions":[{"question":"","options":["","","",""],"answerIndex":0,"explanation":""}]}. Do not use markdown fences.` }],
      });
      const raw = result.data ?? result.answer;
      const parsed = typeof raw === "string" ? JSON.parse(raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim()) : raw;
      const source = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === "object" && Array.isArray((parsed as { questions?: unknown }).questions) ? (parsed as { questions: unknown[] }).questions : []);
      const generated = source.slice(0, 25).map((item) => {
        const value = item as { question?: unknown; prompt?: unknown; options?: unknown; choices?: unknown; answerIndex?: unknown; correct_index?: unknown; explanation?: unknown };
        const choices = Array.isArray(value.options) ? value.options.slice(0, 4).map(String) : (Array.isArray(value.choices) ? value.choices.slice(0, 4).map(String) : []);
        const answer = value.answerIndex ?? value.correct_index;
        return { prompt: String(value.question ?? value.prompt ?? "").trim(), choices, correct_index: Math.min(3, Math.max(0, Number(answer) || 0)), explanation: String(value.explanation ?? ""), time_seconds: 20 } satisfies DraftQuestion;
      }).filter((item) => item.prompt && item.choices.length === 4 && new Set(item.choices.map((choice) => choice.trim().toLowerCase())).size === 4 && item.choices.every(Boolean));
      if (generated.length !== questionCount) throw new Error(`The AI returned ${generated.length} complete questions instead of ${questionCount}. Please try again.`);
      const generatedTitle = parsed && typeof parsed === "object" && typeof (parsed as { title?: unknown }).title === "string" ? (parsed as { title: string }).title.trim() : "";
      const finalTitle = generatedTitle || title.trim() || `General legal practice · ${questionCount} questions`;
      setTitle(finalTitle);
      setQuestions(generated);
      setNotice(`${generated.length} AI questions added${docIds ? " from the selected Library material" : " as general practice"}. Review and edit every question before opening the room.`);
    } catch (error) { setNotice(errorText(error, "AI question generation could not complete. You can still write the questions manually.")); }
    finally { setAiBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(shareUrl); setNotice("Shareable room link copied."); } catch { setNotice(shareUrl); } };
  const readPreview = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) { setNotice("Read aloud is not supported by this browser."); return; }
    window.speechSynthesis.cancel();
    const text = [title || "Kahoot question set", topic, ...questions.map((question, index) => `Question ${index + 1}. ${question.prompt}. Choices: ${question.choices.join(", ")}.`)].filter(Boolean).join(". ");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
    setNotice("Reading the question set aloud.");
  };
  useEffect(() => () => { if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel(); }, []);

  return <section className="kahoot-page">
    {mode !== "room" && <div className="kahoot-hero"><div><div className="game-kicker"><Gavel size={14} /> Legal competition room</div><h2>Casebook Kahoot</h2><p>Run a timed law revision round with a clear record of each answer. The server clock decides when an answer closes.</p></div><Radio size={32} /></div>}
    {mode === "landing" && <div className="kahoot-choice-grid"><button className="kahoot-choice" onClick={() => setMode("host")}><Play size={20} /><strong>Host a round</strong><span>Write your own casebook questions and invite a room.</span></button><button className="kahoot-choice" onClick={() => setMode("join")}><Hash size={20} /><strong>Join by code</strong><span>Enter a room code and compete under a nickname.</span></button></div>}
    {mode === "host" && <div className="kahoot-form card card-pad"><div className="kahoot-form-top"><div><div className="section-label">Host a legal round</div><h3>Set the record before the room opens</h3></div><button className="secondary-button" onClick={() => setMode("landing")}><X size={14} /> Back</button></div><div className="kahoot-meta-grid"><label>Round title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Constitutional law: quick fire" /></label><label>Topic<input value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="Judicial review" /></label><label>AI question count<select value={questionCount} onChange={(event) => setQuestionCount(Math.min(25, Math.max(1, Number(event.target.value))))}>{[5, 10, 15, 20, 25].map((count) => <option key={count} value={count}>{count} questions</option>)}</select></label><label className="kahoot-source-toggle"><span>Question source</span><span><input type="checkbox" checked={useSource} onChange={(event) => setUseSource(event.target.checked)} disabled={!selectedMaterialId} /> Use selected Library material</span><small>{selectedMaterialId ? (selectedMaterialTitle || "Selected Library material") : "No Library material selected; general practice will be used."}</small></label></div><div className="kahoot-question-list">{questions.map((question, index) => <article className="kahoot-editor" key={index}><div className="kahoot-editor-heading"><strong>Question {index + 1}</strong>{questions.length > 1 && <button className="icon-button" onClick={() => setQuestions((items) => items.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove question ${index + 1}`}><X size={15} /></button>}</div><label>Prompt<textarea value={question.prompt} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} placeholder="Which principle best explains..." /></label><div className="kahoot-choice-editor">{question.choices.map((choice, choiceIndex) => <label key={choiceIndex}><span>Choice {choiceIndex + 1}</span><input value={choice} onChange={(event) => updateQuestion(index, { choices: question.choices.map((item, itemIndex) => itemIndex === choiceIndex ? event.target.value : item) })} /></label>)}</div><div className="kahoot-editor-bottom"><label>Correct answer<select value={question.correct_index} onChange={(event) => updateQuestion(index, { correct_index: Number(event.target.value) })}>{question.choices.map((_, choiceIndex) => <option key={choiceIndex} value={choiceIndex}>Choice {choiceIndex + 1}</option>)}</select></label><label>Seconds<select value={question.time_seconds} onChange={(event) => updateQuestion(index, { time_seconds: Number(event.target.value) })}>{[10, 15, 20, 30, 45, 60].map((seconds) => <option key={seconds} value={seconds}>{seconds}s</option>)}</select></label><label className="kahoot-explanation">Explanation<input value={question.explanation} onChange={(event) => updateQuestion(index, { explanation: event.target.value })} placeholder="Why this is the best answer" /></label></div></article>)}</div><div className="kahoot-editor-tools"><button className="secondary-button" onClick={() => void generateWithAI()} disabled={aiBusy || busy}><Sparkles size={14} /> {aiBusy ? "Generating questions…" : "Generate with AI"}</button><button className="secondary-button" onClick={() => setQuestions((items) => [...items, emptyQuestion()])} disabled={questions.length >= 25 || aiBusy}><Plus size={14} /> Add question</button><button className="secondary-button" onClick={() => setShowPreview((value) => !value)}><Eye size={14} /> {showPreview ? "Hide preview" : "Preview questions"}</button><button className="secondary-button" onClick={readPreview} disabled={!questions.some((question) => question.prompt.trim())}><Volume2 size={14} /> Read aloud</button><button className="secondary-button" onClick={() => { if (typeof window !== "undefined") window.localStorage.removeItem(draftKey); setTitle(""); setTopic(""); setQuestions([emptyQuestion()]); setShowPreview(false); setNotice("Unfinished draft cleared."); }}>Clear draft</button><span className="field-hint">Changes autosave on this device while you edit. AI drafts are not published automatically.</span></div>{showPreview && <div className="kahoot-preview" aria-label="Kahoot question preview"><div className="kahoot-preview-heading"><strong>{title || "Untitled Kahoot"}</strong><span>{topic || "No topic"} · {questions.length} question{questions.length === 1 ? "" : "s"}</span></div>{questions.map((question, index) => <article key={index}><div className="section-label">Question {index + 1}</div><h4>{question.prompt || "Question prompt not entered yet"}</h4><ol>{question.choices.map((choice, choiceIndex) => <li key={choiceIndex} className={choiceIndex === question.correct_index ? "is-correct" : ""}>{choice || "Empty choice"}{choiceIndex === question.correct_index && <small> Correct answer</small>}</li>)}</ol>{question.explanation && <p>{question.explanation}</p>}</article>)}</div>}<div className="kahoot-actions"><button className="primary-button" onClick={() => void create()} disabled={busy || !userId}>{busy ? "Creating room…" : "Open room"}</button>{!userId && <span className="field-hint">Sign in to host a room.</span>}</div></div>}
    {mode === "join" && <div className="kahoot-join card card-pad"><div className="section-label">Enter the room</div><h3>Take your seat</h3><label>Room code<input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="ABC123" maxLength={8} /></label><label>Nickname<input value={nickname} onChange={(event) => setNickname(event.target.value)} placeholder="Your name for the leaderboard" maxLength={40} /></label><div className="kahoot-avatar-choice"><strong>Choose your animal avatar</strong><span className="field-hint">{avatarLabel(avatarId)} is saved on this device for your next round.</span><AvatarPicker value={avatarId} onChange={setAvatarId} /></div><div className="kahoot-actions"><button className="primary-button" onClick={() => void join()} disabled={busy}><Users size={15} /> {busy ? "Joining…" : "Join room"}</button><button className="secondary-button" onClick={() => setMode("landing")}>Back</button></div><span className="field-hint">You can join as a guest with a nickname; no LawHub account is required.</span></div>}
    {mode === "room" && !room && <div className="kahoot-room-shell waiting"><div className="kahoot-loading"><Clock3 size={18} /><strong>Opening your competition room…</strong><span>{notice || "Loading the question set and room code."}</span></div></div>}
    {mode === "room" && room && <div className={`kahoot-room-shell ${room.status}`}><header className="kahoot-room-header"><div><div className="game-kicker"><Gavel size={14} /> CASEBOOK KAHOOT · {room.status.toUpperCase()}</div><h2>{room.title}</h2><p>{room.topic || "Legal revision round"} · Room <strong>{room.share_code}</strong></p></div><div className="kahoot-room-actions">{isHost && room.status === "waiting" && <button className="primary-button" onClick={() => void hostAction("start_kahoot_room")} disabled={busy}><Play size={14} /> Start</button>}{isHost && room.status === "active" && <><button className="secondary-button" onClick={() => void hostAction("advance_kahoot_room")} disabled={busy}><SkipForward size={14} /> Next</button><button className="secondary-button" onClick={() => void hostAction("finish_kahoot_room")} disabled={busy}><Flag size={14} /> End</button></>}{isHost && <button className="secondary-button kahoot-danger-button" onClick={() => void deleteRoom()} disabled={busy}><Trash2 size={14} /> Delete room</button>}{room.status === "waiting" && <button className="secondary-button" onClick={() => void copy()}><Copy size={14} /> Copy invite</button>}</div></header>{room.status === "waiting" && <div className="kahoot-lobby"><div className="kahoot-invite"><span>Shareable URL</span><code>{shareUrl}</code><button className="secondary-button" onClick={() => void copy()}><Copy size={14} /> Copy URL</button></div><h3><Users size={17} /> {players.length} player{players.length === 1 ? "" : "s"} ready</h3><div className="kahoot-player-list">{players.map((player) => <span className="kahoot-player-chip" key={player.id}><AnimalAvatar id={player.user_id === effectiveUserId ? avatarId : stableAvatarId(player.user_id)} size={28} />{player.nickname}</span>)}</div><p className="field-hint">Preview the question set before starting. The host controls the round.</p></div>}{room.status === "active" && current && <div className="kahoot-live"><div className="kahoot-live-top"><span>QUESTION {room.current_question + 1} OF {liveQuestions.length}</span><strong className={remaining <= 5 ? "urgent" : ""}><Clock3 size={16} /> {remaining}s</strong></div><div className="kahoot-prompt"><h3>{current.prompt}</h3>{me ? <div className="kahoot-answer-grid">{current.choices.map((choice, index) => <button key={index} className={`kahoot-answer ${selected === index || myAnswer?.selected_index === index ? "selected" : ""} ${myAnswer && current.correct_index === index ? "correct" : ""}`} onClick={() => void answer(index)} disabled={Boolean(myAnswer) || remaining <= 0 || busy}><span>{String.fromCharCode(65 + index)}</span>{choice}</button>)}</div> : <div className="kahoot-feedback"><Users size={16} /> This account is not joined as a player. To answer as a player, join the room on another device before the round starts.</div>}{myAnswer && <div className="kahoot-feedback"><Check size={16} /> Answer locked. {myAnswer.is_correct ? `+${myAnswer.points} points.` : "The host will reveal the explanation after this question."}</div>}{remaining === 0 && !myAnswer && <div className="kahoot-feedback"><Clock3 size={16} /> Time is up. Your answer is locked.</div>}</div><div className="kahoot-score-rail"><div className="kahoot-my-avatar"><AnimalAvatar id={avatarId} size={38} mood={myAnswer?.is_correct ? "happy" : "idle"} /><strong>{me?.score ?? 0}</strong><span>Your score</span></div><div><strong>{players.length}</strong><span>Players</span></div><div><strong>{answers.filter((answer) => answer.question_id === current.id).length}</strong><span>Answers in</span></div></div></div>}{room.status === "finished" && <div className="kahoot-results"><div className="kahoot-results-title"><Trophy size={25} /><div><div className="section-label">Final standings</div><h3>The record is closed</h3></div></div>{players.map((player, index) => <div className="kahoot-leader-row" key={player.id}><b>#{index + 1}</b><AnimalAvatar id={player.user_id === effectiveUserId ? avatarId : stableAvatarId(player.user_id)} size={38} mood={index === 0 ? "leader" : "idle"} /><span>{player.nickname}</span><strong>{player.score}</strong></div>)}{players.length === 0 && <p className="field-hint">No players recorded.</p>}</div>}{notice && <div className="connection-error game-notice">{notice}</div>}</div>}
  </section>;
}
