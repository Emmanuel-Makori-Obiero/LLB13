import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const BOT = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
const APP = Deno.env.get("LAWHUB_APP_URL") ?? "https://llb-13.vercel.app";
const db = URL && KEY ? createClient(URL, KEY) : null;
type User = { user_id: string; telegram_username: string | null };
type Group = { id: string; name: string; invite_code: string; leader_id: string; joined_at?: string };
type Question = { prompt: string; choices: string[]; correct_index: number; explanation: string; time_seconds: number };

const html = (s: string) => s.replace(/[&<>\"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[x] ?? x));
const safe = (e: unknown, fallback = "I could not complete that request. Please try again shortly.") => { const m = e instanceof Error ? e.message : String(e ?? ""); if (/permission|leader|admin/i.test(m)) return "You do not have permission to do that."; if (/invite|code/i.test(m)) return "That group code was not recognised. Check it and try again."; if (/already/i.test(m)) return "You are already in a group. Leave it before joining another one."; return /uuid|database|provider|api key|supabase|timeout/i.test(m) ? fallback : m.length < 180 ? m : fallback; };
async function tg(method: string, body: Record<string, unknown>) { const r = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error("Telegram delivery failed"); return r.json(); }
async function save(chat: number, user: string | null, direction: "inbound" | "outbound", message: string) { await db?.from("telegram_conversations").insert({ telegram_chat_id: chat, user_id: user, direction, message: message.slice(0, 12000) }); }
async function send(chat: number, user: string | null, text: string) { await tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true }); await save(chat, user, "outbound", text); }
async function linked(chat: number): Promise<User | null> { const { data } = await db!.from("telegram_links").select("user_id,telegram_username").eq("telegram_chat_id", chat).limit(1).maybeSingle(); if (data) await db!.from("telegram_links").update({ last_seen_at: new Date().toISOString() }).eq("telegram_chat_id", chat); return data as User | null; }
async function profile(userId: string) { const { data } = await db!.from("user_directory").select("display_name").eq("user_id", userId).limit(1).maybeSingle(); return data?.display_name || "LawHub member"; }
async function link(chat: number, code: string, name: string | null) { const { data } = await db!.from("telegram_link_codes").select("id,user_id").eq("code", code.toUpperCase()).is("used_at", null).gt("expires_at", new Date().toISOString()).limit(1).maybeSingle(); if (!data) return "That linking code is invalid or expired. Generate a new one in LawHub."; const { error } = await db!.from("telegram_links").upsert({ telegram_chat_id: chat, user_id: data.user_id, telegram_username: name }); if (error) return "I could not complete the link. Generate a new code and try again."; await db!.from("telegram_link_codes").update({ used_at: new Date().toISOString() }).eq("id", data.id); return "Your Telegram chat is now linked to LawHub."; }
async function group(userId: string): Promise<Group | null> { const { data: m } = await db!.from("study_group_members").select("group_id,joined_at").eq("user_id", userId).limit(1).maybeSingle(); if (!m) return null; const { data: g } = await db!.from("study_groups").select("id,name,invite_code,leader_id").eq("id", m.group_id).limit(1).maybeSingle(); return g ? { ...g, joined_at: m.joined_at } as Group : null; }

async function postAnnouncement(user: User, text: string) {
  const g = await group(user.user_id);
  if (!g) return "You are not currently in a LawHub study group.";
  const { data: admin } = await db!.from("admin_users").select("user_id").eq("user_id", user.user_id).limit(1).maybeSingle();
  if (g.leader_id !== user.user_id && !admin) return "Only the group leader or an approved LawHub administrator can post announcements.";
  const match = text.match(/(?:post|send|publish|make)\s+(?:an?\s+)?announcement(?:\s+to\s+(?:my|the)\s+group)?\s*[:\-]?\s*([\s\S]+)/i);
  const content = match?.[1]?.trim();
  if (!content) return "Tell me the announcement after the command, for example: post an announcement to my group: Moot practice is at 4pm.";
  const lines = content.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const title = (lines.length > 1 ? lines[0] : "Group announcement").slice(0, 180);
  const body = (lines.length > 1 ? lines.slice(1).join("\n") : lines[0]).slice(0, 8000);
  const author = await profile(user.user_id);
  const { data, error } = await db!.from("group_announcements").insert({ group_id: g.id, title, message: body, body, created_by: user.user_id, author_name: author, pinned: false }).select("id,title,created_at").limit(1).maybeSingle();
  if (error || !data) return safe(error, "I could not post that announcement.");
  return `<b>Announcement posted</b>\n\nGroup: ${html(g.name)}\nTitle: ${html(data.title)}\nPosted as: ${html(author)}\n\nIt is now visible on the LawHub website to the group members.`;
}

async function addTodo(user: User, text: string) {
  const match = text.match(/(?:add|create|make)\s+(?:a\s+)?(?:to[- ]?do|task|reminder)\s*[:\-]?\s*([\s\S]+)/i);
  const content = match?.[1]?.trim();
  if (!content) return "Tell me what to add, for example: add a to-do: Read the constitutional law chapter by Friday.";
  const dueMatch = content.match(/\s+(?:by|due|on)\s+(.+)$/i);
  const due = dueMatch?.[1]?.trim().slice(0, 120) || null;
  const title = (dueMatch ? content.slice(0, dueMatch.index).trim() : content).slice(0, 300);
  if (title.length < 2) return "Give the to-do a little more detail.";
  const { data, error } = await db!.from("todos").insert({ user_id: user.user_id, title, due, completed: false, source: "manual" }).select("id,title,due").limit(1).maybeSingle();
  if (error || !data) return safe(error, "I could not add that to your LawHub to-do list.");
  return `<b>To-do added</b>\n\n${html(data.title)}${data.due ? `\nDue: ${html(data.due)}` : ""}\n\nOpen <a href="${APP}/todos">My to-do</a> on LawHub to see it.`;
}

function parseQuestions(text: string): { title: string; topic: string | null; questions: Question[] } | null {
  const match = text.match(/(?:create|make|add)\s+(?:a\s+)?kahoot\s*[:\-]?\s*([\s\S]+)/i);
  if (!match) return null;
  const lines = match[1].split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const titleLine = lines.shift() ?? "LawHub Kahoot";
  const parts = titleLine.split(/\s+[|—–]\s+/).map((x) => x.trim()).filter(Boolean);
  const title = (parts[0] || "LawHub Kahoot").slice(0, 120);
  const topic = parts[1]?.slice(0, 180) || null;
  const questions: Question[] = [];
  for (const line of lines) {
    const q = line.match(/^(?:q\d*\s*[:.)-]?\s*)?(.+?)\s*\|\s*(.+?)\s*\|\s*(?:answer|correct)\s*[:=]\s*(.+?)(?:\s*\|\s*time\s*[:=]\s*(\d+))?$/i);
    if (!q) continue;
    const choices = q[2].split(/\s*;\s*|\s*\/\s*/).map((x) => x.trim()).filter(Boolean).slice(0, 4);
    if (choices.length !== 4) continue;
    const answer = q[3].trim();
    const numeric = Number(answer);
    const correct_index = Number.isInteger(numeric) && numeric >= 1 && numeric <= 4 ? numeric - 1 : choices.findIndex((choice) => choice.toLowerCase() === answer.toLowerCase());
    if (correct_index < 0) continue;
    questions.push({ prompt: q[1].trim().slice(0, 1000), choices, correct_index, explanation: "Review the answer in LawHub before starting the round.", time_seconds: Math.max(5, Math.min(120, Number(q[4] || 20))) });
  }
  return { title, topic, questions };
}
async function createKahoot(user: User, text: string) {
  const parsed = parseQuestions(text);
  if (!parsed) return null;
  if (parsed.questions.length < 1 || parsed.questions.length > 20) return "I need at least one and at most 20 questions. Use this format:\ncreate kahoot: Constitutional law | Kenya Constitution\nQ1: What is supreme? | Constitution; Act; Policy; By-law | answer: 1\nQ2: Which institution interprets it? | Courts; Parties; Media; County | answer: Courts";
  let code = "";
  for (let i = 0; i < 10; i += 1) { const candidate = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase(); const { data } = await db!.from("kahoot_rooms").select("id").eq("share_code", candidate).limit(1); if (!data?.length) { code = candidate; break; } }
  if (!code) return "I could not generate a free room code. Please try again.";
  const { data: room, error } = await db!.from("kahoot_rooms").insert({ host_id: user.user_id, title: parsed.title, topic: parsed.topic, share_code: code, status: "waiting", current_question: 0 }).select("id,share_code,title").limit(1).maybeSingle();
  if (error || !room) return safe(error, "I could not create the Kahoot room.");
  const rows = parsed.questions.map((question, position) => ({ room_id: room.id, position, ...question }));
  const { error: questionError } = await db!.from("kahoot_questions").insert(rows);
  if (questionError) { await db!.from("kahoot_rooms").delete().eq("id", room.id); return safe(questionError, "I could not save the Kahoot questions."); }
  return `<b>Kahoot created</b>\n\n${html(room.title)}\nQuestions: ${parsed.questions.length}\nJoin code: <code>${room.share_code}</code>\n<a href="${APP}/arena?kahoot=${room.share_code}">Open the room</a>\n\nReview the questions in LawHub, then press Start in the host room.`;
}

async function library(text: string) { const terms = [...new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((x) => x.length >= 3))].slice(0, 6); const found = new Map<string, any>(); for (const term of terms) { const pattern = `%${term}%`; const { data } = await db!.from("materials").select("id,title,author,type,topic,source,url").or(`title.ilike.${pattern},author.ilike.${pattern},topic.ilike.${pattern},type.ilike.${pattern},source.ilike.${pattern}`).limit(8); for (const x of data ?? []) found.set(String(x.id), x); } return [...found.values()].slice(0, 8); }
async function scheduledCases(text: string) { const today = new Date(); const iso = (date: Date) => date.toISOString().slice(0, 10); const upcoming = /upcoming|next\s+(?:week|14|two weeks)/i.test(text); const body = { query: text.replace(/\b(show|find|search|scheduled|upcoming|court|cases?|cause lists?)\b/gi, " ").replace(/\s+/g, " ").trim().slice(0, 179) || "Kenya court cause list", fromDate: iso(today), toDate: iso(upcoming ? new Date(today.getTime() + 14 * 86400000) : today) }; const response = await fetch(`${URL}/functions/v1/kenya-law-search`, { method: "POST", headers: { "content-type": "application/json", apikey: KEY, authorization: `Bearer ${KEY}` }, body: JSON.stringify(body) }); const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error("The official cause-list search is unavailable right now."); return { ...result, results: Array.isArray(result.results) ? result.results.slice(0, 8) : [] }; }
async function ai(user: User, question: string) { const r = await fetch(`${URL}/functions/v1/telegram-ai`, { method: "POST", headers: { "content-type": "application/json", "x-lawhub-internal-key": KEY, "x-lawhub-user-id": user.user_id }, body: JSON.stringify({ question }) }); const p = await r.json().catch(() => ({})); if (!r.ok || typeof p.answer !== "string") throw new Error("AI unavailable"); return p.answer as string; }
async function groups(user: User, text: string): Promise<string | null> { const g = await group(user.user_id); if (/\b(create|make|start)\b.{0,20}\bgroup\b/i.test(text)) { if (g) return "You are already in a group. Leave it before creating another one."; const { data: leader } = await db!.from("group_leaders").select("user_id").eq("user_id", user.user_id).limit(1).maybeSingle(); if (!leader) return "Only an approved group leader or administrator can create a group."; const name = text.replace(/\b(create|make|start|a|new|group|study)\b/gi, " ").replace(/\s+/g, " ").trim().slice(0, 80); if (!name) return "Tell me the name for the group."; const code = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase(); const { data: created, error } = await db!.from("study_groups").insert({ name, leader_id: user.user_id, invite_code: code }).select("id,name,invite_code").limit(1).maybeSingle(); if (error || !created) return safe(error); const author = await profile(user.user_id); await db!.from("study_group_members").insert({ group_id: created.id, user_id: user.user_id, display_name: author }); return `<b>Group created</b>\n\n${html(created.name)}\nInvite code: <code>${created.invite_code}</code>`; }
 if (/\b(join|enter)\b/i.test(text)) { if (g) return "You are already in a group. Leave it before joining another one."; const code = text.match(/\b[A-HJ-NP-Z2-9]{8}\b/i)?.[0]?.toUpperCase(); if (!code) return "Send the 8-character invite code, for example: join ABCD2345."; const { data: target } = await db!.from("study_groups").select("id,name").eq("invite_code", code).limit(1).maybeSingle(); if (!target) return "That group code was not recognised. Check it and try again."; const author = await profile(user.user_id); const { error } = await db!.from("study_group_members").insert({ group_id: target.id, user_id: user.user_id, display_name: author }); return error ? safe(error) : `You have joined <b>${html(target.name)}</b>.`; }
 if (/\b(leave|exit)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; if (g.leader_id === user.user_id) return "The group leader cannot leave the group."; const { error } = await db!.from("study_group_members").delete().eq("group_id", g.id).eq("user_id", user.user_id); return error ? safe(error) : `You have left <b>${html(g.name)}</b>.`; }
 if (/\b(members|who is in|people in)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; const { data } = await db!.from("study_group_members").select("display_name").eq("group_id", g.id).order("joined_at").limit(50); return `<b>${html(g.name)} members</b>\n\n${(data ?? []).map((x, i) => `${i + 1}. ${html(x.display_name)}`).join("\n") || "No members found."}`; }
 if (/\b(announcement|news|updates)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; const { data } = await db!.from("group_announcements").select("title,body,message,created_at,pinned,author_name").eq("group_id", g.id).order("created_at", { ascending: false }).limit(8); return data?.length ? `<b>Announcements</b>\n\n${data.map((x) => `${x.pinned ? "Pinned: " : ""}<b>${html(x.title)}</b>\n${html(x.body || x.message || "")}\n<small>By ${html(x.author_name || "Group leader")}</small>`).join("\n\n")}` : "There are no group announcements yet."; }
 if (/\b(shared|group)\b.{0,30}\b(materials?|resources?|recordings?)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; const { data } = await db!.from("group_material_shares").select("title,share_scope,unit_name,content_kind").eq("group_id", g.id).order("created_at", { ascending: false }).limit(10); return data?.length ? `<b>Shared materials</b>\n\n${data.map((x) => `• <b>${html(x.title)}</b> — ${html(x.content_kind || "resource")}`).join("\n")}` : "Your group has not shared any materials yet."; } return null; }

async function handle(update: any) { const chat = update.message?.chat?.id; const text = update.message?.text?.trim() ?? ""; if (!chat || !text) return; const user = await linked(chat); await save(chat, user?.user_id ?? null, "inbound", text); const command = text.split(/\s+/)[0].toLowerCase(); if (["/start", "/help"].includes(command)) return send(chat, user?.user_id ?? null, `<b>LawHub Legal Assistant</b>\n\nLink your account, then ask me to add a to-do, post a group announcement, create a Kahoot, search Library materials, find Kenyan case law, or show official scheduled court cases.\n\nKahoot format:\n<code>create kahoot: Title | Topic\nQ1: Question | A; B; C; D | answer: 1</code>`); if (command === "/link") return send(chat, user?.user_id ?? null, await link(chat, text.split(/\s+/)[1] ?? "", update.message?.from?.first_name ?? null)); if (!user) return send(chat, null, "Please link your LawHub account first in LawHub → Telegram assistant.");
 try {
   if (/\b(post|send|publish|make)\b.{0,25}\bannouncement\b/i.test(text)) return send(chat, user.user_id, await postAnnouncement(user, text));
   if (/\b(add|create|make)\b.{0,20}\b(to[- ]?do|task|reminder)\b/i.test(text)) return send(chat, user.user_id, await addTodo(user, text));
   if (/\b(create|make|add)\b.{0,15}\bkahoot\b/i.test(text)) return send(chat, user.user_id, await createKahoot(user, text) ?? "Tell me the Kahoot title and questions. Use /help for the format.");
   if (/\b(scheduled|upcoming|cause list|court schedule)\b/i.test(text)) { const result = await scheduledCases(text); const rows = result.results.map((x: any, i: number) => `${i + 1}. <b>${html(String(x.title ?? "Court schedule"))}</b>\n${html(String(x.court ?? "Kenyan court"))}${x.dateRange ? ` · ${html(String(x.dateRange))}` : ""}\n<a href="${html(String(x.url))}">Open official cause list</a>`); return send(chat, user.user_id, rows.length ? `<b>Official scheduled court cases</b>\n\n${rows.join("\n\n")}\n\n<a href="https://causelist.court.go.ke/causelist">Open Judiciary portal</a>` : "No matching public cause lists were returned. Try ‘upcoming court cases’ or a station name."); }
   const gr = await groups(user, text); if (gr) return send(chat, user.user_id, gr);
   if (/\b(which|what|show|tell).{0,30}\b(group|groups)\b|\bmy group\b/i.test(text)) { const g = await group(user.user_id); return send(chat, user.user_id, g ? `<b>${html(g.name)}</b>` : "You are not currently in a LawHub study group."); }
   if (/\b(case|cases|case law|judgment|authority)\b/i.test(text)) return send(chat, user.user_id, `<b>Kenyan case-law search</b>\n\n<a href="https://kenyalaw.org/search/?q=${encodeURIComponent(text)}">Open verified Kenya Law results</a>`);
   if (/\b(explain|analyse|analyze|legal|irac|what does)\b/i.test(text)) return send(chat, user.user_id, html(await ai(user, text)));
   const results = await library(text); if (!results.length) return send(chat, user.user_id, `I could not find a verified Library record for <i>${html(text)}</i>. Try a shorter topic.`); return send(chat, user.user_id, `<b>Verified LawHub results</b>\n\n${results.map((x, i) => `${i + 1}. <b>${html(x.title)}</b>\n${html([x.author, x.type, x.topic, x.source].filter(Boolean).join(" · "))}${x.url ? `\n<a href="${html(x.url)}">Open source</a>` : ""}`).join("\n\n")}`);
 } catch (e) { console.error(e); return send(chat, user.user_id, safe(e)); }
}

Deno.serve(async (request) => { if (request.method === "GET") return new Response(JSON.stringify({ ok: true, service: "lawhub-telegram" }), { headers: { "content-type": "application/json" } }); if (request.method !== "POST") return new Response("POST only", { status: 405 }); if (!db || !BOT) return new Response("Not configured", { status: 503 }); if (SECRET && request.headers.get("x-telegram-bot-api-secret-token") !== SECRET) return new Response("Forbidden", { status: 403 }); let update: any; try { update = await request.json(); } catch { return new Response("Bad request", { status: 400 }); } try { await handle(update); } catch (e) { console.error(e); if (update.message?.chat?.id) await send(update.message.chat.id, null, safe(e)); } return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json" } }); });
