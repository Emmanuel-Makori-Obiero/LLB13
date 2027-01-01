import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, CheckSquare, Clock3, FileText, Library, MessageCircle, Newspaper, Sparkles, Users } from "lucide-react";
import type { Assignment, Lesson, Todo } from "./data/types";
import ClubPosterCarousel from "./ClubPosterCarousel";
import CurrentPlanBadge from "./CurrentPlanBadge";
import HomeDesktop from "./HomeDesktop";
import HomeFeatureSearch from "./HomeFeatureSearch";
import { CartoonIllustration } from "./cartoon-illustrations";
import FocusTimer from "./FocusTimer";
import "./home-groups.css";
import "./home-focused.css";

type Props = {
  name: string;
  learnerLevel: string;
  learningPreference: string;
  lessons: Lesson[];
  todos: Todo[];
  assignments: Assignment[];
  userId: string | null;
  unreadMessages: number;
  setPage: (id: string) => void;
  design?: "old" | "new";
};

const localDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const shortTime = (time?: string | null) => (time ? time.slice(0, 5) : "Today");

const levelLabels: Record<string, string> = {
  "llb-year-1": "First year",
  "llb-year-2": "Second year",
  "llb-year-3": "Third year",
  "llb-year-4": "Fourth year",
  masters: "Masters / LL.M.",
  phd: "PhD / doctoral",
  "prefer-not-to-say": "Not specified",
};

const preferenceLabels: Record<string, string> = {
  guided: "Step-by-step support",
  balanced: "A balanced mix",
  challenge: "Challenge mode",
};

const mobileFeatureLinks = [
  { id: "timetable", label: "Timetable", icon: CalendarDays },
  { id: "reels", label: "Law Reels", icon: Sparkles },
  { id: "library", label: "Library", icon: Library },
  { id: "news", label: "News", icon: Newspaper },
  { id: "assignments", label: "Assignments", icon: FileText },
  { id: "assistant", label: "Study assistant", icon: Sparkles },
  { id: "groups", label: "Study groups", icon: Users },
  { id: "more-features", label: "More features", icon: BookOpen },
];

export default function Home(props: Props) {
  const design = props.design ?? "old";
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches,
  );

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const updateViewport = () => setIsMobile(media.matches);
    updateViewport();
    media.addEventListener("change", updateViewport);
    return () => media.removeEventListener("change", updateViewport);
  }, []);

  if (!isMobile && design === "new") return <HomeDesktop {...props} />;

  const { name, learnerLevel, learningPreference, lessons, todos, assignments, unreadMessages, setPage } = props;
  const now = new Date();
  const dateKey = localDateKey(now);
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const todayLessons = lessons
    .filter((lesson) => lesson.lesson_date === dateKey)
    .sort((a, b) => (a.start_time ?? "").localeCompare(b.start_time ?? ""));
  const nextLessons = lessons
    .filter((lesson) => lesson.lesson_date > dateKey)
    .sort((a, b) => `${a.lesson_date} ${a.start_time ?? ""}`.localeCompare(`${b.lesson_date} ${b.start_time ?? ""}`))
    .slice(0, 2);
  const schedule = [
    ...todayLessons.map((lesson) => ({ ...lesson, dateLabel: shortTime(lesson.start_time) })),
    ...nextLessons.map((lesson) => ({ ...lesson, dateLabel: shortDate(lesson.lesson_date) })),
  ].slice(0, 3);
  const openTodos = todos.filter((item) => !item.completed).slice(0, 2);
  const activeAssignments = assignments.filter((item) => item.status !== "Completed").slice(0, 2);
  const nextSteps = [
    ...openTodos.map((item) => ({
      id: `todo-${item.id}`,
      title: item.title,
      detail: item.due ? `To-do · Due ${item.due}` : "To-do",
      icon: CheckSquare,
      destination: "todos",
    })),
    ...activeAssignments.map((item) => ({
      id: `assignment-${item.id}`,
      title: item.title,
      detail: item.due ? `Assignment · Due ${item.due}` : "Assignment",
      icon: FileText,
      destination: "assignments",
    })),
  ].slice(0, 3);
  const levelLabel = levelLabels[learnerLevel] ?? "Year not set";
  const preferenceLabel = preferenceLabels[learningPreference] ?? "Study preference not set";

  return (
    <div className="home-dashboard home-dashboard-focused">
      <section className="home-welcome home-welcome-focused" aria-label="Welcome">
        <CartoonIllustration kind="study-desk" label="A law student studying at a desk" className="home-welcome-illustration" />
        <div className="home-welcome-copy">
          <span className="home-kicker">LAW HUB</span>
          <h1>{greeting}, {name}.</h1>
          <HomeFeatureSearch setPage={setPage} />
          <div className="home-profile-meta" aria-label="Your study profile">
            <span><small>Year</small><strong>{levelLabel}</strong></span>
            <span><small>Study style</small><strong>{preferenceLabel}</strong></span>
          </div>
          <CurrentPlanBadge onOpen={() => setPage("subscription")} />
        </div>
      </section>

      {unreadMessages > 0 && (
        <button
          type="button"
          className="home-unread-message"
          onClick={() => setPage("messages")}
          aria-label={`Open ${unreadMessages} unread message${unreadMessages === 1 ? "" : "s"}`}
        >
          <span className="home-unread-icon"><MessageCircle size={18} /></span>
          <span>
            <strong>{unreadMessages} unread message{unreadMessages === 1 ? "" : "s"}</strong>
            <small>Open Messages to read.</small>
          </span>
          <ArrowRight size={18} />
        </button>
      )}

      <ClubPosterCarousel />
      <FocusTimer />

      <section className="home-study-desk" aria-labelledby="home-study-desk-title">
        <div className="home-study-desk-heading">
          <div>
            <span className="home-section-eyebrow">STUDY DESK</span>
            <h2 id="home-study-desk-title">Your day</h2>
          </div>
          <span className="home-study-date">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</span>
        </div>

        <div className="home-desk-grid">
          <article className="home-desk-card">
            <div className="home-desk-card-heading">
              <span className="home-desk-card-icon"><CalendarDays size={21} /></span>
              <div>
                <h3>Timetable</h3>
                <small>{todayLessons.length ? `${todayLessons.length} session${todayLessons.length === 1 ? "" : "s"} today` : "Today and next"}</small>
              </div>
              <button type="button" aria-label="Open timetable" onClick={() => setPage("timetable")}>
                <ArrowRight size={16} />
              </button>
            </div>
            {schedule.length ? (
              <div className="home-desk-list">
                {schedule.map((lesson) => (
                  <button type="button" className="home-desk-row" key={lesson.id} onClick={() => setPage("timetable")}>
                    <span className="home-desk-row-date">{lesson.dateLabel}</span>
                    <span className="home-desk-row-copy">
                      <strong>{lesson.topic}</strong>
                      <small>{lesson.unit}</small>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="illustrated-empty"><CartoonIllustration kind="calendar" label="An empty study calendar" /><p className="home-desk-empty">No sessions are on your timetable yet.</p></div>
            )}
          </article>

          <article className="home-desk-card">
            <div className="home-desk-card-heading">
              <span className="home-desk-card-icon home-desk-card-icon-warm"><Clock3 size={21} /></span>
              <div>
                <h3>Next steps</h3>
                <small>Open tasks and assignments</small>
              </div>
              <button type="button" aria-label="Open to-do list" onClick={() => setPage("todos")}>
                <ArrowRight size={16} />
              </button>
            </div>
            {nextSteps.length ? (
              <div className="home-desk-list">
                {nextSteps.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button type="button" className="home-desk-row" key={item.id} onClick={() => setPage(item.destination)}>
                      <span className="home-desk-row-icon"><Icon size={18} /></span>
                      <span className="home-desk-row-copy">
                        <strong>{item.title}</strong>
                        <small>{item.detail}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="home-desk-empty">No open tasks or assignments.</p>
            )}
          </article>
        </div>
      </section>

      <section className="home-mobile-features" aria-labelledby="home-mobile-features-title">
        <div className="home-mobile-features-head">
          <div><span className="home-section-eyebrow">QUICK ACCESS</span><h2 id="home-mobile-features-title">More features</h2></div>
          <button type="button" onClick={() => setPage("more-features")}>View all <ArrowRight size={15} /></button>
        </div>
        <div className="home-mobile-feature-list">
          {mobileFeatureLinks.map((item) => { const Icon = item.icon; return <button type="button" key={item.id} onClick={() => setPage(item.id)}><Icon size={16} /><span>{item.label}</span><ArrowRight size={14} /></button>; })}
        </div>
      </section>
    </div>
  );
}
