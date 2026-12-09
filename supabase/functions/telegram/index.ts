import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const TELEGRAM_API = "https://api.telegram.org/bot";
const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const webhookSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
const db = supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey) : null;

type TelegramUpdate = { message?: { chat?: { id?: number }; text?: string; from?: { first_name?: string } } };
type LibraryResult = { title: string; citation: string | null; url: string | null; kind: "Library material" | "Book or source" };
type TelegramUser = { user_id: string; telegram_username: string | null };
type GroupContext = { id: string; name: string; invite_code: string; leader_id: string; membership: { display_name: string; joined_at: string } };

function json(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }); }
function escapeTelegram(text: string) { return text.replace(/[&<>]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[character] ?? character)); }
function friendlyError(error: unknown, fallback = "I could not complete that request. Please try again in a moment.") {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/permission|only the group leader|approved group leader|not allowed/i.test(message)) return "You do not have permission to do that. A group leader or administrator may need to help.";
  if (/invite|code not found|invalid.*code/i.test(message)) return "That group code was not recognised. Check the code and try again.";
  if (/already belong|already in a group/i.test(message)) return "You are already in a group. Leave it before joining or creating another one.";
  if (/leader cannot leave/i.test(message)) return "The group leader cannot leave the group. Delete the group or ask an administrator to manage it.";
  if (/capacity|maximum|full/i.test(message)) return "That group is full. Ask the group leader about another group.";
  if (/timeout|deadline|provider|api key|database|uuid|relation|column|supabase/i.test(message)) return fallback;
  return message.length > 0 && message.length < 180 ? message : fallback;
}
async function telegram(method: string, body: Record<string, unknown>) {
  if (!botToken) throw new Error("Telegram is not configured");
  const response = await fetch(`${TELEGRAM_API}${botToken}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error("Telegram delivery failed");
  return response.json();
}
function searchTerms(query: string) {
  const ignored = new Set(["find", "search", "show", "give", "me", "some", "the", "a", "an", "on", "about", "for", "with", "from", "materials", "material", "books", "book", "lawhub", "please"]);
  return [...new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter((term) => term.length >= 3 && !ignored.has(term)))].slice(0, 8);
}
async function searchLibrary(query: string): Promise<LibraryResult[]> {
  if (!db) return [];
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const materialMatches = new Map<string, { item: { title: string; author: string | null; type: string; topic: string; source: string; url: string | null }; score: number }>();
  const documentMatches = new Map<string, { item: { title: string; citation: string | null }; score: number }>();
  for (const term of terms) {
    const pattern = `%${term}%`;
    const [materials, documents] = await Promise.all([
      db.from("materials").select("id,title,author,type,topic,source,url").or(`title.ilike.${pattern},author.ilike.${pattern},topic.ilike.${pattern},type.ilike.${pattern},source.ilike.${pattern}`).order("date", { ascending: false }).limit(30),
      db.from("ai_documents").select("id,title,citation").eq("scope", "library").or(`title.ilike.${pattern},citation.ilike.${pattern}`).order("created_at", { ascending: false }).limit(30),
    ]);
    for (const item of materials.data ?? []) { const key = String(item.id ?? item.title); const current = materialMatches.get(key); materialMatches.set(key, { item, score: (current?.score ?? 0) + 1 }); }
    for (const item of documents.data ?? []) { const key = String(item.id ?? item.title); const current = documentMatches.get(key); documentMatches.set(key, { item, score: (current?.score ?? 0) + 1 }); }
  }
  return [...[...materialMatches.values()].sort((a, b) => b.score - a.score).slice(0, 6).map(({ item }) => ({ title: item.title, citation: [item.author, item.type, item.topic, item.source].filter(Boolean).join(" · ") || null, url: item.url ?? null, kind: "Library material" as const })), ...[...documentMatches.values()].sort((a, b) => b.score - a.score).slice(0, 6).map(({ item }) => ({ title: item.title, citation: item.citation ?? null, url: null, kind: "Book or source" as const }))].slice(0, 8);
}
function caseSearchUrl(query: string) { return `https://kenyalaw.org/search/?q=${encodeURIComponent(query)}`; }
async function reply(chatId: number, text: string) { return telegram("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }); }
async function saveMessage(chatId: number, userId: string | null, direction: "inbound" | "outbound", message: string) { if (db) await db.from("telegram_conversations").insert({ telegram_chat_id: chatId, user_id: userId, direction, message: message.slice(0, 12000) }); }
async function sendReply(chatId: number, userId: string | null, text: string) { await reply(chatId, text); await saveMessage(chatId, userId, "outbound", text); }
async function linkedUser(chatId: number): Promise<TelegramUser | null> {
  if (!db) return null;
  const { data } = await db.from("telegram_links").select("user_id,telegram_username").eq("telegram_chat_id", chatId).limit(1).maybeSingle();
  if (data) await db.from("telegram_links").update({ last_seen_at: new Date().toISOString() }).eq("telegram_chat_id", chatId);
  return data as TelegramUser | null;
}
async function linkCode(chatId: number, code: string, username: string | null) {
  if (!db) return "The LawHub service is temporarily unavailable.";
  const { data: link } = await db.from("telegram_link_codes").select("id,user_id").eq("code", code.trim().toUpperCase()).is("used_at", null).gt("expires_at", new Date().toISOString()).limit(1).maybeSingle();
  if (!link) return "That linking code is invalid or expired. Generate a new one in LawHub under Telegram assistant.";
  const { error } = await db.from("telegram_links").upsert({ telegram_chat_id: chatId, user_id: link.user_id, telegram_username: username, last_seen_at: new Date().toISOString() });
  if (error) return "I could not complete the link. Please generate a new code and try again.";
  await db.from("telegram_link_codes").update({ used_at: new Date().toISOString() }).eq("id", link.id);
  return "Your Telegram chat is now linked to LawHub. I can use your account permissions for personal questions.";
}
async function groupContext(userId: string): Promise<GroupContext | null> {
  if (!db) return null;
  const { data: membership } = await db.from("study_group_members").select("group_id,display_name,joined_at").eq("user_id", userId).limit(1).maybeSingle();
  if (!membership) return null;
  const { data: group } = await db.from("study_groups").select("id,name,invite_code,leader_id").eq("id", membership.group_id).limit(1).maybeSingle();
  return group ? { ...group, membership: { display_name: membership.display_name, joined_at: membership.joined_at } } as GroupContext : null;
}
async function groupAnswer(userId: string) {
  const context = await groupContext(userId);
  if (!context) return "You are not currently in a LawHub study group.";
  const { count } = await db!.from("study_group_members").select("group_id", { count: "exact", head: true }).eq("group_id", context.id);
  return `<b>Your LawHub group</b>\n\n${escapeTelegram(context.name)}\nMembers: ${count ?? 0}\nJoined: ${new Date(context.membership.joined_at).toLocaleDateString("en-GB")}`;
}
function inviteCode() { const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const bytes = crypto.getRandomValues(new Uint8Array(8)); return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join(""); }
async function groupAction(userId: string, text: string): Promise<string | null> {
  if (!db) return "The LawHub service is temporarily unavailable.";
  const normalized = text.toLowerCase();
  const current = await groupContext(userId);
  if (/\b(create|make|start)\b.{0,20}\b(group|study group)\b/i.test(text)) {
    if (current) return "You are already in a group. Leave it before creating another one.";
    const { data: leader } = await db.from("group_leaders").select("user_id").eq("user_id", userId).limit(1).maybeSingle();
    if (!leader) return "Only an approved group leader or administrator can create a study group.";
    const name = text.replace(/\b(create|make|start|a|the|new|group|study)\b/gi, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name) return "Tell me the name you want to give the group.";
    const { data: account } = await db.from("user_directory").select("display_name").eq("user_id", userId).limit(1).maybeSingle();
    const { data: created, error } = await db.from("study_groups").insert({ name, leader_id: userId, invite_code: inviteCode() }).select("id,name,invite_code").limit(1).maybeSingle();
    if (error || !created) return friendlyError(error, "I could not create the group. Please try again.");
    const { error: memberError } = await db.from("study_group_members").insert({ group_id: created.id, user_id: userId, display_name: account?.display_name ?? "Group leader" });
    if (memberError) { await db.from("study_groups").delete().eq("id", created.id); return friendlyError(memberError, "I could not finish creating the group."); }
    return `<b>Group created</b>\n\n${escapeTelegram(created.name)}\nInvite code: <code>${escapeTelegram(created.invite_code)}</code>\nShare this code with the people you want to invite.`;
  }
  if (/\b(join|enter)\b.{0,30}\b(group|study group)\b/i.test(text) || /\b(join)\b/i.test(normalized)) {
    if (current) return "You are already in a group. Leave it before joining another one.";
    const code = (text.match(/\b[A-HJ-NP-Z2-9]{8}\b/i)?.[0] ?? "").toUpperCase();
    if (!code) return "Send the 8-character group invite code, for example: join group ABCD2345.";
    const { data: group } = await db.from("study_groups").select("id,name").eq("invite_code", code).limit(1).maybeSingle();
    if (!group) return "That group code was not recognised. Check the code and try again.";
    const { data: account } = await db.from("user_directory").select("display_name").eq("user_id", userId).limit(1).maybeSingle();
    const { error } = await db.from("study_group_members").insert({ group_id: group.id, user_id: userId, display_name: account?.display_name ?? "Member" });
    if (error) return friendlyError(error, "I could not join that group. Please check the code and try again.");
    return `You have joined <b>${escapeTelegram(group.name)}</b>.`;
  }
  if (/\b(leave|exit)\b.{0,20}\b(group|study group)\b/i.test(text) || /^leave$/i.test(normalized)) {
    if (!current) return "You are not currently in a study group.";
    if (current.leader_id === userId) return "The group leader cannot leave the group. Delete the group or ask an administrator to manage it.";
    const { error } = await db.from("study_group_members").delete().eq("group_id", current.id).eq("user_id", userId);
    if (error) return friendlyError(error, "I could not remove you from the group.");
    return `You have left <b>${escapeTelegram(current.name)}</b>.`;
  }
  if (/\b(members|who is in|people in)\b/i.test(text)) {
    if (!current) return "You are not currently in a study group.";
    const { data } = await db.from("study_group_members").select("display_name").eq("group_id", current.id).order("joined_at", { ascending: true }).limit(50);
    return `<b>${escapeTelegram(current.name)} members</b>\n\n${(data ?? []).map((member, index) => `${index + 1}. ${escapeTelegram(member.display_name)}`).join("\n") || "No members found."}`;
  }
  if (/\b(announcement|announcements|news|updates)\b/i.test(text)) {
    if (!current) return "You are not currently in a study group.";
    const { data } = await db.from("group_announcements").select("title,body,message,created_at,pinned").eq("group_id", current.id).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(8);
    if (!data?.length) return "There are no group announcements yet.";
    return `<b>Announcements for ${escapeTelegram(current.name)}</b>\n\n${data.map((item) => `${item.pinned ? "Pinned: " : ""}<b>${escapeTelegram(item.title)}</b>\n${escapeTelegram(item.body || item.message || "")}\n<i>${new Date(item.created_at).toLocaleDateString("en-GB")}</i>`).join("\n\n")}`;
  }
  if (/\b(shared|share|group)\b.{0,30}\b(materials?|resources?|recordings?)\b/i.test(text)) {
    if (!current) return "You are not currently in a study group.";
    const { data } = await db.from("group_material_shares").select("title,share_scope,unit_name,content_kind,created_at").eq("group_id", current.id).order("created_at", { ascending: false }).limit(10);
    if (!data?.length) return "Your group has not shared any materials yet.";
    return `<b>Shared materials</b>\n\n${data.map((item) => `• <b>${escapeTelegram(item.title)}</b>\n  ${escapeTelegram(item.content_kind === "resource" ? "Resource" : item.content_kind.replace("_", " "))} · ${escapeTelegram(item.share_scope === "unit" ? item.unit_name ?? "unit" : item.share_scope)}\n  <i>${new Date(item.created_at).toLocaleDateString("en-GB")}</i>`).join("\n\n")}`;
  }
  return null;
}
async function askLawHubAi(userId: string, text: string): Promise<string> {
  const response = await fetch(`${supabaseUrl}/functions/v1/ai`, { method: "POST", headers: { "Content-Type": "application/json", "x-lawhub-internal-key": serviceRoleKey, "x-lawhub-user-id": userId }, body: JSON.stringify({ feature: "chat", mode: "auto", messages: [{ role: "user", content: text }] }) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.answer !== "string" && typeof payload.text !== "string") throw new Error("AI response unavailable");
  return String(payload.answer ?? payload.text);
}
async function handleUpdate(update: TelegramUpdate) {
  const chatId = update.message?.chat?.id;
  const rawText = update.message?.text?.trim() ?? "";
  if (!chatId || !rawText) return;
  const user = await linkedUser(chatId);
  await saveMessage(chatId, user?.user_id ?? null, "inbound", rawText);
  const command = rawText.split(/\s+/, 1)[0].toLowerCase();
  if (command === "/start" || command === "/help") { await sendReply(chatId, user?.user_id ?? null, "<b>LawHub Legal Assistant</b>\n\nSpeak naturally. Ask for books, materials, Kenyan cases, group information, or a legal explanation.\n\nTo connect your account, open LawHub → Telegram assistant, generate a code, then send <code>/link LH-XXXXXXXXXX</code>."); return; }
  if (command === "/link") { await sendReply(chatId, user?.user_id ?? null, await linkCode(chatId, rawText.split(/\s+/)[1] ?? "", update.message?.from?.first_name ?? null)); return; }
  const groupIntent = /\b(create|make|start|join|enter|leave|exit|members|who is in|people in|announcement|announcements|news|updates|shared|share|group)\b/i.test(rawText) && (/\b(group|members|announcements?|updates?|materials?|resources?|recordings?)\b/i.test(rawText) || /\b[A-HJ-NP-Z2-9]{8}\b/i.test(rawText) || /^leave$/i.test(rawText));
  if (groupIntent && !user) { await sendReply(chatId, null, "Please link your LawHub account first. Open LawHub → Telegram assistant, generate a code, then send it here with /link."); return; }
  const groupResponse = user ? await groupAction(user.user_id, rawText) : null;
  if (groupResponse) { await sendReply(chatId, user?.user_id ?? null, groupResponse); return; }
  if (/\b(which|what|show|tell).{0,30}\b(group|groups)\b|\bmy group\b/i.test(rawText)) { await sendReply(chatId, user?.user_id ?? null, user ? await groupAnswer(user.user_id) : "Please link your LawHub account first. Open LawHub → Telegram assistant, generate a code, then send it here with /link."); return; }
  if (/\b(explain|analyse|analyze|answer|what does|legal explanation|irac)\b/i.test(rawText) && user) {
    try { await sendReply(chatId, user.user_id, escapeTelegram(await askLawHubAi(user.user_id, rawText))); } catch (error) { console.error(error); await sendReply(chatId, user.user_id, "I could not prepare a source-grounded explanation just now. Please try again shortly or use the LawHub assistant directly."); }
    return;
  }
  const wantsCases = /\b(case|cases|case law|judgment|judgments|authority|authorities)\b/i.test(rawText);
  if (wantsCases) { const query = rawText.replace(/\b(find|search|give|me|kenyan|kenya|cases?|case law|judgments?|authorities?)\b/gi, " ").replace(/\s+/g, " ").trim() || rawText; await sendReply(chatId, user?.user_id ?? null, `<b>Kenyan case-law search</b>\n\nI found the official Kenya Law search for: <i>${escapeTelegram(query)}</i>\n\n<a href="${caseSearchUrl(query)}">Open verified case-law results</a>`); return; }
  const results = await searchLibrary(rawText);
  if (!results.length) { await sendReply(chatId, user?.user_id ?? null, `I could not find a verified LawHub Library record for <i>${escapeTelegram(rawText)}</i>. Try a shorter topic, such as <i>negligence</i>, <i>land law</i>, or <i>constitutional law</i>.`); return; }
  const lines = results.map((item, index) => `${index + 1}. <b>${escapeTelegram(item.title)}</b>\n${escapeTelegram(item.citation ?? item.kind)}${item.url ? `\n<a href="${item.url}">Open LawHub source</a>` : ""}`);
  await sendReply(chatId, user?.user_id ?? null, `<b>Verified LawHub results</b>\n\n${lines.join("\n\n")}\n\nAsk another topic to search again.`);
}
Deno.serve(async (request) => {
  if (request.method === "GET") return json({ ok: true, service: "lawhub-telegram" });
  if (request.method !== "POST") return json({ error: "Telegram webhook accepts POST requests only." }, 405);
  if (!botToken || !db) return json({ error: "Telegram integration is not configured." }, 503);
  if (webhookSecret && request.headers.get("x-telegram-bot-api-secret-token") !== webhookSecret) return json({ error: "Forbidden" }, 403);
  let update: TelegramUpdate;
  try { update = await request.json(); } catch { return json({ error: "Invalid Telegram update." }, 400); }
  try { await handleUpdate(update); } catch (error) { console.error(error); const chatId = update.message?.chat?.id; if (chatId) await sendReply(chatId, null, friendlyError(error)); }
  return json({ ok: true });
});
