import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import "./home-search.css";

type FeatureMatch = { id: string; title: string };

type FeatureAlias = FeatureMatch & { aliases: string[] };

const featureCatalog: FeatureAlias[] = [
  { id: "library", title: "Library", aliases: ["books", "book", "reading materials", "past papers", "resources", "materials", "readings"] },
  { id: "reels", title: "Law Reels", aliases: ["watch videos", "short lessons", "video lessons", "videos", "reels"] },
  { id: "daily-case", title: "Daily Case", aliases: ["case of the day", "irac practice", "daily case", "revise a case", "case practice"] },
  { id: "timetable", title: "Timetable", aliases: ["schedule", "classes", "lessons", "calendar", "class timetable"] },
  { id: "assignments", title: "Assignments", aliases: ["assignments", "coursework", "homework", "my assignment"] },
  { id: "assistant", title: "Study assistant", aliases: ["ai help", "ask a question", "legal question", "study help", "study assistant"] },
  { id: "groups", title: "Study groups", aliases: ["groups", "classmates", "study together", "join a group", "study group"] },
  { id: "constitution", title: "Constitution", aliases: ["constitution", "constitutional law", "constitution reader"] },
  { id: "acts", title: "Acts", aliases: ["legislation", "laws", "statutes", "acts"] },
  { id: "cases", title: "Case law", aliases: ["court decisions", "judgments", "case decisions", "case law", "kenyan cases"] },
  { id: "daily-quiz", title: "Daily Quiz", aliases: ["quiz", "test myself", "practice questions", "questions to practise"] },
  { id: "todos", title: "My to-do", aliases: ["to-do", "todo", "tasks", "things to do", "task list"] },
  { id: "features", title: "More Features", aliases: ["more tools", "all features", "other features", "feature list"] },
  { id: "research", title: "Research writer", aliases: ["research", "legal research", "write research", "research paper"] },
  { id: "legal-process", title: "Legal what-ifs", aliases: ["legal what-if", "legal what if", "hypothetical legal problem", "hypotheticals"] },
  { id: "arena", title: "Games Hub", aliases: ["games", "debate", "legal games", "debating"] },
  { id: "dictionary", title: "Law dictionary", aliases: ["dictionary", "legal meaning", "define a legal word", "legal terms"] },
  { id: "acts", title: "Acts", aliases: ["bills", "proposed law", "bill"] },
  { id: "penal-code", title: "Penal Code", aliases: ["penal code", "criminal law code", "criminal code"] },
  { id: "scheduled-cases", title: "Scheduled cases", aliases: ["court calendar", "upcoming cases", "upcoming hearings", "court schedule"] },
  { id: "opportunities", title: "Career research", aliases: ["career", "opportunities", "legal jobs", "law jobs"] },
];

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
}

const substantiveQuestion = /\b(what is|what are|explain|define|describe|discuss|role of|meaning of|why does|how does|article \d+|section \d+|analyse|analyze|summari[sz]e|principle|legal basis|is it lawful)\b/i;
const navigationIntent = /\b(where|find|open|access|use|navigate|show me|take me|go to|how do i|how can i|looking for|want to|need|help me)\b/i;

export function findHomeFeature(query: string): FeatureMatch | null {
  const normalized = normalize(query);
  if (!normalized || (substantiveQuestion.test(normalized) && !navigationIntent.test(normalized))) return null;
  const matches = featureCatalog
    .flatMap((feature) => [{ feature, phrase: feature.title }, ...feature.aliases.map((alias) => ({ feature, phrase: alias }))])
    .filter(({ phrase }) => normalized === normalize(phrase) || normalized.includes(normalize(phrase)))
    .sort((a, b) => normalize(b.phrase).length - normalize(a.phrase).length);
  return matches[0]?.feature ? { id: matches[0].feature.id, title: matches[0].feature.title } : null;
}

function openGuide(query: string) {
  window.dispatchEvent(new CustomEvent("g13:open-lawyer-agent", {
    detail: {
      prompt: `The user searched LawHub for: "${query}". First determine whether this is a request to find or use a LawHub feature. If it is, identify the closest available feature using its exact page or button name. If it is a substantive law, academic, research, coursework, case, statute, committee, or legal-concept question, answer it directly and do not give platform-navigation guidance unless the user asks for it. Never claim that an unavailable feature exists. Keep platform guidance separate from subject teaching.`,
    },
  }));
}

export default function HomeFeatureSearch({ setPage }: { setPage: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const clean = query.trim();
    if (!clean) {
      setFeedback("Type a feature or question first.");
      return;
    }
    const match = findHomeFeature(clean);
    if (match) {
      setFeedback(`Opening ${match.title}`);
      setPage(match.id);
      return;
    }
    setFeedback("I’m asking the LawHub Guide to help with that.");
    openGuide(clean);
  };

  return <div className="home-feature-search">
    <div className="home-feature-search-copy">
      <strong>Find your next step</strong>
      <span>Find a LawHub feature or ask the LawHub Guide.</span>
    </div>
    <form onSubmit={submit} role="search" aria-label="Search LawHub features">
      <label htmlFor="home-feature-search-input">Search LawHub</label>
      <div className="home-feature-search-row">
        <Search size={16} aria-hidden="true" />
        <input id="home-feature-search-input" value={query} onChange={(event) => { setQuery(event.target.value); if (feedback) setFeedback(""); }} placeholder="What are you looking for?" aria-describedby="home-feature-search-help home-feature-search-feedback" />
        <button type="submit">Find</button>
      </div>
    </form>
    <small id="home-feature-search-help">Try “past papers”, “debate”, “case law”, or ask a legal question.</small>
    {feedback && <p id="home-feature-search-feedback" role="status" aria-live="polite">{feedback}</p>}
  </div>;
}
