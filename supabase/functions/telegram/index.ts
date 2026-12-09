import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isAccountLinkStatusQuestion, isCasualGreeting, isExplicitLibrarySearch, isHowToQuestion, parseTodoDeleteRequest } from "./intents.ts";
import { isKenyaJudgmentSource, officialLawUrl } from "../kenya-law-search/sources.ts";
import { isCaseLawSearch, librarySearchTerms, normalizeCaseSearchQuery, rankLibraryMaterials, scheduledCaseLocationQuery, scheduledCaseWindow } from "./search.ts";
import { billOverview, findLegalDocument } from "./legal-documents.ts";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const BOT = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
const APP = Deno.env.get("LAWHUB_APP_URL") ?? "https://llb-13.vercel.app";
const db = URL && KEY ? createClient(URL, KEY) : null;
const GENERAL_CAPABILITIES_CONTEXT = "Verified LawHub Telegram capabilities: add, list, complete, and delete personal to-dos; show or add personal timetable entries; view assignments; send and read private messages; find upcoming events; access group features subject to membership and leader permissions; search the LawHub Library when asked; retrieve exact clauses, sections, and Articles from Bills, Acts, statutes, and the Constitution; search Kenyan cases and scheduled court lists; use AI study coaching. Linked users can open Law dictionary, Guided study, Legal process guide, Daily Quiz, Law Reels, Legal Arena, Transcription and lesson tools, or Profile through the bot's matching page links. Useful commands include 'add a to-do: Read the Constitution', 'list my to-dos', 'complete to-do 1', 'delete task 1', 'add timetable: Unit | Topic | YYYY-MM-DD | 09:00-11:00 | Venue', and 'search the Library for consideration notes'.";
type User = { user_id: string; telegram_username: string | null };
type Group = { id: string; name: string; invite_code: string; leader_id: string; joined_at?: string };
type Question = { prompt: string; choices: string[]; correct_index: number; explanation: string; time_seconds: number };
type ConversationTurn = { role: "user" | "assistant"; content: string };

const html = (s: string) => s.replace(/[&<>\"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[x] ?? x));
const safe = (e: unknown, fallback = "I could not complete that request. Please try again shortly.") => { const m = e instanceof Error ? e.message : String(e ?? ""); if (/permission|leader|admin/i.test(m)) return "You do not have permission to do that."; if (/invite|code/i.test(m)) return "That group code was not recognised. Check it and try again."; if (/already/i.test(m)) return "You are already in a group. Leave it before joining another one."; if (/telegram bot api .* failed/i.test(m)) return "I could not deliver that reply. Please try again. If the problem continues, unlink and reconnect Telegram from LawHub → Telegram assistant."; return /uuid|database|provider|api key|supabase|timeout/i.test(m) ? fallback : m.length < 180 ? m : fallback; };
async function tg(method: string, body: Record<string, unknown>) {
  const response = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const payload = await response.json().catch(() => ({})) as { ok?: boolean; description?: string; result?: unknown };
  if (!response.ok || payload.ok !== true) {
    const description = String(payload.description ?? response.statusText ?? "Unknown Bot API error").slice(0, 180);
    console.error("Telegram Bot API request failed", { method, status: response.status, description });
    throw new Error(`Telegram Bot API ${method} failed (${response.status}): ${description}`);
  }
  return payload.result;
}
function plainTelegramText(text: string) {
  return text
    .replace(/<a\b[^>]*href=(['"])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi, "$3 ($2)")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
}
async function save(chat: number, user: string | null, direction: "inbound" | "outbound", message: string) { await db?.from("telegram_conversations").insert({ telegram_chat_id: chat, user_id: user, direction, message: message.slice(0, 12000) }); }
async function recentConversation(chat: number): Promise<ConversationTurn[]> {
  const { data } = await db?.from("telegram_conversations").select("direction,message,created_at").eq("telegram_chat_id", chat).order("created_at", { ascending: false }).limit(12) ?? { data: [] };
  return (data ?? []).reverse().map((turn: any) => ({ role: turn.direction === "inbound" ? "user" : "assistant", content: String(turn.message ?? "").slice(0, 2000) })).filter((turn) => turn.content);
}
async function send(chat: number, user: string | null, text: string) {
  try { await tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true }); }
  catch (error) {
    if (!(error instanceof Error) || !/can't parse entities|unsupported start tag|can't find end tag/i.test(error.message)) throw error;
    await tg("sendMessage", { chat_id: chat, text: plainTelegramText(text), disable_web_page_preview: true });
  }
  await save(chat, user, "outbound", text);
}
async function linked(chat: number): Promise<User | null> { const { data, error } = await db!.from("telegram_links").select("user_id,telegram_username").eq("telegram_chat_id", chat).limit(1).maybeSingle(); if (error) throw error; if (data) await db!.from("telegram_links").update({ last_seen_at: new Date().toISOString() }).eq("telegram_chat_id", chat); return data as User | null; }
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
  const { data, error } = await db!.from("todos").select("id,title,completed,due,created_at").eq("user_id", user.user_id).order("completed").order("created_at", { ascending: false }).limit(100);
  if (error) return safe(error, "I could not load your LawHub to-dos.");
  const rows = data ?? [];
  const visibleRows = rows.slice(0, 15);
  const deletion = parseTodoDeleteRequest(text);
  if (deletion) {
    if (deletion.kind === "missing") return "Tell me which one to delete, for example: delete task 2 or delete task: Read the Constitution. I remove one task at a time.";
    const titleMatches = deletion.kind === "title"
      ? rows.filter((row) => row.title.toLowerCase().includes(deletion.value.toLowerCase()))
      : [];
    if (deletion.kind === "title" && titleMatches.length > 1) return `I found ${titleMatches.length} tasks matching that title. Say <i>list my to-dos</i>, then delete one by its number, or give me a more specific title.`;
    const target = deletion.kind === "number" ? visibleRows[deletion.value - 1] : titleMatches[0];
    if (!target) return deletion.kind === "number" && deletion.value > visibleRows.length
      ? `I can only delete by number from the 15 tasks shown in your list. Try a unique task title instead. Open <a href="${APP}/todos">My to-do</a>.`
      : "I could not find that task in your LawHub to-do list. Say <i>list my to-dos</i> to see the task numbers.";
    const { data: deleted, error: deleteError } = await db!.from("todos").delete().eq("id", target.id).eq("user_id", user.user_id).select("id").limit(1).maybeSingle();
    if (deleteError) return safe(deleteError, "I could not delete that to-do.");
    if (!deleted) return "That task was not found in your LawHub to-do list. Nothing was deleted.";
    return `<b>To-do deleted</b>\n\n${html(target.title)}\n\n<a href="${APP}/todos">Open My to-do</a>`;
  }
  const completion = /\b(?:complete|finish|done|mark)\b/i.test(text) && /\b(?:todo|to-do|task|item)\b/i.test(text);
  if (completion) {
    const wanted = text.replace(/\b(?:complete|finish|done|mark|as|the|to-?do|task|item)\b/gi, " ").replace(/\s+/g, " ").trim();
    const index = Number(text.match(/\b(?:to[- ]?do|task|item)\s*(?:#|(?:number|no\.?)\s*)?(\d+)\b/i)?.[1] ?? "NaN");
    const target = Number.isInteger(index) ? visibleRows[index - 1] : rows.find((row) => !row.completed && row.title.toLowerCase().includes(wanted.toLowerCase()));
    if (!target) return "Tell me the to-do number or title to complete. Example: complete to-do 2.";
    if (target.completed) return `<b>That task is already complete</b>\n\n${html(target.title)}`;
    const { error: updateError } = await db!.from("todos").update({ completed: true }).eq("id", target.id).eq("user_id", user.user_id);
    if (updateError) return safe(updateError, "I could not complete that to-do.");
    return `<b>To-do completed</b>\n\n${html(target.title)}\n\nIt is now marked done on <a href="${APP}/todos">LawHub My to-do</a>.`;
  }
  const open = rows.filter((row) => !row.completed);
  if (!rows.length) return `You have no LawHub to-dos yet. Try: <i>add a to-do: Read the Constitution</i>\n\n<a href="${APP}/todos">Open My to-do</a>`;
  const items = visibleRows.map((row, index) => `${index + 1}. ${row.completed ? "✓" : "○"} <b>${html(row.title.slice(0, 180))}</b>${row.due ? ` — due ${html(row.due)}` : ""}`).join("\n");
  const more = rows.length > visibleRows.length ? `\nShowing 15 of at least ${rows.length}; you can also delete a task by its title.` : "";
  return `<b>Your LawHub to-dos</b>\n\n${items}\n\n${open.length ? `${open.length} open. Say <i>complete task 1</i> or <i>delete task 1</i>.` : "Everything is complete. You can still delete completed tasks."}${more}\n<a href="${APP}/todos">Open My to-do</a>`;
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

async function library(text: string, user: User) {
  const terms = librarySearchTerms(text);
  if (!terms.length) return [];
  const { data: authData, error: profileError } = await db!.auth.admin.getUserById(user.user_id);
  if (profileError || !authData.user) throw new Error("I could not verify your LawHub account for Library search.");
  const university = String(authData.user.user_metadata?.university ?? "").trim();
  const learnerLevel = String(authData.user.user_metadata?.learner_level ?? "");
  const admin = await isAdmin(user.user_id);
  const columns = "id,title,author,type,topic,source,url,unit,course_code,exam_session,paper_variant,exam_year,target_years,owner_id,sharing_scope,university";
  const searchable = ["title", "author", "type", "topic", "source", "unit", "course_code", "exam_session", "paper_variant"];
  const conditions = terms.flatMap((term) => {
    const pattern = `%${term}%`;
    return [...searchable.map((column) => `${column}.ilike.${pattern}`), ...( /^\d{4}$/.test(term) ? [`exam_year.eq.${term}`] : [])];
  }).join(",");
  const searches = [
    db!.from("materials").select(columns).eq("owner_id", user.user_id).or(conditions).limit(120),
    db!.from("materials").select(columns).eq("sharing_scope", "all").or(conditions).limit(120),
  ];
  if (university) searches.push(db!.from("materials").select(columns).eq("sharing_scope", "university").eq("university", university).or(conditions).limit(120));
  if (admin) searches.push(db!.from("materials").select(columns).or(conditions).limit(120));
  const responses = await Promise.all(searches);
  const candidates = new Map<string, Record<string, unknown>>();
  for (const response of responses) {
    if (response.error) throw response.error;
    for (const material of response.data ?? []) candidates.set(String(material.id), material as Record<string, unknown>);
  }
  const visible = [...candidates.values()].filter((material) => {
    const targetYears = Array.isArray(material.target_years) ? material.target_years.map(String) : [];
    return admin || !targetYears.length || Boolean(learnerLevel && targetYears.includes(learnerLevel));
  });
  return rankLibraryMaterials(visible, terms).slice(0, 8);
}

function officialCauseListUrl(value: unknown): string | null {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" && url.hostname === "kenyalaw.org" && url.pathname.startsWith("/akn/ke/doc/") ? url.toString() : null;
  } catch { return null; }
}

async function kenyaLawRequest(user: User, body: Record<string, unknown>) {
  const response = await fetch(`${URL}/functions/v1/kenya-law-search`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: KEY, authorization: `Bearer ${KEY}`, "x-lawhub-internal-key": KEY, "x-lawhub-user-id": user.user_id },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({})) as Record<string, any>;
  if (!response.ok) throw new Error(String(result.error || "The LawHub Kenya Law search is unavailable right now."));
  return result;
}

async function caseLawSearch(user: User, text: string) {
  const query = normalizeCaseSearchQuery(text);
  if (query.length < 3) return { query, results: [], officialSearchUrl: "https://new.kenyalaw.org/search/?show-advanced-tab=1&nature=Judgment" };
  const result = await kenyaLawRequest(user, { query, scope: "kenya" });
  const results = (Array.isArray(result.results) ? result.results : []).flatMap((item: any) => {
    const url = officialLawUrl(String(item?.url ?? ""));
    if (!url || !isKenyaJudgmentSource(url) || String(item?.jurisdiction ?? "").toLowerCase() !== "kenya") return [];
    return [{ ...item, url }];
  }).slice(0, 6);
  return { ...result, query, results };
}

async function scheduledCases(user: User, text: string) {
  const query = scheduledCaseLocationQuery(text) || "cause list";
  const dates = scheduledCaseWindow(text);
  const result = await kenyaLawRequest(user, { query, ...dates });
  const results = (Array.isArray(result.results) ? result.results : []).flatMap((item: any) => {
    const url = officialCauseListUrl(item?.url);
    return url ? [{ ...item, url }] : [];
  }).slice(0, 8);
  return { ...result, query, ...dates, results };
}
async function ai(user: User, question: string, mode: "general" | "study", verifiedContext = "", history: ConversationTurn[] = []) { const context = mode === "general" ? [GENERAL_CAPABILITIES_CONTEXT, verifiedContext].filter(Boolean).join("\n") : verifiedContext; const r = await fetch(`${URL}/functions/v1/telegram-ai`, { method: "POST", headers: { "content-type": "application/json", "x-lawhub-internal-key": KEY, "x-lawhub-user-id": user.user_id }, body: JSON.stringify({ question, mode, verifiedContext: context, history: history.slice(-12) }) }); const p = await r.json().catch(() => ({})); if (!r.ok || typeof p.answer !== "string") throw new Error("AI unavailable"); return p.answer as string; }
async function groups(user: User, text: string): Promise<string | null> { const g = await group(user.user_id); if (/\b(create|make|start)\b.{0,20}\bgroup\b/i.test(text)) { if (g) return "You are already in a group. Leave it before creating another one."; const { data: leader } = await db!.from("group_leaders").select("user_id").eq("user_id", user.user_id).limit(1).maybeSingle(); if (!leader) return "Only an approved group leader or administrator can create a group."; const name = text.replace(/\b(create|make|start|a|new|group|study)\b/gi, " ").replace(/\s+/g, " ").trim().slice(0, 80); if (!name) return "Tell me the name for the group."; const code = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase(); const { data: created, error } = await db!.from("study_groups").insert({ name, leader_id: user.user_id, invite_code: code }).select("id,name,invite_code").limit(1).maybeSingle(); if (error || !created) return safe(error); const author = await profile(user.user_id); await db!.from("study_group_members").insert({ group_id: created.id, user_id: user.user_id, display_name: author }); return `<b>Group created</b>\n\n${html(created.name)}\nInvite code: <code>${created.invite_code}</code>`; }
 if (/\b(join|enter)\b/i.test(text)) { if (g) return "You are already in a group. Leave it before joining another one."; const code = text.match(/\b[A-HJ-NP-Z2-9]{8}\b/i)?.[0]?.toUpperCase(); if (!code) return "Send the 8-character invite code, for example: join ABCD2345."; const { data: target } = await db!.from("study_groups").select("id,name").eq("invite_code", code).limit(1).maybeSingle(); if (!target) return "That group code was not recognised. Check it and try again."; const author = await profile(user.user_id); const { error } = await db!.from("study_group_members").insert({ group_id: target.id, user_id: user.user_id, display_name: author }); return error ? safe(error) : `You have joined <b>${html(target.name)}</b>.`; }
 if (/\b(leave|exit)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; if (g.leader_id === user.user_id) return "The group leader cannot leave the group."; const { error } = await db!.from("study_group_members").delete().eq("group_id", g.id).eq("user_id", user.user_id); return error ? safe(error) : `You have left <b>${html(g.name)}</b>.`; }
 if (/\b(members|who is in|people in)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; const { data } = await db!.from("study_group_members").select("display_name").eq("group_id", g.id).order("joined_at").limit(50); return `<b>${html(g.name)} members</b>\n\n${(data ?? []).map((x, i) => `${i + 1}. ${html(x.display_name)}`).join("\n") || "No members found."}`; }
 if (/\b(announcement|news|updates)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; const { data } = await db!.from("group_announcements").select("title,body,message,created_at,pinned,author_name").eq("group_id", g.id).order("created_at", { ascending: false }).limit(8); return data?.length ? `<b>Announcements</b>\n\n${data.map((x) => `${x.pinned ? "Pinned: " : ""}<b>${html(x.title)}</b>\n${html(x.body || x.message || "")}\n<small>By ${html(x.author_name || "Group leader")}</small>`).join("\n\n")}` : "There are no group announcements yet."; }
 if (/\b(shared|group)\b.{0,30}\b(materials?|resources?|recordings?)\b/i.test(text)) { if (!g) return "You are not currently in a study group."; const { data } = await db!.from("group_material_shares").select("title,share_scope,unit_name,content_kind").eq("group_id", g.id).order("created_at", { ascending: false }).limit(10); return data?.length ? `<b>Shared materials</b>\n\n${data.map((x) => `• <b>${html(x.title)}</b> — ${html(x.content_kind || "resource")}`).join("\n")}` : "Your group has not shared any materials yet."; } return null; }

async function handle(update: any) {
  const message = update.message;
  const chat = message?.chat?.id;
  const text = message?.text?.trim() ?? message?.caption?.trim() ?? "";
  const hasPhoto = Boolean(message?.photo?.length);
  if (!chat || (!text && !hasPhoto)) return;
  const user = await linked(chat);
  const history = user ? await recentConversation(chat) : [];
  await save(chat, user?.user_id ?? null, "inbound", text || "[photo]");
  const command = text.split(/\s+/)[0].toLowerCase();
  if (["/start", "/help"].includes(command)) return send(chat, user?.user_id ?? null, `<b>LawHub Legal Assistant</b>\n\nLink your account, then use Telegram to control your LawHub workspace.\n\n<b>Personal</b>\n• add, list, complete, and delete individual to-dos\n• show or add timetable items\n• show assignments\n• show or send direct messages\n\nTo delete one, say <i>delete task 2</i> after listing your to-dos, or <i>delete task: Read the Constitution</i>.\n\n<b>Events and admin</b>\n• check upcoming club events and save one to your to-do list\n• admins can review leader requests\n• admins can send a photo with a caption to publish a club poster\n\n<b>Groups</b>\n• create, join, leave, members, announcements, shared materials\n• check in to today’s open session\n\n<b>Study and research</b>\n• search Library papers, notes, and materials by topic or filters\n• find Kenyan judgments by topic, such as <i>find cases on negligence</i>\n• search court lists, such as <i>cases in Nairobi tomorrow</i> or <i>upcoming cases this week</i>\n• create Kahoot rooms or open Guided study, Dictionary, Daily Quiz, Legal Arena, Reels, or Transcription\n\nKahoot format:\n<code>create kahoot: Title | Topic\nQ1: Question | A; B; C; D | answer: 1</code>`);
  if (command === "/link") return send(chat, user?.user_id ?? null, await link(chat, text.split(/\s+/)[1] ?? "", message?.from?.first_name ?? null));
  if (isAccountLinkStatusQuestion(text)) {
    if (!user) return send(chat, null, "This Telegram chat is not linked to a LawHub account. Open LawHub → Telegram assistant to generate a fresh linking code.");
    try {
      return send(chat, user.user_id, html(await ai(user, text, "general", "Verified account-link fact: this Telegram chat is linked to the signed-in LawHub account.", history)));
    } catch (error) {
      console.error("Telegram account-status AI failed", error);
      return send(chat, user.user_id, "Yes. This Telegram chat is linked to your LawHub account. You can disconnect it from LawHub → Telegram assistant.");
    }
  }
  if (isCasualGreeting(text)) {
    if (!user) return send(chat, null, "Hi! I’m LawHub’s AI assistant. I can help with everyday questions and Kenyan law study. Link your LawHub account for personal features.");
    try { return send(chat, user.user_id, html(await ai(user, text, "general", "", history))); }
    catch (error) { console.error("Telegram greeting AI failed", error); return send(chat, user.user_id, "Hi! I’m LawHub’s assistant. I’m ready to help with questions or your studies."); }
  }
  if (!user) return send(chat, null, "Please link your LawHub account first in LawHub → Telegram assistant.");
  // An explicit Library request is an action, not a request for instructions.
  // Keep it ahead of the general how-to branch even when the wording contains
  // phrases such as “how do I find past papers”.
  if (isHowToQuestion(text) && !isExplicitLibrarySearch(text)) {
    const destination = featureLink(text);
    const featureName = destination?.match(/<b>(.*?)<\/b>/)?.[1];
    const featureUrl = destination?.match(/href="([^"]+)"/)?.[1];
    const featureContext = featureName ? `Verified matching LawHub feature: ${featureName}${featureUrl ? `. Direct URL: ${featureUrl}` : ""}` : "";
    try { return send(chat, user.user_id, html(await ai(user, text, "general", featureContext, history))); }
    catch (error) { console.error("Telegram how-to AI failed", error); return send(chat, user.user_id, safe(error, "I could not prepare those steps right now. Please try again shortly.")); }
  }
 try {
   const billInfo = await billOverview(db!, APP, text);
   if (billInfo?.response) return send(chat, user.user_id, billInfo.response);
   if (billInfo?.explanationContext) return send(chat, user.user_id, html(await ai(user, text, "study", billInfo.explanationContext, history)));
   const legalDocument = await findLegalDocument(db!, APP, text);
   if (legalDocument) return send(chat, user.user_id, legalDocument.response);
   if (hasPhoto) return send(chat, user.user_id, await postClubPoster(user, message));
   if (/\b(post|send|publish|make)\b.{0,25}\bannouncement\b/i.test(text)) return send(chat, user.user_id, await postAnnouncement(user, text));
   if (parseTodoDeleteRequest(text)) return send(chat, user.user_id, await todos(user, text));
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
   if (/\b(scheduled|upcoming|cause list|court schedule)\b/i.test(text) || (/\b(?:court|case|cases)\b/i.test(text) && /\b(?:today|tomorrow|this week|next week|this month|next month|next 14 days|next two weeks|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday|between\s+\d{4}-\d{2}-\d{2})\b/i.test(text))) {
     const result = await scheduledCases(user, text);
     const rows = result.results.map((x: any, i: number) => `${i + 1}. <b>${html(String(x.title ?? "Court schedule"))}</b>\n${html(String(x.court ?? "Kenyan court"))}${x.dateRange ? ` · ${html(String(x.dateRange))}` : ""}\n<a href="${html(String(x.url))}">Open official cause list</a>`);
     const range = `${result.fromDate} to ${result.toDate}`;
     return send(chat, user.user_id, rows.length ? `<b>Official scheduled court cases</b>\nDates searched: ${html(range)}\n\n${rows.join("\n\n")}\n\n<a href="https://causelist.court.go.ke/causelist">Open Judiciary portal</a>` : `No matching public cause lists were returned for ${html(range)}. Try another date range or open the <a href="https://causelist.court.go.ke/causelist">Judiciary portal</a>.`);
   }
   if (isExplicitLibrarySearch(text)) {
     const results = await library(text, user);
     if (!results.length) return send(chat, user.user_id, `No visible Library records matched all the topic/filter words in <i>${html(text)}</i>. Try a shorter topic or year.\n\n<a href="${APP}/library">Open the Library</a>`);
     return send(chat, user.user_id, `<b>LawHub Library results</b>\n\n${results.map((x: any, i: number) => {
       const details = [x.type, x.unit, x.course_code, x.exam_session, x.exam_year, x.paper_variant, x.topic, x.author].filter(Boolean).join(" · ");
       let sourceUrl = null;
       try { const parsed = new URL(String(x.url ?? "")); if (parsed.protocol === "https:" || parsed.protocol === "http:") sourceUrl = parsed.toString(); } catch { /* Keep the exact Library record link. */ }
       const itemUrl = `${APP}/library/materials/${encodeURIComponent(String(x.id))}`;
       return `${i + 1}. <b>${html(String(x.title ?? "Untitled material"))}</b>${details ? `\n${html(String(details))}` : ""}\n<a href="${html(itemUrl)}">Open exact document</a>${sourceUrl ? `\n<a href="${html(sourceUrl)}">Open original file</a>` : ""}`;
     }).join("\n\n")}`);
   }
   if (isCaseLawSearch(text)) {
     const result = await caseLawSearch(user, text);
     const rows = result.results.map((x: any, i: number) => `${i + 1}. <b>${html(String(x.title ?? "Kenyan judgment"))}</b>${x.citation ? `\n${html(String(x.citation))}` : ""}${x.court ? ` · ${html(String(x.court))}` : ""}${x.year ? ` · ${html(String(x.year))}` : ""}\n<a href="${html(String(x.url))}">Open official judgment</a>`);
     const searchUrl = `https://new.kenyalaw.org/search/?show-advanced-tab=1&nature=Judgment&q=${encodeURIComponent(result.query)}`;
     return send(chat, user.user_id, rows.length ? `<b>Kenya Law Case Laws results</b>\nQuery: ${html(result.query)}\n\n${rows.join("\n\n")}` : `No validated Kenyan judgment links matched <i>${html(result.query || text)}</i>.\n<a href="${searchUrl}">Open the official Kenya Law judgment search</a>`);
   }
   const gr = await groups(user, text); if (gr) return send(chat, user.user_id, gr);
   if (/\b(which|what|show|tell).{0,30}\b(group|groups)\b|\bmy group\b/i.test(text)) { const g = await group(user.user_id); return send(chat, user.user_id, g ? `<b>${html(g.name)}</b>` : "You are not currently in a LawHub study group."); }
   if (/\b(explain|analyse|analyze|legal|irac|what does)\b/i.test(text)) return send(chat, user.user_id, html(await ai(user, text, "study", "", history)));
   const destination = featureLink(text);
   if (destination && /\b(open|go|take me|show me)\b/i.test(text)) return send(chat, user.user_id, destination);
   if (destination && /\b(how|help|steps|where|use)\b/i.test(text)) {
     const featureName = destination.match(/<b>(.*?)<\/b>/)?.[1] ?? "LawHub feature";
     const featureUrl = destination.match(/href="([^"]+)"/)?.[1] ?? "";
     return send(chat, user.user_id, html(await ai(user, text, "general", `Verified LawHub page: ${featureName}. Direct URL: ${featureUrl}`, history)));
   }
   if (/\b(help|teach|guide|coach|study|revise|learn|understand|explain)\b/i.test(text) && /\b(study|revise|learn|understand|topic|subject|unit|chapter|exam|test|law|case|constitution|contract|tort|criminal|evidence|moot)\b/i.test(text)) return send(chat, user.user_id, html(await ai(user, `Act as my LawHub step-by-step study coach. Do not dump a complete lecture. Start by identifying the topic and my current level, then give me one small learning step, one active-recall question, and ask me to answer before continuing. Use Kenyan legal context where relevant and mention LawHub features only when useful. Student request: ${text}`, "study", "", history)));
   return send(chat, user.user_id, html(await ai(user, text, "general", "", history)));
 } catch (e) {
   console.error("Telegram request handling failed", e);
   try { await send(chat, user.user_id, safe(e)); }
   catch (deliveryError) { console.error("Telegram error reply could not be delivered", deliveryError); }
 }
}

Deno.serve(async (request) => { if (request.method === "GET") return new Response(JSON.stringify({ ok: true, service: "lawhub-telegram" }), { headers: { "content-type": "application/json" } }); if (request.method !== "POST") return new Response("POST only", { status: 405 }); if (!db || !BOT) return new Response("Not configured", { status: 503 }); if (SECRET && request.headers.get("x-telegram-bot-api-secret-token") !== SECRET) return new Response("Forbidden", { status: 403 }); let update: any; try { update = await request.json(); } catch { return new Response("Bad request", { status: 400 }); } try { await handle(update); } catch (e) { console.error(e); if (update.message?.chat?.id) await send(update.message.chat.id, null, safe(e)); } return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json" } }); });
