import { Search } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { askAI } from "./lib/ai";
import "./home-search.css";

type FeatureMatch = { id: string; title: string };
type FeatureAlias = FeatureMatch & { aliases: string[]; description: string };

type ScoredMatch = FeatureAlias & { score: number; reasons: string[] };

// This is deliberately phrased in the same language students use when searching.
// Keep ids aligned with App.tsx's setPage routes.
const featureCatalog: FeatureAlias[] = [
  {
    id: "library",
    title: "Library",
    aliases: [
      "books",
      "book",
      "reading materials",
      "past papers",
      "resources",
      "materials",
      "readings",
      "find a book",
    ],
    description:
      "Read books, notes, statutes, cases and past papers in the shared Library.",
  },
  {
    id: "reels",
    title: "Law Reels",
    aliases: [
      "watch videos",
      "short lessons",
      "video lessons",
      "videos",
      "reels",
    ],
    description: "Watch short law lessons and educational videos.",
  },
  {
    id: "daily-case",
    title: "Daily Case",
    aliases: [
      "case of the day",
      "irac practice",
      "daily case",
      "revise a case",
      "case practice",
    ],
    description: "Study and analyse a daily legal case.",
  },
  {
    id: "timetable",
    title: "Timetable",
    aliases: [
      "schedule",
      "classes",
      "lessons",
      "calendar",
      "class timetable",
      "when is class",
    ],
    description: "View the group class timetable and lessons.",
  },
  {
    id: "assignments",
    title: "Assignments",
    aliases: [
      "coursework",
      "homework",
      "my assignment",
      "submitted assignments",
    ],
    description: "View and manage class assignments.",
  },
  {
    id: "assignment-helper",
    title: "AI assignment helper",
    aliases: [
      "assignment help",
      "write an assignment",
      "book review",
      "book review help",
      "coursework help",
    ],
    description: "Work on assignments and source-grounded book reviews.",
  },
  {
    id: "assistant",
    title: "Study assistant",
    aliases: [
      "ai help",
      "ask a question",
      "legal question",
      "study help",
      "study assistant",
      "explain this",
    ],
    description:
      "Ask study and Kenyan-law questions with source-aware AI help.",
  },
  {
    id: "groups",
    title: "Groups",
    aliases: [
      "group",
      "groups",
      "study group",
      "study groups",
      "classmates",
      "study together",
      "join a group",
      "open a group",
      "create a group",
    ],
    description: "Join or work with classmates in study groups.",
  },
  {
    id: "clubs",
    title: "Law Clubs",
    aliases: ["club", "law club", "society", "student society"],
    description: "Find and participate in Law Clubs.",
  },
  {
    id: "group-attendance",
    title: "Group attendance",
    aliases: [
      "group register",
      "class attendance",
      "attendance for group",
      "mark attendance",
    ],
    description: "View or manage group attendance.",
  },
  {
    id: "constitution",
    title: "Constitution",
    aliases: ["constitution", "constitutional law", "constitution reader"],
    description: "Read and search the Constitution of Kenya.",
  },
  {
    id: "acts",
    title: "Acts",
    aliases: ["legislation", "laws", "statutes", "acts", "law of kenya"],
    description: "Read Kenyan Acts and legislation.",
  },
  {
    id: "bills",
    title: "Bills",
    aliases: ["bill", "proposed law", "proposed laws", "parliament bills"],
    description: "Browse proposed laws and Bills.",
  },
  {
    id: "cases",
    title: "Case law",
    aliases: [
      "court decisions",
      "judgments",
      "case decisions",
      "case law",
      "kenyan cases",
      "find a case",
    ],
    description: "Search Kenyan case law and court decisions.",
  },
  {
    id: "daily-quiz",
    title: "Daily Quiz",
    aliases: [
      "quiz",
      "test myself",
      "practice questions",
      "questions to practise",
      "daily questions",
    ],
    description: "Practise with the daily quiz and earn points.",
  },
  {
    id: "leaderboard",
    title: "Leaderboard",
    aliases: [
      "rank",
      "rankings",
      "points ranking",
      "streak ranking",
      "leaderboard",
    ],
    description: "See points, streaks and member rankings.",
  },
  {
    id: "todos",
    title: "My to-do",
    aliases: [
      "to-do",
      "todo",
      "tasks",
      "things to do",
      "task list",
      "reminders",
    ],
    description: "Manage personal study tasks and to-dos.",
  },
  {
    id: "features",
    title: "More Features",
    aliases: [
      "more tools",
      "all features",
      "other features",
      "feature list",
      "what can this app do",
    ],
    description: "Browse the complete list of LawHub features.",
  },
  {
    id: "research",
    title: "Research writer",
    aliases: [
      "research",
      "legal research",
      "write research",
      "research paper",
      "research assignment",
    ],
    description: "Plan and write a legal research project.",
  },
  {
    id: "legal-process",
    title: "Legal what-ifs",
    aliases: [
      "legal what-if",
      "legal what if",
      "hypothetical legal problem",
      "hypotheticals",
      "what should i do legally",
    ],
    description: "Work through practical Kenyan-law what-if questions.",
  },
  {
    id: "arena",
    title: "Games Hub",
    aliases: ["games", "debate", "legal games", "debating", "moot game"],
    description: "Play legal games, debates and advocacy challenges.",
  },
  {
    id: "dictionary",
    title: "Law dictionary",
    aliases: [
      "dictionary",
      "legal meaning",
      "define a legal word",
      "legal terms",
      "meaning of a word",
    ],
    description: "Look up legal terms and definitions.",
  },
  {
    id: "penal-code",
    title: "Penal Code",
    aliases: [
      "penal code",
      "criminal law code",
      "criminal code",
      "criminal offences",
    ],
    description: "Read and search the Penal Code.",
  },
  {
    id: "scheduled-cases",
    title: "Scheduled cases",
    aliases: [
      "court calendar",
      "upcoming cases",
      "upcoming hearings",
      "court schedule",
    ],
    description: "View scheduled and upcoming court cases.",
  },
  {
    id: "opportunities",
    title: "Career research",
    aliases: [
      "career",
      "opportunities",
      "legal jobs",
      "law jobs",
      "internship",
      "attachment",
      "scholarship",
    ],
    description:
      "Find legal careers, internships, attachments and opportunities.",
  },
  {
    id: "scanner",
    title: "Scan & notes",
    aliases: [
      "scan",
      "scanner",
      "scan notes",
      "take a picture of notes",
      "ocr",
    ],
    description: "Scan documents and turn them into study notes.",
  },
  {
    id: "guide",
    title: "Guided study",
    aliases: [
      "guided study",
      "study plan",
      "learn step by step",
      "revision plan",
    ],
    description: "Follow a guided, source-grounded study plan.",
  },
  {
    id: "exam-review",
    title: "Exam review",
    aliases: [
      "exam analysis",
      "review an exam",
      "past paper analysis",
      "marking guide",
    ],
    description: "Analyse an exam paper question by question.",
  },
  {
    id: "review",
    title: "Review notes",
    aliases: [
      "review notes",
      "correct notes",
      "check my notes",
      "notes review",
    ],
    description: "Review and improve uploaded notes.",
  },
  {
    id: "course-outline",
    title: "Course planner",
    aliases: [
      "course planner",
      "course outline",
      "syllabus",
      "plan my course",
      "class plan",
    ],
    description: "Turn a course outline into a practical study planner.",
  },
  {
    id: "transcribe",
    title: "Transcribe",
    aliases: [
      "transcription",
      "convert audio to text",
      "audio to text",
      "transcribe recording",
    ],
    description: "Transcribe audio and recordings.",
  },
  {
    id: "growth",
    title: "Growth studio",
    aliases: ["growth", "personal growth", "learning growth"],
    description: "Track learning growth and development.",
  },
  {
    id: "counsellor",
    title: "Counsellor",
    aliases: ["counsellor", "counselor", "talk to someone", "wellbeing"],
    description: "Access the student counsellor space.",
  },
];

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(value: string) {
  const stopWords = new Set([
    "a",
    "an",
    "and",
    "for",
    "i",
    "in",
    "me",
    "my",
    "of",
    "on",
    "please",
    "the",
    "to",
    "want",
    "what",
    "with",
  ]);
  return new Set(
    normalize(value)
      .split(" ")
      .filter((token) => token.length > 1 && !stopWords.has(token)),
  );
}

function scoreFeatures(query: string): ScoredMatch[] {
  const normalized = normalize(query);
  const queryTokens = tokens(normalized);
  return featureCatalog
    .map((feature) => {
      const phrases = [feature.title, ...feature.aliases].map(normalize);
      const reasons: string[] = [];
      let score = 0;
      for (const phrase of phrases) {
        if (!phrase) continue;
        if (normalized === phrase) {
          score = Math.max(score, 100);
          reasons.push(`exact phrase “${phrase}”`);
          continue;
        }
        if (normalized.includes(phrase)) {
          score = Math.max(score, 75 + Math.min(15, phrase.length / 10));
          reasons.push(`contains “${phrase}”`);
        }
        const phraseTokens = tokens(phrase);
        const overlap = [...phraseTokens].filter((token) =>
          queryTokens.has(token),
        );
        if (overlap.length) {
          const coverage = overlap.length / phraseTokens.size;
          score = Math.max(
            score,
            25 + coverage * 45 + (overlap.length > 1 ? 10 : 0),
          );
          reasons.push(`shares ${overlap.join(", ")}`);
        }
      }
      // Give a modest boost when the query describes an action that matches the feature.
      if (
        /\b(open|find|show|go|access|use|join|create|read|watch|study|search|look|want|need)\b/.test(
          normalized,
        )
      )
        score += 2;
      return { ...feature, score, reasons: [...new Set(reasons)].slice(0, 2) };
    })
    .filter((feature) => feature.score >= 25)
    .sort((a, b) => b.score - a.score);
}

export function findHomeFeature(query: string): FeatureMatch | null {
  const best = scoreFeatures(query)[0];
  return best && best.score >= 72 ? { id: best.id, title: best.title } : null;
}

function parseRouterAnswer(
  answer: string,
  candidates: FeatureAlias[],
): FeatureMatch | null {
  const cleaned = answer
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned) as { featureId?: unknown };
    const id = typeof parsed.featureId === "string" ? parsed.featureId : "";
    const found =
      candidates.find((candidate) => candidate.id === id) ??
      featureCatalog.find((candidate) => candidate.id === id);
    return found ? { id: found.id, title: found.title } : null;
  } catch {
    const found = candidates.find((candidate) =>
      new RegExp(
        `\\b${candidate.id.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}\\b`,
        "i",
      ).test(answer),
    );
    return found ? { id: found.id, title: found.title } : null;
  }
}

async function askFeatureRouter(
  query: string,
  candidates: ScoredMatch[],
): Promise<FeatureMatch | null> {
  const candidateList = (
    candidates.length
      ? candidates
      : featureCatalog.map((feature) => ({ ...feature, score: 0, reasons: [] }))
  )
    .slice(0, candidates.length ? 6 : featureCatalog.length)
    .map((feature) => ({
      id: feature.id,
      title: feature.title,
      description: feature.description,
    }));
  const result = await askAI({
    feature: "chat",
    mode: "general",
    messages: [
      {
        role: "user",
        content: `You are LawHub's internal feature router. Do not answer the user's legal or academic question. Compare the user's request with the available LawHub features and choose the single best destination. If none is a genuine LawHub feature request, return null. Return ONLY JSON in this exact shape: {"featureId":"one listed id or null","reason":"short reason"}. User request: ${query}\nAvailable features: ${JSON.stringify(candidateList)}`,
      },
    ],
  });
  return parseRouterAnswer(
    result.answer,
    candidates.length ? candidates : featureCatalog,
  );
}

export default function HomeFeatureSearch({
  setPage,
  compact = false,
}: {
  setPage: (id: string) => void;
  compact?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState("");
  const [searching, setSearching] = useState(false);
  const candidateCount = useMemo(() => scoreFeatures(query).length, [query]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = query.trim();
    if (!clean || searching) {
      if (!clean) setFeedback("Type what you want to find first.");
      return;
    }
    const candidates = scoreFeatures(clean);
    setSearching(true);
    setFeedback(
      candidates.length > 1
        ? "Comparing the closest LawHub features…"
        : "Finding the right LawHub feature…",
    );
    try {
      const match =
        candidates.length === 1 && candidates[0].score >= 72
          ? { id: candidates[0].id, title: candidates[0].title }
          : await askFeatureRouter(clean, candidates);
      if (match) {
        setFeedback(`Opening ${match.title}`);
        setPage(match.id);
      } else {
        setFeedback(
          "I couldn’t find a matching LawHub feature. Try describing what you want to read, practise, create, or join.",
        );
      }
    } catch {
      const fallback =
        candidates[0] && candidates[0].score >= 50
          ? { id: candidates[0].id, title: candidates[0].title }
          : null;
      if (fallback) {
        setFeedback(`Opening ${fallback.title}`);
        setPage(fallback.id);
      } else {
        setFeedback(
          "Feature search is temporarily unavailable. Try a feature name such as Library, Groups, Daily Quiz, or Case law.",
        );
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <div
      className={`home-feature-search${compact ? " home-feature-search-compact" : ""}`}
    >
      {!compact && (
        <div className="home-feature-search-copy">
          <strong>Find your next step</strong>
          <span>
            Describe what you want to do and LawHub will open the right feature.
          </span>
        </div>
      )}
      <form onSubmit={submit} role="search" aria-label="Search LawHub features">
        <label htmlFor="home-feature-search-input">Search LawHub</label>
        <div className="home-feature-search-row">
          <Search size={16} aria-hidden="true" />
          <input
            id="home-feature-search-input"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              if (feedback) setFeedback("");
            }}
            placeholder={
              compact
                ? "Describe what you want to do (e.g., find a case, open study group)…"
                : "e.g. I want to open a group"
            }
            aria-describedby="home-feature-search-help home-feature-search-feedback"
            disabled={searching}
          />
          <button type="submit" disabled={searching}>
            {searching ? "Finding…" : compact ? "Ask LawHub" : "Find"}
          </button>
        </div>
      </form>
      {!compact && (
        <small id="home-feature-search-help">
          Try “open a group”, “find a case”, “read past papers”, or “plan my
          course”.
          {candidateCount > 0
            ? ` ${candidateCount} possible feature${candidateCount === 1 ? "" : "s"} detected.`
            : ""}
        </small>
      )}
      {feedback && (
        <p id="home-feature-search-feedback" role="status" aria-live="polite">
          {feedback}
        </p>
      )}
    </div>
  );
}
