const LIBRARY_STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "can", "do", "for", "find", "from", "get", "give", "hub", "i", "in", "into", "is", "it", "law", "lawhub", "legal", "library", "look", "me", "materials", "material", "my", "of", "on", "or", "please", "resources", "resource", "search", "show", "some", "the", "to", "up", "want", "what", "with", "would", "you",
]);

const LIBRARY_FIELDS = [
  "title", "topic", "unit", "course_code", "exam_session", "paper_variant", "type", "author", "source", "exam_year",
] as const;

const LIBRARY_CONTENT_FIELD_COUNT = 6;
const LIBRARY_GENERIC_TERMS = new Set(["case", "cases", "class", "guide", "lecture", "material", "materials", "note", "notes", "paper", "papers", "resource", "resources", "study", "textbook"]);

function normalized(value: unknown): string {
  return String(value ?? "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function editDistance(left: string, right: string): number {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const above = row[j];
      row[j] = left[i - 1] === right[j - 1] ? diagonal : Math.min(row[j] + 1, row[j - 1] + 1, diagonal + 1);
      diagonal = above;
    }
  }
  return row[right.length];
}

export function librarySearchTerms(text: string): string[] {
  return [...new Set(normalized(text).split(/\s+/).filter((word) => {
    if (word.length < 2 || LIBRARY_STOP_WORDS.has(word)) return false;
    if (/^(?:find|search|look|show|open|get)$/.test(word)) return false;
    return true;
  }).map((word) => word.length > 5 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word))].slice(0, 8);
}

export function rankLibraryMaterials<T extends Record<string, unknown>>(materials: T[], terms: string[]): T[] {
  if (!terms.length) return [];
  const ranked: Array<{ item: T; score: number }> = [];
  for (const item of materials) {
    const fields = LIBRARY_FIELDS.map((field) => normalized(item[field]));
    const haystack = fields.join(" ");
    const contentHaystack = fields.slice(0, LIBRARY_CONTENT_FIELD_COUNT).join(" ");
    const words = [...new Set(haystack.split(/\s+/).filter(Boolean))];
    let score = 0;
    let matched = true;
    let topicalMatch = false;
    for (const term of terms) {
      let best = 0;
      for (let index = 0; index < LIBRARY_FIELDS.length; index += 1) {
        const field = fields[index];
        if (!field) continue;
        const weight = index === 0 ? 9 : index < 6 ? 6 : index === 6 ? 4 : 1;
        if (field.split(/\s+/).some((word) => word === term)) best = Math.max(best, weight + 3);
        else if (field.includes(term)) best = Math.max(best, weight);
      }
      if (!best && term.length > 2) {
        const distanceLimit = Math.max(1, Math.floor(term.length * 0.34));
        if (words.some((word) => word.length > 2 && editDistance(term, word) <= distanceLimit)) best = 1;
      }
      if (!best) { matched = false; break; }
      if (!LIBRARY_GENERIC_TERMS.has(term) && (contentHaystack.split(/\s+/).some((word) => word === term) || contentHaystack.includes(term))) topicalMatch = true;
      score += best;
    }
    // Generic descriptors such as "notes" or "past paper" must never be
    // enough to return an unrelated unit. At least one query term must match
    // the title/topic/unit/course metadata, not only author, type, or source.
    if (!matched || !topicalMatch) continue;
    const type = normalized(item.type);
    if (terms.includes("past") && terms.includes("paper") && type.includes("paper")) score += 8;
    ranked.push({ item, score });
  }
  return ranked.sort((a, b) => b.score - a.score || String(a.item.title ?? "").localeCompare(String(b.item.title ?? ""))).map(({ item }) => item);
}

const CASE_SEARCH_STOP_WORDS = new Set([
  "a", "about", "all", "and", "any", "are", "authority", "authorities", "case", "cases", "case-law", "concerning", "find", "for", "give", "i", "in", "judgment", "judgments", "kenya", "kenyan", "law", "laws", "list", "look", "me", "of", "on", "please", "precedent", "precedents", "regarding", "relating", "report", "reports", "search", "show", "some", "the", "to", "up", "what", "with", "you",
]);

export function normalizeCaseSearchQuery(text: string): string {
  return [...new Set(normalized(text).split(/\s+/).filter((word) => word.length > 1 && !CASE_SEARCH_STOP_WORDS.has(word)))].join(" ").slice(0, 180).trim();
}

export function isCaseLawSearch(text: string): boolean {
  return /\b(?:find|search|look\s+up|show|give\s+me|list)\b.{0,60}\b(?:cases?|judgments?|authorities|precedents?)\b/i.test(text)
    || /\b(?:find|search|look\s+up|show|give\s+me|list)\b.{0,60}\bcase\s+law\b/i.test(text)
    || /\b(?:cases?|case\s+law|judgments?|authorities|precedents?)\b.{0,40}\b(?:on|about|for|regarding|in)\b/i.test(text);
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function scheduledCaseWindow(text: string, now = new Date()): { fromDate: string; toDate: string } {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  const lower = text.toLowerCase();
  const datePair = lower.match(/between\s+(\d{4}-\d{2}-\d{2})\s+(?:and|to)\s+(\d{4}-\d{2}-\d{2})/);
  if (datePair) return { fromDate: datePair[1], toDate: datePair[2] };
  const singleDate = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (singleDate) return { fromDate: singleDate[1], toDate: singleDate[1] };
  if (/\btomorrow\b/.test(lower) && /\bthis\s+week\b/.test(lower)) {
    const fromDate = addDays(today, 1);
    const day = new Date(`${today}T00:00:00Z`).getUTCDay();
    return { fromDate, toDate: addDays(today, (7 - day) % 7) };
  }
  if (/\bnext\s+week\b/.test(lower)) {
    const day = new Date(`${today}T00:00:00Z`).getUTCDay();
    const daysUntilNextMonday = ((8 - day) % 7) || 7;
    const fromDate = addDays(today, daysUntilNextMonday);
    return { fromDate, toDate: addDays(fromDate, 6) };
  }
  if (/\bthis\s+month\b/.test(lower)) {
    const monthEnd = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
    return { fromDate: today, toDate: monthEnd.toISOString().slice(0, 10) };
  }
  if (/\bnext\s+month\b/.test(lower)) {
    const monthStart = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    monthStart.setUTCMonth(monthStart.getUTCMonth() + 1);
    const fromDate = monthStart.toISOString().slice(0, 10);
    const monthEnd = new Date(monthStart);
    monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
    return { fromDate, toDate: monthEnd.toISOString().slice(0, 10) };
  }
  if (/\bthis\s+week\b/.test(lower)) {
    const day = new Date(`${today}T00:00:00Z`).getUTCDay();
    const daysUntilSunday = (7 - day) % 7;
    return { fromDate: today, toDate: addDays(today, daysUntilSunday) };
  }
  const weekday = lower.match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/)?.[1];
  if (weekday) {
    const wanted = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(weekday);
    const day = new Date(`${today}T00:00:00Z`).getUTCDay();
    const offset = (wanted - day + 7) % 7 || 7;
    const date = addDays(today, offset);
    return { fromDate: date, toDate: date };
  }
  if (/\bweekend\b/.test(lower)) {
    const day = new Date(`${today}T00:00:00Z`).getUTCDay();
    const offset = day === 6 ? 0 : day === 0 ? 0 : 6 - day;
    const fromDate = addDays(today, offset);
    return { fromDate, toDate: addDays(fromDate, 1) };
  }
  if (/\btomorrow\b/.test(lower)) {
    const date = addDays(today, 1);
    return { fromDate: date, toDate: date };
  }
  if (/\btoday\b/.test(lower)) return { fromDate: today, toDate: today };
  if (/\bnext\s+14\s+days\b/.test(lower)) return { fromDate: today, toDate: addDays(today, 14) };
  if (/\bnext\s+two\s+weeks\b/.test(lower)) return { fromDate: today, toDate: addDays(today, 14) };
  if (/\bupcoming\b/.test(lower)) return { fromDate: today, toDate: addDays(today, 30) };
  return { fromDate: today, toDate: today };
}

export function scheduledCaseLocationQuery(text: string): string {
  const location = text.match(/\b(?:in|at|near)\s+(?:the\s+)?((?:nairobi|milimani|mombasa|kisumu|nakuru|eldoret|kiambu|nyeri|meru|embu|thika|machakos|kakamega|garissa|nyahururu)(?:\s+(?:law\s+)?courts?)?)\b/i)?.[1]
    ?? text.match(/\b(nairobi|milimani|mombasa|kisumu|nakuru|eldoret|kiambu|nyeri|meru|embu|thika|machakos|kakamega|garissa|nyahururu)\b/i)?.[1]
    ?? "";
  const courtType = text.match(/\b(high\s+court|court\s+of\s+appeal|magistrates?|employment\s+and\s+labour|environment\s+and\s+land)\b/i)?.[1] ?? "";
  return [location, courtType, "cause list"].filter(Boolean).join(" ").slice(0, 180);
}
