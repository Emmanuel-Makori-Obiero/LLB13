import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Bot,
  CalendarDays,
  CheckSquare,
  Clapperboard,
  FileText,
  Library,
  MessageCircle,
  Newspaper,
  NotebookPen,
  Plus,
  Users,
} from "lucide-react";
import type { Assignment, Lesson, Todo } from "./data/types";
import ClubPosterCarousel from "./ClubPosterCarousel";
import HomeDesktop from "./HomeDesktop";
import HomeFeatureSearch from "./HomeFeatureSearch";
import FocusTimer from "./FocusTimer";
import ProfileAvatar from "./ProfileAvatar";
import "./home-groups.css";
import "./home-focused.css";
import "./home-reference.css";
import "./home-phone.css";
import CurrentPlanBadge from "./CurrentPlanBadge";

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
  avatarUrl?: string;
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
  "llb-year-1": "Year 1",
  "llb-year-2": "Year 2",
  "llb-year-3": "Year 3",
  "llb-year-4": "Year 4",
  masters: "Masters / LL.M.",
  phd: "PhD / doctoral",
  "prefer-not-to-say": "Law student",
};

const preferenceLabels: Record<string, string> = {
  guided: "Step-by-step support",
  balanced: "Balanced mix",
  challenge: "Challenge mode",
};

export default function Home(props: Props) {
  const design = props.design ?? "old";
  const [isMobile, setIsMobile] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 760px)").matches,
  );

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const updateViewport = () => setIsMobile(media.matches);
    updateViewport();
    media.addEventListener("change", updateViewport);
    return () => media.removeEventListener("change", updateViewport);
  }, []);

  if (!isMobile && design === "new") return <HomeDesktop {...props} />;

  const {
    name,
    learnerLevel,
    learningPreference,
    lessons,
    todos,
    assignments,
    unreadMessages,
    setPage,
    avatarUrl,
  } = props;
  const now = new Date();
  const dateKey = localDateKey(now);
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const todayLessons = lessons
    .filter((lesson) => lesson.lesson_date === dateKey)
    .sort((a, b) => (a.start_time ?? "").localeCompare(b.start_time ?? ""));
  const nextLessons = lessons
    .filter((lesson) => lesson.lesson_date > dateKey)
    .sort((a, b) =>
      `${a.lesson_date} ${a.start_time ?? ""}`.localeCompare(
        `${b.lesson_date} ${b.start_time ?? ""}`,
      ),
    )
    .slice(0, 2);
  const schedule = [
    ...todayLessons.map((lesson) => ({
      ...lesson,
      dateLabel: shortTime(lesson.start_time),
    })),
    ...nextLessons.map((lesson) => ({
      ...lesson,
      dateLabel: shortDate(lesson.lesson_date),
    })),
  ].slice(0, 3);
  const openTodos = todos.filter((item) => !item.completed).slice(0, 3);
  const activeAssignments = assignments
    .filter((item) => item.status !== "Completed")
    .slice(0, 2);
  const levelLabel = levelLabels[learnerLevel] ?? "Law student";
  const preferenceLabel =
    preferenceLabels[learningPreference] ?? "Balanced mix";
  const hasAvatar = Boolean(avatarUrl);
  const nextLessonLine = schedule.length
    ? `Next: ${schedule[0].topic} at ${schedule[0].dateLabel}`
    : "Your classes and sessions";

  const quickTools = [
    {
      id: "timetable",
      label: "Timetable",
      detail: nextLessonLine,
      icon: CalendarDays,
      tint: "blue",
    },
    {
      id: "library",
      label: "Library",
      detail: "Find notes, past papers & more",
      icon: Library,
      tint: "amber",
    },
    {
      id: "reels",
      label: "Law Reels",
      detail: "Bite-sized legal explanations",
      icon: Clapperboard,
      tint: "rose",
    },
    {
      id: "assistant",
      label: "Study Assistant",
      detail: "AI case analysis",
      icon: Bot,
      tint: "violet",
    },
    {
      id: "groups",
      label: "Study Groups",
      detail: "Collaborate with classmates",
      icon: Users,
      tint: "green",
    },
    {
      id: "assignments",
      label: "Assignments",
      detail: "Track upcoming deadlines",
      icon: NotebookPen,
      tint: "yellow",
    },
  ];

  return (
    <div className="home-dashboard home-reference">
      <section className="home-ref-hero" aria-label="Welcome">
        <div className="home-ref-brandrow">
          <span className="home-ref-brand-mark" aria-hidden="true">
            <img src="/brand/llb13-law-hub-logo.png" alt="" />
          </span>
          <span className="home-ref-brand-copy">
            <strong>LAWHUB</strong>
            <small>Study tools for law students</small>
          </span>
        </div>
        <div className="home-ref-greeting">
          <button
            type="button"
            className="home-ref-avatar-btn"
            onClick={() => setPage("account")}
            aria-label={
              hasAvatar ? "Open your profile" : "Update profile picture"
            }
          >
            <ProfileAvatar image={avatarUrl} size={64} />
          </button>
          <div className="home-ref-greeting-copy">
            <h1>
              {greeting}, {name}
            </h1>
            <span className="home-ref-meta-pill">
              {levelLabel} • {preferenceLabel}
            </span>
            {!hasAvatar && (
              <button
                type="button"
                className="home-ref-update-pic"
                onClick={() => setPage("account")}
              >
                Update profile picture
              </button>
            )}
          </div>
        </div>
        <CurrentPlanBadge onOpen={() => setPage("subscription")} />
      </section>
      <div className="home-ref-searchwrap">
        <HomeFeatureSearch setPage={setPage} compact />
      </div>

      {unreadMessages > 0 && (
        <button
          type="button"
          className="home-unread-message"
          onClick={() => setPage("messages")}
          aria-label={`Open ${unreadMessages} unread message${unreadMessages === 1 ? "" : "s"}`}
        >
          <span className="home-unread-icon">
            <MessageCircle size={18} />
          </span>
          <span>
            <strong>
              {unreadMessages} unread message{unreadMessages === 1 ? "" : "s"}
            </strong>
            <small>Open Messages to read.</small>
          </span>
          <ArrowRight size={18} />
        </button>
      )}

      <FocusTimer />

      <section
        className="home-ref-quick"
        aria-labelledby="home-ref-quick-title"
      >
        <h2 id="home-ref-quick-title">Quick Tools</h2>
        <div className="home-ref-quick-grid">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                type="button"
                key={tool.id}
                className="home-ref-tool"
                onClick={() => setPage(tool.id)}
              >
                <span className={`home-ref-tool-icon tint-${tool.tint}`}>
                  <Icon size={20} />
                </span>
                <span className="home-ref-tool-copy">
                  <strong>{tool.label}</strong>
                  <small>{tool.detail}</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        className="home-ref-schedule"
        aria-labelledby="home-ref-schedule-title"
      >
        <div className="home-ref-schedule-head">
          <h2 id="home-ref-schedule-title">Your Schedule Today</h2>
          <button
            type="button"
            className="home-ref-add-task"
            onClick={() => setPage("todos")}
          >
            <Plus size={14} /> Add task
          </button>
        </div>
        <div className="home-ref-schedule-list">
          {schedule.map((lesson) => (
            <button
              type="button"
              className="home-ref-schedule-row"
              key={lesson.id}
              onClick={() => setPage("timetable")}
            >
              <span className="home-ref-check" aria-hidden="true" />
              <span className="home-ref-schedule-copy">
                <strong>{lesson.topic}</strong>
                <small>
                  {lesson.unit} · {lesson.dateLabel}
                </small>
              </span>
            </button>
          ))}
          {!schedule.length && (
            <p className="home-ref-empty">
              No classes scheduled today. Use the time for a short focused study
              block.
            </p>
          )}
          {openTodos.map((item) => (
            <button
              type="button"
              className="home-ref-schedule-row"
              key={item.id}
              onClick={() => setPage("todos")}
            >
              <span className="home-ref-check" aria-hidden="true" />
              <span className="home-ref-schedule-copy">
                <strong>{item.title}</strong>
                <small>To-do{item.due ? ` · Due ${item.due}` : ""}</small>
              </span>
            </button>
          ))}
          {activeAssignments.map((item) => (
            <button
              type="button"
              className="home-ref-schedule-row"
              key={item.id}
              onClick={() => setPage("assignments")}
            >
              <span className="home-ref-check" aria-hidden="true" />
              <span className="home-ref-schedule-copy">
                <strong>{item.title}</strong>
                <small>Assignment{item.due ? ` · Due ${item.due}` : ""}</small>
              </span>
              <span className="home-ref-status-pill">{item.status}</span>
            </button>
          ))}
          <button
            type="button"
            className="home-ref-schedule-row"
            onClick={() => setPage("daily-quiz")}
          >
            <span className="home-ref-check" aria-hidden="true" />
            <span className="home-ref-schedule-copy">
              <strong>Daily Quiz</strong>
              <small>Today's questions</small>
            </span>
            <span className="home-ref-status-pill">Open</span>
          </button>
        </div>
      </section>

      <section className="home-ref-news" aria-labelledby="home-ref-news-title">
        <h2 id="home-ref-news-title">LawHub News</h2>
        <ClubPosterCarousel />
      </section>

      {!isMobile && (
        <section className="home-ref-more" aria-label="More LawHub features">
          <button type="button" onClick={() => setPage("news")}>
            <Newspaper size={16} /> Verified News <ArrowRight size={14} />
          </button>
          <button type="button" onClick={() => setPage("daily-quiz")}>
            <CheckSquare size={16} /> Daily Quiz <ArrowRight size={14} />
          </button>
          <button type="button" onClick={() => setPage("more-features")}>
            <BookOpen size={16} /> More features <ArrowRight size={14} />
          </button>
        </section>
      )}
    </div>
  );
}
