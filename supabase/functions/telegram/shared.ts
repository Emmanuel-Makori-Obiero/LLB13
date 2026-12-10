export type ChatTurn = { role: "user" | "assistant"; content: string };

const HISTORY_REDACTIONS = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  /\b(?:\+?\d[\d\s().-]{7,}\d)\b/g,
  /\b\d{6,}\b/g,
  /\b[A-Z]{1,3}\d{5,12}\b/gi,
  /\b(?:my|national)\s+(?:identity\s+)?(?:id\s+)?(?:number|no\.?|serial)\s*(?:is|:)?\s*[A-Z0-9-]+/gi,
  /\b(?:my name is|name is|i am|i'm)\s+[A-Z][A-Z'-]+(?:\s+[A-Z][A-Z'-]+)?/gi,
];

const SEARCH_STOP_WORDS = new Set([
  "a", "about", "after", "all", "am", "an", "and", "are", "as", "at", "be", "been", "before", "being", "can", "could", "did", "do", "does", "find", "for", "from", "get", "give", "had", "has", "have", "help", "how", "i", "if", "in", "is", "it", "look", "me", "my", "of", "on", "or", "please", "search", "show", "should", "steps", "tell", "that", "the", "this", "to", "want", "was", "what", "when", "where", "which", "who", "with", "would", "you", "your", "just", "today", "latest", "news", "update", "updates", "breaking", "current", "recent",
]);

const SAFE_PUBLIC_SEARCH_TERMS = new Set([
  "Kenya", "Kenyan", "Basic", "Education", "Bill", "Bills", "Clause", "Section", "Article", "Articles", "Act", "Acts", "Parliament", "President", "Ruto", "William", "Raila", "Odinga", "Kindiki", "Kithure", "Gachagua", "Rigathi", "Mudavadi", "Musalia", "Wetangula", "Moses", "Constitution", "Government", "Public", "Participation", "Court", "Judiciary", "Huduma", "National", "Registration", "Bureau", "Identity", "Identification", "Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Nyeri", "Kakamega", "Garissa", "Meru", "Machakos", "Kiambu", "Reuters", "BBC", "AP",
  "Economy", "Economic", "Economics", "Business", "Finance", "Financial", "Markets", "Inflation", "Trade", "Technology", "Tech", "Science", "Health", "Sports", "Football", "Climate", "Environment", "Energy", "Agriculture", "World", "Africa", "Culture", "Entertainment", "Security", "Transport", "Infrastructure", "AI", "Artificial", "Intelligence", "OpenAI", "Google", "Apple", "Microsoft", "Samsung", "Tesla",
]);

export const VERIFIED_TELEGRAM_NEWS_DOMAINS = [
  // Kenya and East Africa
  "nation.africa", "standardmedia.co.ke", "citizen.digital", "the-star.co.ke", "businessdailyafrica.com", "capitalfm.co.ke", "kbc.co.ke", "ntvkenya.co.ke", "ktnnews.com", "theeastafrican.co.ke", "peopledaily.digital", "tuko.co.ke", "kenyans.co.ke", "theelephant.info",
  "businessdailyafrica.com", "thekenyatimes.com", "kenyanwallstreet.com", "mwakilishi.com", "mpasho.co.ke", "pulselive.co.ke", "nairobinews.nation.africa", "theexchange.africa",
  // Africa and international public broadcasters
  "reuters.com", "apnews.com", "bbc.com", "bbc.co.uk", "aljazeera.com", "dw.com", "france24.com", "rfi.fr", "voanews.com", "africanews.com", "allafrica.com", "theafricareport.com", "euronews.com", "sky.com", "theconversation.com", "afro.who.int", "who.int", "ilo.org",
  // Established general and business publishers
  "theguardian.com", "nytimes.com", "washingtonpost.com", "cnn.com", "npr.org", "pbs.org", "abcnews.go.com", "cbsnews.com", "nbcnews.com", "cnbc.com", "ft.com", "bloomberg.com", "time.com", "politico.com", "economist.com", "forbes.com", "fortune.com", "marketwatch.com", "businessinsider.com", "investing.com",
  // Technology, science, health, sport, and education publishers
  "techcrunch.com", "theverge.com", "wired.com", "arstechnica.com", "zdnet.com", "engadget.com", "technologyreview.com", "sciencemag.org", "nature.com", "scientificamerican.com", "statnews.com", "medicalnewstoday.com", "espn.com", "skysports.com", "theathletic.com", "olympics.com", "fifa.com", "insidehighered.com", "chronicle.com", "edweek.org", "educationweek.org",
  // Kenyan and East-African public institutions frequently surfaced by Google News
  "health.go.ke", "education.go.ke", "mod.go.ke", "parliament.go.ke", "president.go.ke", "judiciary.go.ke", "knbs.or.ke", "centralbank.go.ke", "kbc.co.ke", "mmust.ac.ke",
] as const;

export function parseTelegramCommand(text: string): string {
  return (text.trim().split(/\s+/)[0] ?? "").split("@")[0].toLowerCase();
}

export function isPrivateTelegramAccountCommand(text: string, privateChat: boolean): boolean {
  return privateChat && ["/link", "/unlink", "/status"].includes(parseTelegramCommand(text));
}

export function hasExplicitGroupContext(text: string): boolean {
  return /\bgroup\b/i.test(text) || /\b[A-HJ-NP-Z2-9]{8}\b/i.test(text);
}

export function classifyTelegramNewsIntent(text: string): "news" | "group-announcements" | null {
  if (/\bannouncements?\b/i.test(text) || (hasExplicitGroupContext(text) && /\b(?:news|updates?)\b/i.test(text))) {
    return "group-announcements";
  }
  const explicitNews = /\b(?:news|headlines?)\b/i.test(text);
  const currentNewsPhrase = /\b(?:latest|breaking|today|current|recent|this week|what happened|just (?:signed|passed|announced)|new bill|new act)\b/i.test(text);
  const currentNewsTopic = /\b(?:Kenya|Kenyan|bill|act|president|Ruto|parliament|government|signed|signing)\b/i.test(text);
  if (explicitNews || (currentNewsPhrase && currentNewsTopic && !hasExplicitGroupContext(text))) return "news";
  return null;
}

export function isNaturalUnlinkRequest(text: string): boolean {
  return /\b(?:unlink|disconnect|unpair)\b/i.test(text) && !/\b(?:article|device|file|image|citation|contract|accounting)\b/i.test(text)
    || /\bremove\b.{0,30}\b(?:telegram|account|chat|link)\b/i.test(text);
}

export function isGreeting(text: string): boolean {
  const value = text.trim();
  return /^(?:hi|hello|hey|hiya|howdy)(?:\s+there)?(?:\s*[,!.?]?\s*(?:how are you|how(?:'s| is) it going|what's up|how do you do))?[!.?]*$/i.test(value)
    || /^(?:good morning|good afternoon|good evening)(?:\s+there)?[!.?]*$/i.test(value);
}

export function isAccountLinkStatusQuestion(text: string): boolean {
  return /\b(?:am i|are you|is this (?:telegram )?chat|is my account)\b.{0,70}\b(?:linked|connected|link status)\b/i.test(text)
    || /\b(?:is|am|are)\b.{0,35}\b(?:this\s+)?(?:telegram\s+)?(?:bot|chat|account)\b.{0,35}\b(?:linked|connected)\b/i.test(text)
    || /\b(?:check|show|tell me)\b.{0,24}\b(?:telegram )?(?:account )?link status\b/i.test(text);
}

export function isGroupMembersRequest(text: string): boolean {
  return /\bmembers?\b.{0,30}\b(?:my|the|our)\s+(?:lawhub\s+)?(?:study\s+)?group\b/i.test(text)
    || /\bmembers?\b.{0,30}\b(?:lawhub|study)\s+(?:study\s+)?group\b/i.test(text)
    || /\b(?:my|the|our)\s+(?:lawhub\s+)?(?:study\s+)?group\b.{0,30}\b(?:members?|roster)\b/i.test(text)
    || /\b(?:lawhub|study)\s+(?:study\s+)?group\b.{0,30}\b(?:members?|roster)\b/i.test(text)
    || /\bwho(?:'s| is)\s+in\s+(?:(?:my|the|our)\s+(?:lawhub\s+)?(?:study\s+)?group|(?:lawhub|study)\s+(?:study\s+)?group)\b/i.test(text)
    || /\bpeople\s+in\s+(?:(?:my|the|our)\s+(?:lawhub\s+)?(?:study\s+)?group|(?:lawhub|study)\s+(?:study\s+)?group)\b/i.test(text)
    || /\bgroup\s+roster\b/i.test(text);
}

export function isReferentialFollowup(text: string): boolean {
  return /\b(?:it|that|this|those|these|the above|the previous|same clause|same section)\b/i.test(text)
    || /^\s*(?:summari[sz]e|in summary|explain (?:again|simply|it|that|this)?|what does it mean)\b/i.test(text);
}

export function sanitizeHistory(turns: ChatTurn[], limit = 6, contentLimit = 1600): ChatTurn[] {
  return turns
    .filter((turn) => (turn.role === "user" || turn.role === "assistant") && typeof turn.content === "string")
    .map((turn) => {
      let content = turn.content
        .replace(/\/(?:link|unlink|start|help|status)\b[^\n]*/gi, " ")
        .replace(/\b(?:message|dm|send)\s+@?[a-z0-9._-]{3,60}\s*[:\-][^\n]*/gi, " ");
      for (const pattern of HISTORY_REDACTIONS) content = content.replace(pattern, "[private detail]");
      return { role: turn.role, content: content.replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, contentLimit) };
    })
    .filter((turn) => turn.content.length > 0)
    .slice(-limit);
}

export function topicOnlySearchQuery(question: string, allowProperNouns = false): string {
  let safe = question
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
    .replace(/\b(?:my name is|name is|i am|i'm)\s+[A-Z][A-Z'-]+(?:\s+[A-Z][A-Z'-]+)?/gi, " ")
    .replace(/\b(?:\+?\d[\d\s().-]{7,}\d)\b/g, " ")
    .replace(/\b\d{6,}\b/g, " ")
    .replace(/\b[A-Z]{1,3}\d{5,12}\b/gi, " ")
    .replace(/\b(?:my|national)\s+(?:identity\s+)?(?:id\s+)?(?:number|no\.?|serial)\s*(?:is|:)?\s*[A-Z0-9-]+/gi, " ");
  const words = safe.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
  const terms = words.filter((word) => {
    if (SEARCH_STOP_WORDS.has(word.toLowerCase())) return false;
    return allowProperNouns || !/^[A-Z][a-z]{2,}$/.test(word) || SAFE_PUBLIC_SEARCH_TERMS.has(word);
  }).slice(0, 12);
  return terms.join(" ").slice(0, 180).trim();
}

export function isAllowedTelegramNewsImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    return url.protocol === "https:" && !url.username && !url.password && !url.port
      && VERIFIED_TELEGRAM_NEWS_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export function formatTelegramSourceList(sources: Array<{ tag?: unknown; title?: unknown; url?: unknown; publishedAt?: unknown; kind?: unknown }>): string {
  const lines = sources.slice(0, 10).flatMap((source) => {
    const title = String(source.title ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 220);
    if (!title) return [];
    let url = "";
    try {
      const parsed = new URL(String(source.url ?? ""));
      if (parsed.protocol === "https:" && !parsed.username && !parsed.password && !parsed.port) url = parsed.toString();
    } catch { /* sources without a public link are omitted from the linked list */ }
    if (!url) return [];
    const tag = String(source.tag ?? "Source").replace(/[\r\n]+/g, " ").slice(0, 12);
    const published = String(source.publishedAt ?? "").match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    const label = source.kind === "public_experience" ? " (unverified personal account)" : "";
    return [`${tag}${label}: ${title}${published ? ` (${published})` : ""}\n${url}`];
  });
  return lines.length ? `\n\nSources\n${lines.join("\n\n")}` : "";
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x([\da-f]{1,6});/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .replace(/&#(\d{1,7});/g, (_match, decimal: string) => {
      const code = Number.parseInt(decimal, 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    });
}

export function htmlToTelegramPlainText(value: string): string {
  return decodeHtmlEntities(value
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1 ($2)")
    .replace(/<a\b[^>]*href\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a\s*>/gi, (_match, _quote, href: string, label: string) => `${label} (${href})`)
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6]|section|article)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " "))
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function splitTelegramText(value: string, limit = 3600): string[] {
  const text = value.trim();
  if (!text) return [];
  const characters = Array.from(text);
  const chunks: string[] = [];
  while (characters.length > limit) {
    let cut = limit;
    for (let i = limit - 1; i > Math.floor(limit * 0.65); i -= 1) {
      if (characters[i] === "\n") { cut = i; break; }
    }
    if (cut === limit) {
      for (let i = limit - 1; i > Math.floor(limit * 0.65); i -= 1) {
        if (/\s/.test(characters[i])) { cut = i; break; }
      }
    }
    chunks.push(characters.slice(0, cut).join("").trim());
    characters.splice(0, cut);
    while (characters.length && /\s/.test(characters[0])) characters.shift();
  }
  if (characters.length) chunks.push(characters.join("").trim());
  return chunks.filter(Boolean);
}
