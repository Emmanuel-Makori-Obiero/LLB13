export function isAccountLinkStatusQuestion(text: string): boolean {
  const normalized = text.trim().toLowerCase().replace(/[’]/g, "'");
  return /\b(?:are you|am i|is this(?: telegram)?|is my telegram)\b.{0,60}\b(?:linked|connected)\b.{0,40}\b(?:my )?(?:lawhub )?account\b/i.test(normalized)
    || /\b(?:my )?(?:lawhub )?account\b.{0,35}\b(?:linked|connected)\b/i.test(normalized)
    || /\b(?:telegram|this chat)\b.{0,35}\b(?:linked|connected)\b/i.test(normalized);
}

export function isCasualGreeting(text: string): boolean {
  return /^(?:hi|hello|hey|hiya|howdy|good morning|good afternoon|good evening)(?:[\s,!.?]+(?:how are you(?: today)?|how is it going|how's it going|what's up|how are things))?[\s!.?]*$/i.test(text.trim());
}

export function isHowToQuestion(text: string): boolean {
  return /\b(?:how do i|how can i|how should i|how to|what steps(?: do i| should i)?|help me (?:learn|know|figure out) how)\b/i.test(text.trim());
}

export function isExplicitLibrarySearch(text: string): boolean {
  return /\b(?:search|find|look up)\b.{0,45}\b(?:library|materials?|resources?)\b/i.test(text)
    || /\b(?:library|materials?|resources?)\b.{0,45}\b(?:search|find|look up)\b/i.test(text)
    || /\b(?:search|find|look up|show|get)\b.{0,55}\b(?:past papers?|lecture notes?|class notes?|study notes?)\b/i.test(text)
    || /\b(?:past papers?|lecture notes?|class notes?|study notes?)\b.{0,45}\b(?:on|about|for|in)\b/i.test(text)
    || /\b(?:what|how)\s+about\b.{0,55}\b(?:past papers?|lecture notes?|class notes?|study notes?)\b/i.test(text);
}

export type TodoDeleteRequest =
  | { kind: "number"; value: number }
  | { kind: "title"; value: string }
  | { kind: "missing" };

export function parseTodoDeleteRequest(text: string): TodoDeleteRequest | null {
  const deletion = /\b(?:delete|remove|erase|clear)\b[\s\S]{0,40}\b(?:to[- ]?dos?|tasks?|reminders?)\b/i.test(text);
  if (!deletion) return null;

  const numbered = text.match(/\b(?:to[- ]?dos?|tasks?|reminders?)\s*(?:#|(?:number|no\.?)\s*)?(\d+)\b/i);
  if (numbered) return { kind: "number", value: Number(numbered[1]) };

  const title = text.match(/\b(?:to[- ]?dos?|tasks?|reminders?)\s*(?:(?:called|named|titled)\s+|[:\-—]\s*)(.+)$/i)
    ?? text.match(/\b(?:to[- ]?dos?|tasks?|reminders?)\s+(.+)$/i);
  if (title?.[1]?.trim()) {
    const value = title[1].trim().replace(/\s+(?:from|on)\s+(?:my\s+)?(?:to[- ]?do|task)\s+list$/i, "").trim();
    if (value && !/^(?:list|my list|all|everything|all tasks?)$/i.test(value)) return { kind: "title", value };
  }

  return { kind: "missing" };
}
