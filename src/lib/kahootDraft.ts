export type KahootDraftQuestion = {
  prompt: string;
  choices: string[];
  correct_index: number;
  explanation: string;
  time_seconds: number;
};

export type KahootDraft = {
  version: 2;
  title: string;
  topic: string;
  questions: KahootDraftQuestion[];
  updatedAt: string;
};

export const KAHOOT_DRAFT_PREFIX = "lawhub-kahoot-draft";

export function kahootDraftStorageKey(userId: string | null | undefined) {
  return `${KAHOOT_DRAFT_PREFIX}:${userId || "guest"}`;
}

export function parseKahootDraft(raw: string | null): KahootDraft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<KahootDraft>;
    if (
      value.version !== 2 ||
      typeof value.title !== "string" ||
      typeof value.topic !== "string" ||
      !Array.isArray(value.questions) ||
      value.questions.length < 1 ||
      value.questions.length > 20 ||
      typeof value.updatedAt !== "string"
    ) return null;
    const questions = value.questions.map((item) => {
      const question = item as Partial<KahootDraftQuestion>;
      if (
        typeof question.prompt !== "string" ||
        !Array.isArray(question.choices) ||
        question.choices.length !== 4 ||
        !question.choices.every((choice) => typeof choice === "string") ||
        !Number.isInteger(question.correct_index) ||
        Number(question.correct_index) < 0 ||
        Number(question.correct_index) > 3 ||
        typeof question.explanation !== "string" ||
        !Number.isFinite(question.time_seconds) ||
        Number(question.time_seconds) < 5 ||
        Number(question.time_seconds) > 120
      ) return null;
      return {
        prompt: question.prompt,
        choices: [...question.choices],
        correct_index: question.correct_index,
        explanation: question.explanation,
        time_seconds: question.time_seconds,
      };
    });
    if (questions.some((question) => question === null)) return null;
    return { version: 2, title: value.title, topic: value.topic, questions: questions as KahootDraftQuestion[], updatedAt: value.updatedAt };
  } catch {
    return null;
  }
}

export function serializeKahootDraft(draft: KahootDraft) {
  return JSON.stringify(draft);
}

export function draftHasContent(draft: KahootDraft) {
  return Boolean(draft.title.trim() || draft.topic.trim() || draft.questions.some((question) => question.prompt.trim() || question.choices.some((choice) => choice.trim())));
}
