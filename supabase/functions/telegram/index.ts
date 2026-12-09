import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const TELEGRAM_API = "https://api.telegram.org/bot";
const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const webhookSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
const db = supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey) : null;

type TelegramUpdate = {
  message?: {
    chat?: { id?: number };
    text?: string;
    from?: { first_name?: string };
  };
};

type LibraryResult = {
  title: string;
  citation: string | null;
  url: string | null;
  kind: "Library material" | "Book or source";
};
type TelegramUser = { user_id: string; telegram_username: string | null };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function escapeTelegram(text: string) {
  return text.replace(/[&<>]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[character] ?? character));
}

async function telegram(method: string, body: Record<string, unknown>) {
  if (!botToken) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  const response = await fetch(`${TELEGRAM_API}${botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Telegram API returned ${response.status}`);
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
    for (const item of materials.data ?? []) {
      const key = String(item.id ?? item.title);
      const current = materialMatches.get(key);
      materialMatches.set(key, { item, score: (current?.score ?? 0) + 1 });
    }
    for (const item of documents.data ?? []) {
      const key = String(item.id ?? item.title);
      const current = documentMatches.get(key);
      documentMatches.set(key, { item, score: (current?.score ?? 0) + 1 });
    }
  }
  const materials = [...materialMatches.values()].sort((a, b) => b.score - a.score).slice(0, 6);
  const documents = [...documentMatches.values()].sort((a, b) => b.score - a.score).slice(0, 6);
  return [
    ...materials.map(({ item }) => ({ title: item.title, citation: [item.author, item.type, item.topic, item.source].filter(Boolean).join(" · ") || null, url: item.url ?? null, kind: "Library material" as const })),
    ...documents.map(({ item }) => ({ title: item.title, citation: item.citation ?? null, url: null, kind: "Book or source" as const })),
  ].slice(0, 8);
}

function caseSearchUrl(query: string) {
  return `https://kenyalaw.org/search/?q=${encodeURIComponent(query)}`;
}

async function reply(chatId: number, text: string) {
  return telegram("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true });
}
async function saveMessage(chatId: number, userId: string | null, direction: "inbound" | "outbound", message: string) {
  if (db) await db.from("telegram_conversations").insert({ telegram_chat_id: chatId, user_id: userId, direction, message: message.slice(0, 12000) });
}
async function sendReply(chatId: number, userId: string | null, text: string) {
  await reply(chatId, text);
  await saveMessage(chatId, userId, "outbound", text);
}
async function linkedUser(chatId: number): Promise<TelegramUser | null> {
  if (!db) return null;
  const { data } = await db.from("telegram_links").select("user_id,telegram_username").eq("telegram_chat_id", chatId).limit(1).maybeSingle();
  if (data) await db.from("telegram_links").update({ last_seen_at: new Date().toISOString() }).eq("telegram_chat_id", chatId);
  return data as TelegramUser | null;
}
async function linkCode(chatId: number, code: string, username: string | null) {
  if (!db) return "The LawHub database is unavailable.";
  const { data: link } = await db.from("telegram_link_codes").select("id,user_id").eq("code", code.trim().toUpperCase()).is("used_at", null).gt("expires_at", new Date().toISOString()).limit(1).maybeSingle();
  if (!link) return "That linking code is invalid or expired. Generate a new one in LawHub under Telegram assistant.";
  const { error } = await db.from("telegram_links").upsert({ telegram_chat_id: chatId, user_id: link.user_id, telegram_username: username, last_seen_at: new Date().toISOString() });
  if (error) return "I could not complete the link. Please generate a new code and try again.";
  await db.from("telegram_link_codes").update({ used_at: new Date().toISOString() }).eq("id", link.id);
  return "Your Telegram chat is now linked to LawHub. I can use your account permissions when answering personal questions.";
}
async function groupAnswer(userId: string) {
  if (!db) return "The LawHub database is unavailable.";
  const { data: membership } = await db.from("study_group_members").select("group_id,display_name,joined_at").eq("user_id", userId).limit(1).maybeSingle();
  if (!membership) return "You are not currently in a LawHub study group.";
  const { data: group } = await db.from("study_groups").select("name,created_at").eq("id", membership.group_id).limit(1).maybeSingle();
  const { count } = await db.from("study_group_members").select("group_id", { count: "exact", head: true }).eq("group_id", membership.group_id);
  return `<b>Your LawHub group</b>\n\n${escapeTelegram(group?.name ?? "Unnamed group")}\nMembers: ${count ?? 0}\nJoined: ${new Date(membership.joined_at).toLocaleDateString("en-GB")}`;
}

async function handleUpdate(update: TelegramUpdate) {
  const chatId = update.message?.chat?.id;
  const rawText = update.message?.text?.trim() ?? "";
  if (!chatId || !rawText) return;
  const user = await linkedUser(chatId);
  await saveMessage(chatId, user?.user_id ?? null, "inbound", rawText);

  const command = rawText.split(/\s+/, 1)[0].toLowerCase();
  if (command === "/start" || command === "/help") {
    await sendReply(chatId, "<b>LawHub Legal Assistant</b>\n\nSpeak naturally. Ask for books, materials, Kenyan cases, or your LawHub information.\n\nExamples:\n• books on breach of duty of care\n• materials on constitutional law\n• which group am I in?\n\nTo connect your account, open LawHub → Telegram assistant, generate a code, then send <code>/link LH-XXXXXXXXXX</code>.", user?.user_id ?? null);
    return;
  }
  if (command === "/link") {
    const code = rawText.split(/\s+/)[1] ?? "";
    await sendReply(chatId, await linkCode(chatId, code, update.message?.from?.first_name ?? null), user?.user_id ?? null);
    return;
  }
  if (/\b(which|what|show|tell).{0,30}\b(group|groups)\b|\bmy group\b/i.test(rawText)) {
    if (!user) { await sendReply(chatId, "Please link your LawHub account first. Open LawHub → Telegram assistant, generate a code, then send it here with /link.", null); return; }
    await sendReply(chatId, await groupAnswer(user.user_id), user.user_id);
    return;
  }

  const wantsCases = /\b(case|cases|case law|judgment|judgments|authority|authorities)\b/i.test(rawText);
  if (wantsCases) {
    const query = rawText.replace(/\b(find|search|give|me|kenyan|kenya|cases?|case law|judgments?|authorities?)\b/gi, " ").replace(/\s+/g, " ").trim() || rawText;
    await sendReply(chatId, `<b>Kenyan case-law search</b>\n\nI found the official Kenya Law search for: <i>${escapeTelegram(query)}</i>\n\n<a href="${caseSearchUrl(query)}">Open verified case-law results</a>\n\nThe result page is the authority. In-chat source-grounded explanations will use your linked LawHub account when the AI connector is enabled.`, user?.user_id ?? null);
    return;
  }

  const results = await searchLibrary(rawText);
  if (!results.length) {
    await sendReply(chatId, `I could not find a verified LawHub Library record for <i>${escapeTelegram(rawText)}</i>. Try a shorter topic, such as <i>negligence</i>, <i>land law</i>, or <i>constitutional law</i>.`, user?.user_id ?? null);
    return;
  }
  const lines = results.map((item, index) => {
    const link = item.url ? `\n<a href="${item.url}">Open LawHub source</a>` : "";
    return `${index + 1}. <b>${escapeTelegram(item.title)}</b>\n${escapeTelegram(item.citation ?? item.kind)}${link}`;
  });
  await sendReply(chatId, `<b>Verified LawHub results</b>\n\n${lines.join("\n\n")}\n\nAsk another topic to search again.`, user?.user_id ?? null);
}

Deno.serve(async (request) => {
  if (request.method === "GET") return json({ ok: true, service: "lawhub-telegram" });
  if (request.method !== "POST") return json({ error: "Telegram webhook accepts POST requests only." }, 405);
  if (!botToken || !db) return json({ error: "Telegram integration is not configured." }, 503);
  if (webhookSecret && request.headers.get("x-telegram-bot-api-secret-token") !== webhookSecret) return json({ error: "Forbidden" }, 403);
  let update: TelegramUpdate;
  try { update = await request.json(); } catch { return json({ error: "Invalid Telegram update." }, 400); }
  try { await handleUpdate(update); } catch (error) { console.error(error); }
  return json({ ok: true });
});
