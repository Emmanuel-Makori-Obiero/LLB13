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

const TELEGRAM_BOT_URL = "https://t.me/lawhub_ke_bot";
const USER_HELP = `<b>LawHub Telegram assistant</b>

<b>Legal What-If (no account link needed)</b>
• Ask <code>/whatif</code> followed by your question for plain-language steps and source links.
• Tell me your town if you want me to look for an official office and a map link.

<b>News (no account link needed)</b>
• Ask <code>/news economics</code>, <code>/news technology</code>, or any topic for recent stories with source links and article images.
• Send a news article link or use <code>/extractnews URL</code> to extract its text and images.

<b>Study and research (link your account first)</b>
• Ask study questions and follow up with the AI tutor.
• Search the shared Library, Kenyan cases, and published court schedules.
• Check upcoming Law Club events or create a Kahoot quiz.
• Open Guided Study, Dictionary, Daily Quiz, Legal Arena, Reels, and Transcription.

<b>Personal LawHub tools (link your account first)</b>
• Add, list, and complete to-dos; view or add timetable items; check assignments.
• View or send direct messages.
• Join or manage your study group, check its materials and announcements, and check in to a session.

<b>Privacy</b>
• <code>/unlink</code> disconnects this private chat from LawHub.
• <code>/deletehistory</code> erases saved bot messages for this chat.
• Avoid names, ID numbers, or private documents. External AI and source-search services process questions to prepare answers.

Ask a Kenyan legal question here, or <a href="${TELEGRAM_BOT_URL}">open @lawhub_ke_bot</a>.`;

type NewsStory = { title: string; url: string; date: string | null; text: string; images: Array<{ url: string; description: string }> };

function newsRequest(text: string): { kind: "search" | "extract"; value: string } | null {
  const trimmed = text.trim();
  const command = trimmed.match(/^\/(news|extractnews)(?:@\w+)?(?:\s+([\s\S]*))?$/i);
  if (command) {
    const value = (command[2] ?? "").trim();
    const isUrl = /^https?:\/\//i.test(value);
    return { kind: command[1].toLowerCase() === "extractnews" || isUrl ? "extract" : "search", value };
  }
  if (/^https?:\/\/\S+$/i.test(trimmed)) return { kind: "extract", value: trimmed };
  if (/\b(?:my|our)\s+group\s+(?:news|announcements?|updates?)\b/i.test(trimmed)) return null;
  const natural = trimmed.match(/^(?:(?:show|find|get|fetch|give me)\s+)?(?:the\s+)?(?:latest|recent|current|today'?s?)?\s*(?:news|headlines|current events)(?:\s+(?:about|on|for|in|from)\s+(.+))?$/i);
  if (natural) return { kind: "search", value: (natural[1] ?? "").trim() };
  const extract = trimmed.match(/^(?:extract|summari[sz]e|read)\s+(?:this\s+|the\s+)?(?:news\s+)?(?:article\s+)?(https?:\/\/\S+)$/i);
  if (extract) return { kind: "extract", value: extract[1] };
  return null;
}

function publicArticleUrl(value: unknown): string | null {
  try {
    const parsed = new URL(String(value ?? ""));
    const host = parsed.hostname.toLowerCase();
    if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password || !host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) return null;
    parsed.hash = "";
    return parsed.toString();
  } catch { return null; }
}

function articleImages(value: unknown): NewsStory["images"] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((image: any) => {
    const url = publicArticleUrl(image?.url ?? image);
    if (!url || !url.startsWith("https://")) return [];
    return [{ url, description: String(image?.description ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 220) }];
  }).slice(0, 2);
}

async function tavilyRequest(endpoint: "search" | "extract", body: Record<string, unknown>) {
  const key = Deno.env.get("TAVILY_API_KEY")?.trim();
  if (!key) throw new Error("News search is not configured yet. Please ask the LawHub administrator to add the TAVILY_API_KEY Supabase secret.");
  const response = await fetch(`https://api.tavily.com/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`News extraction service returned ${response.status}`);
  return response.json();
}

async function searchNews(topic: string): Promise<NewsStory[]> {
  const query = topic ? `Latest news about ${topic}` : "Latest top news headlines";
  const payload = await tavilyRequest("search", { query, topic: "news", search_depth: "basic", time_range: "week", max_results: 3, include_answer: false, include_raw_content: true, include_images: true, include_image_descriptions: true });
  const results = Array.isArray(payload?.results) ? payload.results : [];
  return results.flatMap((item: any) => {
    const url = publicArticleUrl(item?.url);
    const text = String(item?.raw_content || item?.content || "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").trim().slice(0, 1150);
    if (!url || !text) return [];
    return [{ title: String(item?.title || "News story").slice(0, 220), url, date: item?.published_date ? String(item.published_date).slice(0, 80) : null, text, images: articleImages(item?.images) }];
  }).slice(0, 3);
}

async function extractNews(urlValue: string): Promise<NewsStory[]> {
  const url = publicArticleUrl(urlValue);
  if (!url) throw new Error("Please send a public news article link that begins with http:// or https://.");
  const payload = await tavilyRequest("extract", { urls: [url], extract_depth: "basic", include_images: true, include_published_date: true, format: "text", timeout: 20 });
  const item = Array.isArray(payload?.results) ? payload.results.find((entry: any) => publicArticleUrl(entry?.url) === url) ?? payload.results[0] : null;
  const text = String(item?.raw_content ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").trim().slice(0, 3000);
  if (!item || !text) return [];
  const host = new URL(url).hostname.replace(/^www\./i, "");
  const firstLine = text.split(/\n+/).map((line: string) => line.trim()).find((line: string) => line.length > 8 && line.length < 180) ?? "News article";
  return [{ title: String(item?.title || firstLine || `Article from ${host}`).slice(0, 220), url, date: item?.published_date ? String(item.published_date).slice(0, 80) : null, text, images: articleImages(item?.images) }];
}

async function sendNews(chat: number, userId: string | null, stories: NewsStory[], topic: string) {
  if (!stories.length) return send(chat, userId, "I could not extract a recent news story from that request. Try another topic or send a publicly accessible article link.");
  await send(chat, userId, `<b>News: ${html(topic.slice(0, 160) || "article extraction")}</b>\n\nFound ${stories.length} ${stories.length === 1 ? "story" : "stories"}. Each item includes extracted page text and a link to its original source.`);
  for (const [index, story] of stories.entries()) {
    const details = `<b>${index + 1}. ${html(story.title)}</b>${story.date ? `\nPublished: ${html(story.date)}` : ""}\n\n${html(story.text)}\n\n<a href="${html(story.url)}">Open original story</a>`;
    await send(chat, userId, details);
    for (const image of story.images.slice(0, 1)) {
      const caption = `Image from <b>${html(story.title.slice(0, 180))}</b>${image.description ? `\n${html(image.description)}` : ""}`.slice(0, 950);
      try {
        const response = await tg("sendPhoto", { chat_id: chat, photo: image.url, caption, parse_mode: "HTML" });
        if (response?.ok) await save(chat, userId, "outbound", `[News image] ${story.title}\n${image.url}`);
        else await send(chat, userId, `<a href="${html(image.url)}">Open image from this news story</a>`);
      } catch {
        await send(chat, userId, `<a href="${html(image.url)}">Open image from this news story</a>`);
      }
    }
  }
}

function helpRequest(text: string) {
  return /\bwhat can (?:you|the bot|this bot) do\b|\bwhat do you do\b|\b(?:your|available) features\b|\bwhat can you help me with\b|\bhow do i use you\b|\bshow (?:me )?(?:your )?(?:features|options)\b|^capabilities\??$/i.test(text.trim());
}

function legalWhatIfRequest(text: string) {
  return /\b(what if|what should i do|how do i|how can i|legal|law|constitution|constitutional|rights|arrested|case|judgment|want to (?:apply|register|get|acquire|obtain|renew|start|report|file|buy|sell|open)|need to (?:apply|register|get|report|file)|procedure|requirements|steps to|process for)\b/i.test(text);
}

function aiMessage(result: any) {
  const answer = typeof result === "string" ? result : String(result?.answer ?? "I could not prepare an answer.");
  let output = html(answer);
  const sources = Array.isArray(result?.sources) ? result.sources : [];
  const official = sources.map((source: any, index: number) => ({ ...source, index: index + 1 })).filter((source: any) => source.kind === "official" && /^https:\/\//i.test(String(source.url ?? "")));
  const experiences = sources.map((source: any, index: number) => ({ ...source, index: index + 1 })).filter((source: any) => source.kind === "experience" && /^https:\/\//i.test(String(source.url ?? "")));
  if (official.length) output += `\n\n<b>Official sources</b>\n${official.map((source: any) => `[S${source.index}] <a href="${html(String(source.url))}">${html(String(source.title || "Official source"))}</a>${source.date ? ` (${html(String(source.date))})` : ""}`).join("\n")}`;
  if (experiences.length) output += `\n\n<b>People's experiences (anecdotal, not legal authority)</b>\n${experiences.map((source: any) => `[S${source.index}] <a href="${html(String(source.url))}">${html(String(source.title || "Personal account"))}</a>${source.date ? ` (${html(String(source.date))})` : ""}`).join("\n")}`;
  if (result?.map?.url && /^https:\/\/www\.google\.com\/maps\/search\//i.test(String(result.map.url))) output += `\n\n<a href="${html(String(result.map.url))}">Map: ${html(String(result.map.name || "verified office"))}</a> — ${html(String(result.map.address || ""))}`;
  if (result?.searchUrl && /^https:\/\/kenyalaw\.org\/search\//i.test(String(result.searchUrl))) output += `\n\n<a href="${html(String(result.searchUrl))}">Search Kenya Law</a>`;
  return output;
}

const html = (s: string) => s.replace(/[&<>\"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[x] ?? x));
const safe = (e: unknown, fallback = "I could not complete that request. Please try again shortly.") => { const m = e instanceof Error ? e.message : String(e ?? ""); if (/permission|leader|admin/i.test(m)) return "You do not have permission to do that."; if (/invite|code/i.test(m)) return "That group code was not recognised. Check it and try again."; if (/already/i.test(m)) return "You are already in a group. Leave it before joining another one."; return /uuid|database|provider|api key|supabase|timeout/i.test(m) ? fallback : m.length < 180 ? m : fallback; };
async function tg(method: string, body: Record<string, unknown>) { const r = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error("Telegram delivery failed"); return r.json(); }
async function save(chat: number, user: string | null, direction: "inbound" | "outbound", message: string): Promise<number | string | null> { if (!db) return null; const { data, error } = await db.from("telegram_conversations").insert({ telegram_chat_id: chat, user_id: user, direction, message: message.slice(0, 12000) }).select("id").limit(1).maybeSingle(); if (error) console.error("Telegram conversation save failed", error); return data?.id ?? null; }
async function send(chat: number, user: string | null, text: string, saveHistory = true) { await tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true }); if (saveHistory) await save(chat, user, "outbound", text); }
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

async function todos(user: User, text: string) {
  const { data, error } = await db!.from("todos").select("id,title,completed,due,created_at").eq("user_id", user.user_id).order("completed").order("created_at", { ascending: false }).limit(30);
  if (error) return safe(error, "I could not load your LawHub to-dos.");
  const rows = data ?? [];
  const completion = /\b(?:complete|finish|done|mark)\b/i.test(text) && /\b(?:todo|to-do|task|item)\b/i.test(text);
  if (completion) {
    const wanted = text.replace(/\b(?:complete|finish|done|mark|as|the|to-?do|task|item)\b/gi, " ").replace(/\s+/g, " ").trim();
    const index = Number(wanted.match(/^#?(\d+)$/)?.[1] ?? "NaN");
    const target = Number.isInteger(index) ? rows.filter((row) => !row.completed)[index - 1] : rows.find((row) => !row.completed && row.title.toLowerCase().includes(wanted.toLowerCase()));
    if (!target) return "Tell me the to-do number or title to complete. Example: complete to-do 2.";
    const { error: updateError } = await db!.from("todos").update({ completed: true }).eq("id", target.id).eq("user_id", user.user_id);
    if (updateError) return safe(updateError, "I could not complete that to-do.");
    return `<b>To-do completed</b>\n\n${html(target.title)}\n\nIt is now marked done on <a href="${APP}/todos">LawHub My to-do</a>.`;
  }
  const open = rows.filter((row) => !row.completed);
  if (!rows.length) return `You have no LawHub to-dos yet. Try: <i>add a to-do: Read the Constitution</i>`;
  return `<b>Your LawHub to-dos</b>\n\n${rows.slice(0, 15).map((row, index) => `${index + 1}. ${row.completed ? "✓" : "○"} <b>${html(row.title)}</b>${row.due ? ` — due ${html(row.due)}` : ""}`).join("\n")}\n\n${open.length ? `${open.length} open. Say <i>complete to-do 1</i> to mark one done.` : "Everything is complete."}`;
}

async function assignments() {
  const { data, error } = await db!.from("assignments").select("id,title,unit,due,status,brief").order("due").limit(20);
  if (error) return safe(error, "I could not load assignments from LawHub.");
  if (!data?.length) return `There are no assignments in LawHub right now.\n\n<a href="${APP}/assignments">Open Assignments</a>`;
  return `<b>LawHub assignments</b>\n\n${data.map((row, index) => `${index + 1}. <b>${html(row.title)}</b>\n${html([row.unit, row.due ? `Due ${row.due}` : "", row.status].filter(Boolean).join(" · ") || "Not scheduled")}${row.brief ? `\n${html(String(row.brief).slice(0, 180))}` : ""}`).join("\n\n")}\n\n<a href="${APP}/assignments">Open Assignments</a>`;
}

function timetableDate(value: string | null | undefined) { return value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" }) : "Unscheduled"; }
async function timetable(user: User, text: string) {
  const add = text.match(/(?:add|create)\s+(?:a\s+)?(?:personal\s+)?(?:timetable|lesson|calendar event)\s*[:\-]?\s*([\s\S]+)/i);
  if (add) {
    const parts = add[1].split(/\s*\|\s*/).map((part) => part.trim());
    if (parts.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(parts[2])) return "Use: add timetable: Unit | Topic | 2026-12-15 | 09:00-11:00 | Venue";
    const times = (parts[3] ?? "").match(/(\d{1,2}:\d{2})\s*(?:-|to)\s*(\d{1,2}:\d{2})/i);
    const record = { owner: user.user_id, unit: parts[0].slice(0, 180), topic: parts[1].slice(0, 300), lesson_date: parts[2], start_time: times?.[1] ?? null, end_time: times?.[2] ?? null, venue: (parts[4] ?? "").slice(0, 180) || null };
    const { data, error } = await db!.from("personal_timetable").insert(record).select("unit,topic,lesson_date,start_time,end_time,venue").limit(1).maybeSingle();
    if (error || !data) return safe(error, "I could not add that timetable item.");
    return `<b>Personal timetable updated</b>\n\n${html(data.unit)} — ${html(data.topic)}\n${timetableDate(data.lesson_date)}${data.start_time ? ` · ${data.start_time}${data.end_time ? `–${data.end_time}` : ""}` : ""}${data.venue ? `\n${html(data.venue)}` : ""}`;
  }
  const today = new Date().toISOString().slice(0, 10);
  const { data: personal, error } = await db!.from("personal_timetable").select("unit,topic,lesson_date,start_time,end_time,venue").eq("owner", user.user_id).gte("lesson_date", today).order("lesson_date").order("start_time").limit(12);
  if (error) return safe(error, "I could not load your timetable.");
  if (!personal?.length) return `Your personal timetable has no upcoming entries.\n\nUse: <i>add timetable: Unit | Topic | 2026-12-15 | 09:00-11:00 | Venue</i>`;
  return `<b>Your upcoming timetable</b>\n\n${personal.map((row) => `• <b>${html(row.unit)}</b> — ${html(row.topic)}\n${timetableDate(row.lesson_date)}${row.start_time ? ` · ${row.start_time}${row.end_time ? `–${row.end_time}` : ""}` : ""}${row.venue ? ` · ${html(row.venue)}` : ""}`).join("\n\n")}\n\n<a href="${APP}/timetable">Open full timetable</a>`;
}

async function directMessage(user: User, text: string) {
  const match = text.match(/(?:message|dm|text|send)\s+@?([a-z0-9._-]{3,60})\s*[:\-]\s*([\s\S]+)/i);
  if (!match) return "Use: message @username: your message. You can also say <i>show my messages</i>.";
  const { data: people, error: searchError } = await db!.rpc("search_user_directory", { p_query: match[1] });
  if (searchError) return safe(searchError, "I could not search LawHub members.");
  const target = (people ?? []).find((person: any) => String(person.username ?? "").toLowerCase() === match[1].toLowerCase()) ?? people?.[0];
  if (!target || target.user_id === user.user_id) return "I could not find another LawHub member with that username.";
  const body = match[2].trim().slice(0, 4000);
  const { error } = await db!.from("direct_messages").insert({ sender_id: user.user_id, recipient_id: target.user_id, body });
  if (error) return safe(error, "I could not send that LawHub message.");
  return `<b>Message sent</b>\n\nTo: ${html(target.display_name || target.username || match[1])}\n${html(body)}`;
}

async function showMessages(user: User, text: string) {
  const targetName = text.match(/(?:with|from|to)\s+@?([a-z0-9._-]{3,60})/i)?.[1];
  if (targetName) {
    const { data: people } = await db!.rpc("search_user_directory", { p_query: targetName });
    const target = (people ?? []).find((person: any) => String(person.username ?? "").toLowerCase() === targetName.toLowerCase()) ?? people?.[0];
    if (!target) return "I could not find that LawHub member.";
    const { data, error } = await db!.from("direct_messages").select("sender_id,recipient_id,body,created_at").or(`and(sender_id.eq.${user.user_id},recipient_id.eq.${target.user_id}),and(sender_id.eq.${target.user_id},recipient_id.eq.${user.user_id})`).order("created_at").limit(30);
    if (error) return safe(error, "I could not load that conversation.");
    return `<b>Conversation with ${html(target.display_name || target.username || targetName)}</b>\n\n${data?.length ? data.map((row) => `${row.sender_id === user.user_id ? "You" : html(target.display_name || targetName)}: ${html(row.body)}`).join("\n") : "No messages yet."}`;
  }
  const { data, error } = await db!.from("direct_messages").select("sender_id,recipient_id,body,created_at,read_at").or(`sender_id.eq.${user.user_id},recipient_id.eq.${user.user_id}`).order("created_at", { ascending: false }).limit(20);
  if (error) return safe(error, "I could not load your messages.");
  if (!data?.length) return `You have no LawHub messages yet.\n\nUse: <i>message @username: hello</i>`;
  const contacts = [...new Set(data.map((row) => row.sender_id === user.user_id ? row.recipient_id : row.sender_id))].slice(0, 10);
  const names = await Promise.all(contacts.map(async (id) => { const { data: person } = await db!.rpc("get_directory_user", { p_user_id: id }); return person?.display_name || person?.username || id.slice(0, 8); }));
  return `<b>Recent LawHub messages</b>\n\n${names.map((name, index) => { const row = data.find((item) => (item.sender_id === user.user_id ? item.recipient_id : item.sender_id) === contacts[index]); return `• <b>${html(name)}</b>: ${html(String(row?.body ?? "").slice(0, 120))}`; }).join("\n")}\n\nSay <i>show messages with username</i> to open a conversation.`;
}

async function checkIn(user: User) {
  const g = await group(user.user_id); if (!g) return "You are not currently in a LawHub study group.";
  const today = new Date().toISOString().slice(0, 10);
  const { data: session, error } = await db!.from("group_sessions").select("id,title,session_date,check_in_cutoff").eq("group_id", g.id).eq("session_date", today).eq("status", "open").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) return safe(error, "I could not find an open group session.");
  if (!session) return "There is no open group session for today.";
  const { error: attendanceError } = await db!.from("group_attendance").upsert({ session_id: session.id, user_id: user.user_id, status: "present", marked_by: user.user_id, marked_at: new Date().toISOString() });
  if (attendanceError) return safe(attendanceError, "I could not record your attendance.");
  return `<b>Attendance recorded</b>\n\n${html(session.title)}\nYou are marked present for today’s ${html(g.name)} session.`;
}

async function isAdmin(userId: string) {
  const { data } = await db!.from("admin_users").select("user_id").eq("user_id", userId).limit(1).maybeSingle();
  return Boolean(data);
}

async function upcomingEvents(user: User, text: string) {
  const { data: activities, error } = await db!.from("law_club_activities")
    .select("id,club_id,title,summary,description,cover_url,starts_at,venue,registration_open")
    .eq("is_published", true).gte("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true }).limit(12);
  if (error) return safe(error, "I could not check LawHub events.");
  if (!activities?.length) return `There are no published upcoming LawHub club events right now.\n\n<a href="${APP}/clubs">Open Law Clubs</a>`;
  const clubIds = [...new Set(activities.map((event) => event.club_id))];
  const { data: clubs } = await db!.from("law_clubs").select("id,name,slug").in("id", clubIds).eq("is_published", true).limit(20);
  const clubById = new Map((clubs ?? []).map((club) => [club.id, club]));
  const wanted = Number(text.match(/\b(?:event|activity)\s*(?:number|#)?\s*(\d+)\b/i)?.[1] ?? "1");
  if (/\badd\b.{0,30}\b(?:event|activity)\b.{0,20}\bto[- ]?do\b|\bto[- ]?do\b.{0,30}\b(?:event|activity)\b/i.test(text)) {
    const event = activities[Math.max(0, wanted - 1)] ?? activities[0];
    const club = clubById.get(event.club_id);
    const due = event.starts_at ? new Date(event.starts_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" }) : null;
    const link = club?.slug ? `${APP}/clubs/${club.slug}` : `${APP}/clubs`;
    const todoTitle = `${event.title}${club ? ` — ${club.name}` : ""} · ${link}`;
    const { data: existingTodo } = await db!.from("todos").select("id,title,completed").eq("user_id", user.user_id).eq("title", todoTitle).limit(1).maybeSingle();
    if (existingTodo) return `<b>That event is already on your to-do list</b>\n\n${html(todoTitle)}`;
    const { error: todoError } = await db!.from("todos").insert({ user_id: user.user_id, title: todoTitle, due, completed: false, source: "manual" });
    if (todoError) return safe(todoError, "I found the event but could not add it to your to-do list.");
    return `<b>Event added to your to-do list</b>\n\n${html(event.title)}${club ? `\nClub: ${html(club.name)}` : ""}${due ? `\nWhen: ${html(due)}` : ""}\n<a href="${link}">Open event page</a>`;
  }
  return `<b>Upcoming LawHub events</b>\n\n${activities.map((event, index) => { const club = clubById.get(event.club_id); const link = club?.slug ? `${APP}/clubs/${club.slug}` : `${APP}/clubs`; const when = event.starts_at ? new Date(event.starts_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" }) : "Date to be announced"; return `${index + 1}. <b>${html(event.title)}</b>\n${club ? `${html(club.name)} · ` : ""}${html(when)}${event.venue ? ` · ${html(event.venue)}` : ""}\n${html(String(event.summary || event.description || "").slice(0, 220))}${event.cover_url ? `\n<a href="${html(event.cover_url)}">View event picture</a>` : ""}\n<a href="${link}">${event.registration_open ? "View event and register" : "Open club page"}</a>`; }).join("\n\n")}\n\nSay <i>add event 1 to my to-do</i> to save one.`;
}

async function leaderRequests(user: User, text: string) {
  if (!(await isAdmin(user.user_id))) return "Only an authorized LawHub administrator can review leader requests.";
  const { data, error } = await db!.rpc("admin_list_group_leader_requests");
  if (error) return safe(error, "I could not load leader requests.");
  const pending = (data ?? []).filter((request: any) => request.status === "pending");
  const number = Number(text.match(/\b(?:approve|reject|decline)\s+(?:request\s*)?#?(\d+)\b/i)?.[1] ?? "NaN");
  const decision = /\b(?:approve|accept|add)\b/i.test(text) ? "approved" : /\b(?:reject|decline|deny)\b/i.test(text) ? "rejected" : null;
  if (decision) {
    const request = Number.isInteger(number) ? pending[number - 1] : pending[0];
    if (!request) return "Tell me which pending request, for example: approve leader request 1.";
    if (decision === "approved") {
      const { error: insertError } = await db!.from("group_leaders").upsert({ user_id: request.user_id, granted_by: user.user_id });
      if (insertError) return safe(insertError, "I could not add that person as a group leader.");
    }
    const { error: updateError } = await db!.from("group_leader_requests").update({ status: decision, reviewed_by: user.user_id, reviewed_at: new Date().toISOString() }).eq("id", request.id).eq("status", "pending");
    if (updateError) return safe(updateError, "I could not update that leader request.");
    return `<b>Leader request ${decision}</b>\n\n${html(request.display_name || request.email || request.user_id)}`;
  }
  if (!pending.length) return "There are no pending group-leader requests.";
  return `<b>Pending group-leader requests</b>\n\n${pending.map((request: any, index: number) => `${index + 1}. <b>${html(request.display_name || request.email || "Student")}</b>\n${html(request.email || "")}\n${request.message ? html(request.message) : "No note"}`).join("\n\n")}\n\nSay <i>approve leader request 1</i> or <i>reject leader request 1</i>.`;
}

async function postClubPoster(user: User, message: any) {
  if (!(await isAdmin(user.user_id))) return "Only an authorized LawHub administrator can publish club posters.";
  const photo = message.photo?.[message.photo.length - 1];
  if (!photo?.file_id) return "Attach an image to publish a club poster.";
  const caption = String(message.caption ?? "").trim();
  const fileResponse = await tg("getFile", { file_id: photo.file_id });
  const filePath = fileResponse?.result?.file_path;
  if (!filePath) return "Telegram did not provide the image file. Please send it again.";
  const imageResponse = await fetch(`https://api.telegram.org/file/bot${BOT}/${filePath}`);
  if (!imageResponse.ok) return "I could not download that image from Telegram.";
  const bytes = new Uint8Array(await imageResponse.arrayBuffer());
  const extension = filePath.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const id = crypto.randomUUID();
  const storagePath = `posters/${id}.${extension}`;
  const contentType = extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg";
  const { error: uploadError } = await db!.storage.from("club-posters").upload(storagePath, bytes, { contentType, cacheControl: "3600", upsert: false });
  if (uploadError) return safe(uploadError, "I could not upload the poster image.");
  const url = db!.storage.from("club-posters").getPublicUrl(storagePath).data.publicUrl;
  const link = caption.match(/https?:\/\/[^\s]+/i)?.[0]?.replace(/[),.]+$/, "") || null;
  const clean = caption.replace(/https?:\/\/[^\s]+/ig, "").replace(/^\s*(?:post|club poster)\s*[:\-]?\s*/i, "").trim();
  const lines = clean.split(/\n+/).map((line: string) => line.trim()).filter(Boolean);
  const title = (lines[0] || "Law Club announcement").slice(0, 160);
  const details = (lines.slice(1).join("\n") || clean || "Club poster published from Telegram.").slice(0, 4000);
  const author = await profile(user.user_id);
  const { data, error } = await db!.from("club_posters").insert({ id, title, image_url: url, storage_path: storagePath, link_url: link, ai_analysis: `Published by ${author} through the authorized LawHub Telegram admin assistant.\n\n${details}`, is_active: true, created_by: user.user_id }).select("id,title,image_url,link_url").limit(1).maybeSingle();
  if (error || !data) { await db!.storage.from("club-posters").remove([storagePath]); return safe(error, "I could not save the club poster."); }
  return `<b>Club poster published</b>\n\n${html(data.title)}\n${html(details)}\n<a href="${html(data.image_url)}">View poster image</a>${data.link_url ? `\n<a href="${html(data.link_url)}">Open poster link</a>` : ""}`;
}

function featureLink(text: string) {
  const links: Array<[RegExp, string, string]> = [
    [/\b(dictionary|definitions?)\b/i, "dictionary", "Law dictionary"],
    [/\b(guided study|syllabus)\b/i, "guide", "Guided study"],
    [/\b(legal process|what if|process guide)\b/i, "legal-process", "Legal process guide"],
    [/\b(daily quiz|quiz)\b/i, "daily-quiz", "Daily Quiz"],
    [/\b(law reels?|reels)\b/i, "reels", "Law Reels"],
    [/\b(legal arena|moot|kmun|debate)\b/i, "arena", "Legal Arena"],
    [/\b(transcri|recordings?|lessons?)\b/i, "transcribe", "Transcription and lesson tools"],
    [/\b(profile|account)\b/i, "profile", "Profile"],
  ];
  const link = links.find(([pattern]) => pattern.test(text));
  return link ? `<b>${link[2]}</b>\n\n<a href="${APP}/${link[1]}">Open ${link[2]} in LawHub</a>` : null;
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
function libraryQuery(text: string): string | null {
  const command = text.match(/^(?:\/library(?:@\w+)?|(?:search|find|look up)\s+(?:the\s+)?(?:lawhub\s+)?library(?:\s+for)?|(?:library|materials?)\s+(?:search|find))\s*[:\-]?\s*(.*)$/i);
  if (command) return command[1].trim();
  const inLibrary = text.match(/^(?:search|find|look up)\s+(.+?)\s+in\s+(?:the\s+)?(?:lawhub\s+)?library$/i);
  return inLibrary?.[1].trim() ?? null;
}
async function scheduledCases(text: string) { const today = new Date(); const iso = (date: Date) => date.toISOString().slice(0, 10); const upcoming = /upcoming|next\s+(?:week|14|two weeks)/i.test(text); const body = { query: text.replace(/\b(show|find|search|scheduled|upcoming|court|cases?|cause lists?)\b/gi, " ").replace(/\s+/g, " ").trim().slice(0, 179) || "Kenya court cause list", fromDate: iso(today), toDate: iso(upcoming ? new Date(today.getTime() + 14 * 86400000) : today) }; const response = await fetch(`${URL}/functions/v1/kenya-law-search`, { method: "POST", headers: { "content-type": "application/json", apikey: KEY, authorization: `Bearer ${KEY}` }, body: JSON.stringify(body) }); const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error("The official cause-list search is unavailable right now."); return { ...result, results: Array.isArray(result.results) ? result.results.slice(0, 8) : [] }; }
async function ai(user: User | null, question: string, chat: number, beforeId: number | string | null, mode: "legal" | "study" = "study") {
  let history: Array<{ role: "user" | "assistant"; content: string }> = [];
  if (beforeId !== null) {
    let query = db!.from("telegram_conversations").select("direction,message").eq("telegram_chat_id", chat).lt("id", beforeId).order("id", { ascending: false }).limit(6);
    query = user ? query.eq("user_id", user.user_id) : query.is("user_id", null);
    const { data } = await query;
    history = (data ?? []).reverse().map((row) => ({ role: row.direction === "inbound" ? "user" as const : "assistant" as const, content: String(row.message ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>|<\/div>/gi, "\n").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim().slice(0, 2000) })).filter((item) => item.content);
  }
  const headers: Record<string, string> = { "content-type": "application/json", "x-lawhub-internal-key": KEY, "x-lawhub-telegram-chat-id": String(chat) };
  if (user) headers["x-lawhub-user-id"] = user.user_id;
  const r = await fetch(`${URL}/functions/v1/telegram-ai`, { method: "POST", headers, body: JSON.stringify({ question, history, mode }) });
  const p = await r.json().catch(() => ({}));
  if (r.status === 429 && typeof p.error === "string") return { answer: p.error, sources: [], searchUrl: null, map: null };
  if (!r.ok) throw new Error(typeof p.error === "string" ? p.error : "AI unavailable");
  if (typeof p.answer !== "string") throw new Error("AI unavailable");
  return p;
}
async function groups(user: User, text: string): Promise<string | null> { const g = await group(user.user_id); if (/\b(create|make|start)\b.{0,20}\bgroup\b/i.test(text)) { if (g) return "You are already in a group. Leave it before creating another one."; const { data: leader } = await db!.from("group_leaders").select("user_id").eq("user_id", user.user_id).limit(1).maybeSingle(); if (!leader) return "Only an approved group leader or administrator can create a group."; const name = text.replace(/\b(create|make|start|a|new|group|study)\b/gi, " ").replace(/\s+/g, " ").trim().slice(0, 80); if (!name) return "Tell me the name for the group."; const code = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase(); const { data: created, error } = await db!.from("study_groups").insert({ name, leader_id: user.user_id, invite_code: code }).select("id,name,invite_code").limit(1).maybeSingle(); if (error || !created) return safe(error); const author = await profile(user.user_id); await db!.from("study_group_members").insert({ group_id: created.id, user_id: user.user_id, display_name: author }); return `<b>Group created</b>\n\n${html(created.name)}\nInvite code: <code>${created.invite_code}</code>`; }
 if (/\b(join|enter)\b/i.test(text)) { if (g) return "You are already in a group. Leave it before joining another one."; const code = text.match(/\b[A-HJ-NP-Z2-9]{8}\b/i)?.[0]?.toUpperCase(); if (!code) return "Send the 8-character invite code, for example: join ABCD2345."; const { data: target } = await db!.from("study_groups").select("id,name").eq("invite_code", code).limit(1).maybeSingle(); if (!target) return "That group code was not recognised. Check it and try again."; const author = await profile(user.user_id); const { error } = await db!.from("study_group_members").insert({ group_id: target.id, user_id: user.user_id, display_name: author }); return error ? safe(error) : `You have joined <b>${html(target.name)}</b>.`; }
 if (/\b(leave|exit)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; if (g.leader_id === user.user_id) return "The group leader cannot leave the group."; const { error } = await db!.from("study_group_members").delete().eq("group_id", g.id).eq("user_id", user.user_id); return error ? safe(error) : `You have left <b>${html(g.name)}</b>.`; }
 if (/\b(members|who is in|people in)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; const { data } = await db!.from("study_group_members").select("display_name").eq("group_id", g.id).order("joined_at").limit(50); return `<b>${html(g.name)} members</b>\n\n${(data ?? []).map((x, i) => `${i + 1}. ${html(x.display_name)}`).join("\n") || "No members found."}`; }
 if (/\b(announcement|news|updates)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; const { data } = await db!.from("group_announcements").select("title,body,message,created_at,pinned,author_name").eq("group_id", g.id).order("created_at", { ascending: false }).limit(8); return data?.length ? `<b>Announcements</b>\n\n${data.map((x) => `${x.pinned ? "Pinned: " : ""}<b>${html(x.title)}</b>\n${html(x.body || x.message || "")}\n<small>By ${html(x.author_name || "Group leader")}</small>`).join("\n\n")}` : "There are no group announcements yet."; }
 if (/\b(shared|group)\b.{0,30}\b(materials?|resources?|recordings?)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; const { data } = await db!.from("group_material_shares").select("title,share_scope,unit_name,content_kind").eq("group_id", g.id).order("created_at", { ascending: false }).limit(10); return data?.length ? `<b>Shared materials</b>\n\n${data.map((x) => `• <b>${html(x.title)}</b> — ${html(x.content_kind || "resource")}`).join("\n")}` : "Your group has not shared any materials yet."; } return null; }

async function handle(update: any) { const message = update.message; const chat = message?.chat?.id; const text = message?.text?.trim() ?? message?.caption?.trim() ?? ""; const hasPhoto = Boolean(message?.photo?.length); if (!chat || (!text && !hasPhoto)) return; if (message?.chat?.type !== "private") return send(chat, null, "For privacy, open a private chat with the LawHub bot. Account linking and account-specific names or information are unavailable in group chats.", false); const user = await linked(chat); const inboundId = await save(chat, user?.user_id ?? null, "inbound", text || "[photo]"); const command = text.split(/\s+/)[0].toLowerCase();
 const deleteHistoryRequested = /^\/deletehistory(?:@\w+)?$/i.test(text) || /^delete (?:all )?(?:my|this) (?:telegram )?(?:chat )?history$/i.test(text);
 if (deleteHistoryRequested) {
   const { error } = await db!.from("telegram_conversations").delete().eq("telegram_chat_id", chat);
   if (error) return send(chat, null, "I could not delete this Telegram chat history. Please try again.", false);
   return send(chat, null, "Your Telegram bot chat history for this conversation has been deleted. This does not delete your LawHub account or website data.", false);
 }
 const unlinkRequested = /^\/unlink(?:@\w+)?$/i.test(text) || /^(?:please\s+)?unlink\s+(?:my\s+)?(?:lawhub\s+)?account$/i.test(text);
 if (unlinkRequested) {
   if (!user) return send(chat, null, "This Telegram chat is not currently linked to a LawHub account.");
   const { error } = await db!.from("telegram_links").delete().eq("telegram_chat_id", chat).eq("user_id", user.user_id);
   if (error) return send(chat, user.user_id, "I could not unlink this Telegram chat. Please try again.");
   return send(chat, null, "This Telegram chat is now unlinked. Your existing bot history is kept until you erase it; send /deletehistory to delete it. You can reconnect later with a new code from LawHub.");
 }
 if (["/start", "/help"].includes(command) || /^help[!.\s]*$/i.test(text) || helpRequest(text)) return send(chat, user?.user_id ?? null, USER_HELP);
 if (command === "/link") return send(chat, user?.user_id ?? null, await link(chat, text.split(/\s+/)[1] ?? "", message?.from?.first_name ?? null));
 const whatIf = text.match(/^\/whatif(?:@\w+)?\s*([\s\S]*)$/i);
 const explicitAi = text.match(/^(?:\/ask(?:@\w+)?|(?:ask|chat|talk)(?:\s+to|\s+with)?\s+(?:the\s+)?ai)\s*[:\-]?\s*([\s\S]*)$/i);
 const news = newsRequest(text);
 const greeting = /^(hi|hello|hey|hiya|good morning|good afternoon|good evening)[!.\s]*$/i.test(text);
 if (greeting) return send(chat, user?.user_id ?? null, user ? `<b>Hi${user.telegram_username ? `, ${html(user.telegram_username)}` : ""}.</b> I’m your LawHub assistant. You can ask study questions, follow up, or use <code>/whatif</code> for a sourced Kenyan legal process.` : `Hi. I’m the LawHub assistant. You can ask me a Kenyan legal question without linking an account. Try <code>/whatif I want to apply for a national ID</code>. For personal LawHub tools, link your account in LawHub first. <a href="${TELEGRAM_BOT_URL}">Open @lawhub_ke_bot</a>`);
 if (!user && text.startsWith("/") && !whatIf && !explicitAi && !news) return send(chat, null, "For personal LawHub tools, link your account in LawHub → Telegram assistant. You can still ask a public Kenyan legal question with <code>/whatif</code> or request public news with <code>/news economy</code>.");
 if (!user && /\b(?:my|our)\s+(?:to[- ]?dos?|tasks?|timetable|schedule|assignments?|messages?|inbox|group|group members?)\b|\b(?:members of|people in)\b.{0,20}\bgroup\b/i.test(text)) return send(chat, null, "That needs access to your LawHub account. Link it in LawHub → Telegram assistant first. I will not look up account or group details in an unlinked chat.");
 try {
   if (news) {
     if (!news.value) return send(chat, user?.user_id ?? null, "Send a topic, for example <code>/news economics</code> or <code>/news climate change</code>. To extract an article, send its link or use <code>/extractnews URL</code>.");
     const stories = news.kind === "extract" ? await extractNews(news.value) : await searchNews(news.value);
     return await sendNews(chat, user?.user_id ?? null, stories, news.kind === "extract" ? "article extraction" : news.value);
   }
   if (whatIf) {
     const question = whatIf[1].trim();
     if (!question) return send(chat, user?.user_id ?? null, "Send <code>/whatif</code> followed by what you want to do or what happened.");
     return send(chat, user?.user_id ?? null, aiMessage(await ai(user, question, chat, inboundId, "legal")));
   }
   if (explicitAi) {
     const question = explicitAi[1].trim();
     if (!question) return send(chat, user?.user_id ?? null, "Send your question after <code>/ask</code>. You can ask a public Kenyan legal question without linking.");
     const mode = !user || legalWhatIfRequest(question) ? "legal" : "study";
     return send(chat, user?.user_id ?? null, aiMessage(await ai(user, question, chat, inboundId, mode)));
   }
   if (!user) return send(chat, null, aiMessage(await ai(null, text, chat, inboundId, "legal")));
   if (hasPhoto) return send(chat, user.user_id, await postClubPoster(user, message));
   if (/\b(post|send|publish|make)\b.{0,25}\bannouncement\b/i.test(text)) return send(chat, user.user_id, await postAnnouncement(user, text));
   if (/\b(add|create|make)\b.{0,20}\b(to[- ]?do|task|reminder)\b/i.test(text)) return send(chat, user.user_id, await addTodo(user, text));
   if (/\b(list|show|view|what are)\b.{0,20}\b(to[- ]?dos?|tasks?|reminders?)\b|\b(?:complete|finish|done|mark)\b.{0,25}\b(to[- ]?do|task|item)\b/i.test(text)) return send(chat, user.user_id, await todos(user, text));
   if (/\b(assignments?|coursework|deadlines?)\b/i.test(text)) return send(chat, user.user_id, await assignments());
   if (/\b(add|create)\b.{0,25}\b(timetable|lesson|calendar event)\b|\b(?:show|view|check|what is|what's)\b.{0,20}\b(?:my )?(?:timetable|schedule|lessons?)\b/i.test(text)) return send(chat, user.user_id, await timetable(user, text));
   if (/^(?:message|dm|text|send)\s+@?[a-z0-9._-]{3,60}\s*[:\-]/i.test(text)) return send(chat, user.user_id, await directMessage(user, text));
   if (/\b(?:show|view|check|read)\b.{0,20}\b(?:my )?(?:messages?|inbox|conversations?)\b|\bmessages?\s+with\b/i.test(text)) return send(chat, user.user_id, await showMessages(user, text));
   if (/\b(?:check|mark|record)\b.{0,15}\b(?:me\s+)?(?:in|attendance|present)\b/i.test(text)) return send(chat, user.user_id, await checkIn(user));
   if (/\b(?:upcoming|future|next|what(?:'s| is))\b.{0,30}\b(?:events?|activities?)\b|\b(?:events?|activities?)\b.{0,25}\b(?:coming|upcoming)\b/i.test(text)) return send(chat, user.user_id, await upcomingEvents(user, text));
   if (/\b(?:leader|group[- ]leader)\b.{0,25}\b(?:requests?|applicants?)\b|\b(?:approve|reject|decline)\b.{0,25}\b(?:leader|request)\b/i.test(text)) return send(chat, user.user_id, await leaderRequests(user, text));
   if (/\b(create|make|add)\b.{0,15}\bkahoot\b/i.test(text)) return send(chat, user.user_id, await createKahoot(user, text) ?? "Tell me the Kahoot title and questions. Use /help for the format.");
   if (/\b(scheduled|upcoming|cause list|court schedule)\b/i.test(text)) { const result = await scheduledCases(text); const rows = result.results.map((x: any, i: number) => `${i + 1}. <b>${html(String(x.title ?? "Court schedule"))}</b>\n${html(String(x.court ?? "Kenyan court"))}${x.dateRange ? ` · ${html(String(x.dateRange))}` : ""}\n<a href="${html(String(x.url))}">Open official cause list</a>`); return send(chat, user.user_id, rows.length ? `<b>Official scheduled court cases</b>\n\n${rows.join("\n\n")}\n\n<a href="https://causelist.court.go.ke/causelist">Open Judiciary portal</a>` : "No matching public cause lists were returned. Try ‘upcoming court cases’ or a station name."); }
   const gr = await groups(user, text); if (gr) return send(chat, user.user_id, gr);
   if (/\b(which|what|show|tell).{0,30}\b(group|groups)\b|\bmy group\b/i.test(text)) { const g = await group(user.user_id); return send(chat, user.user_id, g ? `<b>${html(g.name)}</b>` : "You are not currently in a LawHub study group."); }
   if (/\b(?:search|find|look up|show me)\b.{0,35}\b(?:Kenyan?\s+)?(?:cases?|case law|judgments?|authorities)\b|\b(?:similar|related)\s+cases?\b|\b(?:case law|Kenya Law)\s+(?:search|results?)\b/i.test(text)) return send(chat, user.user_id, `<b>Kenyan case-law search</b>\n\n<a href="https://kenyalaw.org/search/?q=${encodeURIComponent(text)}">Open verified Kenya Law results</a>`);
   if (/\b(explain|analyse|analyze|legal|irac|what does)\b/i.test(text)) return send(chat, user.user_id, aiMessage(await ai(user, text, chat, inboundId, legalWhatIfRequest(text) ? "legal" : "study")));
   const destination = featureLink(text); if (destination && /\b(open|go|take me|where|how do i use|show me)\b/i.test(text)) return send(chat, user.user_id, destination);
   if (/^(hi|hello|hey|hiya|good morning|good afternoon|good evening|help)[!.\s]*$/i.test(text)) return send(chat, user.user_id, `<b>Hi${user.telegram_username ? `, ${html(user.telegram_username)}` : ""}.</b> I’m your LawHub assistant.\n\nI help LawHub learners across different classes and study groups. You do not need to belong to a particular group to chat with my AI. Send any question, then ask follow-ups here. Try: <i>What is consideration in contract law?</i> or <i>Explain this case using IRAC</i>.\n\nFor study materials, say <i>search library for consideration</i>. Say <i>/help</i> to see my other features.`);
   if (/\b(help|teach|guide|coach|study|revise|learn|understand|explain)\b/i.test(text) && /\b(study|revise|learn|understand|topic|subject|unit|chapter|exam|test|law|case|constitution|contract|tort|criminal|evidence|moot)\b/i.test(text)) return send(chat, user.user_id, aiMessage(await ai(user, `Act as my LawHub step-by-step study coach. Do not dump a complete lecture. Start by identifying the topic and my current level, then give me one small learning step, one active-recall question, and ask me to answer before continuing. Use Kenyan legal context where relevant and mention LawHub features only when useful. Student request: ${text}`, chat, inboundId, "study")));
   const query = libraryQuery(text);
   if (query !== null) {
     if (!query) return send(chat, user.user_id, "Tell me what to search, for example: search library for consideration.");
     const results = await library(query);
     if (!results.length) return send(chat, user.user_id, `I could not find a verified Library record for <i>${html(query)}</i>. Try a shorter topic.`);
     return send(chat, user.user_id, `<b>Verified LawHub results</b>\n\n${results.map((x, i) => `${i + 1}. <b>${html(x.title)}</b>\n${html([x.author, x.type, x.topic, x.source].filter(Boolean).join(" · "))}${x.url ? `\n<a href="${html(x.url)}">Open source</a>` : ""}`).join("\n\n")}`);
   }
   return send(chat, user.user_id, aiMessage(await ai(user, text, chat, inboundId, legalWhatIfRequest(text) ? "legal" : "study")));
 } catch (e) { console.error(e); return send(chat, user.user_id, safe(e)); }
}

Deno.serve(async (request) => { if (request.method === "GET") return new Response(JSON.stringify({ ok: true, service: "lawhub-telegram" }), { headers: { "content-type": "application/json" } }); if (request.method !== "POST") return new Response("POST only", { status: 405 }); if (!db || !BOT) return new Response("Not configured", { status: 503 }); if (SECRET && request.headers.get("x-telegram-bot-api-secret-token") !== SECRET) return new Response("Forbidden", { status: 403 }); let update: any; try { update = await request.json(); } catch { return new Response("Bad request", { status: 400 }); } try { await handle(update); } catch (e) { console.error(e); if (update.message?.chat?.id) await send(update.message.chat.id, null, safe(e)); } return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json" } }); });
