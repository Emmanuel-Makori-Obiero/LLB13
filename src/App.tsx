import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
} from "react";
import {
  BookOpen,
  Bookmark,
  Bot,
  Bell,
  Code2,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  FileText,
  ClipboardCheck,
  ClipboardList,
  Crown,
  Filter,
  Film,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  LockKeyhole,
  Gavel,
  GraduationCap,
  Grip,
  Hand,
  ArrowLeftRight,
  LayoutDashboard,
  Workflow,
  Library,
  LogOut,
  Maximize2,
  Menu,
  MessageCircle,
  MessageSquare,
  Mic,
  Newspaper,
  Minimize2,
  MoreHorizontal,
  Moon,
  PenLine,
  Pause,
  Play,
  Plus,
  Search,
  ScanLine,
  ScrollText,
  Settings,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sparkles,
  ArrowUp,
  NotebookPen,
  Sun,
  Trash2,
  Trophy,
  UserCircle,
  Users,
  Video,
  Volume2,
  VolumeX,
  Music2,
  Youtube,
  X,
} from "lucide-react";
import {
  findLibraryMaterialDuplicate,
  isSupabaseConfigured,
  repository,
  supabase,
  uploadUserAsset,
  type LibraryUploadPhase,
} from "./data/repository";
import type {
  Assignment,
  AssignmentStatus,
  Discussion,
  Lesson,
  Material,
  MediaResource,
  Member,
  Todo,
  Unit,
} from "./data/types";
import { unitReps } from "./data/types";
type LibraryOrganizerJob = {
  id: string;
  status: string;
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  last_error?: string | null;
  next_retry_at?: string | null;
};
import MeetingRoom from "./MeetingRoom";
import LoginPage, { ResetPasswordPage } from "./AuthPage";
import LandingPage, { HelpButton } from "./LandingPage";
import {
  materialSourceUrl,
  readerUrl,
  safeUrl,
  toEmbedUrl,
  youtubeVideoId,
} from "./links";
import {
  getOfflineBookUrl,
  isLawHubAndroidApp,
  listOfflineBooks,
  saveOfflineBook,
  removeOfflineBook,
} from "./lib/offlineLibrary";
import AdminPage from "./AdminPage";
import AdminTestApp from "./AdminTestApp";
import InstallButton from "./InstallButton";
import { DataRightsCard, DeleteAccountCard } from "./AccountPage";
import { SubscriptionCheckout } from "./SubscriptionCheckout";
import Home from "./Home";
import NewsPage from "./NewsPage";
import TimetablePage from "./TimetablePage";
import VideosPage from "./VideosPage";
const TranscribePage = lazy(() => import("./TranscribePage"));
const NotesReviewPage = lazy(() => import("./NotesReviewPage"));
import { CounsellorChat } from "./CounsellorChat";
import "./username-prompt.css";
import { StudyAssistant } from "./StudyAssistant";
import {
  activateAdminTestPlan,
  adminTestIsPaywalled,
  continueWithAdminTestFreePlan,
  readAdminTestSession,
  recordAdminTestAction,
  resetAdminTestSession,
  startAdminTestSession,
  subscribeAdminTestSession,
} from "./lib/adminTestSession";
import ExamReviewPage from "./ExamReviewPage";
import LegalDictionaryPage from "./LegalDictionaryPage";
import LegalProcessPage from "./LegalProcessPage";
import FloatingLawyerAgent from "./FloatingLawyerAgent";
import { ResearchWriter } from "./ResearchWriter";
import { TranscriptAI } from "./TranscriptAI";
import {
  askAI,
  extractText,
  setLearnerAdaptation,
  uploadLibraryMaterial,
  type AIFeature,
} from "./lib/ai";
import { inferLocalLibraryDetails } from "./lib/libraryMetadataFallback";
import { KENYAN_UNIVERSITIES } from "./universities";
import {
  defaultLearningPreference,
  materialVisibleToLevel,
} from "./lib/learnerAdaptation";
import { Markdown } from "./Markdown";
import GrowthPage from "./GrowthPage";
import PracticeRoom from "./PracticeRoom";
import RealtimeJudgeRoom from "./RealtimeJudgeRoom";
import BookReader from "./BookReader";
const LearningStudio = lazy(() => import("./LearningStudio"));
const GuidedStudyPage = lazy(() => import("./GuidedStudyPage"));
const AssignmentHelperPage = lazy(() => import("./AssignmentHelperPage"));
import {
  addYouTubeItem,
  loadPublicYouTubePlaylist,
  loadYouTubePlaylist,
  removeYouTubeItem,
  updateYouTubePlaylist,
  youtubePlaylistExportJson,
  youtubePlaylistExportText,
  type YouTubePlaylist,
} from "./lib/youtubePlaylist";
import { useTheme, type Theme } from "./theme";
import {
  hasCustomWallpaper,
  hasPersonalThemeSelection,
  normalizeThemeId,
  resolveProfileTheme,
  resolveWallpaper,
  THEME_PRESETS,
  type ThemeId,
} from "./lib/appearance";
import { extractPastPaperArchive } from "./lib/pastPaperArchive";
import GamesHub from "./GamesHub";
import KahootPage from "./KahootPage";
import { CartoonIllustration } from "./cartoon-illustrations";
import { readDebateInviteCode } from "./lib/debate-links";
import DailyQuizPage from "./DailyQuizPage";
import LeaderboardPage from "./LeaderboardPage";
import RewardWelcomePopup from "./RewardWelcomePopup";
import {
  LegalFooter,
  LegalPage,
  PolicyAcceptanceModal,
  type LegalPageKind,
} from "./LegalPages";
import {
  analyzeImage,
  createFilmProject,
  createMediaShare,
  deleteMediaAsset,
  generateImage,
  generateVideoJob,
  getVideoJobStatus,
  getMediaAssetUrl,
  listMediaAssets,
  saveFilmShots,
  uploadMediaAsset,
  type MediaAsset,
} from "./lib/cloudMedia";

const FeaturesGuidePage = lazy(() => import("./FeaturesGuidePage"));
import MoreFeaturesPage from "./MoreFeaturesPage";
import ApiDocsPage from "./ApiDocsPage";
import ApiKeysPage from "./ApiKeysPage";
import TelegramLinkPage from "./TelegramLinkPage";
const LawReelsPage = lazy(() => import("./LawReelsPage"));
const ScannerNotesPage = lazy(() => import("./ScannerNotesPage"));
const KenyaLawCasesPage = lazy(() => import("./KenyaLawCasesPage"));
const ScheduledCourtCasesPage = lazy(() => import("./ScheduledCourtCasesPage"));
const DailyCasePage = lazy(() => import("./DailyCasePage"));
const AttendancePage = lazy(() => import("./AttendancePage"));
const GroupsPage = lazy(() => import("./GroupsPage"));
const GroupAttendancePage = lazy(() => import("./GroupAttendancePage"));
const ClubsFeature = lazy(() => import("./ClubsFeature"));

const CareerResearchPage = lazy(() => import("./CareerResearchPage"));
const CourseOutlinePage = lazy(() => import("./CourseOutlinePage"));
const SupportPage = lazy(() => import("./SupportPage"));
const MessagesPage = lazy(() => import("./MessagesPage"));
const WritingOriginalityPage = lazy(() => import("./WritingOriginalityPage"));
const ConstitutionPage = lazy(() => import("./ConstitutionPage"));
const ActsPage = lazy(() => import("./ActsPage"));
import MobileLibrary from "./MobileLibrary";
import "./add-material.css";
const BillsPage = lazy(() => import("./BillsPage"));
const PenalCodePage = lazy(() => import("./PenalCodePage"));

const nav = [
  { id: "dashboard", label: "Home", icon: LayoutDashboard },
  { id: "timetable", label: "Timetable", icon: CalendarDays },
  { id: "attendance", label: "Attendance", icon: Check },
  { id: "todos", label: "My to-do", icon: CheckSquare },
  { id: "assignments", label: "Assignments", icon: FileText },
  { id: "daily-quiz", label: "Daily Quiz", icon: CheckCircle2 },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "course-outline", label: "Course planner", icon: ClipboardList },
  { id: "support", label: "Support & complaints", icon: MessageSquare },
  { id: "messages", label: "Messages", icon: MessageCircle },
  { id: "library", label: "Library", icon: Library },
  { id: "news", label: "News", icon: Newspaper },
  { id: "dictionary", label: "Law dictionary", icon: BookOpen },
  { id: "legal-process", label: "Legal what-ifs", icon: Workflow },
  { id: "scanner", label: "Scan & notes", icon: ScanLine },
  { id: "guide", label: "Guided study", icon: GraduationCap },
  { id: "exam-review", label: "Exam review", icon: ClipboardCheck },
  { id: "review", label: "Review notes", icon: ClipboardCheck },
  { id: "music", label: "Music & media", icon: Music2 },
  { id: "videos", label: "Learning videos", icon: Video },
  { id: "assignment-helper", label: "AI assignment helper", icon: Sparkles },
  { id: "assignment-review", label: "Assignment review", icon: Sparkles },
  { id: "units", label: "Units", icon: BookOpen },
  { id: "discussions", label: "Discussions", icon: MessageSquare },
  { id: "groups", label: "Groups", icon: Users },
  { id: "clubs", label: "Law Clubs", icon: Users },
  { id: "group-attendance", label: "Group attendance", icon: ClipboardCheck },
  { id: "transcribe", label: "Transcribe", icon: Mic },
  { id: "assistant", label: "Study assistant", icon: Sparkles },
  { id: "research", label: "Research writer", icon: PenLine },
  { id: "arena", label: "Games Hub", icon: Gavel },
  { id: "growth", label: "Growth studio", icon: Sparkles },
  { id: "opportunities", label: "Career research", icon: GraduationCap },
  { id: "cases", label: "Case law", icon: BookOpen },
  { id: "constitution", label: "Constitution", icon: BookOpen },
  { id: "acts", label: "Acts", icon: ScrollText },
  { id: "bills", label: "Bills", icon: ScrollText },
  { id: "penal-code", label: "Penal Code", icon: Gavel },
  { id: "daily-case", label: "Daily Case", icon: Sparkles },
  { id: "scheduled-cases", label: "Scheduled cases", icon: CalendarDays },
  { id: "counsellor", label: "Counsellor", icon: Users },
  { id: "reels", label: "Law Reels", icon: Film },
  { id: "api-docs", label: "API documentation", icon: Code2 },
  { id: "api-keys", label: "API keys", icon: KeyRound },
  { id: "telegram", label: "Telegram assistant", icon: Bot },
];
const PRIMARY_NAV_IDS = new Set([
  "dashboard",
  "timetable",
  "todos",
  "assignments",
  "daily-case",
  "library",
  "news",
  "groups",
  "messages",
  "support",
]);
const FLOATING_DOCK_ITEMS = [
  {
    id: "dashboard",
    label: "Home",
    icon: LayoutDashboard,
    routes: ["dashboard"],
  },
  { id: "reels", label: "Reels", icon: Film, routes: ["reels"] },
  { id: "library", label: "Library", icon: Library, routes: ["library"] },
  {
    id: "daily-case",
    label: "Daily Case",
    icon: ScrollText,
    routes: ["daily-case"],
  },
  {
    id: "more-features",
    label: "More Features",
    icon: MoreHorizontal,
    routes: ["more-features"],
  },
] as const;
function FloatingMobileDock({
  view,
  setPage,
}: {
  view: string;
  setPage: (id: string) => void;
}) {
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClick = useRef(false);
  const hideTimer = useRef<number | null>(null);
  const swipeHintSeen = useRef(false);
  const [dockVisible, setDockVisible] = useState(() => {
    try {
      return (
        window.localStorage.getItem("lawhub-mobile-dock-swipe-hint") !== "seen"
      );
    } catch {
      return true;
    }
  });
  const [showSwipeHint, setShowSwipeHint] = useState(() => {
    try {
      return (
        window.localStorage.getItem("lawhub-mobile-dock-swipe-hint") !== "seen"
      );
    } catch {
      return true;
    }
  });
  const activeIndex = FLOATING_DOCK_ITEMS.findIndex((item) =>
    item.routes.some((route) => route === view),
  );
  const currentIndex =
    activeIndex < 0 ? FLOATING_DOCK_ITEMS.length - 1 : activeIndex;

  const revealDock = () => {
    setDockVisible(true);
    if (!swipeHintSeen.current) {
      swipeHintSeen.current = true;
      setShowSwipeHint(true);
      try {
        window.localStorage.setItem("lawhub-mobile-dock-swipe-hint", "seen");
      } catch {
        // Private browsing may block local storage; the hint can still show this visit.
      }
    }
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      setDockVisible(false);
      setShowSwipeHint(false);
    }, 3500);
  };

  useEffect(() => {
    let firstVisit = false;
    try {
      firstVisit =
        window.localStorage.getItem("lawhub-mobile-dock-swipe-hint") !== "seen";
      swipeHintSeen.current = !firstVisit;
    } catch {
      firstVisit = true;
      swipeHintSeen.current = false;
    }
    if (firstVisit) {
      hideTimer.current = window.setTimeout(() => {
        setDockVisible(false);
        setShowSwipeHint(false);
        try {
          window.localStorage.setItem("lawhub-mobile-dock-swipe-hint", "seen");
        } catch {
          // Private browsing may block local storage.
        }
      }, 3500);
    }
    const handlePointerDown = () => revealDock();
    window.addEventListener("pointerdown", handlePointerDown, {
      passive: true,
    });
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    };
  }, []);

  const handleTouchStart = (event: ReactTouchEvent<HTMLElement>) => {
    if (event.touches.length !== 1) {
      touchStart.current = null;
      return;
    }
    touchStart.current = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
    };
  };

  const handleTouchEnd = (event: ReactTouchEvent<HTMLElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;

    const touch = event.changedTouches[0];
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 45 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2)
      return;

    const nextIndex = currentIndex + (deltaX < 0 ? 1 : -1);
    if (nextIndex < 0 || nextIndex >= FLOATING_DOCK_ITEMS.length) return;

    suppressNextClick.current = true;
    window.setTimeout(() => {
      suppressNextClick.current = false;
    }, 500);
    setPage(FLOATING_DOCK_ITEMS[nextIndex].id);
  };

  return (
    <>
      {showSwipeHint && (
        <div className="dock-swipe-hint" role="status">
          <Hand size={17} aria-hidden="true" />
          <span>Swipe for the next feature</span>
          <ArrowLeftRight size={17} aria-hidden="true" />
        </div>
      )}
      <nav
        className={`tabbar ${dockVisible ? "is-visible" : "is-hidden"}`}
        aria-label="Main navigation. Swipe left or right to change section."
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onPointerDown={revealDock}
        onTouchCancel={() => {
          touchStart.current = null;
        }}
        onClickCapture={(event) => {
          if (!suppressNextClick.current) return;
          suppressNextClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        {FLOATING_DOCK_ITEMS.map((item, index) => {
          const Icon = item.icon;
          const active = index === currentIndex;
          return (
            <button
              key={item.id}
              type="button"
              className={active ? "active" : ""}
              aria-current={active ? "page" : undefined}
              aria-label={`Open ${item.label}`}
              title={item.label}
              onClick={() => setPage(item.id)}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
const ADMIN_ONLY_VIEWS = new Set([
  "admin",
  "admin-test-app",
  "settings",
  "members",
]);
const MORE_TOOL_GROUPS = [
  {
    label: "Study",
    ids: [
      "attendance",
      "course-outline",
      "units",
      "discussions",
      "guide",
      "review",
      "assistant",
      "assignment-helper",
      "assignment-review",
    ],
  },
  {
    label: "Practice",
    ids: ["daily-quiz", "leaderboard", "exam-review", "arena", "growth"],
  },
  {
    label: "Research",
    ids: [
      "news",
      "dictionary",
      "legal-process",
      "research",
      "cases",
      "constitution",
      "acts",
      "bills",
      "penal-code",
      "scheduled-cases",
      "opportunities",
      "api-docs",
      "api-keys",
      "telegram",
    ],
  },
  {
    label: "Media",
    ids: ["scanner", "transcribe", "music", "videos", "reels", "media"],
  },
  { label: "Community", ids: ["clubs", "group-attendance", "counsellor"] },
] as const;
const validViews = new Set([
  ...nav.map((item) => item.id),
  "media",
  "members",
  "settings",
  "meeting",
  "api-docs",
  "api-keys",
  "telegram",
  "unit",
  "reader",
  "assistant",
  "counsellor",
  "admin",
  "admin-test-app",
  "account",
  "subscription",
  "guide",
  "features",
  "more-features",
  "login",
  "signup",
  "public-playlist",
  "privacy",
  "terms",
  "contact",
  "reels",
  "videos",
]);
const CURRENT_PRIVACY_VERSION = "2026-11-09";
const CURRENT_TERMS_VERSION = "2026-11-09";
const viewFromPath = () => {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, "");
  if (path.startsWith("clubs/")) return "club-public";
  if (path.startsWith("meetings/")) return "meeting";
  if (path.startsWith("units/")) return "unit";
  if (path.startsWith("library/materials/")) return "reader";
  if (path.startsWith("playlist/")) return "public-playlist";
  if (path.startsWith("share/reel/")) return "reels";
  return path && validViews.has(path) ? path : "dashboard";
};
const statusOrder: AssignmentStatus[] = [
  "Not Started",
  "In Progress",
  "Submitted",
  "Under Review",
  "Corrections",
  "Completed",
];
const initials = "13";
const roomLink = (id: string) => `${window.location.origin}/meetings/${id}`;
const playlistLink = (id: string) => `${window.location.origin}/playlist/${id}`;
const whatsappLink = (discussion: Discussion) =>
  `https://wa.me/?text=${encodeURIComponent(`Join "${discussion.title}" on Law Hub: ${roomLink(discussion.id)}`)}`;
const profileInitials = (name: string, email = "") =>
  (name || email.split("@")[0] || initials)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
const displayNameForUser = (name: string, email = "") => {
  const clean = name.trim();
  if (clean) return clean;
  const local = email
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .replace(/\d{3,}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return local
    ? local.replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "Law student";
};
type LearnerLevel =
  | "llb-year-1"
  | "llb-year-2"
  | "llb-year-3"
  | "llb-year-4"
  | "masters"
  | "phd"
  | "prefer-not-to-say";
type LearningPreference = "guided" | "balanced" | "challenge";
type PlatformDesign = "new" | "old";

function initialPlatformDesign(): PlatformDesign {
  try {
    return window.localStorage.getItem("lawhub-platform-design") === "old"
      ? "old"
      : "new";
  } catch {
    return "new";
  }
}

function PlatformDesignToggle({
  design,
  onChange,
}: {
  design: PlatformDesign;
  onChange: (next: PlatformDesign) => void;
}) {
  return (
    <div
      className="platform-design-toggle"
      role="group"
      aria-label="Platform design"
    >
      <span>View</span>
      <button
        type="button"
        className={design === "new" ? "is-active" : ""}
        aria-pressed={design === "new"}
        onClick={() => onChange("new")}
      >
        New
      </button>
      <button
        type="button"
        className={design === "old" ? "is-active" : ""}
        aria-pressed={design === "old"}
        onClick={() => onChange("old")}
      >
        Old
      </button>
    </div>
  );
}

const learningPreferences: {
  id: LearningPreference;
  label: string;
  description: string;
}[] = [
  {
    id: "guided",
    label: "Guide me step by step",
    description: "Plain-language steps, examples, and check-ins",
  },
  {
    id: "balanced",
    label: "A balanced mix",
    description: "Clear explanation, a worked example, then practice",
  },
  {
    id: "challenge",
    label: "Challenge me",
    description: "More independent reasoning, complexity, and counterarguments",
  },
];
const learnerLevels: { id: LearnerLevel; label: string }[] = [
  { id: "llb-year-1", label: "LLB · First year" },
  { id: "llb-year-2", label: "LLB · Second year" },
  { id: "llb-year-3", label: "LLB · Third year" },
  { id: "llb-year-4", label: "LLB · Fourth year" },
  { id: "masters", label: "Masters / LL.M." },
  { id: "phd", label: "PhD / doctoral" },
  { id: "prefer-not-to-say", label: "Prefer not to say" },
];
type UserProfile = {
  username: string;
  learnerLevel: LearnerLevel | "";
  learningPreference: LearningPreference | "";
  displayName: string;
  university: string;
  role: string;
  avatarUrl: string;
  wallpaperUrl: string;
  appearanceTheme: ThemeId;
  appearanceThemeUserSelected: boolean;
};

type PlayerTrack = {
  id: string;
  title: string;
  url: string;
  source: string;
  kind: "audio" | "youtube";
  youtubeId?: string;
};

type LawHubMediaSession = {
  metadata: MediaMetadata | null;
  playbackState: "none" | "paused" | "playing";
  setActionHandler: (
    action: string,
    handler:
      | ((details?: { seekTime?: number; fastSeek?: boolean }) => void)
      | null,
  ) => void;
  setPositionState: (state: {
    duration: number;
    position?: number;
    playbackRate?: number;
  }) => void;
};

type LawHubMediaNavigator = Navigator & { mediaSession?: LawHubMediaSession };
const playlistTracks = (items: YouTubePlaylist["items"]): PlayerTrack[] =>
  items.flatMap((item) => {
    const id = youtubeVideoId(item.url);
    return id
      ? [
          {
            id: `youtube-playlist-${item.id}`,
            title: item.title,
            url: item.url,
            source: "YouTube playlist",
            kind: "youtube" as const,
            youtubeId: id,
          },
        ]
      : [];
  });
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

function AdminTestModeBar({
  onOpenControls,
  onExit,
}: {
  onOpenControls: () => void;
  onExit: () => void;
}) {
  const session = useSyncExternalStore(
    subscribeAdminTestSession,
    readAdminTestSession,
    readAdminTestSession,
  );
  const [accessOpen, setAccessOpen] = useState(false);
  const [mpesaNumber, setMpesaNumber] = useState("0712345678");
  const [paymentError, setPaymentError] = useState("");
  const activate = (plan: "student-monthly-demo" | "student-annual-demo") => {
    try {
      activateAdminTestPlan(plan, mpesaNumber);
      setPaymentError("");
    } catch (error) {
      setPaymentError(
        error instanceof Error
          ? error.message
          : "Demo payment could not be simulated.",
      );
    }
  };
  return (
    <>
      <div className="admin-test-mode-bar" role="status">
        <div>
          <ShieldCheck size={16} />
          <strong>ADMIN TEST MODE</strong>
          <span>
            Whole authenticated workspace · simulated user:
            test.student@lawhub.local ·{" "}
            {session.plan === "free"
              ? `Free access ${Math.min(session.usage, session.freeLimit)}/${session.freeLimit}`
              : "Demo plan active"}
          </span>
        </div>
        <div className="admin-test-mode-actions">
          <button type="button" onClick={() => setAccessOpen((open) => !open)}>
            Demo access
          </button>
          <button type="button" onClick={onOpenControls}>
            Open test controls
          </button>
          <button type="button" className="return" onClick={onExit}>
            Return to normal workspace
          </button>
        </div>
      </div>
      {accessOpen && (
        <section
          className="admin-test-access-panel"
          aria-label="Demo access controls"
        >
          <strong>DEMO ACCESS — TEST ONLY</strong>
          <span>
            Free plan limit: {session.freeLimit} feature visits. No real payment
            or subscription is created.
          </span>
          <div className="admin-test-plan-row">
            <button type="button" onClick={continueWithAdminTestFreePlan}>
              Continue with Free Plan
            </button>
            <button
              type="button"
              onClick={() => activate("student-monthly-demo")}
            >
              Student Monthly — Demo · KSh299/month
            </button>
            <button
              type="button"
              onClick={() => activate("student-annual-demo")}
            >
              Student Annual — Demo · KSh2,999/year
            </button>
          </div>
          <label>
            Demo M-Pesa number
            <input
              value={mpesaNumber}
              onChange={(event) => setMpesaNumber(event.target.value)}
              inputMode="numeric"
              placeholder="0712345678"
            />
          </label>
          <small>
            This number is validated locally only. Daraja, IntaSend, Pesapal,
            Stripe, M-Pesa and all other providers are never contacted.
          </small>
          {paymentError && (
            <div className="admin-test-payment-error">{paymentError}</div>
          )}
          {session.lastPaymentMessage && (
            <div className="admin-test-payment-success">
              {session.lastPaymentMessage}
            </div>
          )}
          <button
            className="admin-test-reset-access"
            type="button"
            onClick={resetAdminTestSession}
          >
            Reset test access
          </button>
        </section>
      )}
    </>
  );
}

function AdminTestPaywall({ onOpenAccess }: { onOpenAccess: () => void }) {
  return (
    <div className="admin-test-paywall" role="dialog" aria-modal="false">
      <div>
        <ShieldCheck size={22} />
        <strong>Demo access limit reached</strong>
        <span>
          This simulated learner has reached the Free Plan limit. Activate a
          Demo Subscription to continue testing paid access, or return to the
          free plan after resetting the test.
        </span>
        <button type="button" onClick={onOpenAccess}>
          Open Demo Access
        </button>
      </div>
    </div>
  );
}

function App() {
  return <LawHubApp />;
}

function LawHubApp() {
  const { theme, themeId, setTheme } = useTheme();
  const [authLoading, setAuthLoading] = useState(true);
  const [showLandingPreview, setShowLandingPreview] = useState(false);
  const [authCallbackNotice, setAuthCallbackNotice] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [unreadDirectMessages, setUnreadDirectMessages] = useState(0);
  const [platformDefaultTheme, setPlatformDefaultTheme] =
    useState<ThemeId | null>(null);
  const [platformDefaultLoaded, setPlatformDefaultLoaded] = useState(false);
  const [adminState, setAdminState] = useState<"unknown" | "yes" | "no">(
    "unknown",
  );
  const [canManageAdmins, setCanManageAdmins] = useState(false);
  const [adminTestMode, setAdminTestMode] = useState(false);
  const adminTestSession = useSyncExternalStore(
    subscribeAdminTestSession,
    readAdminTestSession,
    readAdminTestSession,
  );
  const [recovering, setRecovering] = useState(false);
  const [policyRequired, setPolicyRequired] = useState(false);
  const [policyBusy, setPolicyBusy] = useState(false);
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [surveyLevel, setSurveyLevel] = useState<LearnerLevel | "">("");
  const [surveyPreference, setSurveyPreference] = useState<
    LearningPreference | ""
  >("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [platformDesign, setPlatformDesign] = useState<PlatformDesign>("old");
  const [platformDesignLoaded, setPlatformDesignLoaded] = useState(false);
  const pageTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [pathKey, setPathKey] = useState(() => window.location.pathname);
  const [profile, setProfile] = useState<UserProfile>({
    username: "",
    learnerLevel: "",
    learningPreference: "",
    displayName: "",
    university: "",
    role: "LLB · Year 1",
    avatarUrl: "",
    wallpaperUrl: "",
    appearanceTheme: themeId,
    appearanceThemeUserSelected: false,
  });
  const [usernamePromptOpen, setUsernamePromptOpen] = useState(false);
  const [usernameChecked, setUsernameChecked] = useState(false);
  const [view, setView] = useState(viewFromPath);
  const [units, setUnits] = useState<Unit[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [media, setMedia] = useState<MediaResource[]>([]);
  const [selectedUnit, setSelectedUnit] = useState("");
  const [transcribeUnit, setTranscribeUnit] = useState<string | undefined>();
  const [notesReviewSeed, setNotesReviewSeed] = useState<{
    text: string;
    title: string;
    nonce: number;
  } | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [activeMeeting, setActiveMeeting] = useState<Discussion | null>(null);
  const [activeMaterial, setActiveMaterial] = useState<Material | null>(null);
  const [activeReaderMode, setActiveReaderMode] = useState<
    "preview" | "textbook"
  >("preview");
  const [materialFormOpen, setMaterialFormOpen] = useState(false);
  const [materialUploadPhase, setMaterialUploadPhase] =
    useState<LibraryUploadPhase | null>(null);
  const [bulkImportBusy, setBulkImportBusy] = useState(false);
  const [bulkImportProgress, setBulkImportProgress] = useState<{
    phase: string;
    total: number;
    done: number;
    indexed: number;
    failed: number;
    current: string;
  }>({ phase: "idle", total: 0, done: 0, indexed: 0, failed: 0, current: "" });
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [assignmentFormOpen, setAssignmentFormOpen] = useState(false);
  const [musicQueue, setMusicQueue] = useState<PlayerTrack[]>([]);
  const [musicIndex, setMusicIndex] = useState(0);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const changePlatformDesign = (next: PlatformDesign) => {
    if (!isAdmin) return;
    void repository
      .adminSetAuthenticatedHomeDesign(next)
      .then(() => {
        setPlatformDesign(next);
        setNotice(
          `Authenticated home design changed to ${next === "old" ? "Old" : "New"}. The public landing page is unchanged.`,
        );
      })
      .catch((error) =>
        setNotice(
          error instanceof Error
            ? error.message
            : "Could not change the authenticated home design.",
        ),
      );
  };
  const isAdmin = adminState === "yes";
  useEffect(() => {
    let active = true;
    void repository
      .getAuthenticatedHomeDesign()
      .then((design) => {
        if (active) {
          setPlatformDesign(design);
          setPlatformDesignLoaded(true);
        }
      })
      .catch(() => {
        if (active) setPlatformDesignLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const visibleMaterials = useMemo(
    () =>
      materials.filter(
        (material) =>
          isAdmin ||
          materialVisibleToLevel(material.target_years, profile.learnerLevel),
      ),
    [materials, isAdmin, profile.learnerLevel],
  );
  const visibleAssignments = useMemo(
    () =>
      assignments.filter(
        (assignment) =>
          isAdmin ||
          materialVisibleToLevel(assignment.target_years, profile.learnerLevel),
      ),
    [assignments, isAdmin, profile.learnerLevel],
  );
  useEffect(() => {
    if (!supabase || !userId) {
      setUnreadDirectMessages(0);
      return;
    }
    let active = true;
    const client = supabase;
    const load = async () => {
      const { count } = await client
        .from("direct_messages")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId)
        .is("read_at", null);
      if (active) setUnreadDirectMessages(count ?? 0);
    };
    void load();
    const channel = client
      .channel(`direct-message-count-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "direct_messages",
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const senderId = (payload.new as { sender_id?: string }).sender_id;
            if (senderId) void repository.markDirectMessagesDelivered(senderId);
          }
          void load();
        },
      )
      .subscribe();
    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [userId]);
  useEffect(() => {
    let active = true;
    void repository
      .getDefaultWallpaperTheme()
      .then((themeId) => {
        if (!active) return;
        setPlatformDefaultTheme(themeId);
        setPlatformDefaultLoaded(true);
      })
      .catch((error) => {
        if (!active) return;
        console.warn("Could not load the platform wallpaper default:", error);
        setPlatformDefaultTheme(null);
        setPlatformDefaultLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const onPlatformDefaultChange = (event: Event) => {
      const themeId = (event as CustomEvent<ThemeId | null>).detail;
      setPlatformDefaultTheme(themeId);
      setPlatformDefaultLoaded(true);
    };
    window.addEventListener(
      "platform-wallpaper-default-change",
      onPlatformDefaultChange,
    );
    return () =>
      window.removeEventListener(
        "platform-wallpaper-default-change",
        onPlatformDefaultChange,
      );
  }, []);
  useEffect(() => {
    if (
      !userId ||
      !platformDefaultLoaded ||
      hasCustomWallpaper(profile.wallpaperUrl, profile.avatarUrl)
    )
      return;
    const effectiveTheme = resolveProfileTheme(
      profile.appearanceTheme,
      profile.appearanceThemeUserSelected,
      platformDefaultTheme ?? profile.appearanceTheme,
    );
    if (profile.appearanceTheme === effectiveTheme) return;
    setProfile((current) =>
      current.appearanceThemeUserSelected
        ? current
        : { ...current, appearanceTheme: effectiveTheme },
    );
    setTheme(effectiveTheme);
  }, [
    userId,
    platformDefaultLoaded,
    platformDefaultTheme,
    profile.appearanceTheme,
    profile.appearanceThemeUserSelected,
    profile.wallpaperUrl,
    profile.avatarUrl,
  ]);
  useEffect(() => {
    window.localStorage.removeItem("group13-wallpaper");
    const wallpaper = resolveWallpaper(
      themeId,
      profile.wallpaperUrl,
      profile.avatarUrl,
    );
    document.documentElement.style.setProperty(
      "--user-wallpaper",
      wallpaper ? `url(${JSON.stringify(wallpaper)})` : "none",
    );
  }, [themeId, profile.wallpaperUrl, profile.avatarUrl]);

  const playMusicQueue = (tracks: PlayerTrack[], index = 0) => {
    if (!tracks.length) return;
    setMusicQueue(tracks);
    setMusicIndex(Math.max(0, Math.min(index, tracks.length - 1)));
    setMusicPlaying(true);
  };

  const addMusicToQueue = (tracks: PlayerTrack[]) => {
    if (!tracks.length) return;
    setMusicQueue((current) => {
      const existing = new Set(current.map((track) => track.id));
      return [...current, ...tracks.filter((track) => !existing.has(track.id))];
    });
    if (!musicQueue.length) {
      setMusicIndex(0);
      setMusicPlaying(true);
    }
  };

  const stepMusic = (direction: -1 | 1) => {
    if (!musicQueue.length) return;
    setMusicIndex(
      (current) =>
        (current + direction + musicQueue.length) % musicQueue.length,
    );
    setMusicPlaying(true);
  };

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    let active = true;
    const applySession = (
      session: {
        user?: {
          id?: string;
          email?: string;
          user_metadata?: Record<string, unknown>;
        };
      } | null,
    ) => {
      const metadata = session?.user?.user_metadata ?? {};
      setUserEmail(session?.user?.email ?? null);
      setUserId(session?.user?.id ?? null);
      setPolicyRequired(
        Boolean(
          session?.user &&
          (metadata.privacy_policy_version !== CURRENT_PRIVACY_VERSION ||
            metadata.terms_version !== CURRENT_TERMS_VERSION),
        ),
      );
      const level =
        typeof metadata.learner_level === "string" &&
        learnerLevels.some((item) => item.id === metadata.learner_level)
          ? (metadata.learner_level as LearnerLevel)
          : "";
      const preference =
        typeof metadata.learning_preference === "string" &&
        learningPreferences.some(
          (item) => item.id === metadata.learning_preference,
        )
          ? (metadata.learning_preference as LearningPreference)
          : "";
      const appearanceThemeUserSelected = hasPersonalThemeSelection(
        metadata.appearance_theme,
        metadata.appearance_theme_selected,
      );
      const appearanceTheme = normalizeThemeId(
        metadata.appearance_theme ?? themeId,
      );
      const learnerProfile: import("./lib/learnerAdaptation").LearningProfile =
        {
          learnerLevel: level as import("./lib/learnerAdaptation").LearnerLevel,
          learningPreference:
            preference as import("./lib/learnerAdaptation").LearningPreference,
        };
      setLearnerAdaptation(learnerProfile);
      setTheme(appearanceTheme);
      setSurveyLevel(level);
      setSurveyPreference(defaultLearningPreference(preference));
      setSurveyOpen(Boolean(session?.user && (!level || !preference)));
      setProfile({
        username:
          typeof metadata.username === "string" ? metadata.username : "",
        learnerLevel: level,
        learningPreference: preference,
        displayName:
          typeof metadata.display_name === "string"
            ? metadata.display_name
            : "",
        university:
          typeof metadata.university === "string" ? metadata.university : "",
        role: typeof metadata.role === "string" ? metadata.role : "Law student",
        avatarUrl:
          typeof metadata.avatar_url === "string" ? metadata.avatar_url : "",
        wallpaperUrl:
          typeof metadata.wallpaper_url === "string"
            ? metadata.wallpaper_url
            : "",
        appearanceTheme,
        appearanceThemeUserSelected,
      });
    };
    const finishAuthCallback = async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      if (code) {
        const { error } = await supabase!.auth.exchangeCodeForSession(code);
        if (error) {
          setAuthCallbackNotice(
            "We could not complete that email confirmation. Request a new confirmation email and open it from the canonical Law Hub link.",
          );
          setView("login");
          console.error(
            "Could not complete the email confirmation:",
            error.message,
          );
        }
      }
      const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, ""),
      );
      const callbackError = hashParams.get("error_description");
      if (callbackError) {
        setAuthCallbackNotice(callbackError.replace(/\+/g, " "));
        setView("login");
      }
      const sessionResult = await supabase!.auth.getSession();
      if (!active) return;
      const session = sessionResult.data.session;
      applySession(session);
      if (session?.user && window.location.pathname === "/")
        setShowLandingPreview(true);
      if (code || window.location.hash.includes("access_token")) {
        window.history.replaceState({}, "", window.location.pathname);
      }
      setAuthLoading(false);
    };
    void finishAuthCallback();
    /* Keep this listener active after the initial callback has been processed. */
    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "PASSWORD_RECOVERY") setRecovering(true);
        applySession(session);
      },
    );
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId || !supabase) {
      setUsernameChecked(!userId);
      setUsernamePromptOpen(false);
      return;
    }
    let active = true;
    setUsernameChecked(false);
    void supabase.rpc("get_my_username").then(({ data, error }) => {
      if (!active) return;
      const value = !error && typeof data === "string" ? data.trim() : "";
      setProfile((current) => ({ ...current, username: value }));
      let promptDismissed = false;
      try {
        promptDismissed =
          window.localStorage.getItem(`username-prompt-dismissed:${userId}`) ===
          "true";
      } catch {
        // If storage is unavailable, the prompt remains dismissible for this render.
      }
      setUsernamePromptOpen(!value && !promptDismissed);
      setUsernameChecked(true);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!showLandingPreview) return;
    const timer = window.setTimeout(() => setShowLandingPreview(false), 1000);
    return () => window.clearTimeout(timer);
  }, [showLandingPreview]);

  useEffect(() => {
    if (!userEmail) {
      setAdminState("unknown");
      setCanManageAdmins(false);
      return;
    }
    let active = true;
    void Promise.all([
      repository.isSuperAdmin(),
      repository.isPrimaryAdmin(),
    ]).then(([isAdmin, isPrimaryAdmin]) => {
      if (!active) return;
      setAdminState(isAdmin ? "yes" : "no");
      setCanManageAdmins(isPrimaryAdmin);
    });
    return () => {
      active = false;
    };
  }, [userEmail]);
  useEffect(() => {
    if (!userId || !supabase || ["login", "signup"].includes(view)) return;
    void supabase.from("platform_activity_events").insert({
      user_id: userId,
      event_type: "page_view",
      page: view,
      details: {},
    });
  }, [userId, view]);
  useEffect(() => {
    const onPopState = () => {
      setView(viewFromPath());
      setPathKey(window.location.pathname);
      setMenuOpen(false);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  useEffect(() => {
    if (!userEmail || !supabase) return;
    const client = supabase;
    let active = true;
    let refreshTimer: number | undefined;
    let refreshInFlight = false;
    const queuedTables = new Set<string>();
    const refreshers: Record<string, () => Promise<void>> = {
      units: async () => setUnits(await repository.getUnits()),
      materials: async () => setMaterials(await repository.getMaterials()),
      assignments: async () =>
        setAssignments(await repository.getAssignments()),
      discussions: async () =>
        setDiscussions(await repository.getDiscussions()),
      ...(isAdmin
        ? { members: async () => setMembers(await repository.getMembers()) }
        : {}),
      todos: async () => setTodos(await repository.getTodos()),
      timetable: async () => setLessons(await repository.getTimetable()),
      media_resources: async () => setMedia(await repository.getMedia()),
    };
    const refresh = async (tables?: Set<string>) => {
      if (refreshInFlight) {
        tables?.forEach((table) => queuedTables.add(table));
        return;
      }
      refreshInFlight = true;
      const keys = tables
        ? [...tables].filter((table) => refreshers[table])
        : Object.keys(refreshers);
      const results = await Promise.allSettled(
        keys.map((table) => refreshers[table]()),
      );
      if (!active) return;
      const failed = results.find((result) => result.status === "rejected");
      setLoadError(
        failed?.status === "rejected"
          ? failed.reason instanceof Error
            ? failed.reason.message
            : "Some workspace data could not be loaded."
          : "",
      );
      refreshInFlight = false;
      if (queuedTables.size && active) {
        const nextTables = new Set(queuedTables);
        queuedTables.clear();
        refreshTimer = window.setTimeout(() => void refresh(nextTables), 1200);
      }
    };
    const scheduleRefresh = (table: string) => {
      queuedTables.add(table);
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        const nextTables = new Set(queuedTables);
        queuedTables.clear();
        void refresh(nextTables);
      }, 1200);
    };
    void refresh();
    const channel = client.channel("group13-live-data");
    const tables = [
      "units",
      "materials",
      "assignments",
      "discussions",
      ...(isAdmin ? ["members"] : []),
      "todos",
      "timetable",
      "media_resources",
    ];
    tables.forEach((table) =>
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        () => scheduleRefresh(table),
      ),
    );
    void channel.subscribe();
    return () => {
      active = false;
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
      void client.removeChannel(channel);
    };
  }, [userEmail, isAdmin]);
  useEffect(() => {
    const meetingId =
      window.location.pathname.match(/^\/meetings\/([^/]+)/)?.[1];
    if (!meetingId) setActiveMeeting(null);
    else if (discussions.length)
      setActiveMeeting(
        discussions.find((discussion) => discussion.id === meetingId) ?? null,
      );
  }, [discussions, pathKey]);
  useEffect(() => {
    const unitId = window.location.pathname.match(/^\/units\/([^/]+)/)?.[1];
    const materialId = window.location.pathname.match(
      /^\/library\/materials\/([^/]+)/,
    )?.[1];
    if (unitId && units.length) setSelectedUnit(unitId);
    if (!materialId) setActiveMaterial(null);
    else if (materials.length)
      setActiveMaterial(
        materials.find((material) => material.id === materialId) ?? null,
      );
  }, [units, materials, pathKey]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  const selected = units.find((u) => u.id === selectedUnit) ?? units[0];
  const selectedA = visibleAssignments.find((a) => a.id === selectedAssignment);
  const filteredMaterials = useMemo(
    () =>
      visibleMaterials.filter((m) =>
        [m.title, m.type, m.unit, m.topic]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [visibleMaterials, search],
  );
  const visibleAssignmentIds = new Set(
    visibleAssignments.map((assignment) => assignment.id),
  );
  const visibleTodos = todos.filter(
    (todo) =>
      !todo.assignment_id || visibleAssignmentIds.has(todo.assignment_id),
  );
  const currentPageLabel =
    view === "more-features"
      ? "More features"
      : (nav.find((item) => item.id === view)?.label ?? "learning workspace");
  const setPage = (next: string) => {
    const target =
      ADMIN_ONLY_VIEWS.has(next) && !isAdmin
        ? "dashboard"
        : validViews.has(next)
          ? next
          : "dashboard";
    if (adminTestMode && target !== "dashboard" && target !== "admin-test-app")
      recordAdminTestAction();
    setMenuOpen(false);
    const path = target === "dashboard" ? "/" : `/${target}`;
    if (window.location.pathname !== path)
      window.history.pushState({}, "", path);
    setView(target);
    setSearch("");
    if (target !== "transcribe") setTranscribeUnit(undefined);
  };
  useEffect(() => {
    const onTouchStart = (event: TouchEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      let scroller: Element | null = target;
      while (
        scroller &&
        !(
          scroller.scrollWidth > scroller.clientWidth + 1 &&
          /auto|scroll/.test(getComputedStyle(scroller).overflowX)
        )
      )
        scroller = scroller.parentElement;
      if (
        scroller ||
        target?.closest(".law-reel-carousel, input, select, textarea")
      ) {
        pageTouchStartRef.current = null;
        return;
      }
      const touch = event.changedTouches[0];
      if (touch)
        pageTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
    };
    const onTouchEnd = (event: TouchEvent) => {
      const start = pageTouchStartRef.current;
      pageTouchStartRef.current = null;
      const target = event.target instanceof Element ? event.target : null;
      if (!start || target?.closest(".tabbar, .law-reel-carousel")) return;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const deltaX = touch.clientX - start.x;
      const deltaY = touch.clientY - start.y;
      if (Math.abs(deltaX) < 45 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2)
        return;
      const activeIndex = FLOATING_DOCK_ITEMS.findIndex((item) =>
        item.routes.some((route) => route === view),
      );
      const currentIndex =
        activeIndex < 0 ? FLOATING_DOCK_ITEMS.length - 1 : activeIndex;
      const nextIndex = currentIndex + (deltaX < 0 ? 1 : -1);
      if (nextIndex >= 0 && nextIndex < FLOATING_DOCK_ITEMS.length)
        setPage(FLOATING_DOCK_ITEMS[nextIndex].id);
    };
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [view]);
  const openNotesReview = (text: string, title: string) => {
    setNotesReviewSeed({ text, title, nonce: Date.now() });
    setPage("review");
  };
  useEffect(() => {
    if (userEmail && (view === "login" || view === "signup"))
      setPage("dashboard");
  }, [userEmail, view]);
  const openTranscribeForUnit = (unitName: string) => {
    window.history.pushState({}, "", "/transcribe");
    setTranscribeUnit(unitName);
    setView("transcribe");
  };
  useEffect(() => {
    if (
      userEmail &&
      adminState === "no" &&
      (view === "settings" ||
        view === "admin" ||
        view === "admin-test-app" ||
        view === "members")
    )
      setPage("dashboard");
  }, [userEmail, adminState, view]);
  useEffect(() => {
    if (userEmail && isAdmin && view === "admin-test-app") {
      startAdminTestSession();
      setAdminTestMode(true);
    }
  }, [userEmail, isAdmin, view]);
  const openMeeting = (discussion: Discussion) => {
    window.history.pushState({}, "", `/meetings/${discussion.id}`);
    setActiveMeeting(discussion);
    setView("meeting");
  };
  const closeMeeting = () => {
    window.history.pushState({}, "", "/discussions");
    setActiveMeeting(null);
    setView("discussions");
  };
  const startMeeting = async (title: string) => {
    try {
      const created = await repository.createMeeting(
        title.trim() || "Law Hub meeting",
        profile.displayName || userEmail?.split("@")[0] || "Law Hub",
      );
      setDiscussions((current) =>
        current.some((item) => item.id === created.id)
          ? current
          : [...current, created],
      );
      openMeeting(created);
      setNotice(
        "Room started. Copy the link or share it on WhatsApp so others can join.",
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not start the meeting.",
      );
    }
  };
  const endMeeting = async (discussion: Discussion) => {
    if (!window.confirm(`End "${discussion.title}" and remove its link?`))
      return;
    try {
      await repository.deleteMeeting(discussion.id);
      setDiscussions((current) =>
        current.filter((item) => item.id !== discussion.id),
      );
      if (activeMeeting?.id === discussion.id) closeMeeting();
      setNotice("Meeting ended.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not end the meeting.",
      );
    }
  };
  const copyRoomLink = async (discussion: Discussion) => {
    await navigator.clipboard?.writeText(roomLink(discussion.id));
    setNotice("Room link copied. Paste it in the group chat.");
  };
  const deleteMaterial = async (material: Material) => {
    if (
      !window.confirm(
        `Delete "${material.title}"? The file is removed for everyone.`,
      )
    )
      return;
    try {
      await repository.deleteMaterial(material);
      setMaterials((current) =>
        current.filter((item) => item.id !== material.id),
      );
      setNotice("Material deleted.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not delete the material.",
      );
    }
  };
  const importPastPaperArchive = async (archive: File) => {
    if (bulkImportBusy) return;
    setBulkImportBusy(true);
    try {
      setBulkImportProgress({
        phase: "extracting",
        total: 0,
        done: 0,
        indexed: 0,
        failed: 0,
        current: archive.name,
      });
      setNotice(`Opening ${archive.name} and extracting readable papers…`);
      const entries = await extractPastPaperArchive(archive, (progress) => {
        setBulkImportProgress((current) => ({
          ...current,
          phase: "extracting",
          total: progress.total,
          done: progress.done,
          current: progress.current,
        }));
      });
      if (!entries.length)
        throw new Error(
          "No readable PDF, DOC, DOCX, TXT, or Markdown papers were found in that archive.",
        );
      setBulkImportProgress({
        phase: "importing",
        total: entries.length,
        done: 0,
        indexed: 0,
        failed: 0,
        current: "Starting…",
      });
      let imported = 0;
      let indexed = 0;
      let failed = 0;
      for (const [index, entry] of entries.entries()) {
        setBulkImportProgress((current) => ({
          ...current,
          current: entry.title,
          done: index,
        }));
        setNotice(
          `Importing paper ${index + 1} of ${entries.length}: ${entry.title}`,
        );
        try {
          const created = await repository.createMaterial(
            {
              title: entry.title,
              author: profile.displayName || undefined,
              type: "Past paper",
              unit: entry.courseCode,
              topic: `${entry.courseCode} · ${entry.examSession}`,
              date: entry.examYear
                ? String(entry.examYear)
                : new Date().toISOString().slice(0, 10),
              source: `Bulk archive · ${entry.semester}`,
              url: "",
              archive_path: entry.archivePath,
              exam_year: entry.examYear,
              exam_session: entry.examSession,
              course_code: entry.courseCode,
              paper_variant: entry.paperVariant,
              mime_type: entry.file.type,
              file_size: entry.file.size,
              metadata_confidence: entry.confidence,
              ingestion_status: "indexing",
            },
            entry.file,
          );
          setMaterials((current) =>
            current.some((item) => item.id === created.id)
              ? current
              : [created, ...current],
          );
          imported += 1;
          try {
            const result = await uploadLibraryMaterial(
              entry.file,
              `Past paper · ${entry.courseCode} · ${entry.examSession}`,
              created.author ?? undefined,
              [],
              created.id,
            );
            indexed += result.chunks;
            const ready = await repository.updateMaterialIngestion(
              created.id,
              "ready",
            );
            setMaterials((current) =>
              current.map((item) => (item.id === ready.id ? ready : item)),
            );
          } catch (error) {
            failed += 1;
            const detail =
              error instanceof Error ? error.message : "AI indexing failed";
            try {
              const marked = await repository.updateMaterialIngestion(
                created.id,
                "failed",
                detail,
              );
              setMaterials((current) =>
                current.map((item) => (item.id === marked.id ? marked : item)),
              );
            } catch {
              // Preserve the original import error even if the status update cannot be saved.
            }
          }
        } catch {
          failed += 1;
        }
        setBulkImportProgress({
          phase: "importing",
          total: entries.length,
          done: index + 1,
          indexed,
          failed,
          current:
            index + 1 === entries.length
              ? "Finishing…"
              : entries[index + 1].title,
        });
      }
      setBulkImportProgress((current) => ({
        ...current,
        phase: "complete",
        done: entries.length,
        indexed,
        failed,
        current: "Complete",
      }));
      setNotice(
        `Archive import complete: ${imported} papers added, ${indexed} AI sections indexed${failed ? `, ${failed} files need review` : ""}.`,
      );
    } catch (error) {
      setBulkImportProgress((current) => ({
        ...current,
        phase: "failed",
        current: error instanceof Error ? error.message : "Import failed",
      }));
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not import that archive.",
      );
    } finally {
      setBulkImportBusy(false);
    }
  };
  const updateMaterial = async (
    material: Material,
    changes: Omit<Material, "id">,
  ) => {
    try {
      const updated = await repository.updateMaterial(material.id, changes);
      setMaterials((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setActiveMaterial((current) =>
        current?.id === updated.id ? updated : current,
      );
      setEditingMaterial(null);
      setNotice("Book details updated.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not update the book.",
      );
    }
  };
  const openUnit = (unit: Unit) => {
    window.history.pushState({}, "", `/units/${unit.id}`);
    setSelectedUnit(unit.id);
    setView("unit");
  };
  const openReader = (
    material: Material,
    mode: "preview" | "textbook" = "preview",
  ) => {
    if (!material.url) {
      setNotice("This material has no file or link yet.");
      return;
    }
    if (
      !isAdmin &&
      !materialVisibleToLevel(material.target_years, profile.learnerLevel)
    ) {
      setNotice(
        "This material is not shared with your saved study level. Update your level in Account settings if it is incorrect.",
      );
      return;
    }
    window.history.pushState({}, "", `/library/materials/${material.id}`);
    setActiveMaterial(material);
    setActiveReaderMode(mode);
    setView("reader");
  };
  const closeReader = () => {
    window.history.pushState({}, "", "/library");
    setActiveMaterial(null);
    setView("library");
  };
  const bumpAssignment = async (id: string) => {
    const assignment = assignments.find((item) => item.id === id);
    if (!assignment) return;
    const status =
      statusOrder[
        (statusOrder.indexOf(assignment.status) + 1) % statusOrder.length
      ];
    try {
      await repository.updateAssignmentStatus(id, status);
      setAssignments((current) =>
        current.map((a) => (a.id === id ? { ...a, status } : a)),
      );
      setNotice("Assignment status saved.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not save assignment status.",
      );
    }
  };
  const saveProfile = async (changes: Partial<UserProfile>) => {
    if (!supabase) return;
    const selectedLevel = changes.learnerLevel ?? profile.learnerLevel;
    const selectedPreference =
      changes.learningPreference ?? profile.learningPreference;
    const metadata = {
      display_name: changes.displayName ?? profile.displayName,
      university: changes.university ?? profile.university,
      role: changes.role ?? profile.role,
      avatar_url: changes.avatarUrl ?? profile.avatarUrl,
      wallpaper_url: changes.wallpaperUrl ?? profile.wallpaperUrl,
      appearance_theme: normalizeThemeId(
        changes.appearanceTheme ?? profile.appearanceTheme,
      ),
      appearance_theme_selected:
        changes.appearanceTheme !== undefined
          ? true
          : profile.appearanceThemeUserSelected,
      learner_level: selectedLevel,
      learning_preference: selectedLevel
        ? defaultLearningPreference(selectedPreference)
        : selectedPreference,
    };
    const { error } = await supabase.auth.updateUser({ data: metadata });
    if (error) throw new Error(error.message);
    setProfile({
      username: profile.username,
      learnerLevel: metadata.learner_level as LearnerLevel | "",
      learningPreference: metadata.learning_preference as
        | LearningPreference
        | "",
      displayName: metadata.display_name,
      university: metadata.university,
      role: metadata.role,
      avatarUrl: metadata.avatar_url,
      wallpaperUrl: metadata.wallpaper_url,
      appearanceTheme: metadata.appearance_theme,
      appearanceThemeUserSelected: metadata.appearance_theme_selected,
    });
    setTheme(metadata.appearance_theme);
    setLearnerAdaptation({
      learnerLevel: metadata.learner_level as LearnerLevel | "",
      learningPreference: metadata.learning_preference as
        | LearningPreference
        | "",
    });
    setSurveyLevel(metadata.learner_level as LearnerLevel | "");
    setSurveyPreference(
      defaultLearningPreference(
        metadata.learning_preference as LearningPreference | "",
      ),
    );
    setSurveyOpen(
      Boolean(
        userId && (!metadata.learner_level || !metadata.learning_preference),
      ),
    );
  };
  const saveUsername = async (value: string) => {
    if (!supabase) return;
    const normalized = value.trim().toLowerCase();
    const { data, error } = await supabase.rpc("set_my_username", {
      p_username: normalized,
    });
    if (error) throw new Error(error.message);
    const saved =
      typeof data === "object" && data && "username" in data
        ? String((data as { username?: string }).username ?? normalized)
        : normalized;
    setProfile((current) => ({ ...current, username: saved }));
    setUsernamePromptOpen(false);
    setNotice("Username saved. Messaging is now ready.");
  };
  const deferUsernamePrompt = () => {
    if (userId) {
      try {
        window.localStorage.setItem(
          `username-prompt-dismissed:${userId}`,
          "true",
        );
      } catch {
        // Dismiss the prompt even when the browser blocks session storage.
      }
    }
    setUsernamePromptOpen(false);
  };
  const toggleSavedTheme = () => {
    const next: ThemeId = theme === "dark" ? "light" : "dark";
    void saveProfile({ appearanceTheme: next }).catch((error) => {
      setNotice(
        error instanceof Error ? error.message : "Could not save appearance.",
      );
    });
  };
  const openAppearanceSettings = () => {
    setMenuOpen(false);
    setPage("account");
    window.setTimeout(() => {
      document
        .getElementById("appearance-settings-title")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };
  const saveAdaptationSurvey = async () => {
    if (!surveyLevel || !surveyPreference) return;
    const selected = learnerLevels.find((item) => item.id === surveyLevel)!;
    try {
      await saveProfile({
        learnerLevel: surveyLevel,
        learningPreference: surveyPreference,
        role: selected.label,
      });
      setSurveyOpen(false);
      setNotice(
        `Saved. Your study workspace is tailored to ${selected.label} and your preferred support style.`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not save your study preferences. Please try again.",
      );
    }
  };
  const uploadProfileAssetAndSave = async (
    kind: "avatar" | "wallpaper",
    file: File,
  ) => {
    const url = await uploadUserAsset(kind, file);
    await saveProfile(
      kind === "avatar" ? { avatarUrl: url } : { wallpaperUrl: url },
    );
  };
  const acceptCurrentPolicies = async () => {
    if (!supabase) return;
    setPolicyBusy(true);
    const { error } = await supabase.auth.updateUser({
      data: {
        privacy_policy_version: CURRENT_PRIVACY_VERSION,
        terms_version: CURRENT_TERMS_VERSION,
        policy_accepted_at: new Date().toISOString(),
      },
    });
    if (error)
      setNotice(`Could not save your policy acknowledgement: ${error.message}`);
    else setPolicyRequired(false);
    setPolicyBusy(false);
  };

  if (view === "features")
    return (
      <div className="mobile-dock-page">
        <Suspense
          fallback={
            <div className="auth-page">
              <p className="subheading">Loading the feature guide…</p>
            </div>
          }
        >
          <FeaturesGuidePage />
        </Suspense>
        {userEmail && (
          <FloatingLawyerAgent
            historyKey={userEmail}
            currentPage="All platform features"
            onOpenDictionary={() => setPage("dictionary")}
          />
        )}
        <FloatingMobileDock view={view} setPage={setPage} />
      </div>
    );
  if (view === "reels")
    return (
      <div className="mobile-dock-page mobile-dock-page-reels">
        <Suspense
          fallback={
            <div className="auth-page">
              <p className="subheading">Loading Law Reels…</p>
            </div>
          }
        >
          <LawReelsPage onBack={() => setPage("dashboard")} />
        </Suspense>
        <FloatingMobileDock view={view} setPage={setPage} />
      </div>
    );
  if (view === "cases")
    return (
      <div className="mobile-dock-page">
        <Suspense
          fallback={
            <div className="auth-page">
              <p className="subheading">Loading Kenya Law…</p>
            </div>
          }
        >
          <KenyaLawCasesPage />
        </Suspense>
        {userEmail && (
          <FloatingLawyerAgent
            historyKey={userEmail}
            currentPage="Kenya Law case finder"
            onOpenDictionary={() => setPage("dictionary")}
          />
        )}
        {musicQueue.length > 0 && (
          <GlobalMusicPlayer
            queue={musicQueue}
            index={musicIndex}
            playing={musicPlaying}
            onPlaying={setMusicPlaying}
            onToggle={() => setMusicPlaying((current) => !current)}
            onStep={stepMusic}
            onSelect={(nextIndex) => {
              setMusicIndex(nextIndex);
              setMusicPlaying(true);
            }}
            onAddQueue={addMusicToQueue}
            onEnded={() => stepMusic(1)}
          />
        )}
        <FloatingMobileDock view={view} setPage={setPage} />
      </div>
    );
  if (view === "scheduled-cases")
    return (
      <div className="mobile-dock-page">
        <Suspense
          fallback={
            <div className="auth-page">
              <p className="subheading">Loading scheduled court cases…</p>
            </div>
          }
        >
          <ScheduledCourtCasesPage />
        </Suspense>
        {userEmail && (
          <FloatingLawyerAgent
            historyKey={userEmail}
            currentPage="Scheduled court cases"
            onOpenDictionary={() => setPage("dictionary")}
          />
        )}
        {musicQueue.length > 0 && (
          <GlobalMusicPlayer
            queue={musicQueue}
            index={musicIndex}
            playing={musicPlaying}
            onPlaying={setMusicPlaying}
            onToggle={() => setMusicPlaying((current) => !current)}
            onStep={stepMusic}
            onSelect={(nextIndex) => {
              setMusicIndex(nextIndex);
              setMusicPlaying(true);
            }}
            onAddQueue={addMusicToQueue}
            onEnded={() => stepMusic(1)}
          />
        )}
        <FloatingMobileDock view={view} setPage={setPage} />
      </div>
    );
  if (view === "public-playlist") return <PublicPlaylistPage />;
  if (view === "club-public")
    return (
      <Suspense
        fallback={
          <div className="auth-page">
            <p className="subheading">Opening the club page…</p>
          </div>
        }
      >
        <ClubsFeature
          mode="public"
          slug={window.location.pathname.split("/").filter(Boolean)[1] ?? ""}
          userId={userId}
        />
      </Suspense>
    );
  if (view === "privacy" || view === "terms" || view === "contact")
    return (
      <LegalPage
        kind={view as LegalPageKind}
        onBack={() => setPage("dashboard")}
      />
    );
  if (
    view === "arena" &&
    !userEmail &&
    new URLSearchParams(window.location.search).has("kahoot")
  )
    return <KahootPage userId={null} displayName="Guest player" />;
  if (authLoading)
    return (
      <div className="app-loading-screen">
        <Brand compact />
        <div className="app-loading-spinner" aria-hidden="true" />
        <p>Opening your LawHub workspace…</p>
      </div>
    );
  if (recovering && userEmail)
    return <ResetPasswordPage onDone={() => setRecovering(false)} />;
  if (!userEmail && view === "reader") {
    const returnToDocument = () =>
      window.sessionStorage.setItem(
        "group13-post-auth-path",
        `${window.location.pathname}${window.location.search}`,
      );
    return (
      <main className="auth-page" aria-labelledby="document-access-title">
        <section className="auth-card card card-pad document-access-card">
          <LockKeyhole size={30} aria-hidden="true" />
          <p className="eyebrow">LawHub Library</p>
          <h1 id="document-access-title">
            This document is available to LawHub members
          </h1>
          <p>
            The link opens the exact Library document and its original Supabase
            file inside LawHub. Create a free account first, or sign in if you
            already have one, so we can check your access and keep the document
            private.
          </p>
          <h2>How to use the LawHub Telegram bot</h2>
          <ol>
            <li>Create your LawHub account or sign in.</li>
            <li>
              Open the{" "}
              <a
                href="https://t.me/lawhub_ke_bot"
                target="_blank"
                rel="noreferrer"
              >
                LawHub Telegram bot
              </a>
              .
            </li>
            <li>
              In LawHub, open Telegram assistant, generate a one-time code, and
              send the bot the command <code>/link YOUR_CODE</code>.
            </li>
            <li>
              Return to this document link. Your account access will be checked
              before the exact file opens.
            </li>
          </ol>
          <a
            className="secondary-button"
            href="https://t.me/lawhub_ke_bot"
            target="_blank"
            rel="noreferrer"
          >
            Open LawHub Telegram bot
          </a>
          <div className="auth-actions">
            <button
              className="primary-button"
              type="button"
              onClick={() => {
                returnToDocument();
                setPage("signup");
              }}
            >
              Create an account
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                returnToDocument();
                setPage("login");
              }}
            >
              Sign in
            </button>
          </div>
          <button
            className="link-button"
            type="button"
            onClick={() => setPage("dashboard")}
          >
            Back to LawHub home
          </button>
        </section>
      </main>
    );
  }
  if (
    userEmail &&
    usernameChecked &&
    !usernamePromptOpen &&
    showLandingPreview &&
    window.location.pathname === "/"
  )
    return (
      <LandingPage
        configured={isSupabaseConfigured}
        signedInPreview
        onEnterWorkspace={() => {
          setShowLandingPreview(false);
          setPage("dashboard");
        }}
        onSignIn={() => setPage("dashboard")}
        onSignUp={() => setPage("dashboard")}
      />
    );
  if (!userEmail) {
    if (view === "login" || view === "signup" || view === "scanner")
      return (
        <LoginPage
          configured={isSupabaseConfigured}
          initialMode={view === "signup" ? "sign-up" : "sign-in"}
          initialNotice={authCallbackNotice}
          onSignedIn={(email) => {
            setUserEmail(email);
            const returnPath = window.sessionStorage.getItem(
              "group13-post-auth-path",
            );
            if (returnPath) {
              window.sessionStorage.removeItem("group13-post-auth-path");
              window.history.pushState({}, "", returnPath);
              setPathKey(window.location.pathname);
              setView(viewFromPath());
            } else setPage(view === "scanner" ? "scanner" : "dashboard");
          }}
          onBackToHome={() => setPage("dashboard")}
        />
      );
    return (
      <LandingPage
        configured={isSupabaseConfigured}
        onSignIn={() => {
          if (
            window.location.pathname === "/clubs" ||
            (window.location.pathname === "/arena" && window.location.search)
          )
            window.sessionStorage.setItem(
              "group13-post-auth-path",
              `${window.location.pathname}${window.location.search}`,
            );
          setPage("login");
        }}
        onSignUp={() => {
          if (
            window.location.pathname === "/clubs" ||
            (window.location.pathname === "/arena" && window.location.search)
          )
            window.sessionStorage.setItem(
              "group13-post-auth-path",
              `${window.location.pathname}${window.location.search}`,
            );
          setPage("signup");
        }}
      />
    );
  }

  const visibleNav = nav.filter(
    (item) => item.id !== "group-attendance" || isAdmin,
  );
  const primaryNav = visibleNav.filter((item) => PRIMARY_NAV_IDS.has(item.id));
  const moreNav = visibleNav.filter((item) => !PRIMARY_NAV_IDS.has(item.id));
  const groupedMoreNav = MORE_TOOL_GROUPS.map((group) => ({
    ...group,
    items: moreNav.filter((item) =>
      (group.ids as readonly string[]).includes(item.id),
    ),
  }));
  const groupedMoreIds = new Set<string>(
    MORE_TOOL_GROUPS.flatMap((group) => [...group.ids]),
  );
  const ungroupedMoreNav = moreNav.filter(
    (item) => !groupedMoreIds.has(item.id),
  );
  const moreFeatureGroups = [
    {
      label: "Start here",
      items: primaryNav.map((item) => ({
        id: item.id,
        label: item.label,
        icon: item.icon,
      })),
    },
    ...groupedMoreNav.map((group) => ({
      label: group.label,
      items: group.items.map((item) => ({
        id: item.id,
        label: item.label,
        icon: item.icon,
      })),
    })),
    ...(ungroupedMoreNav.length
      ? [
          {
            label: "Other",
            items: ungroupedMoreNav.map((item) => ({
              id: item.id,
              label: item.label,
              icon: item.icon,
            })),
          },
        ]
      : []),
  ];
  const renderMoreNav = () => (
    <>
      {groupedMoreNav.map(
        (group) =>
          group.items.length > 0 && (
            <div className="nav-group" key={group.label}>
              <div className="nav-sub-label">{group.label}</div>
              {group.items.map((item) => (
                <NavItem
                  key={item.id}
                  {...item}
                  badge={item.id === "messages" ? unreadDirectMessages : 0}
                  active={view === item.id}
                  onClick={() => setPage(item.id)}
                />
              ))}
            </div>
          ),
      )}
      {ungroupedMoreNav.map((item) => (
        <NavItem
          key={item.id}
          {...item}
          badge={item.id === "messages" ? unreadDirectMessages : 0}
          active={view === item.id}
          onClick={() => setPage(item.id)}
        />
      ))}
    </>
  );
  return (
    <div className={`app-shell lawhub-platform-${platformDesign}`}>
      <RewardWelcomePopup
        userId={userId}
        name={profile.displayName || userEmail?.split("@")[0] || "learner"}
        onNavigate={setPage}
      />
      {policyRequired && (
        <PolicyAcceptanceModal
          busy={policyBusy}
          onAccept={() => void acceptCurrentPolicies()}
        />
      )}
      {usernamePromptOpen && usernameChecked && (
        <UsernamePrompt onSave={saveUsername} onLater={deferUsernamePrompt} />
      )}
      {view !== "admin-test-app" && (
        <HelpButton floating onNavigate={setPage} />
      )}
      {view !== "admin-test-app" && (
        <FloatingLawyerAgent
          historyKey={userEmail ?? "workspace"}
          currentPage={currentPageLabel}
          onNavigate={setPage}
          onOpenDictionary={() => setPage("dictionary")}
        />
      )}
      <aside className="sidebar">
        <Brand />
        <nav>
          <NavItem
            id="subscription"
            label="Subscription · Go Premium"
            icon={Crown}
            active={view === "subscription"}
            onClick={() => setPage("subscription")}
          />
          <div className="nav-label">Start here</div>
          {primaryNav.map((item) => (
            <NavItem
              key={item.id}
              {...item}
              badge={item.id === "messages" ? unreadDirectMessages : 0}
              active={view === item.id}
              onClick={() => setPage(item.id)}
            />
          ))}
          <button
            className={`nav-more-toggle ${moreOpen ? "active" : ""}`}
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
          >
            <MoreHorizontal size={18} />
            <span>{moreOpen ? "Hide all tools" : "All tools & features"}</span>
            <ChevronRight
              size={14}
              className={
                moreOpen ? "nav-more-chevron open" : "nav-more-chevron"
              }
            />
          </button>
          {!moreOpen && (
            <span className="nav-more-hint">Browse the full Law Hub</span>
          )}
          {moreOpen && renderMoreNav()}
          <div className="nav-label">You</div>
          <NavItem
            id="account"
            label="My profile"
            icon={UserCircle}
            active={view === "account"}
            onClick={() => setPage("account")}
          />
          {isAdmin && (
            <>
              <div className="nav-label">Administration</div>
              <NavItem
                id="admin"
                label="Admin"
                icon={ShieldCheck}
                active={view === "admin"}
                onClick={() => setPage("admin")}
              />
              <NavItem
                id="settings"
                label="Settings"
                icon={Settings}
                active={view === "settings"}
                onClick={() => setPage("settings")}
              />
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-mini">
            <Avatar
              initials={profileInitials(profile.displayName, userEmail ?? "")}
              tone="#C96E52"
              image={profile.avatarUrl}
            />
            <div>
              <div className="profile-name">
                {displayNameForUser(profile.displayName, userEmail ?? "")}
              </div>
              <div className="profile-role">{profile.role}</div>
            </div>
            <MoreHorizontal
              size={15}
              style={{ marginLeft: "auto", color: "rgba(255,255,255,.45)" }}
            />
          </div>
        </div>
      </aside>
      <div className="mobile-nav">
        <Brand compact />
        <div className="mobile-title">{pageLabel(view)}</div>
        <InstallButton className="install-chip" label="Get app" />
        <button
          type="button"
          className="mobile-menu-button"
          aria-label="Open all tools and features"
          aria-expanded={menuOpen}
          aria-controls="lawhub-mobile-tools"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Menu size={18} />
        </button>
        <button
          type="button"
          className="mobile-avatar"
          aria-label="My profile"
          onClick={() => setPage("account")}
        >
          <Avatar
            initials={profileInitials(profile.displayName, userEmail ?? "")}
            tone="#C96E52"
            image={profile.avatarUrl}
          />
        </button>
      </div>
      {menuOpen && (
        <div className="mobile-backdrop" onClick={() => setMenuOpen(false)}>
          <nav
            className="mobile-drawer"
            id="lawhub-mobile-tools"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="drawer-profile"
              onClick={() => setPage("account")}
            >
              <Avatar
                initials={profileInitials(profile.displayName, userEmail ?? "")}
                tone="#C96E52"
                image={profile.avatarUrl}
              />
              <div>
                <div className="profile-name">
                  {displayNameForUser(profile.displayName, userEmail ?? "")}
                </div>
                <div className="profile-role">{userEmail}</div>
              </div>
            </button>
            <NavItem
              id="subscription"
              label="Subscription · Go Premium"
              icon={Crown}
              active={view === "subscription"}
              onClick={() => {
                setMenuOpen(false);
                setPage("subscription");
              }}
            />
            <div className="nav-label">Start here</div>
            {primaryNav.map((item) => (
              <NavItem
                key={item.id}
                {...item}
                badge={item.id === "messages" ? unreadDirectMessages : 0}
                active={view === item.id}
                onClick={() => setPage(item.id)}
              />
            ))}
            <button
              className={`nav-more-toggle ${moreOpen ? "active" : ""}`}
              type="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((open) => !open)}
            >
              <MoreHorizontal size={18} />
              <span>{moreOpen ? "Hide all tools" : "More features"}</span>
              <ChevronRight
                size={14}
                className={
                  moreOpen ? "nav-more-chevron open" : "nav-more-chevron"
                }
              />
            </button>
            {!moreOpen && (
              <span className="nav-more-hint">Browse the full Law Hub</span>
            )}
            {moreOpen && renderMoreNav()}
            <div className="nav-label">You</div>
            <NavItem
              id="account"
              label="My profile"
              icon={UserCircle}
              active={view === "account"}
              onClick={() => setPage("account")}
            />
            {isAdmin && (
              <>
                <div className="nav-label">Administration</div>
                <NavItem
                  id="admin"
                  label="Admin"
                  icon={ShieldCheck}
                  active={view === "admin"}
                  onClick={() => setPage("admin")}
                />
                <NavItem
                  id="settings"
                  label="Settings"
                  icon={Settings}
                  active={view === "settings"}
                  onClick={() => setPage("settings")}
                />
              </>
            )}
            <div className="nav-label">App</div>
            <InstallButton className="nav-item" label="Download app" />
            <div className="mobile-drawer-foot">
              <div className="profile-name">
                {profile.displayName || userEmail?.split("@")[0]}
              </div>
              <section
                className="mobile-appearance-panel"
                aria-label="Appearance settings"
              >
                <span className="mobile-appearance-label">Appearance</span>
                <div
                  className="mobile-appearance-modes"
                  role="group"
                  aria-label="Choose light or dark mode"
                >
                  <button
                    type="button"
                    className={`mobile-appearance-mode${theme === "light" ? " is-active" : ""}`}
                    aria-pressed={theme === "light"}
                    onClick={() => {
                      setMenuOpen(false);
                      if (theme !== "light") toggleSavedTheme();
                    }}
                  >
                    <Sun size={16} /> <span>Light mode</span>
                  </button>
                  <button
                    type="button"
                    className={`mobile-appearance-mode${theme === "dark" ? " is-active" : ""}`}
                    aria-pressed={theme === "dark"}
                    onClick={() => {
                      setMenuOpen(false);
                      if (theme !== "dark") toggleSavedTheme();
                    }}
                  >
                    <Moon size={16} /> <span>Dark mode</span>
                  </button>
                </div>
                <button
                  type="button"
                  className="mobile-wallpaper-action"
                  onClick={openAppearanceSettings}
                >
                  <ImageIcon size={16} />
                  <span>Wallpaper &amp; themes</span>
                  <ChevronRight size={16} />
                </button>
              </section>
              <button
                className="nav-item"
                onClick={async () => {
                  setMenuOpen(false);
                  await supabase?.auth.signOut();
                  setUserEmail(null);
                }}
              >
                <LogOut />
                Sign out
              </button>
            </div>
          </nav>
        </div>
      )}
      {view !== "admin-test-app" && (
        <FloatingMobileDock view={view} setPage={setPage} />
      )}
      <main className="main">
        {adminTestMode && isAdmin && (
          <AdminTestModeBar
            onOpenControls={() => setPage("admin-test-app")}
            onExit={() => {
              setAdminTestMode(false);
              resetAdminTestSession();
              setPage("admin");
            }}
          />
        )}
        {adminTestMode &&
          isAdmin &&
          adminTestSession.active &&
          adminTestIsPaywalled() &&
          view !== "admin-test-app" && (
            <AdminTestPaywall onOpenAccess={() => setPage("admin-test-app")} />
          )}
        <Topbar
          view={view}
          email={userEmail ?? ""}
          name={profile.displayName}
          initials={profileInitials(profile.displayName, userEmail ?? "")}
          image={profile.avatarUrl}
          userId={userId}
          theme={theme}
          onToggleTheme={toggleSavedTheme}
          onOpenNotifications={() => setPage("discussions")}
          onSignOut={async () => {
            await supabase?.auth.signOut();
            setUserEmail(null);
          }}
        />
        <div className="content">
          {loadError && (
            <div className="connection-error">
              <strong>
                {isAdmin
                  ? "Supabase request failed"
                  : "We could not load the latest information"}
              </strong>
              <span>
                {isAdmin
                  ? loadError
                  : "Please check your internet and refresh the page."}
              </span>
            </div>
          )}
          {view === "dashboard" && platformDesignLoaded && (
            <Home
              name={displayNameForUser(profile.displayName, userEmail ?? "")}
              learnerLevel={profile.learnerLevel}
              learningPreference={profile.learningPreference}
              lessons={lessons}
              todos={visibleTodos}
              assignments={visibleAssignments}
              userId={userId}
              unreadMessages={unreadDirectMessages}
              setPage={setPage}
              design={platformDesign}
              avatarUrl={profile.avatarUrl}
            />
          )}
          {view === "subscription" && (
            <>
              <PageHeading
                eyebrow="LawHub Premium"
                title="Subscription."
                subtitle="Unlock full access — pay securely with M-Pesa. You approve every payment with your PIN on your phone."
                stamp={false}
              />
              <SubscriptionCheckout
                onActivated={() =>
                  setNotice("Subscription activated. Enjoy full LawHub access!")
                }
              />
            </>
          )}
          {view === "videos" && (
            <VideosPage
              media={media}
              onCreate={async (item) => {
                const created = await repository.createMedia(item);
                setMedia((current) => [created, ...current]);
              }}
            />
          )}
          {view === "news" && <NewsPage />}
          {view === "more-features" && (
            <MoreFeaturesPage groups={moreFeatureGroups} onNavigate={setPage} />
          )}
          {view === "api-docs" && <ApiDocsPage />}
          {view === "api-keys" && <ApiKeysPage />}
          {view === "telegram" && <TelegramLinkPage />}
          {view === "daily-case" && (
            <Suspense
              fallback={<div className="subheading">Opening today's case…</div>}
            >
              <DailyCasePage
                learnerLevel={profile.learnerLevel}
                userId={userId}
              />
            </Suspense>
          )}
          {view === "constitution" && (
            <Suspense
              fallback={
                <div className="subheading">
                  Opening the Constitution study feature…
                </div>
              }
            >
              <ConstitutionPage />
            </Suspense>
          )}
          {view === "acts" && (
            <Suspense
              fallback={
                <div className="subheading">Opening the Acts library…</div>
              }
            >
              <ActsPage isAdmin={isAdmin} />
            </Suspense>
          )}
          {view === "bills" && (
            <Suspense
              fallback={
                <div className="subheading">Opening the Bills library…</div>
              }
            >
              <BillsPage isAdmin={isAdmin} />
            </Suspense>
          )}
          {view === "penal-code" && (
            <Suspense
              fallback={
                <div className="subheading">
                  Opening the Penal Code study feature…
                </div>
              }
            >
              <PenalCodePage />
            </Suspense>
          )}
          {view === "growth" && (
            <GrowthPage
              userId={userId}
              onOpenArena={() => setPage("arena")}
              onNavigate={(page) => setPage(page)}
              onOpenMainAssistant={() =>
                window.dispatchEvent(
                  new CustomEvent("g13:open-lawyer-agent", {
                    detail: {
                      prompt:
                        "I would like a supportive wellbeing check-in. Please help me choose one manageable next step; do not treat this as a diagnosis.",
                    },
                  }),
                )
              }
            />
          )}
          {view === "transcribe" && (
            <Suspense
              fallback={<div className="subheading">Opening transcripts…</div>}
            >
              <TranscribePage
                units={units}
                userId={userId}
                isAdmin={isAdmin}
                initialUnit={transcribeUnit}
                displayName={
                  profile.displayName || userEmail?.split("@")[0] || "Member"
                }
                setNotice={setNotice}
                onReviewNotes={openNotesReview}
              />
            </Suspense>
          )}
          {view === "scanner" && (
            <Suspense
              fallback={
                <div className="subheading">Opening your scan notes…</div>
              }
            >
              <ScannerNotesPage userId={userId} />
            </Suspense>
          )}
          {view === "timetable" && (
            <TimetablePage
              lessons={lessons}
              units={units}
              members={members}
              isAdmin={isAdmin}
              canDelete={(lesson) =>
                isAdmin || (!!userId && lesson.created_by === userId)
              }
              setNotice={setNotice}
              onAdded={(lesson) =>
                setLessons((c) =>
                  [...c, lesson].sort((a, b) =>
                    (a.lesson_date + (a.start_time ?? "")).localeCompare(
                      b.lesson_date + (b.start_time ?? ""),
                    ),
                  ),
                )
              }
              onRemoved={(id) =>
                setLessons((c) => c.filter((l) => l.id !== id))
              }
            />
          )}
          {view === "attendance" && (
            <Suspense
              fallback={<div className="subheading">Opening attendance…</div>}
            >
              <AttendancePage lessons={lessons} userId={userId} />
            </Suspense>
          )}
          {view === "groups" && (
            <Suspense
              fallback={<div className="subheading">Opening study groups…</div>}
            >
              <GroupsPage />
            </Suspense>
          )}
          {view === "clubs" && (
            <Suspense
              fallback={<div className="subheading">Opening Law Clubs…</div>}
            >
              <ClubsFeature mode="manage" userId={userId} />
            </Suspense>
          )}
          {view === "group-attendance" &&
            (isAdmin ? (
              <Suspense
                fallback={
                  <div className="subheading">Opening group attendance…</div>
                }
              >
                <GroupAttendancePage />
              </Suspense>
            ) : (
              <div className="card card-pad empty">
                Group attendance is available to accounts with the verified
                admin role.
              </div>
            ))}
          {view === "units" && (
            <UnitsPage
              units={units}
              selected={selected}
              selectedUnit={selectedUnit}
              setSelectedUnit={setSelectedUnit}
              materials={visibleMaterials}
              setNotice={setNotice}
              setPage={setPage}
              openUnit={openUnit}
            />
          )}
          {view === "unit" && selected && (
            <UnitWorkspacePage
              unit={selected}
              materials={visibleMaterials}
              assignments={visibleAssignments}
              discussions={discussions}
              openReader={openReader}
              openMeeting={openMeeting}
              userId={userId}
              onTranscribe={openTranscribeForUnit}
            />
          )}
          {view === "library" && (
            <LibraryPageReal
              mobileHeader={
                <header className="mlib-head">
                  <img src="/brand/llb13-law-hub-logo.png" alt="" />
                  <div>
                    <h1>Library</h1>
                    <small>Law Hub • Study tools for law students</small>
                  </div>
                  <button
                    type="button"
                    aria-label="Switch light or dark mode"
                    onClick={toggleSavedTheme}
                  >
                    {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
                  </button>
                  <NotificationBell
                    userId={userId}
                    onOpen={() => setPage("discussions")}
                  />
                  <button
                    type="button"
                    aria-label="My profile"
                    onClick={() => setPage("account")}
                  >
                    <Avatar
                      initials={profileInitials(
                        profile.displayName,
                        userEmail ?? "",
                      )}
                      tone="#163A34"
                      image={profile.avatarUrl}
                    />
                  </button>
                </header>
              }
              materials={filteredMaterials}
              learnerLevel={profile.learnerLevel}
              isAdmin={isAdmin}
              setNotice={setNotice}
              openAdmin={() => setView("admin")}
              search={search}
              setSearch={setSearch}
              openCreate={() => {
                setMaterialUploadPhase(null);
                setMaterialFormOpen(true);
              }}
              openEdit={setEditingMaterial}
              openReader={openReader}
              openTextbook={(material) => openReader(material, "textbook")}
              onBulkImport={importPastPaperArchive}
              bulkImportBusy={bulkImportBusy}
              bulkImportProgress={bulkImportProgress}
              onMaterialStatusChange={(updated) =>
                setMaterials((current) =>
                  current.map((item) =>
                    item.id === updated.id ? updated : item,
                  ),
                )
              }
              canDelete={(material) =>
                isAdmin || (!!userId && material.owner_id === userId)
              }
              onDelete={deleteMaterial}
            />
          )}
          {view === "reader" &&
            activeMaterial &&
            visibleMaterials.some(
              (material) => material.id === activeMaterial.id,
            ) && (
              <MaterialReader
                material={activeMaterial}
                onClose={closeReader}
                mode={activeReaderMode}
              />
            )}
          {view === "reader" &&
            activeMaterial &&
            !visibleMaterials.some(
              (material) => material.id === activeMaterial.id,
            ) && (
              <div className="card card-pad empty">
                This material is not shared with your saved study level. Update
                your level in Account settings if it is incorrect.{" "}
                <button className="material-link" onClick={closeReader}>
                  Back to library
                </button>
              </div>
            )}
          {view === "reader" && !activeMaterial && (
            <div className="card card-pad empty">
              {materials.length
                ? "That material could not be found."
                : "Loading material…"}{" "}
              <button className="material-link" onClick={closeReader}>
                Back to library
              </button>
            </div>
          )}
          {view === "assignments" && (
            <AssignmentsPageReal
              assignments={visibleAssignments}
              selected={visibleAssignments.find(
                (item) => item.id === selectedAssignment,
              )}
              selectedId={selectedAssignment}
              setSelected={setSelectedAssignment}
              bump={bumpAssignment}
              openCreate={() => setAssignmentFormOpen(true)}
              learnerLevel={profile.learnerLevel}
            />
          )}
          {view === "course-outline" && (
            <Suspense
              fallback={
                <div className="subheading">Opening course planner…</div>
              }
            >
              <CourseOutlinePage
                onCreateTodos={async (items) => {
                  const created = await Promise.all(
                    items.map((item) => repository.createTodo(item)),
                  );
                  setTodos((current) => [...created, ...current]);
                }}
              />
            </Suspense>
          )}
          {view === "support" && (
            <Suspense
              fallback={<div className="subheading">Opening support…</div>}
            >
              <SupportPage isAdmin={isAdmin} />
            </Suspense>
          )}
          {view === "messages" && (
            <Suspense
              fallback={<div className="subheading">Opening messages…</div>}
            >
              <MessagesPage />
            </Suspense>
          )}
          {view === "todos" && (
            <TodoPage
              todos={visibleTodos}
              onCreate={async (todo) => {
                const created = await repository.createTodo(todo);
                setTodos((current) => [created, ...current]);
              }}
              onToggle={async (todo) => {
                await repository.toggleTodo(todo.id, !todo.completed);
                setTodos((current) =>
                  current.map((item) =>
                    item.id === todo.id
                      ? { ...item, completed: !item.completed }
                      : item,
                  ),
                );
              }}
            />
          )}
          {view === "discussions" && (
            <DiscussionsPage
              discussions={discussions}
              members={members}
              userId={userId}
              displayName={
                profile.displayName ||
                userEmail?.split("@")[0] ||
                "Law Hub member"
              }
              openMeeting={openMeeting}
              onStart={startMeeting}
              onEnd={endMeeting}
              onCopy={copyRoomLink}
              canEnd={(discussion) =>
                isAdmin || (!!userId && discussion.created_by === userId)
              }
            />
          )}
          {(view === "music" || view === "media") && (
            <MediaPage
              media={media}
              onPlayQueue={playMusicQueue}
              onAddQueue={addMusicToQueue}
              onCreate={async (item) => {
                const created = await repository.createMedia(item);
                setMedia((current) => [...current, created]);
                setNotice("Media resource added.");
              }}
            />
          )}
          {view === "arena" && (
            <GamesHub
              materials={visibleMaterials}
              userId={userId}
              displayName={
                profile.displayName || userEmail?.split("@")[0] || "Player"
              }
              learnerLevel={profile.learnerLevel}
              learningPreference={profile.learningPreference}
              isAdmin={isAdmin}
              inviteCode={readDebateInviteCode(window.location.search)}
            />
          )}
          {view === "daily-quiz" && (
            <DailyQuizPage
              userId={userId}
              displayName={
                profile.displayName || userEmail?.split("@")[0] || "Learner"
              }
              learnerLevel={profile.learnerLevel}
            />
          )}
          {view === "leaderboard" && (
            <LeaderboardPage
              userId={userId}
              displayName={
                profile.displayName || userEmail?.split("@")[0] || "Learner"
              }
              onNavigate={setPage}
            />
          )}
          {view === "dictionary" && <LegalDictionaryPage />}
          {view === "legal-process" && (
            <>
              <PageHeading
                eyebrow="Law in real life"
                title="Legal what-ifs."
                subtitle="Turn a real-life situation into an ordered process, with requirements, reasons, and the legal foundation to verify."
              />
              <LegalProcessPage />
            </>
          )}
          {view === "assistant" && (
            <Suspense
              fallback={
                <div className="subheading">Opening the study assistant…</div>
              }
            >
              <PageHeading
                eyebrow="Your guided study companion"
                title="Study assistant."
                subtitle="Ask, summarise, brief cases and practise from your own materials."
              />
              <StudyAssistant learnerLevel={profile.learnerLevel} />
              <LearningStudio learnerLevel={profile.learnerLevel} />
            </Suspense>
          )}
          {view === "exam-review" && (
            <>
              <PageHeading
                eyebrow="Independent exam practice"
                title="Exam paper review."
                subtitle="Upload any revision paper, understand the questions, and write your way through a new one."
              />
              <ExamReviewPage
                key={userId ?? "signed-out"}
                userId={userId}
                materials={visibleMaterials}
                units={units}
                onOpenLibrary={(materialId) => {
                  const linkedMaterial = materials.find(
                    (item) => item.id === materialId,
                  );
                  if (linkedMaterial) openReader(linkedMaterial);
                  else setPage("library");
                }}
                onAddToLibrary={async (file, title, unit) => {
                  const libraryTitle =
                    title.replace(/\.[^.]+$/, "").trim() || title;
                  const duplicate = await findLibraryMaterialDuplicate(
                    file,
                    libraryTitle,
                  );
                  if (duplicate) {
                    setMaterials((current) =>
                      current.some((item) => item.id === duplicate.id)
                        ? current
                        : [duplicate, ...current],
                    );
                    return duplicate;
                  }
                  const created = await repository.createMaterial(
                    {
                      title: libraryTitle,
                      author: profile.displayName || undefined,
                      type: "Past paper",
                      unit,
                      topic: "Exam revision",
                      date: new Date().toISOString().slice(0, 10),
                      source: "Exam Review",
                      url: "",
                    },
                    file,
                  );
                  setMaterials((current) => [created, ...current]);
                  try {
                    const indexed = await uploadLibraryMaterial(
                      file,
                      `Past paper · ${unit} · Exam Review`,
                      created.author ?? undefined,
                    );
                    setNotice(
                      `Exam added to the shared Library and AI knowledge (${indexed.chunks} sections).`,
                    );
                  } catch (indexError) {
                    setNotice(
                      `Exam added to the shared Library, but AI indexing failed: ${indexError instanceof Error ? indexError.message : "try indexing it again from the AI document area."}`,
                    );
                  }
                  return created;
                }}
              />
            </>
          )}
          {view === "review" && (
            <Suspense
              fallback={<div className="subheading">Opening notes review…</div>}
            >
              <PageHeading
                eyebrow="Research, verify, improve"
                title="Review your law notes."
                subtitle="Correct the writing, check authorities against Kenya Law, and keep an editable, private review history."
              />
              <NotesReviewPage
                key={`${userId ?? "signed-out"}-${notesReviewSeed?.nonce ?? "direct"}`}
                userId={userId}
                units={units}
                initialText={notesReviewSeed?.text}
                initialTitle={notesReviewSeed?.title}
                onShareToLibrary={async (file, title, unit) => {
                  const duplicate = await findLibraryMaterialDuplicate(
                    file,
                    title,
                  );
                  if (duplicate) {
                    setMaterials((current) =>
                      current.some((item) => item.id === duplicate.id)
                        ? current
                        : [duplicate, ...current],
                    );
                    return duplicate;
                  }
                  const created = await repository.createMaterial(
                    {
                      title,
                      author: profile.displayName || undefined,
                      type: "Lecture notes",
                      unit,
                      topic: title,
                      date: new Date().toISOString().slice(0, 10),
                      source: "LLB13 Notes Review",
                      url: "",
                    },
                    file,
                  );
                  setMaterials((current) => [created, ...current]);
                  try {
                    const indexed = await uploadLibraryMaterial(
                      file,
                      `Reviewed study notes · ${unit} · Kenya Law checked`,
                      created.author ?? undefined,
                      [],
                      created.id,
                    );
                    setNotice(
                      `Reviewed notes added to the shared Library and AI knowledge (${indexed.chunks} sections).`,
                    );
                  } catch (indexError) {
                    setNotice(
                      `Notes added to the shared Library, but AI indexing failed: ${indexError instanceof Error ? indexError.message : "retry indexing from the AI document area."}`,
                    );
                  }
                  return created;
                }}
              />
            </Suspense>
          )}
          {view === "guide" && (
            <Suspense
              fallback={<div className="subheading">Opening guided study…</div>}
            >
              <GuidedStudyPage learnerLevel={profile.learnerLevel} />
            </Suspense>
          )}
          {view === "assignment-helper" && (
            <Suspense
              fallback={
                <div className="subheading">Opening assignment helper…</div>
              }
            >
              <AssignmentHelperPage
                assignments={visibleAssignments}
                learnerLevel={profile.learnerLevel}
              />
            </Suspense>
          )}
          {view === "assignment-review" && (
            <Suspense
              fallback={
                <div className="subheading">Opening assignment review…</div>
              }
            >
              <WritingOriginalityPage />
            </Suspense>
          )}
          {view === "research" && (
            <>
              <PageHeading
                eyebrow="From topic to finished paper"
                title="Research writer."
                subtitle="Plan, draft and critique your papers with an assistant that uses readable selected sources and turns missing authorities into research leads, not guessed citations."
              />
              <ResearchWriter key={userId ?? "anonymous"} userId={userId} />
            </>
          )}
          {view === "opportunities" && (
            <Suspense
              fallback={
                <div className="subheading">Loading career research…</div>
              }
            >
              <CareerResearchPage />
            </Suspense>
          )}
          {view === "counsellor" && <CounsellorPage />}
          {view === "account" && (
            <>
              <PageHeading
                eyebrow="Your profile"
                title="Account."
                subtitle="Update your details, or delete your account and everything you uploaded."
                stamp={false}
              />
              <ProfileSettings
                profile={profile}
                onSave={saveProfile}
                onUpload={uploadProfileAssetAndSave}
                setNotice={setNotice}
              />
              <section className="card card-pad subscription-account-link">
                <div>
                  <strong>Subscription</strong>
                  <p>
                    View your current plan and upgrade with M-Pesa on the
                    Subscription page.
                  </p>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setPage("subscription")}
                >
                  Open Subscription
                </button>
              </section>
              <DataRightsCard email={userEmail ?? ""} setNotice={setNotice} />
              <DeleteAccountCard
                email={userEmail ?? ""}
                isAdmin={isAdmin}
                onDeleted={() => setUserEmail(null)}
                setNotice={setNotice}
              />
            </>
          )}
          {view === "admin" && isAdmin && (
            <AdminPage
              onUnitAdded={(unit) => setUnits((c) => [...c, unit])}
              onUnitRemoved={(id) =>
                setUnits((c) => c.filter((u) => u.id !== id))
              }
              units={units}
              members={members}
              lessons={lessons}
              onTimetableApplied={setLessons}
              currentEmail={userEmail ?? ""}
              canManageAdmins={canManageAdmins}
              setNotice={setNotice}
              onOpenTestApp={() => {
                startAdminTestSession();
                setAdminTestMode(true);
                setPage("admin-test-app");
              }}
            />
          )}
          {view === "admin-test-app" && isAdmin && (
            <AdminTestApp
              onExit={() => {
                setAdminTestMode(false);
                resetAdminTestSession();
                setPage("admin");
              }}
            />
          )}
          {view === "settings" && isAdmin && (
            <SettingsPage
              setNotice={setNotice}
              design={platformDesign}
              onDesignChange={changePlatformDesign}
            />
          )}
          {view === "meeting" && !activeMeeting && (
            <div className="card card-pad empty">
              {discussions.length
                ? "That meeting room could not be found."
                : "Loading room…"}{" "}
              <button
                className="material-link"
                onClick={() => setPage("discussions")}
              >
                Back to discussions
              </button>
            </div>
          )}
          {view === "meeting" && activeMeeting && (
            <div className="meeting-page">
              <PageHeading
                eyebrow="Law Hub live room"
                title={activeMeeting.title}
                subtitle="Your private browser-based discussion room is ready."
                stamp={false}
              />
            </div>
          )}
          {view !== "admin-test-app" && <LegalFooter onNavigate={setPage} />}
        </div>
      </main>
      {musicQueue.length > 0 && (
        <GlobalMusicPlayer
          queue={musicQueue}
          index={musicIndex}
          playing={musicPlaying}
          onPlaying={setMusicPlaying}
          onToggle={() => setMusicPlaying((current) => !current)}
          onStep={stepMusic}
          onSelect={(nextIndex) => {
            setMusicIndex(nextIndex);
            setMusicPlaying(true);
          }}
          onAddQueue={addMusicToQueue}
          onEnded={() => stepMusic(1)}
        />
      )}
      {notice && (
        <div className="toast">
          <Check size={15} />
          {isAdmin ? notice : notice.replace(/supabase/gi, "the server")}
          <button onClick={() => setNotice("")}>
            <X size={14} />
          </button>
        </div>
      )}
      {activeMeeting && (
        <MeetingRoom discussion={activeMeeting} onClose={closeMeeting} />
      )}
      {materialFormOpen && (
        <MaterialForm
          units={units}
          university={profile.university}
          uploadPhase={materialUploadPhase}
          onProgress={setMaterialUploadPhase}
          onClose={() => {
            setMaterialUploadPhase(null);
            setMaterialFormOpen(false);
          }}
          onCreated={async (material, file, extractedText) => {
            try {
              const created = await repository.createMaterial(
                material,
                file,
                setMaterialUploadPhase,
              );
              setMaterials((current) => [created, ...current]);
              if (file) {
                try {
                  setMaterialUploadPhase("indexing");
                  const indexed = await uploadLibraryMaterial(
                    file,
                    `${created.type} · ${created.unit} · ${created.source}`,
                    created.author ?? undefined,
                    created.target_years ?? [],
                    created.id,
                    extractedText,
                    created.sharing_scope === "university"
                      ? created.university
                      : null,
                  );
                  setNotice(
                    `Material uploaded and added to AI knowledge (${indexed.chunks} sections).`,
                  );
                } catch (indexError) {
                  setNotice(
                    `Material uploaded, but AI indexing failed: ${indexError instanceof Error ? indexError.message : "try indexing it again from the AI document area."}`,
                  );
                }
              } else {
                setNotice(
                  "Material link added. Upload the readable file if you want it indexed by the AI.",
                );
              }
              setMaterialUploadPhase("complete");
              setMaterialFormOpen(false);
            } catch (error) {
              setMaterialUploadPhase(
                error instanceof Error &&
                  /already in the Library|duplicate|similar/i.test(
                    error.message,
                  )
                  ? "blocked"
                  : "error",
              );
              setNotice(
                error instanceof Error
                  ? error.message
                  : "Could not add material.",
              );
            }
          }}
        />
      )}
      {editingMaterial && (
        <MaterialForm
          units={units}
          university={profile.university}
          initial={editingMaterial}
          onClose={() => setEditingMaterial(null)}
          onUpdated={(changes) => updateMaterial(editingMaterial, changes)}
        />
      )}
      {surveyOpen && userId && (
        <div className="survey-backdrop" role="presentation">
          <section
            className="survey-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="learner-survey-title"
          >
            <span className="eyebrow">Make your workspace yours · 1 of 2</span>
            <h2 id="learner-survey-title">What are you studying?</h2>
            <p>
              Choose your programme level. Balanced support is preselected, so
              you can save your year now and change the support style or study
              level later in Profile settings.
            </p>
            <div className="survey-options">
              {learnerLevels.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  aria-pressed={surveyLevel === item.id}
                  className={surveyLevel === item.id ? "selected" : ""}
                  onClick={() => setSurveyLevel(item.id)}
                >
                  {item.label}
                  <span>
                    {item.id === "prefer-not-to-say"
                      ? "We will not infer a course or stage"
                      : "Set relevant study context"}
                  </span>
                </button>
              ))}
            </div>
            <div className="survey-style">
              <span className="eyebrow">2 · How would you like help?</span>
              <div className="survey-options">
                {learningPreferences.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    aria-pressed={surveyPreference === item.id}
                    className={surveyPreference === item.id ? "selected" : ""}
                    onClick={() => setSurveyPreference(item.id)}
                  >
                    {item.label}
                    <span>{item.description}</span>
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              className="primary-button survey-save"
              disabled={!surveyLevel || !surveyPreference}
              onClick={() => void saveAdaptationSurvey()}
            >
              Save my study settings
            </button>
          </section>
        </div>
      )}
      {assignmentFormOpen && (
        <AssignmentForm
          units={units}
          owner={displayNameForUser(profile.displayName, userEmail ?? "")}
          onClose={() => setAssignmentFormOpen(false)}
          onCreated={async (assignment) => {
            try {
              const created = await repository.createAssignment(assignment);
              setAssignments((current) => [...current, created]);
              setAssignmentFormOpen(false);
              setNotice(
                "Assignment created. It now shows on everyone’s to-do list.",
              );
            } catch (error) {
              setNotice(
                error instanceof Error
                  ? error.message
                  : "Could not create assignment.",
              );
            }
          }}
        />
      )}
    </div>
  );
}

const pageLabel = (view: string) =>
  view === "meeting"
    ? "Meeting room"
    : view === "subscription"
      ? "Subscription"
      : view === "admin"
        ? "Admin"
        : view === "account"
          ? "My profile"
          : view === "reader"
            ? "Reading"
            : view === "unit"
              ? "Unit"
              : view === "features"
                ? "More Features"
                : view === "more-features"
                  ? "More Features"
                  : (nav.find((n) => n.id === view)?.label ??
                    (view === "media" ? "Music & media" : "Settings"));
function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand">
      <img className="brand-mark" src="/brand/llb13-law-hub-logo.png" alt="" />
      {!compact && (
        <div>
          <div className="brand-name">LAW HUB</div>
          <div className="brand-sub">Law school hub</div>
        </div>
      )}
    </div>
  );
}
function Avatar({
  initials,
  tone,
  image,
}: {
  initials: string;
  tone: string;
  image?: string;
}) {
  return (
    <div
      className="avatar"
      style={{
        background: tone,
        ...(image
          ? {
              backgroundImage: `url(${image})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              color: "transparent",
            }
          : {}),
      }}
    >
      {initials}
    </div>
  );
}
function NavItem({
  label,
  icon: Icon,
  badge = 0,
  active,
  onClick,
}: {
  id: string;
  label: string;
  icon: typeof BookOpen;
  badge?: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button className={`nav-item ${active ? "active" : ""}`} onClick={onClick}>
      <Icon />
      <span>{label}</span>
      {badge > 0 && (
        <b className="nav-unread-badge" aria-label={`${badge} unread`}>
          {badge > 9 ? "9+" : badge}
        </b>
      )}
    </button>
  );
}
function NotificationBell({
  userId,
  onOpen,
}: {
  userId: string | null;
  onOpen: () => void;
}) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!supabase || !userId) return;
    const client = supabase;
    let active = true;
    const load = async () => {
      const { count } = await client
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId)
        .is("read_at", null);
      if (active) setUnread(count ?? 0);
    };
    void load();
    const channel = client
      .channel(`notifications-${userId}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${userId}`,
        },
        () => void load(),
      )
      .subscribe();
    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [userId]);
  const open = async () => {
    if (supabase && userId) {
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("recipient_id", userId)
        .is("read_at", null);
      setUnread(0);
    }
    onOpen();
  };
  return (
    <button
      type="button"
      className="icon-button notification-button"
      title={unread ? `${unread} unread notifications` : "Notifications"}
      onClick={() => void open()}
    >
      <Bell size={15} />
      {unread > 0 && (
        <span className="notification-count">{unread > 9 ? "9+" : unread}</span>
      )}
    </button>
  );
}
function Topbar({
  view,
  email,
  name,
  initials,
  image,
  userId,
  theme,
  onToggleTheme,
  onOpenNotifications,
  onSignOut,
}: {
  view: string;
  email: string;
  name: string;
  initials: string;
  image?: string;
  userId: string | null;
  theme: Theme;
  onToggleTheme: () => void;
  onOpenNotifications: () => void;
  onSignOut: () => void;
}) {
  const label = pageLabel(view);
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <span>Law Hub</span>
        <ChevronRight size={13} />
        <strong>{label}</strong>
      </div>
      <div className="top-actions">
        <InstallButton className="secondary-button install-button" />
        <button
          className="icon-button theme-toggle"
          title={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          onClick={onToggleTheme}
        >
          {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <NotificationBell userId={userId} onOpen={onOpenNotifications} />
        <span className="signed-in-as" title={email}>
          {name || email}
        </span>
        <button
          className="icon-button topbar-logout-button"
          title="Logout"
          aria-label="Logout"
          onClick={onSignOut}
        >
          <LogOut size={15} />
          <span className="topbar-logout-label">Logout</span>
        </button>
        <span className="topbar-profile-avatar">
          <Avatar initials={initials} tone="#163A34" image={image} />
        </span>
      </div>
    </header>
  );
}
function PageHeading({
  eyebrow,
  title,
  subtitle,
  stamp = true,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  stamp?: boolean;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="subheading">{subtitle}</p>
      </div>
      {stamp && (
        <div className="date-stamp">
          <strong>
            {new Date().toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </strong>
        </div>
      )}
    </div>
  );
}
function CardHeader({ label, action }: { label: string; action?: string }) {
  return (
    <div className="card-header">
      <span className="section-label">{label}</span>
      {action && <span className="quiet">{action}</span>}
    </div>
  );
}

function UnitsPage({
  units,
  selected,
  selectedUnit,
  setSelectedUnit,
  materials,
  setNotice,
  setPage,
  openUnit,
}: {
  units: Unit[];
  selected?: Unit;
  selectedUnit: string;
  setSelectedUnit: (id: string) => void;
  materials: Material[];
  setNotice: (n: string) => void;
  setPage: (p: string) => void;
  openUnit: (unit: Unit) => void;
}) {
  return (
    <>
      <PageHeading
        eyebrow="The curriculum"
        title="Your units."
        subtitle="Pick a unit to see its materials, assignments and who represents it."
      />
      <div className="page-grid">
        <div className="card card-pad">
          <CardHeader label="All units" action={`${units.length} units`} />
          <div className="unit-list">
            {units.map((u) => (
              <div
                className="unit-item"
                key={u.id}
                onClick={() => {
                  setSelectedUnit(u.id);
                  openUnit(u);
                }}
                style={
                  selectedUnit === u.id
                    ? {
                        background: "#fbfaf6",
                        margin: "0 -8px",
                        paddingLeft: 8,
                        paddingRight: 8,
                      }
                    : undefined
                }
              >
                <div className="unit-top">
                  <div>
                    <div className="unit-code">{u.code}</div>
                    <div className="unit-name">{u.name}</div>
                    <div className="unit-lead">
                      {unitReps(u).length > 1
                        ? "Representatives"
                        : "Representative"}
                      : {unitReps(u).join(", ") || "To be assigned"}
                    </div>
                  </div>
                  <ChevronRight size={15} color="var(--muted)" />
                </div>
                <div className="unit-progress">
                  <div className="progress">
                    <span
                      style={{ width: `${u.progress}%`, background: u.color }}
                    />
                  </div>
                  <span>{u.progress}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="card card-pad">
          <div className="detail-title">
            <div>
              <div className="eyebrow">Selected unit</div>
              <h2>{selected?.name}</h2>
              <div className="detail-meta">
                {selected?.code} ·{" "}
                {unitReps(selected).join(", ") || "No representative yet"}
              </div>
            </div>
          </div>
          <div className="tab-bar">
            <button className="tab active">Overview</button>
            <button className="tab" onClick={() => setPage("library")}>
              Materials
            </button>
            <button className="tab" onClick={() => setPage("assignments")}>
              Assignments
            </button>
            <button className="tab" onClick={() => setPage("discussions")}>
              Discussions
            </button>
          </div>
          <div className="callout">
            <p>
              <strong>
                {unitReps(selected).length > 1
                  ? "Unit representatives"
                  : "Unit representative"}
                :
              </strong>{" "}
              {unitReps(selected).join(", ") || "To be assigned"}
            </p>
          </div>
          <div style={{ marginTop: 22 }}>
            <div className="section-label">Latest in this unit</div>
            <div className="row-list">
              {materials
                .filter((m) => m.unit === selected?.name)
                .slice(0, 3)
                .map((m) => (
                  <div className="row" key={m.id}>
                    <div className="type-mark">
                      {m.type.slice(0, 3).toUpperCase()}
                    </div>
                    <div className="row-main">
                      <div className="row-title">{m.title}</div>
                      <div className="row-meta">
                        {m.topic} · {m.date}
                      </div>
                    </div>
                    <ChevronRight size={15} color="var(--muted)" />
                  </div>
                ))}
            </div>
            <button
              className="secondary-button"
              style={{ marginTop: 15 }}
              onClick={() => selected && openUnit(selected)}
            >
              Open unit workspace{" "}
              <ChevronRight size={14} style={{ verticalAlign: "middle" }} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function DiscussionsPage({
  discussions,
  members,
  userId,
  displayName,
  openMeeting,
  onStart,
  onEnd,
  onCopy,
  canEnd,
}: {
  discussions: Discussion[];
  members: Member[];
  userId: string | null;
  displayName: string;
  openMeeting: (discussion: Discussion) => void;
  onStart: (title: string) => Promise<void>;
  onEnd: (discussion: Discussion) => Promise<void>;
  onCopy: (discussion: Discussion) => Promise<void>;
  canEnd: (discussion: Discussion) => boolean;
}) {
  const [title, setTitle] = useState("");
  const [starting, setStarting] = useState(false);
  const [viewerName, setViewerName] = useState("");
  useEffect(() => {
    void supabase?.auth.getUser().then(({ data }) => {
      const name = data.user?.user_metadata?.display_name;
      if (typeof name === "string") setViewerName(name);
    });
  }, []);
  const scheduled = discussions.filter((discussion) => !discussion.instant);
  const live = discussions.filter((discussion) => discussion.instant);
  const canManage = (discussion: Discussion) =>
    canEnd(discussion) || (!!viewerName && discussion.leader === viewerName);
  const start = async (event: React.FormEvent) => {
    event.preventDefault();
    setStarting(true);
    await onStart(title);
    setTitle("");
    setStarting(false);
  };
  return (
    <>
      <PageHeading
        eyebrow="Talk it through"
        title="Discussions."
        subtitle="Scheduled discussions and quick live rooms, all in one place."
      />
      <div className="grid grid-main">
        <div className="card card-pad">
          <CardHeader
            label="Discussion calendar"
            action={`${scheduled.length} scheduled`}
          />
          <div className="row-list">
            {scheduled.map((d, i) => (
              <div className="row" key={d.id}>
                <div
                  className="type-mark"
                  style={{
                    borderTop: `3px solid ${i === 0 ? "var(--oxblood)" : "var(--forest)"}`,
                  }}
                >
                  <CalendarDays size={14} />
                </div>
                <div className="row-main">
                  <div className="row-title">{d.title}</div>
                  <div className="row-meta">
                    {d.day} · {d.time} · Led by {d.leader}
                  </div>
                  <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                    {d.topics.map((t) => (
                      <span className="chip" key={t}>
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="row-end">
                  <span className={`chip ${i === 0 ? "red" : ""}`}>
                    {d.status}
                  </span>
                  <div className="share-actions">
                    <button
                      className="secondary-button"
                      onClick={() => openMeeting(d)}
                    >
                      <Video size={14} /> Join room
                    </button>
                    <button
                      className="secondary-button"
                      onClick={() => void onCopy(d)}
                    >
                      Copy link
                    </button>
                    <a
                      className="secondary-button"
                      href={whatsappLink(d)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {!scheduled.length && (
            <div className="empty">No scheduled discussions yet.</div>
          )}
        </div>
        <div className="grid">
          <div className="card docket">
            <div className="card-pad">
              <div className="section-label">Start a meeting</div>
              <div className="docket-title" style={{ fontSize: 25 }}>
                Open a room now and send the link to the group.
              </div>
              <form className="data-form" onSubmit={start}>
                <label>
                  Meeting title
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g. Torts revision, tonight"
                  />
                </label>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={starting}
                >
                  {starting ? "Starting…" : "Start meeting"}
                </button>
              </form>
            </div>
          </div>
          <div className="card card-pad">
            <CardHeader label="Live rooms" action={`${live.length} open`} />
            <div className="row-list">
              {live.map((d) => (
                <div className="row" key={d.id}>
                  <div className="type-mark">
                    <Video size={14} />
                  </div>
                  <div className="row-main">
                    <div className="row-title">{d.title}</div>
                    <div className="row-meta">
                      Started by {d.leader} · {d.day} · {d.time}
                    </div>
                  </div>
                  <div className="row-end">
                    <div className="share-actions">
                      <button
                        className="secondary-button"
                        onClick={() => openMeeting(d)}
                      >
                        Join
                      </button>
                      <button
                        className="secondary-button"
                        onClick={() => void onCopy(d)}
                      >
                        Copy link
                      </button>
                      <a
                        className="secondary-button"
                        href={whatsappLink(d)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        WhatsApp
                      </a>
                      {canManage(d) && (
                        <button
                          className="small-danger"
                          onClick={() => void onEnd(d)}
                        >
                          End
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {!live.length && (
              <div className="empty">No live rooms. Start one above.</div>
            )}
          </div>
        </div>
        <AnnouncementPanel
          members={members}
          userId={userId}
          displayName={displayName}
        />
      </div>
    </>
  );
}

type Announcement = {
  id: string;
  author_name: string;
  title: string;
  message: string;
  created_at: string;
};

function AnnouncementPanel({
  members,
  userId,
  displayName,
}: {
  members: Member[];
  userId: string | null;
  displayName: string;
}) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<Announcement[]>([]);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const load = async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from("group_announcements")
      .select("id,author_name,title,message,created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    setRows((data ?? []) as Announcement[]);
  };
  useEffect(() => {
    void load();
    if (!supabase) return;
    const channel = supabase
      .channel("group-announcements")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "group_announcements" },
        () => void load(),
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, []);
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !userId || !title.trim() || !message.trim()) return;
    setSending(true);
    setStatus("");
    const { data: announcement, error } = await supabase
      .from("group_announcements")
      .insert({
        created_by: userId,
        author_name: displayName || "Law Hub member",
        title: title.trim(),
        message: message.trim(),
      })
      .select("id")
      .single();
    if (error || !announcement) {
      setStatus(error?.message ?? "Could not send announcement.");
      setSending(false);
      return;
    }
    const recipients = [
      ...new Set([
        userId,
        ...members
          .map((member) => member.user_id)
          .filter((id): id is string => Boolean(id)),
      ]),
    ];
    const { error: notifyError } = await supabase.from("notifications").insert(
      recipients.map((recipient_id) => ({
        recipient_id,
        announcement_id: announcement.id,
        title: title.trim(),
        body: message.trim(),
      })),
    );
    setTitle("");
    setMessage("");
    setSending(false);
    setStatus(
      notifyError
        ? "Announcement sent, but some notification badges could not be created."
        : "Announcement sent to the group.",
    );
    void load();
  };
  return (
    <div className="card card-pad announcement-panel">
      <div className="card-header">
        <span className="section-label">Group announcements</span>
        <span className="quiet">Notify everyone in Law Hub</span>
      </div>
      <form className="data-form announcement-form" onSubmit={send}>
        <label>
          Announcement title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Change of venue for tomorrow"
          />
        </label>
        <label>
          Message
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Tell the group what changed…"
            rows={3}
          />
        </label>
        <button
          className="primary-button"
          type="submit"
          disabled={sending || !userId}
        >
          {sending ? "Sending…" : "Notify group"}
        </button>
        {status && <span className="field-hint">{status}</span>}
      </form>
      {rows.length > 0 && (
        <div className="announcement-list">
          {rows.map((row) => (
            <article className="announcement" key={row.id}>
              <strong>{row.title}</strong>
              <p>{row.message}</p>
              <small>
                {row.author_name} · {new Date(row.created_at).toLocaleString()}
              </small>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

type UnitRecording = {
  id: string;
  title: string;
  unit: string | null;
  lesson_number: number | null;
  lesson_title: string | null;
  status: "processing" | "done" | "failed";
  duration_seconds: number | null;
  created_at: string;
};
const recordingClock = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
};

function UnitRecordings({
  unit,
  userId,
  onTranscribe,
}: {
  unit: Unit;
  userId: string | null;
  onTranscribe: (unitName: string) => void;
}) {
  const [recordings, setRecordings] = useState<UnitRecording[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [chunks, setChunks] = useState<{ text: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabase) {
        setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from("transcripts")
        .select(
          "id,title,unit,lesson_number,lesson_title,status,duration_seconds,created_at",
        )
        .eq("unit", unit.name)
        .order("lesson_number", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: true });
      if (!active) return;
      if (error) {
        setMessage(
          "Run supabase/transcript-lessons.sql to enable lesson recordings.",
        );
      } else {
        setRecordings((data ?? []) as UnitRecording[]);
      }
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [unit.name]);

  const openRecording = async (recording: UnitRecording) => {
    if (!supabase || recording.status !== "done") return;
    setSelectedId(recording.id);
    setChunks([]);
    const { data, error } = await supabase
      .from("transcript_chunks")
      .select("text")
      .eq("transcript_id", recording.id)
      .order("idx");
    if (error) {
      setMessage("Could not load this lesson recording.");
      return;
    }
    setChunks((data ?? []) as { text: string }[]);
  };
  const selected = recordings.find((recording) => recording.id === selectedId);
  return (
    <div className="card card-pad unit-recordings">
      <div className="card-header">
        <div>
          <div className="section-label">Lesson recordings</div>
          <p className="subheading">
            Keep each lecture under {unit.name}, then make notes or a summary
            from its transcript.
          </p>
        </div>
        <button
          className="primary-button"
          onClick={() => onTranscribe(unit.name)}
        >
          <Mic size={14} /> Add recording
        </button>
      </div>
      {message && (
        <p className="field-hint" style={{ marginTop: 12 }}>
          {message}
        </p>
      )}
      {loading && (
        <p className="field-hint" style={{ marginTop: 12 }}>
          Loading recordings…
        </p>
      )}
      {!loading && !recordings.length && !message && (
        <div className="empty">
          No recordings yet. Add Lesson 1 above to start this unit’s archive.
        </div>
      )}
      <div className="row-list">
        {recordings.map((recording) => (
          <div className="row" key={recording.id}>
            <div className="type-mark">
              <Mic size={14} />
            </div>
            <div className="row-main">
              <div className="row-title">
                {recording.lesson_number
                  ? `Lesson ${recording.lesson_number}: `
                  : ""}
                {recording.lesson_title || recording.title}
              </div>
              <div className="row-meta">
                {recording.status === "done"
                  ? "Ready for notes and summary"
                  : recording.status}
                {recording.duration_seconds
                  ? ` · ${recordingClock(recording.duration_seconds)}`
                  : ""}
              </div>
            </div>
            {recording.status === "done" && (
              <button
                className="secondary-button"
                onClick={() => void openRecording(recording)}
              >
                {selectedId === recording.id ? "Selected" : "Open lesson"}
              </button>
            )}
          </div>
        ))}
      </div>
      {selected && chunks.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <div className="section-label">
            {selected.lesson_title || selected.title} study actions
          </div>
          <TranscriptAI
            key={selected.id}
            transcriptId={selected.id}
            userId={userId}
            title={selected.lesson_title || selected.title}
            unit={selected.unit}
            ready
            getText={() => chunks.map((chunk) => chunk.text).join("\n\n")}
          />
        </div>
      )}
    </div>
  );
}

function UnitWorkspacePage({
  unit,
  materials,
  assignments,
  discussions,
  openReader,
  openMeeting,
  userId,
  onTranscribe,
}: {
  unit: Unit;
  materials: Material[];
  assignments: Assignment[];
  discussions: Discussion[];
  openReader: (material: Material, mode?: "preview" | "textbook") => void;
  openMeeting: (discussion: Discussion) => void;
  userId: string | null;
  onTranscribe: (unitName: string) => void;
}) {
  const unitMaterials = materials.filter(
    (material) => material.unit === unit.name,
  );
  const unitAssignments = assignments.filter(
    (assignment) => assignment.unit === unit.name,
  );
  const unitDiscussions = discussions.filter(
    (discussion) => discussion.title === unit.name,
  );
  return (
    <>
      <PageHeading
        eyebrow="Unit workspace"
        title={unit.name}
        subtitle={`${unit.code} · ${unitReps(unit).length > 1 ? "Representatives" : "Representative"}: ${unitReps(unit).join(", ") || "to be assigned"}. This is the working page for the unit.`}
      />
      <div
        className="unit-workspace-banner"
        style={{ borderTopColor: unit.color }}
      >
        <div>
          <div className="eyebrow">Next up</div>
          <h2>{unit.next}</h2>
        </div>
        <span className="chip">{unit.progress}% progress</span>
      </div>
      <UnitRecordings unit={unit} userId={userId} onTranscribe={onTranscribe} />
      <div className="grid grid-two unit-workspace-grid">
        <div className="card card-pad">
          <CardHeader
            label="Materials"
            action={`${unitMaterials.length} saved`}
          />
          <div className="row-list">
            {unitMaterials.map((material) => (
              <button
                className="row workspace-row"
                key={material.id}
                onClick={() => openReader(material)}
              >
                <div className="type-mark">
                  {material.type.slice(0, 3).toUpperCase()}
                </div>
                <div className="row-main">
                  <div className="row-title">{material.title}</div>
                  <div className="row-meta">
                    {material.topic} · {material.date}
                  </div>
                </div>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
          {!unitMaterials.length && (
            <div className="empty">
              No materials have been added for this unit yet.
            </div>
          )}
        </div>
        <div className="card card-pad">
          <CardHeader
            label="Assignments"
            action={`${unitAssignments.length} tracked`}
          />
          <div className="row-list">
            {unitAssignments.map((assignment) => (
              <div className="row" key={assignment.id}>
                <div className="type-mark">
                  {assignment.status.slice(0, 2).toUpperCase()}
                </div>
                <div className="row-main">
                  <div className="row-title">{assignment.title}</div>
                  <div className="row-meta">
                    Due {assignment.due} · {assignment.status}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {!unitAssignments.length && (
            <div className="empty">
              No assignments have been added for this unit yet.
            </div>
          )}
        </div>
      </div>
      <div className="card card-pad">
        <CardHeader
          label="Discussions"
          action={`${unitDiscussions.length} rooms`}
        />
        <div className="row-list">
          {unitDiscussions.map((discussion) => (
            <div className="row" key={discussion.id}>
              <div className="type-mark">
                <Video size={14} />
              </div>
              <div className="row-main">
                <div className="row-title">
                  {discussion.day} · {discussion.time}
                </div>
                <div className="row-meta">
                  Led by {discussion.leader} · {discussion.topics.join(" · ")}
                </div>
              </div>
              <button
                className="secondary-button"
                onClick={() => openMeeting(discussion)}
              >
                Join room
              </button>
            </div>
          ))}
        </div>
        {!unitDiscussions.length && (
          <div className="empty illustrated-empty">
            <CartoonIllustration
              kind="messages"
              label="An empty conversation board"
            />
            No discussions have been added for this unit yet.
          </div>
        )}
      </div>
    </>
  );
}

function MaterialReader({
  material,
  onClose,
  mode = "preview",
}: {
  material: Material;
  onClose: () => void;
  mode?: "preview" | "textbook";
}) {
  return (
    <BookReader material={material} onClose={onClose} initialMode={mode} />
  );
}

function TodoPage({
  todos,
  onCreate,
  onToggle,
}: {
  todos: Todo[];
  onCreate: (todo: Omit<Todo, "id">) => Promise<void>;
  onToggle: (todo: Todo) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    await onCreate({
      title: title.trim(),
      due: due || undefined,
      completed: false,
      source: "manual",
    });
    setTitle("");
    setDue("");
  };
  return (
    <>
      <PageHeading
        eyebrow="Your personal work queue"
        title="To-do."
        subtitle="Your assignments appear automatically. Add private tasks for yourself whenever you need them."
      />
      <div className="page-grid">
        <div className="card card-pad">
          <CardHeader
            label="My tasks"
            action={`${todos.filter((todo) => !todo.completed).length} open`}
          />
          <div className="row-list">
            {todos.map((todo) => (
              <button
                className="row todo-row"
                key={todo.id}
                onClick={() => void onToggle(todo)}
              >
                <span className={`checkbox ${todo.completed ? "done" : ""}`}>
                  {todo.completed && <Check size={12} />}
                </span>
                <div className="row-main">
                  <div
                    className={`row-title ${todo.completed ? "todo-complete" : ""}`}
                  >
                    {todo.title}
                  </div>
                  <div className="row-meta">
                    {todo.source === "assignment"
                      ? "From assignment"
                      : "Personal task"}
                    {todo.due ? ` · Due ${todo.due}` : ""}
                  </div>
                </div>
                <span className="chip">{todo.completed ? "Done" : "Open"}</span>
              </button>
            ))}
          </div>
          {!todos.length && (
            <div className="empty">
              No tasks yet. Create your first task below.
            </div>
          )}
        </div>
        <div className="card card-pad">
          <CardHeader label="Add a private task" />
          <form className="data-form" onSubmit={submit}>
            <label>
              Task
              <input
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Read a case, prepare questions…"
              />
            </label>
            <label>
              Due date
              <input
                value={due}
                onChange={(event) => setDue(event.target.value)}
                placeholder="Optional"
              />
            </label>
            <button className="primary-button" type="submit">
              Add to-do
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

function PublicPlaylistPage() {
  const playlistId =
    window.location.pathname.split("/").filter(Boolean)[1] || "";
  const [playlist, setPlaylist] = useState<YouTubePlaylist | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!playlistId) {
      setError("Playlist link is incomplete.");
      return;
    }
    void loadPublicYouTubePlaylist(playlistId)
      .then(setPlaylist)
      .catch((reason) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load this playlist.",
        ),
      );
  }, [playlistId]);
  return (
    <main className="public-playlist-page">
      <div className="public-playlist-shell">
        <p className="eyebrow">Law Hub public media</p>
        <h1>{playlist?.title || "Emmanuels playlist"}</h1>
        <p className="subheading">
          Anyone can listen to this playlist. Select play on any song below.
        </p>
        {error && <div className="connection-error">{error}</div>}
        {!playlist && !error && <p className="field-hint">Loading playlist…</p>}
        {playlist && (
          <div className="public-playlist-list">
            {playlist.items.map((item, index) => {
              const id = youtubeVideoId(item.url);
              return (
                <article className="public-playlist-item" key={item.id}>
                  <div>
                    <span className="chip">{index + 1}</span>
                    <strong>{item.title}</strong>
                  </div>
                  {id ? (
                    <iframe
                      src={`https://www.youtube.com/embed/${id}?rel=0&playsinline=1`}
                      title={item.title}
                      loading="lazy"
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <a
                      className="primary-button"
                      href={safeUrl(item.url) || undefined}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open song
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        )}
        {playlist?.items.length === 0 && (
          <div className="empty">This playlist has no songs yet.</div>
        )}
      </div>
    </main>
  );
}

let youtubeApiPromise: Promise<any> | null = null;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;
  youtubeApiPromise = new Promise((resolve, reject) => {
    let settled = false;
    const finish = (value: any) => {
      if (!settled) {
        settled = true;
        window.clearInterval(poll);
        window.clearTimeout(timeout);
        resolve(value);
      }
    };
    const fail = (error: Error) => {
      if (!settled) {
        settled = true;
        window.clearInterval(poll);
        window.clearTimeout(timeout);
        youtubeApiPromise = null;
        reject(error);
      }
    };
    const existing = document.getElementById("youtube-iframe-api");
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT?.Player) finish(window.YT);
    };
    const poll = window.setInterval(() => {
      if (window.YT?.Player) finish(window.YT);
    }, 100);
    const timeout = window.setTimeout(
      () =>
        fail(
          new Error(
            "YouTube did not finish loading. Check your connection or open the video directly on YouTube.",
          ),
        ),
      12000,
    );
    if (!existing) {
      const script = document.createElement("script");
      script.id = "youtube-iframe-api";
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () =>
        fail(
          new Error(
            "YouTube could not load in this browser. Open the video directly on YouTube.",
          ),
        );
      document.head.appendChild(script);
    }
  });
  return youtubeApiPromise;
}

function GlobalMusicPlayer({
  queue,
  index,
  playing,
  onPlaying,
  onToggle,
  onStep,
  onSelect,
  onAddQueue,
  onEnded,
}: {
  queue: PlayerTrack[];
  index: number;
  playing: boolean;
  onPlaying: (playing: boolean) => void;
  onToggle: () => void;
  onStep: (direction: -1 | 1) => void;
  onSelect: (index: number) => void;
  onAddQueue: (tracks: PlayerTrack[]) => void;
  onEnded: () => void;
}) {
  const current = queue[index];
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const youtubeContainerRef = useRef<HTMLDivElement | null>(null);
  const youtubePlayerRef = useRef<any>(null);
  const [youtubeError, setYoutubeError] = useState("");
  const [showQueueAdd, setShowQueueAdd] = useState(false);
  const [queueTitle, setQueueTitle] = useState("");
  const [queueUrl, setQueueUrl] = useState("");
  const [queueAddError, setQueueAddError] = useState("");
  const [volume, setVolume] = useState(() => {
    const saved = Number(localStorage.getItem("g13-music-volume"));
    return Number.isFinite(saved) ? Math.max(0, Math.min(1, saved)) : 0.8;
  });
  const [minimized, setMinimized] = useState(
    () => localStorage.getItem("g13-music-minimized") === "true",
  );
  const [panel, setPanel] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("g13-music-panel") || "null",
      );
      return {
        left: Number(saved?.left) || Math.max(12, window.innerWidth - 560),
        top: Number(saved?.top) || Math.max(12, window.innerHeight - 110),
        width: Number(saved?.width) || 520,
        height: Number(saved?.height) || 74,
      };
    } catch {
      return {
        left: 24,
        top: Math.max(12, window.innerHeight - 110),
        width: 520,
        height: 74,
      };
    }
  });
  const dragRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const resizeRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    localStorage.setItem("g13-music-panel", JSON.stringify(panel));
    localStorage.setItem("g13-music-minimized", String(minimized));
  }, [panel, minimized]);
  useEffect(() => {
    localStorage.setItem("g13-music-volume", String(volume));
    if (audioRef.current) audioRef.current.volume = volume;
    youtubePlayerRef.current?.setVolume?.(Math.round(volume * 100));
  }, [volume]);
  useEffect(() => {
    const mediaSession = (navigator as LawHubMediaNavigator).mediaSession;
    if (!mediaSession || !current || current.kind !== "audio") return;
    mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.source,
      album: "Law Hub music",
    });
    mediaSession.setActionHandler("play", () => {
      void audioRef.current?.play().catch(() => onPlaying(false));
      onPlaying(true);
    });
    mediaSession.setActionHandler("pause", () => {
      audioRef.current?.pause();
      onPlaying(false);
    });
    mediaSession.setActionHandler("previoustrack", () => {
      const audio = audioRef.current;
      if (audio && audio.currentTime > 3) audio.currentTime = 0;
      else onStep(-1);
    });
    mediaSession.setActionHandler("nexttrack", () => onStep(1));
    mediaSession.setActionHandler("seekto", (details) => {
      if (typeof details?.seekTime === "number" && audioRef.current)
        audioRef.current.currentTime = details.seekTime;
    });
    mediaSession.setActionHandler("seekbackward", () => {
      if (audioRef.current)
        audioRef.current.currentTime = Math.max(
          0,
          audioRef.current.currentTime - 10,
        );
    });
    mediaSession.setActionHandler("seekforward", () => {
      if (audioRef.current)
        audioRef.current.currentTime = Math.min(
          audioRef.current.duration || Infinity,
          audioRef.current.currentTime + 10,
        );
    });
    return () => {
      for (const action of [
        "play",
        "pause",
        "previoustrack",
        "nexttrack",
        "seekto",
        "seekbackward",
        "seekforward",
      ]) {
        try {
          mediaSession.setActionHandler(action, null);
        } catch {
          /* Some browsers do not support every action. */
        }
      }
      mediaSession.metadata = null;
      mediaSession.playbackState = "none";
    };
  }, [
    current?.id,
    current?.kind,
    current?.title,
    current?.source,
    onPlaying,
    onStep,
  ]);
  useEffect(() => {
    const mediaSession = (navigator as LawHubMediaNavigator).mediaSession;
    const audio = audioRef.current;
    if (!mediaSession || !audio || !current || current.kind !== "audio") return;
    mediaSession.playbackState = playing ? "playing" : "paused";
    const updatePosition = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      try {
        mediaSession.setPositionState({
          duration: audio.duration,
          position: Math.min(audio.currentTime, audio.duration),
          playbackRate: audio.playbackRate || 1,
        });
      } catch {
        /* Ignore transient position updates while a track is changing. */
      }
    };
    audio.addEventListener("timeupdate", updatePosition);
    audio.addEventListener("durationchange", updatePosition);
    audio.addEventListener("loadedmetadata", updatePosition);
    updatePosition();
    return () => {
      audio.removeEventListener("timeupdate", updatePosition);
      audio.removeEventListener("durationchange", updatePosition);
      audio.removeEventListener("loadedmetadata", updatePosition);
    };
  }, [playing, current?.id, current?.kind]);
  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (dragRef.current && event.pointerId === dragRef.current.pointerId) {
        if (!event.buttons) {
          dragRef.current = null;
          return;
        }
        const drag = dragRef.current;
        drag.moved =
          drag.moved ||
          Math.abs(event.clientX - drag.x) > 3 ||
          Math.abs(event.clientY - drag.y) > 3;
        setPanel((value) => ({
          ...value,
          left: Math.max(
            8,
            Math.min(
              window.innerWidth -
                Math.min(value.width, window.innerWidth - 16) -
                8,
              drag.left + event.clientX - drag.x,
            ),
          ),
          top: Math.max(
            8,
            Math.min(
              window.innerHeight -
                Math.min(value.height, window.innerHeight - 16) -
                8,
              drag.top + event.clientY - drag.y,
            ),
          ),
        }));
      }
      if (
        resizeRef.current &&
        event.pointerId === resizeRef.current.pointerId
      ) {
        const resize = resizeRef.current;
        setPanel((value) => ({
          ...value,
          width: Math.max(
            300,
            Math.min(
              window.innerWidth - value.left - 8,
              resize.width + event.clientX - resize.x,
            ),
          ),
          height: Math.max(
            58,
            Math.min(
              window.innerHeight - value.top - 8,
              resize.height + event.clientY - resize.y,
            ),
          ),
        }));
      }
    };
    const stop = () => {
      dragRef.current = null;
      resizeRef.current = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
  }, []);
  const beginDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: panel.left,
      top: panel.top,
      moved: false,
    };
  };
  const beginResize = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    resizeRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      width: panel.width,
      height: panel.height,
    };
  };

  useEffect(() => {
    if (!current || current.kind !== "audio") return;
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = current.url;
    audio.load();
    if (playing) void audio.play().catch(() => onPlaying(false));
    return () => audio.pause();
  }, [current?.id, current?.kind, current?.url]);

  useEffect(() => {
    if (!current || current.kind !== "youtube" || !current.youtubeId) return;
    let active = true;
    setYoutubeError("");
    void loadYouTubeApi()
      .then((YT) => {
        if (!active || !youtubeContainerRef.current || !YT?.Player) return;
        youtubePlayerRef.current?.destroy();
        youtubePlayerRef.current = new YT.Player(youtubeContainerRef.current, {
          videoId: current.youtubeId,
          playerVars: {
            autoplay: playing ? 1 : 0,
            controls: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event: any) => {
              event.target
                .getIframe?.()
                .setAttribute(
                  "allow",
                  "autoplay; encrypted-media; picture-in-picture",
                );
              event.target.setVolume(Math.round(volume * 100));
              if (playing) event.target.playVideo();
            },
            onStateChange: (event: any) => {
              if (event.data === 0) onEnded();
              if (event.data === 1) onPlaying(true);
              if (event.data === 2) onPlaying(false);
            },
            onError: (event: any) => {
              onPlaying(false);
              setYoutubeError(
                "YouTube could not play this video here. Try another video or open it directly on YouTube.",
              );
            },
          },
        });
      })
      .catch((error) => {
        if (active) {
          onPlaying(false);
          setYoutubeError(
            error instanceof Error ? error.message : "YouTube could not load.",
          );
        }
      });
    return () => {
      active = false;
      youtubePlayerRef.current?.destroy();
      youtubePlayerRef.current = null;
    };
  }, [current?.id, current?.kind, current?.youtubeId]);

  useEffect(() => {
    if (!current) return;
    const syncPlayback = () => {
      if (current.kind === "audio") {
        if (playing)
          void audioRef.current?.play().catch(() => onPlaying(false));
        else audioRef.current?.pause();
      } else if (youtubePlayerRef.current) {
        if (playing) youtubePlayerRef.current.playVideo();
        else youtubePlayerRef.current.pauseVideo();
      }
    };
    syncPlayback();
    document.addEventListener("visibilitychange", syncPlayback);
    return () => document.removeEventListener("visibilitychange", syncPlayback);
  }, [playing, current?.kind, current?.id]);

  return (
    <div
      className={`global-music-player ${minimized ? "is-minimized" : ""}`}
      style={{
        left: panel.left,
        top: panel.top,
        width: minimized ? "auto" : panel.width,
        minHeight: minimized ? 0 : panel.height,
      }}
      role="region"
      aria-label="Global music player"
    >
      <button
        type="button"
        className="music-drag-handle"
        aria-label="Move music player"
        title="Drag to move music player"
        onPointerDown={beginDrag}
        onClick={(event) => event.preventDefault()}
      >
        <Grip size={15} />
      </button>
      <button
        type="button"
        className="music-minimize-top-button"
        aria-label={minimized ? "Open music player" : "Minimize music player"}
        title={minimized ? "Open music player" : "Minimize music player"}
        onClick={() => setMinimized((value) => !value)}
      >
        {minimized ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
        <span>{minimized ? "Open player" : "Minimize"}</span>
      </button>
      <Music2 size={18} />
      {!minimized && (
        <div className="global-music-meta">
          <strong>{current?.title}</strong>
          <span>
            {current?.source} · {index + 1} of {queue.length}
          </span>
        </div>
      )}
      <button
        className="music-control"
        aria-label="Previous track"
        onClick={() => onStep(-1)}
      >
        <SkipBack size={16} />
      </button>
      <button
        className="music-control music-play"
        aria-label={playing ? "Pause" : "Play"}
        onClick={onToggle}
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <button
        className="music-control"
        aria-label="Next track"
        onClick={() => onStep(1)}
      >
        <SkipForward size={16} />
      </button>
      {!minimized && (
        <details className="music-queue-details">
          <summary>Queue ({queue.length})</summary>
          <button
            type="button"
            className="music-queue-add-button"
            aria-label="Add song to queue"
            title="Add song to queue"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setShowQueueAdd((value) => !value);
              setQueueAddError("");
            }}
          >
            <Plus size={14} /> Add
          </button>
          <div>
            {showQueueAdd && (
              <form
                className="music-queue-add-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const youtubeId = youtubeVideoId(queueUrl.trim());
                  if (!youtubeId || !queueTitle.trim()) {
                    setQueueAddError("Enter a title and a valid YouTube URL.");
                    return;
                  }
                  onAddQueue([
                    {
                      id: `youtube-${youtubeId}-${Date.now()}`,
                      title: queueTitle.trim(),
                      url: queueUrl.trim(),
                      source: "YouTube queue",
                      kind: "youtube",
                      youtubeId,
                    },
                  ]);
                  setQueueTitle("");
                  setQueueUrl("");
                  setShowQueueAdd(false);
                }}
              >
                <input
                  aria-label="Song title"
                  placeholder="Song title"
                  value={queueTitle}
                  onChange={(event) => setQueueTitle(event.target.value)}
                />
                <input
                  aria-label="YouTube URL"
                  placeholder="YouTube URL"
                  value={queueUrl}
                  onChange={(event) => setQueueUrl(event.target.value)}
                />
                {queueAddError && <small>{queueAddError}</small>}
                <button type="submit">Add song</button>
              </form>
            )}
            {queue.map((track, trackIndex) => (
              <button
                type="button"
                key={track.id}
                className={trackIndex === index ? "active" : ""}
                onClick={() => onSelect(trackIndex)}
              >
                {track.title}
              </button>
            ))}
          </div>
        </details>
      )}
      {!minimized && (
        <label
          className="music-volume"
          title={`Volume ${Math.round(volume * 100)}%`}
        >
          <span className="sr-only">Volume</span>
          <button
            type="button"
            className="music-control"
            aria-label={volume === 0 ? "Unmute" : "Mute"}
            onClick={() => setVolume((value) => (value === 0 ? 0.8 : 0))}
          >
            {volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <input
            aria-label="Volume"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
          />
          <span>{Math.round(volume * 100)}%</span>
        </label>
      )}
      <div className="music-media" aria-hidden={minimized}>
        {current?.kind === "audio" ? (
          <audio
            ref={audioRef}
            controls
            onPlay={() => onPlaying(true)}
            onPause={() => onPlaying(false)}
            onEnded={onEnded}
          />
        ) : (
          <>
            <div
              ref={youtubeContainerRef}
              className="global-youtube-player"
              aria-label="YouTube player"
            />
            {youtubeError && (
              <a
                className="youtube-fallback-link"
                href={safeUrl(current.url) || undefined}
                target="_blank"
                rel="noreferrer"
              >
                Open on YouTube
              </a>
            )}
          </>
        )}
      </div>
      {!minimized && (
        <button
          type="button"
          className="music-resize-handle"
          aria-label="Resize music player"
          onPointerDown={beginResize}
          onClick={(event) => event.preventDefault()}
        >
          ↘
        </button>
      )}
    </div>
  );
}

function MediaPage({
  media,
  onPlayQueue,
  onAddQueue,
  onCreate,
}: {
  media: MediaResource[];
  onPlayQueue: (tracks: PlayerTrack[], index?: number) => void;
  onAddQueue: (tracks: PlayerTrack[]) => void;
  onCreate: (media: Omit<MediaResource, "id">) => Promise<void>;
}) {
  const [form, setForm] = useState<Omit<MediaResource, "id">>({
    kind: "youtube",
    title: "",
    url: "",
    topic: "",
    source: "YouTube",
  });
  const [cloudAssets, setCloudAssets] = useState<MediaAsset[]>([]);
  const [cloudError, setCloudError] = useState("");
  const [filmTitle, setFilmTitle] = useState("");
  const [filmBrief, setFilmBrief] = useState("");
  const [filmBusy, setFilmBusy] = useState(false);
  const [filmNote, setFilmNote] = useState("");
  const [imagePrompt, setImagePrompt] = useState("");
  const [imageBusy, setImageBusy] = useState(false);
  const [imageNote, setImageNote] = useState("");
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(
    null,
  );
  const [imageSourceData, setImageSourceData] = useState<string | null>(null);
  const [imageSourceMime, setImageSourceMime] = useState("image/png");
  const [imageSourceName, setImageSourceName] = useState("");
  const [imageAnalysis, setImageAnalysis] = useState("");
  const [imageAnalyzing, setImageAnalyzing] = useState(false);
  const [videoPrompt, setVideoPrompt] = useState("");
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoNote, setVideoNote] = useState("");
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(
    null,
  );
  const [checkingVideoId, setCheckingVideoId] = useState<string | null>(null);
  const [localTracks, setLocalTracks] = useState<PlayerTrack[]>([]);
  const [youtubeQuery, setYoutubeQuery] = useState("");
  const [youtubeResults, setYoutubeResults] = useState<PlayerTrack[]>([]);
  const [youtubeNote, setYoutubeNote] = useState("");
  const [savedPlaylist, setSavedPlaylist] = useState<YouTubePlaylist | null>(
    null,
  );
  const [playlistTitle, setPlaylistTitle] = useState("");
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [playlistNote, setPlaylistNote] = useState("");
  const [playlistBusy, setPlaylistBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadNote, setUploadNote] = useState("");
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const change = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    void loadYouTubePlaylist()
      .then(setSavedPlaylist)
      .catch((error) =>
        setPlaylistNote(
          error instanceof Error
            ? error.message
            : "Could not load saved playlist.",
        ),
      );
  }, []);
  const addPlaylistSong = async (event: React.FormEvent) => {
    event.preventDefault();
    const id = youtubeVideoId(playlistUrl.trim());
    if (!savedPlaylist || !playlistTitle.trim() || !id) {
      setPlaylistNote("Enter a song title and a valid YouTube video URL.");
      return;
    }
    try {
      const item = await addYouTubeItem(
        savedPlaylist.id,
        playlistTitle,
        playlistUrl,
      );
      setSavedPlaylist((current) =>
        current ? { ...current, items: [...current.items, item] } : current,
      );
      onAddQueue([
        {
          id: `youtube-${id}`,
          title: item.title,
          url: item.url,
          source: "YouTube playlist",
          kind: "youtube",
          youtubeId: id,
        },
      ]);
      setPlaylistTitle("");
      setPlaylistUrl("");
      setPlaylistNote("Song added. It is now in your playlist and queue.");
    } catch (error) {
      setPlaylistNote(
        error instanceof Error ? error.message : "Could not add song.",
      );
    }
  };
  const setPlaylistPublic = async (isPublic: boolean) => {
    if (!savedPlaylist || playlistBusy) return;
    setPlaylistBusy(true);
    try {
      const updated = await updateYouTubePlaylist({
        id: savedPlaylist.id,
        title: "Emmanuels playlist",
        is_public: isPublic,
      });
      setSavedPlaylist((current) =>
        current ? { ...current, ...updated } : current,
      );
      setPlaylistNote(
        isPublic
          ? `Emmanuels playlist is public. Share this link: ${playlistLink(savedPlaylist.id)}`
          : "Playlist is private again.",
      );
    } catch (error) {
      setPlaylistNote(
        error instanceof Error
          ? error.message
          : "Could not update playlist visibility.",
      );
    } finally {
      setPlaylistBusy(false);
    }
  };
  const downloadPlaylist = (format: "txt" | "json") => {
    if (!savedPlaylist?.items.length) return;
    const body =
      format === "json"
        ? youtubePlaylistExportJson(savedPlaylist)
        : youtubePlaylistExportText(savedPlaylist);
    const blob = new Blob([body], {
      type: format === "json" ? "application/json" : "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${savedPlaylist.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "playlist"}.${format}`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setPlaylistNote(`Playlist downloaded as ${format.toUpperCase()}.`);
  };
  const sharePlaylist = async () => {
    if (!savedPlaylist?.items.length) return;
    const text = `${savedPlaylist.title}\n${playlistLink(savedPlaylist.id)}\n\n${youtubePlaylistExportText(savedPlaylist)}`;
    try {
      if (navigator.share)
        await navigator.share({
          title: savedPlaylist.title,
          text,
          url: playlistLink(savedPlaylist.id),
        });
      else {
        await navigator.clipboard.writeText(text);
        setPlaylistNote("Playlist copied to your clipboard.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(text);
        setPlaylistNote("Playlist copied to your clipboard.");
      } catch {
        setPlaylistNote(
          "Sharing is unavailable here. Download the TXT or JSON export instead.",
        );
      }
    }
  };

  const addLocalTracks = (files: FileList | null) => {
    if (!files?.length) return;
    const tracks = Array.from(files)
      .filter((file) => file.type.startsWith("audio/"))
      .map((file) => ({
        id: `${file.name}-${file.lastModified}-${file.size}`,
        title: file.name.replace(/\.[^.]+$/, ""),
        url: URL.createObjectURL(file),
        source: "This device",
        kind: "audio" as const,
      }));
    const next = [
      ...localTracks,
      ...tracks.filter(
        (track) => !localTracks.some((item) => item.id === track.id),
      ),
    ];
    setLocalTracks(next);
    onPlayQueue(next, 0);
  };

  const searchYoutube = (event: React.FormEvent) => {
    event.preventDefault();
    const query = youtubeQuery.trim();
    if (!query) return;
    const directId = youtubeVideoId(query);
    if (directId) {
      const track = {
        id: `youtube-${directId}`,
        title: "YouTube track",
        url: `https://www.youtube.com/watch?v=${directId}`,
        source: "YouTube",
        kind: "youtube" as const,
        youtubeId: directId,
      };
      setYoutubeResults([track]);
      onPlayQueue([track], 0);
      setYoutubeNote("YouTube track added to the global queue.");
      return;
    }
    const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY?.trim();
    if (!apiKey) {
      window.open(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
        "_blank",
        "noopener,noreferrer",
      );
      setYoutubeNote(
        "Search opened on YouTube. Choose a video, copy its URL, then paste it here to add it to the global queue.",
      );
      return;
    }
    void fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=8&q=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`,
    )
      .then(async (response) => {
        if (!response.ok)
          throw new Error("YouTube search is unavailable right now.");
        return response.json() as Promise<{
          items?: Array<{
            id?: { videoId?: string };
            snippet?: { title?: string; channelTitle?: string };
          }>;
        }>;
      })
      .then((data) => {
        const tracks = (data.items ?? []).flatMap((item) =>
          item.id?.videoId
            ? [
                {
                  id: `youtube-${item.id.videoId}`,
                  title: item.snippet?.title ?? "YouTube track",
                  url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
                  source: `YouTube · ${item.snippet?.channelTitle ?? ""}`,
                  kind: "youtube" as const,
                  youtubeId: item.id.videoId,
                },
              ]
            : [],
        );
        setYoutubeResults(tracks);
        if (tracks.length) {
          onPlayQueue(tracks, 0);
          setYoutubeNote(
            `${tracks.length} YouTube tracks added to the global queue.`,
          );
        } else setYoutubeNote("No YouTube music results found.");
      })
      .catch((error) =>
        setYoutubeNote(
          error instanceof Error ? error.message : "Could not search YouTube.",
        ),
      );
  };

  const openYoutubeSearch = () => {
    const query = youtubeQuery.trim();
    if (!query) return;
    window.open(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      "_blank",
      "noopener,noreferrer",
    );
    setYoutubeNote(
      "Choose a video in the YouTube tab, copy its URL, then paste it here and add it to the queue.",
    );
  };

  const queueSavedMedia = (item: MediaResource) => {
    const id = youtubeVideoId(item.url);
    if (item.kind === "youtube" && id) {
      onAddQueue([
        {
          id: `youtube-${id}`,
          title: item.title,
          url: item.url,
          source: item.source,
          kind: "youtube",
          youtubeId: id,
        },
      ]);
      return;
    }
    onAddQueue([
      {
        id: `audio-${item.id}`,
        title: item.title,
        url: item.url,
        source: item.source,
        kind: "audio",
      },
    ]);
  };

  useEffect(() => {
    void listMediaAssets()
      .then(setCloudAssets)
      .catch((error) =>
        setCloudError(
          error instanceof Error
            ? error.message
            : "Could not load cloud media.",
        ),
      );
  }, []);

  const openCloudAsset = async (asset: MediaAsset) => {
    try {
      const url = await getMediaAssetUrl(asset);
      if (url) window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      setCloudError(
        error instanceof Error ? error.message : "Could not open cloud media.",
      );
    }
  };

  const playCloudAsset = async (asset: MediaAsset) => {
    try {
      const url = await getMediaAssetUrl(asset);
      if (!url) throw new Error("This media file has no playable URL.");
      onPlayQueue(
        [
          {
            id: `cloud-${asset.id}`,
            title: asset.title,
            url,
            source: "Saved media",
            kind: "audio",
          },
        ],
        0,
      );
    } catch (error) {
      setCloudError(
        error instanceof Error ? error.message : "Could not play saved media.",
      );
    }
  };

  const refreshVideoStatus = async (asset: MediaAsset) => {
    if (checkingVideoId || videoBusy) return;
    setCheckingVideoId(asset.id);
    setCloudError("");
    try {
      const status = await getVideoJobStatus(asset.id);
      setCloudAssets((current) =>
        current.map((item) =>
          item.id === asset.id
            ? {
                ...item,
                ...status.asset,
                metadata: { ...item.metadata, ...status.asset.metadata },
              }
            : item,
        ),
      );
      if (status.status === "ready") {
        const url = status.signed_url || (await getMediaAssetUrl(status.asset));
        setGeneratedVideoUrl(url);
        setCloudError("Video finished. Open it above or from Cloud media.");
      } else if (status.status === "failed") {
        const metadata = status.asset.metadata || {};
        setCloudError(
          status.provider_error ||
            String(
              metadata.last_error ||
                "The available video providers could not finish this clip.",
            ),
        );
      } else if (status.status === "deleted") {
        setCloudError(
          "This video asset was deleted; status checks will not restart its provider job.",
        );
      } else {
        setCloudError(
          status.provider_error ||
            `Video is still ${status.status}${status.retry_after_seconds ? `; check again in about ${status.retry_after_seconds} seconds` : status.retrying ? "; a fallback provider is being tried" : ". Check again in about 30 seconds"}.`,
        );
      }
    } catch (error) {
      setCloudError(
        error instanceof Error
          ? error.message
          : "Could not check video status.",
      );
    } finally {
      setCheckingVideoId(null);
    }
  };

  const shareCloudAsset = async (asset: MediaAsset) => {
    try {
      const share = await createMediaShare({ assetId: asset.id });
      await navigator.clipboard.writeText(share.url);
      setFilmNote("A 7-day share link was copied to your clipboard.");
    } catch (error) {
      setCloudError(
        error instanceof Error ? error.message : "Could not share cloud media.",
      );
    }
  };

  const shareCloudAssetWithGroup = async (asset: MediaAsset) => {
    try {
      await createMediaShare({ assetId: asset.id, visibility: "group" });
      setFilmNote(
        "Saved media is now shared with Law Hub. Other signed-in members can find it in Media.",
      );
    } catch (error) {
      setCloudError(
        error instanceof Error
          ? error.message
          : "Could not share cloud media with the group.",
      );
    }
  };

  const removeCloudAsset = async (asset: MediaAsset) => {
    if (!window.confirm(`Delete “${asset.title}” and its stored file?`)) return;
    try {
      await deleteMediaAsset(asset);
      setCloudAssets((current) =>
        current.filter((item) => item.id !== asset.id),
      );
    } catch (error) {
      setCloudError(
        error instanceof Error
          ? error.message
          : "Could not delete cloud media.",
      );
    }
  };

  const uploadPublicVideo = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setUploadNote("Choose a video file.");
      return;
    }
    setUploadBusy(true);
    setUploadNote("");
    try {
      const asset = await uploadMediaAsset({
        file,
        title: file.name.replace(/\.[^.]+$/, ""),
        kind: "film_clip",
        metadata: { visibility: "public" },
      });
      setCloudAssets((current) => [asset, ...current]);
      setUploadNote(
        "Video uploaded publicly. Anyone with its media link can play it.",
      );
    } catch (error) {
      setUploadNote(
        error instanceof Error ? error.message : "Could not upload video.",
      );
    } finally {
      setUploadBusy(false);
    }
  };

  const buildFilmPlan = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!filmTitle.trim() || !filmBrief.trim() || filmBusy) return;
    setFilmBusy(true);
    setFilmNote("");
    try {
      const project = await createFilmProject({
        title: filmTitle.trim(),
        brief: filmBrief.trim(),
        targetDurationSeconds: 900,
        providerStrategy: "fallback",
        continuity: {
          segments: 5,
          segmentDurationSeconds: 180,
          generationUnit: "short provider clips assembled with FFmpeg",
          providerOrder: [
            "self-hosted-comfyui",
            "huggingface-space",
            "hosted-api-if-configured",
          ],
        },
      });
      await saveFilmShots(
        project.id,
        Array.from({ length: 5 }, (_, index) => ({
          shot_index: index,
          duration_seconds: 180,
          prompt: `${filmBrief.trim()}\nThis is segment ${index + 1} of 5. Preserve the same characters, setting, visual style, narration, and story continuity from the previous and next segments.`,
          continuity_notes: `Segment ${index + 1}/5. Keep the ending state ready for segment ${index + 2}. The provider worker should subdivide this 3-minute plan into supported short shots and stitch them.`,
        })),
      );
      setFilmNote(
        "Film plan saved. This creates a storyboard and shot list only; the long-form video renderer is not implemented yet.",
      );
      setFilmTitle("");
      setFilmBrief("");
    } catch (error) {
      setFilmNote(
        error instanceof Error ? error.message : "Could not save film plan.",
      );
    } finally {
      setFilmBusy(false);
    }
  };

  const chooseImageSource = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setImageNote("Choose a PNG, JPEG, WebP, GIF or HEIC image.");
      return;
    }
    if (file.size > 18 * 1024 * 1024) {
      setImageNote("Choose an image under 18 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageSourceData(String(reader.result));
      setImageSourceMime(file.type || "image/png");
      setImageSourceName(file.name);
      setImageAnalysis("");
      setImageNote(
        "Image uploaded. Ask Gemini to explain it or revise it below.",
      );
    };
    reader.readAsDataURL(file);
  };
  const analyzeUploadedImage = async () => {
    if (!imageSourceData || imageAnalyzing) return;
    setImageAnalyzing(true);
    setImageNote("");
    try {
      const result = await analyzeImage({
        image_base64: imageSourceData,
        image_mime_type: imageSourceMime,
        prompt:
          imagePrompt.trim() ||
          "Explain this image clearly for a law student. Describe what it shows, identify important labels or relationships, and point out anything that may be unclear.",
      });
      setImageAnalysis(result.analysis);
      setImageNote(
        "Image analyzed. Use the explanation to decide what you want revised.",
      );
    } catch (error) {
      setImageNote(
        error instanceof Error ? error.message : "Could not analyze image.",
      );
    } finally {
      setImageAnalyzing(false);
    }
  };
  const buildImage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (imagePrompt.trim().length < 8 || imageBusy) return;
    setImageBusy(true);
    setImageNote("");
    setGeneratedImageUrl(null);
    try {
      const result = await generateImage({
        prompt: imageSourceData
          ? `Revise the uploaded image as requested. Preserve everything not mentioned, keep the subject's identity, structure, labels and visual context accurate. ${imagePrompt.trim()}`
          : imagePrompt.trim(),
        operation: imageSourceData ? "edit" : "generate",
        image_base64: imageSourceData || undefined,
        image_mime_type: imageSourceMime,
      });
      setGeneratedImageUrl(result.signed_url);
      setImageNote(
        "Image ready and saved in Cloud media. You can download it or use another uploaded image for a further revision.",
      );
      setCloudAssets((current) => [result.asset, ...current]);
    } catch (error) {
      setImageNote(
        error instanceof Error
          ? error.message
          : "Could not generate or revise image.",
      );
    } finally {
      setImageBusy(false);
    }
  };

  const buildVideo = async (event: React.FormEvent) => {
    event.preventDefault();
    if (videoPrompt.trim().length < 12 || videoBusy) return;
    setVideoBusy(true);
    setVideoNote("Trying the free video providers…");
    setGeneratedVideoUrl(null);
    try {
      const job = await generateVideoJob({ prompt: videoPrompt.trim() });
      setCloudAssets((current) => [job.asset, ...current]);
      setVideoNote(
        job.provider
          ? `Accepted by ${job.provider}; waiting for the cloud GPU…`
          : "No free provider accepted the first submission; checking the saved job status before confirming failure…",
      );
      let nextPollMs = 8000;
      for (let attempt = 0; attempt < 24; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, nextPollMs));
        const status = await getVideoJobStatus(job.asset.id);
        nextPollMs = Math.max(
          8000,
          Math.min(30000, Number(status.retry_after_seconds || 8) * 1000),
        );
        setCloudAssets((current) =>
          current.map((item) =>
            item.id === job.asset.id
              ? {
                  ...item,
                  ...status.asset,
                  metadata: { ...item.metadata, ...status.asset.metadata },
                }
              : item,
          ),
        );
        if (status.status === "ready") {
          setGeneratedVideoUrl(
            status.signed_url || (await getMediaAssetUrl(status.asset)),
          );
          setVideoNote("Video ready and saved privately in Supabase Storage.");
          return;
        }
        if (status.status === "failed")
          throw new Error(
            status.provider_error ||
              String(
                status.asset.metadata?.last_error ||
                  "All attempted free video providers could not complete this clip.",
              ),
          );
        if (status.status === "deleted")
          throw new Error(
            "This video asset was deleted and will not be restarted.",
          );
        setVideoNote(
          status.provider_error ||
            `Cloud GPU job is ${status.status}… (${Math.min(99, Math.round(((attempt + 1) / 24) * 100))}%)`,
        );
      }
      setVideoNote(
        "This clip is still queued or processing. It remains in Cloud media; use “Refresh video status” there rather than submitting a duplicate job.",
      );
    } catch (error) {
      setVideoNote(
        error instanceof Error ? error.message : "Could not generate video.",
      );
    } finally {
      setVideoBusy(false);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="Law in every format"
        title="Media."
        subtitle="Keep links, generated lessons, and long-form film plans in one cloud-backed media space. Your music queue stays available across the whole app."
      />
      <div className="card card-pad music-listener-card">
        <CardHeader
          label="Music listener"
          action="Global queue · private on this device"
        />
        <p className="field-hint">
          Choose a folder of downloaded audio files. They are played locally in
          your browser and are never uploaded. Use the persistent player at the
          bottom of the screen to pause, go back, or play the next track from
          any page.
        </p>
        <div className="music-listener-grid">
          <div>
            <input
              ref={folderInputRef}
              className="visually-hidden"
              type="file"
              accept="audio/*"
              multiple
              onChange={(event) => addLocalTracks(event.target.files)}
            />
            <button
              className="primary-button"
              onClick={() => {
                folderInputRef.current?.setAttribute("webkitdirectory", "");
                folderInputRef.current?.click();
              }}
            >
              <FolderOpen size={15} /> Choose music folder
            </button>
            {!!localTracks.length && (
              <div className="local-track-list">
                {localTracks.map((track, index) => (
                  <button
                    className="local-track"
                    key={track.id}
                    onClick={() => onPlayQueue(localTracks, index)}
                  >
                    <Music2 size={14} />
                    <span>{track.title}</span>
                    <small>Play</small>
                  </button>
                ))}
              </div>
            )}
          </div>
          <form className="youtube-listener" onSubmit={searchYoutube}>
            <label>
              Search YouTube or paste a YouTube link
              <input
                value={youtubeQuery}
                onChange={(event) => setYoutubeQuery(event.target.value)}
                placeholder="e.g. study jazz or https://youtu.be/..."
              />
            </label>
            <button className="secondary-button" type="submit">
              <Youtube size={15} /> Add to global queue
            </button>
            <button
              className="material-link"
              type="button"
              onClick={openYoutubeSearch}
            >
              Search officially on YouTube
            </button>
            {youtubeNote && <p className="field-hint">{youtubeNote}</p>}
            {!!youtubeResults.length && (
              <div className="local-track-list">
                {youtubeResults.map((track, index) => (
                  <button
                    className="local-track"
                    type="button"
                    key={track.id}
                    onClick={() => onPlayQueue(youtubeResults, index)}
                  >
                    <Youtube size={14} />
                    <span>{track.title}</span>
                    <small>Queue</small>
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>
      </div>
      <div className="card card-pad media-form-card">
        <CardHeader label="Add a resource" action="Your private collection" />
        <form
          className="data-form media-form"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!/^https:\/\//i.test(form.url)) return;
            await onCreate(form);
            setForm({
              kind: "youtube",
              title: "",
              url: "",
              topic: "",
              source: "YouTube",
            });
          }}
        >
          <label>
            Type
            <select
              value={form.kind}
              onChange={(event) =>
                change("kind", event.target.value as MediaResource["kind"])
              }
            >
              <option value="movie">Movie · MovieFree link</option>
              <option value="youtube">YouTube video</option>
              <option value="music">Music</option>
              <option value="court">Court case / lecture</option>
            </select>
          </label>
          <label>
            Title
            <input
              required
              value={form.title}
              onChange={(event) => change("title", event.target.value)}
            />
          </label>
          <label>
            URL
            <input
              required
              type="url"
              pattern="https://.+"
              title="Link must start with https://"
              value={form.url}
              onChange={(event) => change("url", event.target.value)}
              placeholder="https://…"
            />
          </label>
          <label>
            Law topic
            <input
              required
              value={form.topic}
              onChange={(event) => change("topic", event.target.value)}
              placeholder="Evidence, advocacy, constitutional law…"
            />
          </label>
          <label>
            Source
            <input
              required
              value={form.source}
              onChange={(event) => change("source", event.target.value)}
            />
          </label>
          <button className="primary-button" type="submit">
            Add resource
          </button>
        </form>
      </div>

      <div
        className="card card-pad youtube-playlist-card"
        style={{ marginTop: 18 }}
      >
        <CardHeader
          label="Emmanuels playlist"
          action={`${savedPlaylist?.items.length ?? 0} songs`}
        />
        <p className="field-hint">
          This playlist is public to everyone. Anyone with the share link can
          open it and play every song.
        </p>
        {!!savedPlaylist?.items.length && (
          <div className="media-actions">
            <button
              className="primary-button"
              type="button"
              onClick={() =>
                onPlayQueue(playlistTracks(savedPlaylist.items), 0)
              }
            >
              <Play size={13} /> Play all songs
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => void setPlaylistPublic(true)}
              disabled={playlistBusy}
            >
              {playlistBusy ? "Updating…" : "Make my playlist public"}
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => void sharePlaylist()}
            >
              Share playlist link
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => downloadPlaylist("txt")}
            >
              <Download size={13} /> Download TXT
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => downloadPlaylist("json")}
            >
              <Download size={13} /> Download JSON
            </button>
          </div>
        )}
        <form
          className="data-form playlist-add-form"
          onSubmit={(event) => void addPlaylistSong(event)}
        >
          <label>
            Song title
            <input
              required
              value={playlistTitle}
              onChange={(event) => setPlaylistTitle(event.target.value)}
              placeholder="e.g. Focus study music"
            />
          </label>
          <label>
            YouTube video URL
            <input
              required
              type="url"
              value={playlistUrl}
              onChange={(event) => setPlaylistUrl(event.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
            />
          </label>
          <button className="primary-button" type="submit">
            Add new song
          </button>
        </form>
        {playlistNote && <p className="field-hint">{playlistNote}</p>}
        {savedPlaylist?.items.length ? (
          <div className="playlist-list">
            {savedPlaylist.items.map((item, index) => (
              <div className="playlist-row" key={item.id}>
                <button
                  className="playlist-play"
                  type="button"
                  onClick={() => {
                    const tracks = playlistTracks(savedPlaylist.items);
                    const trackIndex = tracks.findIndex(
                      (track) => track.id === `youtube-playlist-${item.id}`,
                    );
                    if (trackIndex >= 0) onPlayQueue(tracks, trackIndex);
                  }}
                >
                  {index + 1}. {item.title}
                </button>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Remove ${item.title}`}
                  onClick={async () => {
                    await removeYouTubeItem(item.id);
                    setSavedPlaylist((current) =>
                      current
                        ? {
                            ...current,
                            items: current.items.filter(
                              (song) => song.id !== item.id,
                            ),
                          }
                        : current,
                    );
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">
            Your playlist is empty. Add your first YouTube song above.
          </div>
        )}
      </div>

      <div className="card card-pad" style={{ marginTop: 18 }}>
        <CardHeader label="Public video upload" action="Playable by everyone" />
        <p className="field-hint">
          Upload a video here and it is stored in the public media library, like
          a YouTube link. Do not upload confidential material.
        </p>
        <label className="primary-button upload-button">
          {uploadBusy ? "Uploading…" : "Choose video to upload"}
          <input
            type="file"
            accept="video/*"
            onChange={(event) => void uploadPublicVideo(event)}
            disabled={uploadBusy}
          />
        </label>
        {uploadNote && <p className="field-hint">{uploadNote}</p>}
      </div>

      <div className="card card-pad" style={{ marginTop: 18 }}>
        <CardHeader
          label="Video Studio"
          action="Hugging Face Spaces · best effort"
        />
        <p className="field-hint">
          Generate one short clip through a public GPU queue. Jobs may wait,
          fail, or take several minutes; this is not the narrated-slide MP4
          export in Learning Studio. It requires the Supabase video functions
          and media storage to be deployed.
        </p>
        <form
          className="data-form"
          onSubmit={(event) => void buildVideo(event)}
        >
          <label>
            Video scene
            <textarea
              required
              minLength={12}
              rows={4}
              value={videoPrompt}
              onChange={(event) => setVideoPrompt(event.target.value)}
              placeholder="A law student walks through a quiet Nairobi courthouse at sunrise, cinematic camera movement, realistic documentary style"
            />
          </label>
          <button className="primary-button" type="submit" disabled={videoBusy}>
            {videoBusy
              ? "Generating cloud video…"
              : "Generate short video clip"}
          </button>
          {videoNote && <p className="field-hint">{videoNote}</p>}
        </form>
        {generatedVideoUrl && (
          <div className="generated-video-result">
            <video src={generatedVideoUrl} controls playsInline />
            <a
              className="material-link"
              href={generatedVideoUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open full-size video
            </a>
          </div>
        )}
      </div>

      <div className="card card-pad" style={{ marginTop: 18 }}>
        <CardHeader
          label="Image Studio"
          action="Gemini Nano Banana · generate, explain, revise"
        />
        <p className="field-hint">
          Generate an illustrative study image or upload any image for Gemini to
          analyze and revise. Ask what you do not understand, then describe the
          exact change you want. Uploaded images are sent to Gemini for
          processing; do not upload confidential material.
        </p>
        <label className="primary-button upload-button">
          {imageSourceName
            ? `Replace ${imageSourceName}`
            : "Upload image to analyze or revise"}
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              chooseImageSource(event.target.files?.[0]);
              event.currentTarget.value = "";
            }}
            disabled={imageBusy || imageAnalyzing}
          />
        </label>
        {imageSourceData && (
          <div className="generated-image-result">
            <img
              src={imageSourceData}
              alt={imageSourceName || "Uploaded reference"}
            />
            <div className="media-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={() => void analyzeUploadedImage()}
                disabled={imageAnalyzing}
              >
                {imageAnalyzing ? "Analyzing…" : "Explain this image"}
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setImageSourceData(null);
                  setImageSourceName("");
                  setImageAnalysis("");
                  setImageNote("");
                }}
              >
                Remove image
              </button>
            </div>
          </div>
        )}
        {imageAnalysis && (
          <div className="practice-answer">
            <strong>Gemini image explanation</strong>
            <Markdown text={imageAnalysis} />
          </div>
        )}
        <form
          className="data-form"
          onSubmit={(event) => void buildImage(event)}
        >
          <label>
            {imageSourceData
              ? "What should Gemini revise?"
              : "What should Gemini create?"}
            <textarea
              required
              minLength={8}
              rows={4}
              value={imagePrompt}
              onChange={(event) => setImagePrompt(event.target.value)}
              placeholder={
                imageSourceData
                  ? "Explain the unclear labels and redraw the diagram with clearer arrows and larger text"
                  : "A clear illustrative diagram explaining the hierarchy of Kenyan courts, editorial educational style, readable labels"
              }
            />
          </label>
          <button className="primary-button" type="submit" disabled={imageBusy}>
            {imageBusy ? (
              <>
                <ImageIcon size={16} /> Working…
              </>
            ) : (
              <>
                <Sparkles size={16} />{" "}
                {imageSourceData ? "Revise image" : "Generate image"}
              </>
            )}
          </button>
          {imageNote && <p className="field-hint">{imageNote}</p>}
        </form>
        {generatedImageUrl && (
          <div className="generated-image-result">
            <img src={generatedImageUrl} alt={imagePrompt} />
            <a
              className="material-link"
              href={generatedImageUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open full-size image
            </a>
          </div>
        )}
      </div>

      <div className="card card-pad" style={{ marginTop: 18 }}>
        <CardHeader
          label="Long-form film planner"
          action="Supabase cloud plan"
        />
        <p className="field-hint">
          Save a connected 15-minute storyboard as five 3-minute segments. This
          currently saves the plan and shots only; it does not generate or
          stitch a 15-minute film.
        </p>
        <form
          className="data-form"
          onSubmit={(event) => void buildFilmPlan(event)}
        >
          <label>
            Film title
            <input
              required
              value={filmTitle}
              onChange={(event) => setFilmTitle(event.target.value)}
              placeholder="e.g. The rule of law in Kenya"
            />
          </label>
          <label>
            Film brief
            <textarea
              required
              rows={4}
              value={filmBrief}
              onChange={(event) => setFilmBrief(event.target.value)}
              placeholder="Describe the story, lesson, characters, visual style, and narration."
            />
          </label>
          <button className="primary-button" type="submit" disabled={filmBusy}>
            {filmBusy ? "Saving plan…" : "Save 15-minute film plan"}
          </button>
          {filmNote && <p className="field-hint">{filmNote}</p>}
        </form>
      </div>

      {cloudError && (
        <div className="connection-error" style={{ marginTop: 18 }}>
          {cloudError}
        </div>
      )}
      {cloudAssets.length > 0 && (
        <>
          <PageHeading
            eyebrow="Generated and uploaded"
            title="Cloud media archive."
            subtitle="Generated podcasts, lessons, images, and videos are saved privately here and remain available across signed-in devices."
          />
          <div className="media-grid">
            {cloudAssets.map((asset) => (
              <article className="card media-card" key={asset.id}>
                <div className="media-link-card">
                  <Film size={24} />
                  <strong>{asset.title}</strong>
                  <span className="chip">
                    {asset.kind} · {asset.status}
                  </span>
                  <div className="media-actions">
                    {asset.kind === "podcast_audio" &&
                      asset.status === "ready" && (
                        <button
                          className="secondary-button"
                          onClick={() => void playCloudAsset(asset)}
                        >
                          <Play size={13} /> Play podcast
                        </button>
                      )}
                    {(asset.kind === "video_lesson" ||
                      asset.kind === "film_clip") &&
                      (asset.status === "queued" ||
                        asset.status === "processing") && (
                        <button
                          className="secondary-button"
                          disabled={videoBusy || checkingVideoId === asset.id}
                          onClick={() => void refreshVideoStatus(asset)}
                        >
                          {checkingVideoId === asset.id
                            ? "Checking…"
                            : videoBusy
                              ? "Generation checking…"
                              : "Refresh video status"}
                        </button>
                      )}
                    <button
                      className="secondary-button"
                      onClick={() => void openCloudAsset(asset)}
                    >
                      Open cloud file
                    </button>
                    <button
                      className="secondary-button"
                      onClick={() => void shareCloudAssetWithGroup(asset)}
                    >
                      Share with members
                    </button>
                    <button
                      className="secondary-button"
                      onClick={() => void shareCloudAsset(asset)}
                    >
                      Copy 7-day link
                    </button>
                    <button
                      className="danger-button"
                      onClick={() => void removeCloudAsset(asset)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <div className="media-grid">
        {media.map((item) => (
          <article className="card media-card" key={item.id}>
            <div className="media-frame">
              {item.kind === "youtube" || item.kind === "court" ? (
                <iframe
                  src={toEmbedUrl(item.url)}
                  title={item.title}
                  loading="lazy"
                  allowFullScreen
                />
              ) : (
                <div className="media-link-card">
                  <Film size={24} />
                  <strong>{item.title}</strong>
                  <a
                    href={safeUrl(item.url) || undefined}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open resource
                  </a>
                </div>
              )}
            </div>
            <div className="card-pad">
              <span className="chip">{item.kind}</span>
              <h3>{item.title}</h3>
              <p>
                {item.topic} · {item.source}
              </p>
              <div className="media-actions">
                {(item.kind === "youtube" || item.kind === "music") && (
                  <button
                    className="secondary-button"
                    onClick={() => queueSavedMedia(item)}
                  >
                    <Play size={13} /> Add to queue
                  </button>
                )}
                {safeUrl(item.url) && (
                  <a
                    className="material-link"
                    href={safeUrl(item.url)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open in new tab
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {!media.length && !cloudAssets.length && (
        <div className="card card-pad empty">
          Your collection is empty. Add a link or create a cloud film plan
          above.
        </div>
      )}
    </>
  );
}

function CounsellorPage() {
  return (
    <>
      <PageHeading
        eyebrow="A calm place to pause"
        title="Counsellor."
        subtitle="Private study support and signposting for when law school feels heavy."
      />
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <CardHeader label="Talk it through" />
        <CounsellorChat />
      </div>
      <div className="grid grid-two">
        <div className="card card-pad">
          <div className="eyebrow">Start here</div>
          <h2>Take the next small step.</h2>
          <p className="subheading">
            Write down what is making today difficult, choose one task, and
            contact a trusted person or qualified counsellor when you need human
            support.
          </p>
          <div className="callout">
            <p>
              <strong>Important:</strong> This page is not a crisis service or a
              substitute for a licensed professional. If you may be in immediate
              danger, contact local emergency services or a trusted person now.
            </p>
            <p>
              In Kenya: Kenya Red Cross free helpline <strong>1199</strong>,
              Befrienders Kenya <strong>+254 722 178 177</strong> (call, SMS or
              WhatsApp), emergencies <strong>999</strong> or{" "}
              <strong>112</strong>.
            </p>
          </div>
        </div>
        <div className="card card-pad">
          <CardHeader label="Study-care prompts" />
          <div className="row-list">
            <div className="row">
              <span className="type-mark">01</span>
              <span className="row-title">
                What is the smallest useful task I can do in ten minutes?
              </span>
            </div>
            <div className="row">
              <span className="type-mark">02</span>
              <span className="row-title">
                Who can I tell that I need support today?
              </span>
            </div>
            <div className="row">
              <span className="type-mark">03</span>
              <span className="row-title">What can wait until tomorrow?</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function SectionedMembersPage({ members }: { members: Member[] }) {
  const [section, setSection] = useState<"all" | "A" | "B">("all");
  const visible = members.filter(
    (member) => section === "all" || member.section === section,
  );
  return (
    <>
      <PageHeading
        eyebrow="The people behind the work"
        title="Members."
        subtitle="Browse the group by Section A or Section B."
      />
      <div className="toolbar">
        <div className="segmented">
          <button
            className={section === "all" ? "active" : ""}
            onClick={() => setSection("all")}
          >
            Everyone
          </button>
          <button
            className={section === "A" ? "active" : ""}
            onClick={() => setSection("A")}
          >
            Section A
          </button>
          <button
            className={section === "B" ? "active" : ""}
            onClick={() => setSection("B")}
          >
            Section B
          </button>
        </div>
      </div>
      <div className="card card-pad">
        <div className="row-list">
          {visible.map((member) => (
            <div className="member" key={member.name}>
              <Avatar initials={member.initials} tone={member.tone} />
              <div>
                <div className="member-name">{member.name}</div>
                <div className="member-role">
                  Section {member.section ?? "A"} · {member.role}
                </div>
                <div className="member-role">{member.units}</div>
              </div>
              <div className="progress">
                <span
                  style={{
                    width: `${member.progress}%`,
                    background: member.tone,
                  }}
                />
              </div>
              <span className="stat-label">{member.progress}%</span>
            </div>
          ))}
        </div>
        {!visible.length && (
          <div className="empty">
            No members have been added to this section yet.
          </div>
        )}
      </div>
    </>
  );
}

function ArenaPage({
  materials,
  setPage,
  openReader,
}: {
  materials: Material[];
  setPage: (p: string) => void;
  openReader: (material: Material, mode?: "preview" | "textbook") => void;
}) {
  const [mode, setMode] = useState<"quick" | "moot">("quick");
  const [selectedId, setSelectedId] = useState(materials[0]?.id ?? "");
  const selected =
    materials.find((material) => material.id === selectedId) ?? materials[0];
  return (
    <>
      <PageHeading
        eyebrow="Practice with pressure"
        title="Legal Arena."
        subtitle="Practice only from sources you or your group have uploaded. No preloaded cases or invented scenarios."
      />
      <PracticeCoach />
      <PracticeRoom />
      <RealtimeJudgeRoom />
      {materials.length === 0 ? (
        <div className="card card-pad empty-state">
          <div className="section-label">Arena is waiting for research</div>
          <h2>Upload a source before you practise.</h2>
          <p>
            Add a case, statute, judgment, or lecture note to the library. The
            arena will use that source as the record for your exercise.
          </p>
          <button className="primary-button" onClick={() => setPage("library")}>
            Open library{" "}
            <ChevronRight size={14} style={{ verticalAlign: "middle" }} />
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-two">
            <div
              className={`card card-pad arena-card ${mode === "quick" ? "" : "light"}`}
            >
              <div>
                <div className="arena-kicker">Quick debate · 5–10 min</div>
                <h2>Build the argument.</h2>
                <p>
                  Choose an uploaded source, identify its rule, apply it to the
                  issue, and answer the strongest counterargument.
                </p>
              </div>
              <div className="arena-footer">
                <div className="rounds">
                  <span className="round active" />
                  <span className="round active" />
                  <span className="round" />
                  <span className="round" />
                </div>
                <button
                  className={
                    mode === "quick" ? "primary-button" : "secondary-button"
                  }
                  onClick={() => setMode("quick")}
                >
                  {mode === "quick" ? "Selected" : "Choose quick debate"}
                </button>
              </div>
            </div>
            <div
              className={`card card-pad arena-card ${mode === "moot" ? "" : "light"}`}
            >
              <div>
                <div className="arena-kicker">Full moot · 30–60 min</div>
                <h2>Work through the record.</h2>
                <p>
                  Use the same uploaded source for roles, issues, authorities,
                  and submissions. Nothing is pre-seeded.
                </p>
              </div>
              <div className="arena-footer">
                <div className="rounds">
                  <span className="round active" />
                  <span className="round active" />
                  <span className="round active" />
                  <span className="round" />
                </div>
                <button
                  className={
                    mode === "moot" ? "primary-button" : "secondary-button"
                  }
                  onClick={() => setMode("moot")}
                >
                  {mode === "moot" ? "Selected" : "Choose full moot"}
                </button>
              </div>
            </div>
          </div>
          <div className="card card-pad" style={{ marginTop: 18 }}>
            <CardHeader
              label={
                mode === "quick" ? "Quick debate source" : "Full moot source"
              }
              action={`${materials.length} uploaded`}
            />
            <label
              className="data-form"
              style={{ display: "block", marginTop: 18 }}
            >
              Research source
              <select
                value={selected?.id ?? ""}
                onChange={(event) => setSelectedId(event.target.value)}
              >
                {materials.map((material) => (
                  <option key={material.id} value={material.id}>
                    {material.title} · {material.type}
                  </option>
                ))}
              </select>
            </label>
            {selected && (
              <div className="detail-title" style={{ marginTop: 21 }}>
                <div>
                  <div className="eyebrow">
                    {selected.unit} · {selected.topic}
                  </div>
                  <h2>{selected.title}</h2>
                  <div className="detail-meta">
                    {selected.topic || selected.source}
                  </div>
                </div>
                <button
                  className="primary-button"
                  onClick={() => openReader(selected)}
                >
                  Open source{" "}
                  <ChevronRight size={14} style={{ verticalAlign: "middle" }} />
                </button>
              </div>
            )}
            <div className="callout" style={{ marginTop: 18 }}>
              <p>
                <strong>How this works:</strong> read the source, draft your
                argument, and keep your citations tied to the uploaded material.
                AI judging will be added through your secured Google AI Studio
                server integration once the model endpoint and research-file
                format are configured.
              </p>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function PracticeCoach() {
  const [kind, setKind] = useState<"moot" | "kmun">("moot");
  const [mode, setMode] = useState<"guide" | "practice" | "judge">("guide");
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const feature: AIFeature =
    kind === "moot"
      ? mode === "judge"
        ? "moot_judge"
        : mode === "guide"
          ? "moot_guide"
          : "moot"
      : mode === "guide"
        ? "kmun_guide"
        : "kmun";
  const run = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await askAI({
        feature,
        mode: "general",
        messages: [
          {
            role: "user",
            content:
              brief.trim() ||
              (kind === "moot"
                ? "Teach me the basics and give me a short practice drill."
                : "Teach me the basics and give me a short delegate practice drill."),
          },
        ],
      });
      setAnswer(result.answer);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The coach is unavailable right now.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card card-pad practice-coach">
      <div className="card-header">
        <div>
          <div className="section-label">Personal practice studio</div>
          <p className="subheading">
            Learn the rules, practise under pressure, then receive judge-style
            feedback.
          </p>
        </div>
        <span className="chip">Moot Court + KMUN</span>
      </div>
      <div className="segmented practice-tabs" role="tablist">
        <button
          className={kind === "moot" ? "active" : ""}
          onClick={() => {
            setKind("moot");
            setAnswer("");
          }}
        >
          Moot Court
        </button>
        <button
          className={kind === "kmun" ? "active" : ""}
          onClick={() => {
            setKind("kmun");
            setAnswer("");
          }}
        >
          KMUN
        </button>
      </div>
      <div className="practice-modes">
        <button
          className={mode === "guide" ? "active" : ""}
          onClick={() => setMode("guide")}
        >
          Guide me
        </button>
        <button
          className={mode === "practice" ? "active" : ""}
          onClick={() => setMode("practice")}
        >
          Practice drill
        </button>
        {kind === "moot" && (
          <button
            className={mode === "judge" ? "active" : ""}
            onClick={() => setMode("judge")}
          >
            AI judge
          </button>
        )}
      </div>
      <form className="data-form" onSubmit={run}>
        <label>
          {mode === "judge"
            ? "Your submission or moot problem"
            : kind === "moot"
              ? "What do you want to work on?"
              : "Country, committee, agenda, or speech"}
          <textarea
            value={brief}
            onChange={(event) => setBrief(event.target.value)}
            rows={4}
            placeholder={
              kind === "moot"
                ? "Example: I represent the appellant in a judicial review moot…"
                : "Example: Kenya, UNHRC, digital privacy and surveillance…"
            }
          />
        </label>
        <button className="primary-button" type="submit" disabled={busy}>
          {busy
            ? "Coach is preparing…"
            : mode === "judge"
              ? "Judge my submission"
              : "Start practice"}
        </button>
      </form>
      {error && (
        <div className="connection-error" style={{ marginTop: 14 }}>
          {error}
        </div>
      )}
      {answer && (
        <div className="practice-answer">
          <Markdown text={answer} />
        </div>
      )}
    </div>
  );
}

function LibraryPageReal({
  mobileHeader,
  materials,
  learnerLevel,
  isAdmin,
  setNotice,
  openAdmin,
  search,
  setSearch,
  openCreate,
  openEdit,
  openReader,
  openTextbook,
  onBulkImport,
  bulkImportBusy,
  bulkImportProgress,
  onMaterialStatusChange,
  canDelete,
  onDelete,
}: {
  mobileHeader: ReactNode;
  materials: Material[];
  learnerLevel: LearnerLevel | "";
  isAdmin: boolean;
  setNotice: (notice: string) => void;
  openAdmin: () => void;
  search: string;
  setSearch: (value: string) => void;
  openCreate: () => void;
  openEdit: (material: Material) => void;
  openReader: (material: Material, mode?: "preview" | "textbook") => void;
  openTextbook: (material: Material) => void;
  onBulkImport: (file: File) => Promise<void>;
  bulkImportBusy: boolean;
  bulkImportProgress: {
    phase: string;
    total: number;
    done: number;
    indexed: number;
    failed: number;
    current: string;
  };
  onMaterialStatusChange: (material: Material) => void;
  canDelete: (material: Material) => boolean;
  onDelete: (material: Material) => void;
}) {
  const [unitFilter, setUnitFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [paperYearFilter, setPaperYearFilter] = useState("all");
  const [sessionFilter, setSessionFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [ingestionFilter, setIngestionFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState(
    isAdmin ? "all" : learnerLevel || "all",
  );
  useEffect(
    () => setYearFilter(isAdmin ? "all" : learnerLevel || "all"),
    [learnerLevel, isAdmin],
  );
  const [sortBy, setSortBy] = useState("date-desc");
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [libraryGuideOpen, setLibraryGuideOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(
        localStorage.getItem("lawhub-saved-library") || "[]",
      ) as string[];
    } catch {
      return [];
    }
  });
  const [offlineBooks, setOfflineBooks] = useState<
    Awaited<ReturnType<typeof listOfflineBooks>>
  >([]);
  const [offlineBusyId, setOfflineBusyId] = useState<string | null>(null);
  const [libraryPage, setLibraryPage] = useState(1);
  const libraryPageSize = 18;
  const [isPhone, setIsPhone] = useState(
    () => window.matchMedia("(max-width: 760px)").matches,
  );
  const [phoneTools, setPhoneTools] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = () => setIsPhone(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(
    () => setLibraryPage(1),
    [
      search,
      unitFilter,
      typeFilter,
      paperYearFilter,
      sessionFilter,
      courseFilter,
      ingestionFilter,
      yearFilter,
      sortBy,
    ],
  );
  const [organizerJob, setOrganizerJob] = useState<LibraryOrganizerJob | null>(
    null,
  );
  const [organizerLoadError, setOrganizerLoadError] = useState("");
  useEffect(() => {
    let active = true;
    const loadOrganizerProgress = async () => {
      if (!isAdmin || !supabase) return;
      const { data, error } = await supabase.functions.invoke(
        "organize-library",
        { body: { action: "latest" } },
      );
      if (!active) return;
      if (error) {
        setOrganizerLoadError(
          error.message || "Could not load organizer progress.",
        );
        return;
      }
      setOrganizerLoadError("");
      setOrganizerJob(data?.job ? (data.job as LibraryOrganizerJob) : null);
    };
    void loadOrganizerProgress();
    const timer = window.setInterval(() => void loadOrganizerProgress(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isAdmin]);
  const archiveInputRef = useRef<HTMLInputElement>(null);
  const [retryingMaterialId, setRetryingMaterialId] = useState<string | null>(
    null,
  );
  useEffect(() => {
    window.localStorage.setItem(
      "lawhub-saved-library",
      JSON.stringify(savedIds),
    );
  }, [savedIds]);
  useEffect(() => {
    void listOfflineBooks()
      .then(setOfflineBooks)
      .catch(() => setOfflineBooks([]));
  }, []);
  const offlineById = useMemo(
    () => new Map(offlineBooks.map((book) => [book.material.id, book])),
    [offlineBooks],
  );
  const libraryMaterials = useMemo(() => {
    const existing = new Set(materials.map((material) => material.id));
    return [
      ...materials,
      ...offlineBooks
        .map((book) => book.material)
        .filter((material) => !existing.has(material.id)),
    ];
  }, [materials, offlineBooks]);
  const toggleSaved = (material: Material) => {
    setSavedIds((current) =>
      current.includes(material.id)
        ? current.filter((id) => id !== material.id)
        : [...current, material.id],
    );
  };
  const saveForOffline = async (material: Material) => {
    if (!isLawHubAndroidApp()) {
      setNotice(
        "Offline book downloads are available inside the Law Hub Android app.",
      );
      return;
    }
    setOfflineBusyId(material.id);
    try {
      const source = materialSourceUrl(material);
      if (!source)
        throw new Error("This Library item has no downloadable file.");
      const response = await fetch(source);
      if (!response.ok)
        throw new Error(`Could not download this book (${response.status}).`);
      await saveOfflineBook(material, await response.blob());
      setSavedIds((current) =>
        current.includes(material.id) ? current : [...current, material.id],
      );
      setOfflineBooks(await listOfflineBooks());
      setNotice(
        "Saved inside the Android app. It is now available without internet.",
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not save this book offline.",
      );
    } finally {
      setOfflineBusyId(null);
    }
  };
  const openSavedReader = async (
    material: Material,
    mode: "preview" | "textbook" = "preview",
  ) => {
    const offlineUrl = await getOfflineBookUrl(material.id).catch(() => null);
    if (offlineUrl)
      openReader(
        { ...material, url: offlineUrl, storage_path: undefined },
        mode,
      );
    else openReader(material, mode);
  };
  const readLibraryAttachment = async (material: Material): Promise<File> => {
    let blob: Blob | null = null;
    let storageError = "";
    if (material.storage_path && supabase) {
      try {
        const stored = await supabase.storage
          .from("materials")
          .download(material.storage_path);
        if (stored.error) storageError = stored.error.message;
        else blob = stored.data;
      } catch (cause) {
        storageError =
          cause instanceof Error ? cause.message : "storage download failed";
      }
    }
    const sourceUrl = safeUrl(material.url);
    if (!blob && sourceUrl) {
      const response = await fetch(sourceUrl);
      if (!response.ok)
        throw new Error(
          `Could not read the original Library file (${response.status}). ${storageError}`.trim(),
        );
      blob = await response.blob();
    }
    if (!blob?.size) {
      throw new Error(
        storageError ||
          "This Library item has no readable attached file. Add its original PDF or Word document, then try again.",
      );
    }
    const filePath =
      material.storage_path || (sourceUrl ? new URL(sourceUrl).pathname : "");
    let filename =
      filePath
        .split("/")
        .pop()
        ?.replace(/[^a-zA-Z0-9._-]/g, "-") ?? "";
    const existingExtension = /\.([a-z0-9]{1,8})$/i
      .exec(filename)?.[1]
      ?.toLowerCase();
    const extension =
      existingExtension ||
      (blob.type === "application/pdf"
        ? "pdf"
        : blob.type ===
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          ? "docx"
          : blob.type === "application/msword"
            ? "doc"
            : "txt");
    if (!existingExtension) {
      const safeTitle =
        material.title
          .replace(/[^a-zA-Z0-9._-]/g, "-")
          .replace(/^-+|-+$/g, "") || "library-book";
      filename = `${safeTitle}.${extension}`;
    }
    return new File([blob], filename, {
      type: blob.type || "application/octet-stream",
    });
  };
  const retryMaterialIndexing = async (material: Material) => {
    if (retryingMaterialId) return;
    setRetryingMaterialId(material.id);
    try {
      const extracting = await repository.updateMaterialIngestion(
        material.id,
        "indexing",
        null,
      );
      onMaterialStatusChange(extracting);
      const file = await readLibraryAttachment(material);
      const indexed = await uploadLibraryMaterial(
        file,
        `Past paper · ${material.course_code ?? material.unit} · ${material.exam_session ?? material.source}`,
        material.author ?? undefined,
        material.target_years ?? [],
        material.id,
      );
      const ready = await repository.updateMaterialIngestion(
        material.id,
        "ready",
        null,
      );
      onMaterialStatusChange(ready);
      setNotice(`Re-indexed ${indexed.chunks} AI sections successfully.`);
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "AI indexing failed";
      try {
        const failed = await repository.updateMaterialIngestion(
          material.id,
          "failed",
          detail,
        );
        onMaterialStatusChange(failed);
      } catch {
        // Keep the user-facing error even if the status update fails.
      }
      setNotice(`Could not re-index this Library item: ${detail}`);
    } finally {
      setRetryingMaterialId(null);
    }
  };
  const units = [
    ...new Set(
      libraryMaterials.map((material) => material.unit).filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const types = [
    ...new Set(
      libraryMaterials.map((material) => material.type).filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const paperYears = [
    ...new Set(
      libraryMaterials
        .map((material) => material.exam_year)
        .filter((year): year is number => Number.isFinite(year)),
    ),
  ].sort((a, b) => b - a);
  const examSessions = [
    ...new Set(
      libraryMaterials
        .map((material) => material.exam_session)
        .filter((value): value is string => Boolean(value)),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const courseCodes = [
    ...new Set(
      libraryMaterials
        .map((material) => material.course_code)
        .filter((value): value is string => Boolean(value)),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const normalizedSearch = search
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\s]/g, " ");
  const levenshtein = (left: string, right: string) => {
    const row = Array.from({ length: right.length + 1 }, (_, index) => index);
    for (let i = 1; i <= left.length; i += 1) {
      let diagonal = row[0];
      row[0] = i;
      for (let j = 1; j <= right.length; j += 1) {
        const above = row[j];
        row[j] =
          left[i - 1] === right[j - 1]
            ? diagonal
            : Math.min(row[j] + 1, row[j - 1] + 1, diagonal + 1);
        diagonal = above;
      }
    }
    return row[right.length];
  };
  const fuzzyMatches = (material: Material) => {
    if (!normalizedSearch) return true;
    const haystack = [
      material.title,
      material.topic,
      material.unit,
      material.course_code,
      material.exam_session,
      material.paper_variant,
      material.type,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();
    const words = haystack.split(/\s+/).filter(Boolean);
    return normalizedSearch
      .split(/\s+/)
      .filter(Boolean)
      .every(
        (token) =>
          haystack.includes(token) ||
          words.some(
            (word) =>
              word.length > 2 &&
              levenshtein(token, word) <=
                Math.max(1, Math.floor(token.length * 0.34)),
          ),
      );
  };
  const visibleMaterials = [...libraryMaterials]
    .filter((material) => !savedOnly || savedIds.includes(material.id))
    .filter(fuzzyMatches)
    .filter((material) => unitFilter === "all" || material.unit === unitFilter)
    .filter((material) => typeFilter === "all" || material.type === typeFilter)
    .filter(
      (material) =>
        paperYearFilter === "all" ||
        String(material.exam_year ?? "") === paperYearFilter,
    )
    .filter(
      (material) =>
        sessionFilter === "all" || material.exam_session === sessionFilter,
    )
    .filter(
      (material) =>
        courseFilter === "all" || material.course_code === courseFilter,
    )
    .filter(
      (material) =>
        ingestionFilter === "all" ||
        (material.ingestion_status || "ready") === ingestionFilter,
    )
    .filter((material) =>
      isAdmin
        ? yearFilter === "all" ||
          materialVisibleToLevel(material.target_years, yearFilter)
        : materialVisibleToLevel(material.target_years, learnerLevel),
    )
    .sort((a, b) => {
      if (sortBy === "date-asc")
        return (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0);
      if (sortBy === "title-asc") return a.title.localeCompare(b.title);
      if (sortBy === "title-desc") return b.title.localeCompare(a.title);
      return (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0);
    });
  const totalLibraryPages = Math.max(
    1,
    Math.ceil(visibleMaterials.length / libraryPageSize),
  );
  const pagedMaterials = visibleMaterials.slice(
    (libraryPage - 1) * libraryPageSize,
    libraryPage * libraryPageSize,
  );
  if (isPhone && !phoneTools) {
    return (
      <MobileLibrary
        header={mobileHeader}
        upload={openCreate}
        isAdmin={isAdmin}
        canDelete={canDelete}
        edit={openEdit}
        remove={onDelete}
        search={search}
        setSearch={setSearch}
        all={libraryMaterials.filter(
          (material) =>
            isAdmin ||
            materialVisibleToLevel(material.target_years, learnerLevel),
        )}
        visible={visibleMaterials}
        paged={pagedMaterials}
        unit={unitFilter}
        setUnit={setUnitFilter}
        type={typeFilter}
        setType={setTypeFilter}
        savedOnly={savedOnly}
        setSavedOnly={setSavedOnly}
        savedIds={savedIds}
        toggleSaved={toggleSaved}
        page={libraryPage}
        pages={totalLibraryPages}
        setPage={setLibraryPage}
        preview={(material) => void openSavedReader(material, "textbook")}
        openTextbook={(material) => void openSavedReader(material, "preview")}
        showAllTools={() => setPhoneTools(true)}
      />
    );
  }
  return (
    <>
      {isPhone && (
        <button
          type="button"
          className="secondary-button"
          onClick={() => setPhoneTools(false)}
        >
          Back to simple view
        </button>
      )}
      <PageHeading
        eyebrow="Shared source desk"
        title="The library."
        subtitle="Find the authority, note, or past paper you need without digging through folders."
      />
      <div className="toolbar library-toolbar">
        <div className="search library-search-box">
          <Search size={15} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search papers, units, or codes (typos okay)…"
          />
        </div>
        <button
          className="secondary-button library-filter-toggle"
          type="button"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          aria-controls="library-filter-controls"
        >
          <Filter size={14} /> Filters
        </button>
        <div
          id="library-filter-controls"
          className="library-filters"
          aria-label="Filter library materials"
          hidden={!filtersOpen}
        >
          <label>
            <span>Unit</span>
            <select
              value={unitFilter}
              onChange={(event) => setUnitFilter(event.target.value)}
            >
              <option value="all">All units</option>
              {units.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Category</span>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="all">All categories</option>
              {types.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Course code</span>
            <select
              value={courseFilter}
              onChange={(event) => setCourseFilter(event.target.value)}
            >
              <option value="all">All courses</option>
              {courseCodes.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Exam year</span>
            <select
              value={paperYearFilter}
              onChange={(event) => setPaperYearFilter(event.target.value)}
            >
              <option value="all">All years</option>
              {paperYears.map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Exam session</span>
            <select
              value={sessionFilter}
              onChange={(event) => setSessionFilter(event.target.value)}
            >
              <option value="all">All sessions</option>
              {examSessions.map((session) => (
                <option key={session} value={session}>
                  {session}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Index status</span>
            <select
              value={ingestionFilter}
              onChange={(event) => setIngestionFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="ready">Ready</option>
              <option value="embedding">Embedding</option>
              <option value="failed">Failed</option>
            </select>
          </label>
          {isAdmin ? (
            <label>
              <span>Study level</span>
              <select
                value={yearFilter}
                onChange={(event) => setYearFilter(event.target.value)}
              >
                <option value="all">All cohorts</option>
                {learnerLevels
                  .filter((item) => item.id !== "prefer-not-to-say")
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
              </select>
            </label>
          ) : (
            <label>
              <span>Study level</span>
              <select value={learnerLevel || "shared"} disabled>
                <option value={learnerLevel || "shared"}>
                  {learnerLevels.find((item) => item.id === learnerLevel)
                    ?.label ?? "Not set · shared resources only"}
                </option>
              </select>
              <span className="field-hint">
                Cohort-tagged materials stay scoped to your saved level.
              </span>
            </label>
          )}
          <label>
            <span>Sort by</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >
              <option value="date-desc">Date · newest</option>
              <option value="date-asc">Date · oldest</option>
              <option value="title-asc">Title · A–Z</option>
              <option value="title-desc">Title · Z–A</option>
            </select>
          </label>
        </div>
        <input
          ref={archiveInputRef}
          type="file"
          accept=".rar,.zip,.7z,application/x-rar-compressed,application/zip"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void onBulkImport(file);
          }}
        />
        <button
          className="secondary-button"
          type="button"
          disabled={bulkImportBusy}
          onClick={() => archiveInputRef.current?.click()}
        >
          <FolderOpen size={14} />{" "}
          {bulkImportBusy ? "Importing archive…" : "Import archive"}
        </button>
        {isAdmin && (
          <button
            className="secondary-button"
            type="button"
            onClick={openAdmin}
          >
            <Sparkles size={14} /> Organize Library
          </button>
        )}
        <button
          className="secondary-button"
          type="button"
          onClick={() => setLibraryGuideOpen((open) => !open)}
          aria-expanded={libraryGuideOpen}
        >
          <BookOpen size={14} />{" "}
          {libraryGuideOpen ? "Hide Library guide" : "How to use Library"}
        </button>
        <button
          className={`secondary-button ${savedOnly ? "active" : ""}`}
          type="button"
          onClick={() => setSavedOnly((value) => !value)}
          aria-pressed={savedOnly}
        >
          <Bookmark size={14} fill={savedOnly ? "currentColor" : "none"} />{" "}
          Saved library ({savedIds.length})
        </button>
        <button className="primary-button" onClick={openCreate}>
          <Plus size={14} style={{ verticalAlign: "middle" }} /> Add material
        </button>
      </div>
      {(organizerJob || organizerLoadError) && (
        <section
          className="card card-pad library-organizer-progress"
          style={{ marginBottom: 16 }}
        >
          <div className="card-header">
            <div>
              <div className="section-label">Library organization progress</div>
              <div className="field-hint">
                This panel updates automatically while imported papers are being
                checked.
              </div>
            </div>
            <span
              className={`chip ${organizerJob?.status === "completed" ? "green" : ""}`}
            >
              {organizerJob?.status ?? "unavailable"}
            </span>
          </div>
          {organizerLoadError ? (
            <div className="connection-error" style={{ marginTop: 10 }}>
              Organizer progress is temporarily unavailable. Your saved progress
              is safe.
            </div>
          ) : (
            organizerJob && (
              <>
                <div className="library-progress-summary">
                  <strong>
                    {organizerJob.processed} of {organizerJob.total}
                  </strong>
                  <span>
                    {organizerJob.succeeded} corrected · {organizerJob.failed}{" "}
                    failed ·{" "}
                    {organizerJob.total
                      ? Math.round(
                          (organizerJob.processed / organizerJob.total) * 100,
                        )
                      : 100}
                    %
                  </span>
                </div>
                <div className="progress library-progress-track">
                  <span
                    style={{
                      width: `${organizerJob.total ? Math.min(100, (organizerJob.processed / organizerJob.total) * 100) : 100}%`,
                    }}
                  />
                </div>
                {organizerJob.next_retry_at && (
                  <div className="field-hint" style={{ marginTop: 8 }}>
                    A provider is temporarily unavailable. The organizer skipped
                    it and will retry with another eligible model.
                  </div>
                )}
                <button
                  className="secondary-button"
                  type="button"
                  style={{ marginTop: 10 }}
                  onClick={openAdmin}
                >
                  {organizerJob.status === "completed"
                    ? "View organizer details"
                    : "Open organizer controls"}
                </button>
              </>
            )
          )}
        </section>
      )}
      {libraryGuideOpen && (
        <section
          className="card card-pad library-guide"
          style={{ marginBottom: 16 }}
        >
          <div className="card-header">
            <div>
              <div className="section-label">How to use the Library</div>
              <div className="field-hint">
                A quick guide to finding, opening, and maintaining the
                collection.
              </div>
            </div>
            <button
              className="icon-button"
              type="button"
              onClick={() => setLibraryGuideOpen(false)}
              aria-label="Close Library guide"
            >
              <X size={15} />
            </button>
          </div>
          <div className="page-grid" style={{ marginTop: 14 }}>
            <div>
              <strong>1. Search normally</strong>
              <p className="field-hint">
                Use the large search box for titles, topics, units, course
                codes, exam sessions, and variants. Small spelling mistakes are
                supported.
              </p>
            </div>
            <div>
              <strong>2. Filter and move through pages</strong>
              <p className="field-hint">
                Open <b>Filters</b> to narrow by unit, category, course code,
                exam year, exam session, indexing status, or study level. Use
                Previous and Next below the table.
              </p>
            </div>
            <div>
              <strong>3. Read and maintain</strong>
              <p className="field-hint">
                <b>Preview & read</b> opens the attached material. Use{" "}
                <b>Retry AI</b> when indexing has failed.
              </p>
            </div>
            {isAdmin && (
              <div>
                <strong>4. Organize imported papers</strong>
                <p className="field-hint">
                  Use <b>Organize Library</b> to extract titles, units, course
                  codes, years, sessions, and variants from the paper itself.
                  Progress is saved and can resume.
                </p>
              </div>
            )}
          </div>
        </section>
      )}
      {bulkImportProgress.phase !== "idle" && (
        <section
          className="card card-pad"
          style={{ marginBottom: 16 }}
          aria-live="polite"
        >
          <div className="detail-title">
            <div>
              <div className="eyebrow">BULK LIBRARY IMPORT</div>
              <h2 style={{ fontSize: 20, margin: "6px 0" }}>
                {bulkImportProgress.phase === "complete"
                  ? "Archive import complete"
                  : bulkImportProgress.phase === "failed"
                    ? "Archive import stopped"
                    : "Importing your archive…"}
              </h2>
              <p className="field-hint">
                {bulkImportProgress.current || "Preparing files…"}
              </p>
            </div>
            <strong>
              {bulkImportProgress.total
                ? `${Math.round((bulkImportProgress.done / bulkImportProgress.total) * 100)}%`
                : "0%"}
            </strong>
          </div>
          <div
            style={{
              height: 8,
              borderRadius: 99,
              background: "var(--line, #e5ded2)",
              overflow: "hidden",
              margin: "12px 0",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${bulkImportProgress.total ? (bulkImportProgress.done / bulkImportProgress.total) * 100 : 0}%`,
                background: "var(--accent, #b56b42)",
                transition: "width .2s ease",
              }}
            />
          </div>
          <div className="field-hint">
            {bulkImportProgress.phase === "extracting" &&
            !bulkImportProgress.total
              ? "Scanning archive entries… the file count will appear shortly."
              : `${bulkImportProgress.done} of ${bulkImportProgress.total} files processed · ${bulkImportProgress.indexed} AI sections indexed · ${bulkImportProgress.failed} failed`}
          </div>
          <div className="field-hint" style={{ marginTop: 6 }}>
            Each paper is uploaded and indexed separately, so one failure does
            not stop the rest. Nested RAR, ZIP, and 7Z archives are opened
            automatically.
          </div>
        </section>
      )}
      <div className="card card-pad table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th style={{ width: "40%" }}>Material</th>
              <th>Type</th>
              <th>Unit</th>
              <th>Date</th>
              <th>Resource</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pagedMaterials.map((material) => (
              <tr key={material.id}>
                <td>
                  <span className="material-title">{material.title}</span>
                  <span className="material-sub">
                    {material.author ? `By ${material.author} · ` : ""}
                    {material.topic}
                    {material.paper_variant &&
                    material.paper_variant !== "Regular"
                      ? ` · ${material.paper_variant}`
                      : ""}
                    {material.target_years?.length
                      ? ` · ${material.target_years.map((id) => learnerLevels.find((level) => level.id === id)?.label ?? id).join(", ")}`
                      : " · All cohorts"}
                  </span>
                </td>
                <td>
                  <span className="chip">
                    <span className="chip-dot" />
                    {material.type}
                  </span>
                </td>
                <td>{material.unit}</td>
                <td>{material.date}</td>
                <td>
                  {material.ingestion_status &&
                    material.ingestion_status !== "ready" && (
                      <span className="chip">{material.ingestion_status}</span>
                    )}
                  {material.ingestion_error && (
                    <span
                      className="material-sub"
                      title={material.ingestion_error}
                    >
                      {material.ingestion_error}
                    </span>
                  )}
                  {material.url ? (
                    <div
                      className="library-reading-actions"
                      aria-label={`Reading options for ${material.title}`}
                    >
                      <span className="library-reading-label">
                        Choose how to read
                      </span>
                      <div className="resource-actions">
                        <button
                          className="primary-button library-preview-action material-preview-button"
                          onClick={() =>
                            void openSavedReader(material, "textbook")
                          }
                        >
                          <BookOpen size={14} /> Preview
                        </button>
                        <button
                          className="secondary-button library-textbook-action"
                          onClick={() =>
                            void openSavedReader(material, "preview")
                          }
                        >
                          <BookOpen size={14} /> Open textbook
                        </button>
                      </div>
                    </div>
                  ) : (
                    material.source
                  )}
                </td>
                <td>
                  <div className="resource-actions">
                    <button
                      className="secondary-button small-action"
                      onClick={() => toggleSaved(material)}
                      aria-label={`${savedIds.includes(material.id) ? "Remove" : "Save"} ${material.title}`}
                    >
                      <Bookmark
                        size={12}
                        fill={
                          savedIds.includes(material.id)
                            ? "currentColor"
                            : "none"
                        }
                      />{" "}
                      {savedIds.includes(material.id) ? "Saved" : "Save"}
                    </button>
                    {isLawHubAndroidApp() && (
                      <button
                        className="secondary-button small-action"
                        type="button"
                        disabled={offlineBusyId === material.id}
                        onClick={() => void saveForOffline(material)}
                      >
                        {offlineBusyId === material.id
                          ? "Saving…"
                          : offlineById.has(material.id)
                            ? "Saved offline"
                            : "Save offline"}
                      </button>
                    )}
                    {offlineById.has(material.id) && (
                      <button
                        className="secondary-button small-action"
                        type="button"
                        onClick={() =>
                          void removeOfflineBook(material.id).then(async () => {
                            setOfflineBooks(await listOfflineBooks());
                            setNotice(
                              "Removed from the Android offline shelf.",
                            );
                          })
                        }
                      >
                        Remove offline
                      </button>
                    )}
                    <button
                      className="secondary-button small-action"
                      onClick={() => openEdit(material)}
                      aria-label={`Edit ${material.title}`}
                    >
                      Edit
                    </button>
                    {material.ingestion_status === "failed" && material.url && (
                      <button
                        className="secondary-button small-action"
                        type="button"
                        disabled={retryingMaterialId !== null}
                        onClick={() => void retryMaterialIndexing(material)}
                        aria-label={`Retry indexing ${material.title}`}
                      >
                        {retryingMaterialId === material.id
                          ? "Retrying…"
                          : "Retry AI"}
                      </button>
                    )}
                    {canDelete(material) && (
                      <button
                        className="small-danger"
                        onClick={() => onDelete(material)}
                        aria-label={`Delete ${material.title}`}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visibleMaterials.length && (
          <div className="empty illustrated-empty">
            <CartoonIllustration
              kind="library-desk"
              label="A shared law library desk"
            />
            No materials match these search and filter choices. Adjust the
            filters or add a material.
          </div>
        )}
        {visibleMaterials.length > 0 && (
          <div
            className="library-pagination"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              padding: "14px 4px 2px",
            }}
          >
            <span className="field-hint">
              Showing {(libraryPage - 1) * libraryPageSize + 1}–
              {Math.min(libraryPage * libraryPageSize, visibleMaterials.length)}{" "}
              of {visibleMaterials.length}
            </span>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button
                className="secondary-button small-action"
                type="button"
                disabled={libraryPage <= 1}
                onClick={() => setLibraryPage((page) => Math.max(1, page - 1))}
              >
                <ChevronLeft size={13} /> Previous
              </button>
              <span className="chip">
                Page {libraryPage} of {totalLibraryPages}
              </span>
              <button
                className="secondary-button small-action"
                type="button"
                disabled={libraryPage >= totalLibraryPages}
                onClick={() =>
                  setLibraryPage((page) =>
                    Math.min(totalLibraryPages, page + 1),
                  )
                }
              >
                Next <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function AssignmentsPageReal({
  assignments,
  selected,
  selectedId,
  setSelected,
  bump,
  openCreate,
  learnerLevel,
}: {
  assignments: Assignment[];
  learnerLevel: string;
  selected?: Assignment;
  selectedId: string;
  setSelected: (id: string) => void;
  bump: (id: string) => Promise<void>;
  openCreate: () => void;
}) {
  const cohortAssignments = assignments.filter((assignment) =>
    materialVisibleToLevel(assignment.target_years, learnerLevel),
  );
  const cohortSelected = cohortAssignments.find(
    (assignment) => assignment.id === selectedId,
  );
  return (
    <>
      <PageHeading
        eyebrow="Work in progress"
        title="Assignments."
        subtitle="Create assignments, keep details private until opened, and target the right study levels when needed."
      />
      <div className="page-grid">
        <div className="card card-pad">
          <CardHeader
            label="Your queue"
            action={`${cohortAssignments.length} assignments`}
          />
          <div className="row-list">
            {cohortAssignments.map((assignment) => (
              <div className="row assignment-row" key={assignment.id}>
                <div className="type-mark">
                  {assignment.unit.slice(0, 2).toUpperCase()}
                </div>
                <div className="row-main">
                  <div className="row-title">{assignment.title}</div>
                  <div className="row-meta">
                    {assignment.unit} · Reviewer: {assignment.reviewer}
                  </div>
                </div>
                <div className="row-end">
                  <span className="chip">{assignment.status}</span>
                  <strong>{assignment.due}</strong>
                </div>
                <button
                  className="secondary-button small-action"
                  onClick={() =>
                    setSelected(
                      selectedId === assignment.id ? "" : assignment.id,
                    )
                  }
                  aria-expanded={selectedId === assignment.id}
                >
                  {selectedId === assignment.id
                    ? "Hide assignment"
                    : "View assignment"}
                </button>
              </div>
            ))}
          </div>
          <button
            className="secondary-button"
            style={{ marginTop: 17 }}
            onClick={openCreate}
          >
            <Plus size={14} style={{ verticalAlign: "middle" }} /> New
            assignment
          </button>
        </div>
        <div className="card card-pad">
          {cohortSelected ? (
            <>
              <div className="eyebrow">Assignment detail</div>
              <h2 style={{ fontSize: 28 }}>{cohortSelected.title}</h2>
              <div className="detail-meta">
                {cohortSelected.unit} · Due {cohortSelected.due} · Reviewer{" "}
                {cohortSelected.reviewer}
              </div>
              <div className="callout">
                <p>
                  <strong>Brief:</strong> {cohortSelected.brief}
                </p>
              </div>
              <button
                className="primary-button"
                style={{ marginTop: 20 }}
                onClick={() => void bump(cohortSelected.id)}
              >
                Save next status{" "}
                <ChevronRight size={14} style={{ verticalAlign: "middle" }} />
              </button>
            </>
          ) : (
            <div className="empty">
              Select an assignment to see its details.
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function FormShell({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="form-overlay">
      <div className="form-card">
        <div className="detail-title">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function MaterialForm({
  units,
  university,
  initial,
  uploadPhase,
  onProgress,
  onClose,
  onCreated,
  onUpdated,
}: {
  units: Unit[];
  university: string;
  initial?: Material;
  uploadPhase?: LibraryUploadPhase | null;
  onProgress?: (phase: LibraryUploadPhase) => void;
  onClose: () => void;
  onCreated?: (
    material: Omit<Material, "id">,
    file?: File,
    extractedText?: string,
  ) => Promise<void>;
  onUpdated?: (material: Omit<Material, "id">) => Promise<void>;
}) {
  const [file, setFile] = useState<File>();
  const extractedTextRef = useRef<{ file: File; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [detailMode, setDetailMode] = useState<"manual" | "ai" | null>(
    initial ? "manual" : null,
  );
  const [savingMaterial, setSavingMaterial] = useState(false);
  const [extractNote, setExtractNote] = useState("");
  const [form, setForm] = useState<Omit<Material, "id">>(() =>
    initial
      ? {
          title: initial.title,
          author: initial.author ?? "",
          type: initial.type,
          unit: initial.unit,
          topic: initial.topic,
          date: initial.date,
          source: initial.source,
          url: initial.url ?? "",
          storage_path: initial.storage_path,
          owner_id: initial.owner_id,
          sharing_scope: initial.sharing_scope ?? "all",
          university: initial.university ?? university,
          target_years: initial.target_years ?? [],
        }
      : {
          title: "",
          author: "",
          type: "Lecture notes",
          unit: "All units",
          topic: "",
          date: new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          source: "Law Hub",
          url: "",
          sharing_scope: "all",
          university,
          target_years: [],
        },
  );
  const change = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const extractBookDetails = async (selectedFile: File | undefined) => {
    if (!selectedFile || initial || extracting) return;
    let extractedText = "";
    let usedFirstPagesFallback = false;
    onProgress?.("reading");
    setExtracting(true);
    setExtractNote(
      selectedFile.name.toLowerCase().endsWith(".pdf")
        ? "Checking the PDF text layer; scanned pages will be read with OCR…"
        : "Reading the book and extracting details…",
    );
    try {
      const text = (
        await extractText(selectedFile, (completed, total) => {
          setExtractNote(
            `Reading scanned PDF with OCR: page ${completed} of ${total}… Keep this window open.`,
          );
        })
      ).trim();
      if (!text) {
        throw new Error(
          "OCR could not find readable text in this file. Try a clearer scan or enter the details manually.",
        );
      }
      extractedText = text;
      extractedTextRef.current = { file: selectedFile, text };
      if (text.length < 60) {
        setExtractNote(
          "OCR found only a small amount of text. AI will still try to identify the details; review them carefully.",
        );
      }
      const availableUnits = [
        "All units",
        ...units.map((unit) => unit.name),
      ].join("; ");
      const result = await askAI({
        feature: "book_metadata",
        mode: "general",
        messages: [
          {
            role: "user",
            // Metadata only needs an opening sample; full text is indexed after the user saves the Library item.
            content: `Inspect this uploaded book. Available units are: ${availableUnits || "none"}. Choose a matching unit only from that list. File name: ${selectedFile.name}\n\nBOOK TEXT (opening sample):\n${text.slice(0, 5_000)}`,
          },
        ],
      });
      const metadata = result.data as {
        title?: string;
        author?: string;
        type?: string;
        unit?: string;
        topics?: string[];
        source?: string;
        date?: string;
      } | null;
      if (!metadata || typeof metadata !== "object") {
        throw new Error("The provider returned no usable book details.");
      }
      const matchingUnit =
        metadata?.unit === "All units"
          ? "All units"
          : units.find((unit) => unit.name === metadata?.unit)?.name;
      setForm((current) => ({
        ...current,
        title:
          metadata?.title?.trim() ||
          current.title ||
          selectedFile.name.replace(/\.[^.]+$/, ""),
        type:
          [
            "Lecture notes",
            "Case brief",
            "Statute",
            "Textbook",
            "Past paper",
            "Guide",
          ].find(
            (value) =>
              value.toLowerCase() === metadata?.type?.trim().toLowerCase(),
          ) ?? current.type,
        unit: matchingUnit || current.unit,
        topic: Array.isArray(metadata?.topics)
          ? metadata.topics.filter(Boolean).join(", ")
          : current.topic,
        source: metadata?.source?.trim() || current.source,
        author: metadata?.author?.trim() || current.author,
        date: metadata?.date?.trim() || current.date,
      }));
      setExtractNote(
        "Details extracted. Review them before saving. Scanned pages were read with OCR; check names, case citations, and section numbers against the original PDF.",
      );
    } catch (error) {
      // If the full PDF read failed partway through, retry the cover and first
      // content page only. This keeps upload useful without silently claiming
      // that a partial extraction represents the whole document.
      if (!extractedText && selectedFile.name.toLowerCase().endsWith(".pdf")) {
        try {
          usedFirstPagesFallback = true;
          extractedText = (
            await extractText(
              selectedFile,
              (completed, total) => {
                setExtractNote(
                  `Full read stopped. Recovering the first two PDF pages: page ${completed} of ${total}…`,
                );
              },
              { maxPdfPages: 2 },
            )
          ).trim();
          if (extractedText)
            extractedTextRef.current = {
              file: selectedFile,
              text: extractedText,
            };
        } catch {
          extractedText = "";
        }
      }
      const localDetails = inferLocalLibraryDetails(
        selectedFile.name,
        extractedText,
        units.map((unit) => unit.name),
      );
      setForm((current) => ({
        ...current,
        title: current.title || localDetails.title,
        author: current.author || localDetails.author || "",
        type: localDetails.type || current.type,
        topic: current.topic || localDetails.topic || "",
        unit: localDetails.unit || current.unit,
      }));
      setExtractNote(
        extractedText
          ? `AI details could not be completed, so available text was used to prefill likely details. ${usedFirstPagesFallback ? "Only pages 1–2 were recovered; that partial text will still be attached to the material." : "The full text remains selected for indexing."} Please review every field before uploading.`
          : `Automatic extraction could not read this file. Its filename was used as the title; enter any missing details manually. ${error instanceof Error ? error.message.split(" [")[0] : ""}`.trim(),
      );
    } finally {
      setExtracting(false);
    }
  };
  const chooseFile = (selectedFile: File | undefined) => {
    setFile(selectedFile);
    extractedTextRef.current = null;
    if (selectedFile && detailMode === "ai")
      void extractBookDetails(selectedFile);
  };
  const chooseDetailMode = (mode: "manual" | "ai") => {
    setDetailMode(mode);
    if (mode === "ai" && file) void extractBookDetails(file);
  };
  return (
    <>
      <FormShell
        title={initial ? "Edit material" : "Add material"}
        onClose={onClose}
      >
        <form
          className="data-form add-material"
          onDragOver={(event) => {
            event.preventDefault();
            if (!initial) setDragActive(true);
          }}
          onDragLeave={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            )
              setDragActive(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragActive(false);
            if (!initial) chooseFile(event.dataTransfer.files?.[0]);
          }}
          onSubmit={async (event) => {
            event.preventDefault();
            if (savingMaterial || extracting) return;
            setSavingMaterial(true);
            onProgress?.(initial ? "saving" : "checking");
            try {
              const extractedText =
                file && extractedTextRef.current?.file === file
                  ? extractedTextRef.current.text
                  : undefined;
              await (initial
                ? onUpdated?.({
                    ...form,
                    topic: form.topic.trim() || form.title,
                  })
                : onCreated?.(
                    {
                      ...form,
                      topic: form.topic.trim() || form.title,
                      source: form.source.trim() || "Law Hub",
                    },
                    file,
                    extractedText,
                  ));
            } finally {
              setSavingMaterial(false);
            }
          }}
        >
          {!initial && (
            <>
              <p className="am-lead">
                Add a book, past paper, or note to your library
              </p>
              <button
                type="button"
                className="am-upload am-upload-top"
                disabled={extracting}
                onClick={() => fileInputRef.current?.click()}
              >
                <ArrowUp size={16} />{" "}
                {file ? "Change file" : "Upload file / photo"}
              </button>
              <small className="am-formats">
                {file ? file.name : "PDF, Word, PPTX, image"}
              </small>
              <div className="am-choices">
                <div
                  className={`am-choice ai ${detailMode === "ai" ? "selected" : ""}`}
                >
                  <span className="am-badge">
                    <Sparkles size={13} /> AI autofill
                  </span>
                  <Sparkles size={34} aria-hidden="true" />
                  <strong>AI extract & autofill</strong>
                  <span>
                    Upload your file and AI fills in the details for you to
                    review
                  </span>
                  <button
                    type="button"
                    className="am-upload"
                    disabled={extracting}
                    onClick={() => {
                      chooseDetailMode("ai");
                      if (!file) fileInputRef.current?.click();
                    }}
                  >
                    Autofill with AI
                  </button>
                </div>
                <div
                  className={`am-choice ${detailMode === "manual" ? "selected" : ""}`}
                >
                  <NotebookPen size={34} aria-hidden="true" />
                  <strong>Add manually</strong>
                  <span>Type in the title, unit, and details yourself</span>
                  <button
                    type="button"
                    className="am-manual"
                    onClick={() => {
                      chooseDetailMode("manual");
                      titleRef.current?.focus();
                    }}
                  >
                    Enter details manually
                  </button>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                hidden
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,image/*"
                onChange={(event) => {
                  chooseFile(event.target.files?.[0]);
                  event.currentTarget.value = "";
                }}
              />
              {extractNote && !extracting && (
                <span className="field-hint">{extractNote}</span>
              )}
            </>
          )}
          <h3 className="am-heading">Material details</h3>
          <label>
            Title
            <input
              required
              ref={titleRef}
              placeholder="e.g. Musyoka on Criminal Law"
              value={form.title}
              onChange={(event) => change("title", event.target.value)}
            />
          </label>
          <fieldset className="am-field">
            <legend>Type</legend>
            <div className="am-chips">
              {[
                "Lecture notes",
                "Past paper",
                "Textbook",
                "Guide",
                "Case brief",
                "Statute",
              ].map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={form.type === value}
                  onClick={() => change("type", value)}
                >
                  {value === "Guide" ? "Study guide" : value}
                </button>
              ))}
            </div>
          </fieldset>
          <label>
            Author
            <input
              value={form.author ?? ""}
              onChange={(event) => change("author", event.target.value)}
              placeholder="e.g. Prof. W. J. Kamba"
            />
          </label>
          <fieldset className="am-field">
            <legend>Unit</legend>
            <div className="am-chips">
              {[...units.map((unit) => unit.name), "All units"].map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={form.unit === name}
                  onClick={() => change("unit", name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="am-field">
            <legend>Who is this for?</legend>
            <div className="am-chips">
              <button
                type="button"
                aria-pressed={!form.target_years?.length}
                onClick={() =>
                  setForm((current) => ({ ...current, target_years: [] }))
                }
              >
                All cohorts
              </button>
              {learnerLevels
                .filter((item) => item.id !== "prefer-not-to-say")
                .map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    aria-pressed={form.target_years?.includes(item.id) ?? false}
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        target_years: current.target_years?.includes(item.id)
                          ? current.target_years.filter((id) => id !== item.id)
                          : [...(current.target_years ?? []), item.id],
                      }))
                    }
                  >
                    {item.label}
                  </button>
                ))}
            </div>
          </fieldset>
          <label>
            Visibility
            <select
              value={form.sharing_scope ?? "all"}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  sharing_scope: event.target.value,
                  university:
                    event.target.value === "university"
                      ? university
                      : current.university,
                }))
              }
            >
              <option value="all">Share with all signed-in learners</option>
              <option value="university" disabled={!university}>
                Share with my university only
              </option>
              <option value="private">Keep private to me</option>
            </select>
            <span className="field-hint">
              University-only sharing requires a university saved in your
              profile.
            </span>
          </label>
          <details className="am-more">
            <summary>More details (topics, source, link)</summary>
            <label>
              Topics
              <input
                value={form.topic}
                onChange={(event) => change("topic", event.target.value)}
                placeholder="Separate with commas"
              />
            </label>
            <label>
              Source
              <input
                value={form.source}
                onChange={(event) => change("source", event.target.value)}
              />
            </label>
            <label>
              Material link
              <input
                type="url"
                pattern="https?://.+"
                title="Link must start with http:// or https://"
                value={form.url ?? ""}
                onChange={(event) => change("url", event.target.value)}
                placeholder="https://…"
              />
            </label>
          </details>
          <div className="material-upload-field">
            {(savingMaterial || uploadPhase) && !initial && (
              <div
                className={`library-upload-status ${uploadPhase === "blocked" || uploadPhase === "error" ? "is-error" : uploadPhase === "complete" ? "is-complete" : ""}`}
                role="status"
                aria-live="polite"
              >
                <strong>
                  {uploadPhase === "reading"
                    ? "Reading book"
                    : uploadPhase === "checking"
                      ? "Checking for similar material"
                      : uploadPhase === "uploading"
                        ? "Uploading file"
                        : uploadPhase === "saving"
                          ? "Saving Library record"
                          : uploadPhase === "indexing"
                            ? "Indexing readable text"
                            : uploadPhase === "blocked"
                              ? "Upload blocked"
                              : uploadPhase === "error"
                                ? "Upload needs attention"
                                : uploadPhase === "complete"
                                  ? "Saved"
                                  : "Preparing upload"}
                </strong>
                <div className="library-upload-steps" aria-hidden="true">
                  {["reading", "checking", "uploading", "indexing"].map(
                    (step) => (
                      <span
                        key={step}
                        className={
                          uploadPhase === step
                            ? "active"
                            : [
                                  "checking",
                                  "uploading",
                                  "saving",
                                  "indexing",
                                  "complete",
                                ].includes(uploadPhase ?? "") &&
                                [
                                  "reading",
                                  "checking",
                                  "uploading",
                                  "indexing",
                                ].indexOf(step) <
                                  [
                                    "checking",
                                    "uploading",
                                    "saving",
                                    "indexing",
                                    "complete",
                                  ].indexOf(uploadPhase ?? "")
                              ? "done"
                              : ""
                        }
                      />
                    ),
                  )}
                </div>
                <span>
                  {uploadPhase === "blocked"
                    ? "A similar Library item already exists. Review the message above and use the existing entry instead."
                    : uploadPhase === "indexing"
                      ? "The file is saved. Law Hub is adding its readable text to the AI knowledge base…"
                      : uploadPhase === "complete"
                        ? "Your book is now available in the Library."
                        : file &&
                            file.size > 6 * 1024 * 1024 &&
                            uploadPhase === "uploading"
                          ? "Uploading in resumable chunks; keep this window open."
                          : "Please keep this window open while Law Hub finishes this step."}
                </span>
              </div>
            )}
          </div>
          <button
            className="primary-button am-submit"
            type="submit"
            disabled={savingMaterial || extracting}
          >
            {savingMaterial ? (
              "Saving and indexing…"
            ) : initial ? (
              "Save changes"
            ) : (
              <>
                <Plus size={17} /> Add to Library
              </>
            )}
          </button>
          {!initial && (
            <p className="am-tip">
              Upload a file and I’ll extract the details automatically.
            </p>
          )}
        </form>
      </FormShell>
      {extracting && (
        <div
          className="library-ai-extract-overlay"
          role="dialog"
          aria-modal="true"
          aria-live="polite"
        >
          <div className="library-ai-extract-card">
            <span className="library-ai-extract-spinner" aria-hidden="true" />
            <p className="library-ai-extract-eyebrow">AI DETAIL EXTRACTION</p>
            <h2>Reading your material…</h2>
            <p>
              {extractNote ||
                "Law Hub is reading the file and identifying its title, author, unit, and topics."}
            </p>
            <small>
              Please keep this window open. You can review every extracted
              detail before saving.
            </small>
          </div>
        </div>
      )}
    </>
  );
}
function AssignmentForm({
  units,
  owner,
  onClose,
  onCreated,
}: {
  units: Unit[];
  owner: string;
  onClose: () => void;
  onCreated: (assignment: Omit<Assignment, "id">) => Promise<void>;
}) {
  const [form, setForm] = useState<Omit<Assignment, "id">>({
    title: "",
    unit: units[0]?.name ?? "",
    due: "",
    status: "Not Started",
    owner,
    reviewer: "",
    brief: "",
    target_years: [],
  });
  const change = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  return (
    <FormShell title="New assignment" onClose={onClose}>
      <form
        className="data-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onCreated(form);
        }}
      >
        <label>
          Title
          <input
            required
            value={form.title}
            onChange={(event) => change("title", event.target.value)}
          />
        </label>
        <label>
          Unit
          <select
            value={form.unit}
            onChange={(event) => change("unit", event.target.value)}
          >
            {units.map((unit) => (
              <option key={unit.id}>{unit.name}</option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input
            required
            value={form.due}
            onChange={(event) => change("due", event.target.value)}
            placeholder="10 Oct 2026"
          />
        </label>
        <label>
          Reviewer
          <input
            required
            value={form.reviewer}
            onChange={(event) => change("reviewer", event.target.value)}
          />
        </label>
        <fieldset className="assignment-cohort-field">
          <legend>Visible to which study levels?</legend>
          <p className="field-hint">
            Leave all boxes unchecked to share with every signed-in learner.
          </p>
          <div className="cohort-options">
            {learnerLevels
              .filter((item) => item.id !== "prefer-not-to-say")
              .map((item) => (
                <label key={item.id}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.target_years?.includes(item.id))}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        target_years: event.target.checked
                          ? [...(current.target_years ?? []), item.id]
                          : (current.target_years ?? []).filter(
                              (level) => level !== item.id,
                            ),
                      }))
                    }
                  />
                  {item.label}
                </label>
              ))}
          </div>
        </fieldset>
        <label>
          Brief
          <textarea
            required
            value={form.brief}
            onChange={(event) => change("brief", event.target.value)}
          />
        </label>
        <button className="primary-button" type="submit">
          Create assignment
        </button>
      </form>
    </FormShell>
  );
}
function UsernamePrompt({
  onSave,
  onLater,
}: {
  onSave: (username: string) => Promise<void>;
  onLater: () => void;
}) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = value.trim().toLowerCase();
    if (!/^[a-z0-9._]+$/.test(normalized)) {
      setError(
        "Use letters, numbers, periods, or underscores. Numbers are optional.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave(normalized);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "That username could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className="username-required-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="username-required-title"
    >
      <form className="card card-pad username-required-card" onSubmit={submit}>
        <button
          className="username-prompt-close"
          type="button"
          onClick={onLater}
          aria-label="Close username setup"
        >
          <X size={18} />
        </button>
        <div className="section-label">Optional setup</div>
        <h2 id="username-required-title">Choose your username.</h2>
        <p className="field-hint">
          You can set this now or later in Messages. It is separate from your
          private email. Numbers are optional, and there is no character-count
          limit.
        </p>
        <label className="data-form">
          Username
          <input
            required
            value={value}
            onChange={(event) =>
              setValue(event.target.value.replace(/\s/g, ""))
            }
            placeholder="e.g. emmakori"
            autoComplete="username"
          />
        </label>
        {error && (
          <div className="connection-error" role="alert">
            {error}
          </div>
        )}
        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save username"}
        </button>
        <button
          className="username-prompt-later"
          type="button"
          onClick={onLater}
        >
          Later
        </button>
      </form>
    </div>
  );
}

function ProfileSettings({
  profile,
  onSave,
  onUpload,
  setNotice,
}: {
  profile: UserProfile;
  onSave: (changes: Partial<UserProfile>) => Promise<void>;
  onUpload: (kind: "avatar" | "wallpaper", file: File) => Promise<void>;
  setNotice: (notice: string) => void;
}) {
  const [name, setName] = useState(profile.displayName);
  const [university, setUniversity] = useState(profile.university);
  const [role, setRole] = useState(profile.role);
  const [learnerLevel, setLearnerLevel] = useState(profile.learnerLevel);
  const [learningPreference, setLearningPreference] = useState(
    profile.learningPreference,
  );
  const [busy, setBusy] = useState("");
  useEffect(() => {
    setName(profile.displayName);
    setUniversity(profile.university);
    setRole(profile.role);
    setLearnerLevel(profile.learnerLevel);
    setLearningPreference(profile.learningPreference);
  }, [
    profile.displayName,
    profile.university,
    profile.role,
    profile.learnerLevel,
    profile.learningPreference,
  ]);
  const completion =
    ([name.trim(), role.trim(), profile.avatarUrl].filter(Boolean).length / 3) *
    100;
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy("profile");
    try {
      await onSave({
        displayName: name.trim(),
        university,
        role: role.trim(),
        learnerLevel,
        learningPreference,
      });
      setNotice("Profile saved.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not save profile.",
      );
    } finally {
      setBusy("");
    }
  };
  const upload = async (kind: "avatar" | "wallpaper", file?: File) => {
    if (!file) return;
    setBusy(kind);
    try {
      await onUpload(kind, file);
      setNotice(
        kind === "avatar"
          ? "Profile picture updated."
          : "Workspace wallpaper updated.",
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not upload image.",
      );
    } finally {
      setBusy("");
    }
  };
  const chooseTheme = async (themeId: ThemeId) => {
    setBusy("theme");
    try {
      await onSave({ appearanceTheme: themeId });
      setNotice(
        `Theme set to ${THEME_PRESETS.find((item) => item.id === themeId)?.label ?? "your choice"}.`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not save the theme.",
      );
    } finally {
      setBusy("");
    }
  };
  const clearWallpaper = async () => {
    setBusy("wallpaper");
    try {
      await onSave({ wallpaperUrl: "" });
      setNotice(
        "Custom wallpaper removed. Your selected theme background is now in use.",
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not remove the custom wallpaper.",
      );
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="card card-pad profile-settings">
      <div className="card-header">
        <span className="section-label">Your profile</span>
        <span className="quiet">{Math.round(completion)}% complete</span>
      </div>
      <div className="profile-settings-grid">
        <div>
          <div className="profile-preview">
            <Avatar
              initials={profileInitials(name)}
              tone="#C96E52"
              image={profile.avatarUrl}
            />
            <div>
              <strong>{name || "Your name"}</strong>
              <span>{role || "Add your role"}</span>
            </div>
          </div>
          <div className="progress profile-progress">
            <span style={{ width: `${completion}%` }} />
          </div>
          <p className="field-hint">
            Add your name, role, and a picture to reach 100%.
          </p>
        </div>
        <form className="data-form" onSubmit={save}>
          <label>
            Display name
            <input
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Amina M."
            />
          </label>
          <label>
            Study level
            <select
              value={learnerLevel}
              onChange={(event) => {
                const value = event.target.value as LearnerLevel;
                setLearnerLevel(value);
                setRole(
                  learnerLevels.find((item) => item.id === value)?.label ??
                    role,
                );
              }}
            >
              <option value="">Choose a study level</option>
              {learnerLevels.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <span className="field-hint">
              Save your profile to apply this level to the dashboard, learning
              tools and year-filtered Library.
            </span>
          </label>
          <label>
            University
            <select
              value={university}
              onChange={(event) => setUniversity(event.target.value)}
            >
              <option value="">Choose your university</option>
              {KENYAN_UNIVERSITIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <span className="field-hint">
              This controls which school-only Library materials you can see.
            </span>
          </label>
          <label>
            How should study help be tailored?
            <select
              value={learningPreference}
              onChange={(event) =>
                setLearningPreference(event.target.value as LearningPreference)
              }
            >
              <option value="">Choose a support style</option>
              {learningPreferences.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Role or other detail (optional)
            <input
              value={role}
              onChange={(event) => setRole(event.target.value)}
              placeholder="e.g. research focus"
            />
          </label>
          <button
            className="primary-button"
            type="submit"
            disabled={busy === "profile"}
          >
            {busy === "profile" ? "Saving…" : "Save profile"}
          </button>
        </form>
      </div>
      <div className="profile-upload-row">
        <label className="upload-tile">
          Profile picture
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => void upload("avatar", event.target.files?.[0])}
          />
          <span>{busy === "avatar" ? "Uploading…" : "Choose image"}</span>
        </label>
        <label className="upload-tile">
          Workspace wallpaper
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) =>
              void upload("wallpaper", event.target.files?.[0])
            }
          />
          <span>
            {busy === "wallpaper"
              ? "Uploading…"
              : profile.wallpaperUrl
                ? "Change image"
                : "Choose image"}
          </span>
        </label>
        {profile.wallpaperUrl && (
          <button
            className="secondary-button wallpaper-clear"
            type="button"
            disabled={busy === "wallpaper"}
            onClick={() => void clearWallpaper()}
          >
            Use theme background
          </button>
        )}
      </div>
      <p className="field-hint profile-wallpaper-note">
        Your profile picture is only used as your avatar. It is never used as a
        wallpaper; choose a separate image above or pick a built-in theme below.
      </p>
      <section
        className="appearance-settings"
        aria-labelledby="appearance-settings-title"
      >
        <div className="appearance-settings-heading">
          <div>
            <span className="section-label">Workspace appearance</span>
            <h3 id="appearance-settings-title">Choose your study atmosphere</h3>
            <p className="field-hint">
              Each theme changes the app palette and, where shown, its
              wallpaper. Your choice is saved to your profile.
            </p>
          </div>
          {busy === "theme" && <span className="quiet">Saving theme…</span>}
        </div>
        <div
          className="theme-gallery"
          role="group"
          aria-label="Workspace themes"
        >
          {THEME_PRESETS.map((preset) => (
            <button
              className={`theme-card${profile.appearanceTheme === preset.id ? " selected" : ""}`}
              type="button"
              key={preset.id}
              aria-pressed={profile.appearanceTheme === preset.id}
              disabled={busy === "theme"}
              onClick={() => void chooseTheme(preset.id)}
            >
              <span
                className="theme-card-preview"
                aria-hidden="true"
                style={{
                  backgroundImage: preset.wallpaper
                    ? `linear-gradient(180deg, rgba(0,0,0,.08), rgba(0,0,0,.28)), url("${preset.wallpaper}")`
                    : "linear-gradient(135deg, #f5f1e8, #dce7d9)",
                }}
              >
                {profile.appearanceTheme === preset.id && (
                  <span className="theme-card-selected">
                    <Check size={13} /> Selected
                  </span>
                )}
              </span>
              <span className="theme-card-copy">
                <strong>{preset.label}</strong>
                <span>{preset.description}</span>
              </span>
            </button>
          ))}
        </div>
        {profile.wallpaperUrl && (
          <p className="field-hint appearance-wallpaper-hint">
            A custom wallpaper is currently active and overrides the theme
            photo. Choose “Use theme background” above to return to the selected
            preset wallpaper.
          </p>
        )}
      </section>
    </div>
  );
}

function SettingsPage({
  setNotice,
  design,
  onDesignChange,
}: {
  setNotice: (n: string) => void;
  design: PlatformDesign;
  onDesignChange: (design: PlatformDesign) => void;
}) {
  const connected = isSupabaseConfigured;
  return (
    <>
      <PageHeading
        eyebrow="The foundation underneath"
        title="Settings."
        subtitle={
          connected
            ? "Supabase is active. The workspace is reading from your project."
            : "Add your Supabase environment values to switch from demo data to your project."
        }
        stamp={false}
      />
      <div className="card card-pad" style={{ marginBottom: 18 }}>
        <CardHeader
          label="Authenticated home design"
          action="Administrator only"
        />
        <p className="field-hint">
          Signed-in members and newly registered users use the Old design by
          default. The public landing page always keeps its New design.
        </p>
        <div
          className="platform-design-toggle"
          role="group"
          aria-label="Authenticated home design"
        >
          <button
            type="button"
            className={design === "old" ? "is-active" : ""}
            aria-pressed={design === "old"}
            onClick={() => onDesignChange("old")}
          >
            Old home
          </button>
          <button
            type="button"
            className={design === "new" ? "is-active" : ""}
            aria-pressed={design === "new"}
            onClick={() => onDesignChange("new")}
          >
            New home
          </button>
        </div>
      </div>
      <div className="grid grid-two">
        <div className="card card-pad">
          <CardHeader
            label="Supabase connection"
            action={connected ? "Connected" : "Not configured"}
          />
          <div className="callout">
            <p>
              <strong>
                {connected
                  ? "Source of truth: Supabase."
                  : "Configuration required."}
              </strong>{" "}
              {connected
                ? "Live tables and policies are connected."
                : "Copy .env.example to .env.local, add the two browser-safe values, and restart the dev server."}
            </p>
          </div>
          <div style={{ marginTop: 20 }}>
            <div className="section-label">Environment keys</div>
            <div className="row-list">
              <div className="row">
                <div className="type-mark">URL</div>
                <div className="row-main">
                  <div className="row-title">VITE_SUPABASE_URL</div>
                  <div className="row-meta">Your project URL</div>
                </div>
                <span className={`chip ${connected ? "green" : ""}`}>
                  {connected ? "loaded" : "pending"}
                </span>
              </div>
              <div className="row">
                <div className="type-mark">KEY</div>
                <div className="row-main">
                  <div className="row-title">VITE_SUPABASE_ANON_KEY</div>
                  <div className="row-meta">Browser-safe anonymous key</div>
                </div>
                <span className={`chip ${connected ? "green" : ""}`}>
                  {connected ? "loaded" : "pending"}
                </span>
              </div>
            </div>
          </div>
          <button
            className="primary-button"
            style={{ marginTop: 18 }}
            onClick={() =>
              setNotice(
                connected
                  ? "Supabase environment loaded. Restart Vite after editing .env.local."
                  : "Add both Supabase variables and restart Vite.",
              )
            }
          >
            Check configuration
          </button>
        </div>
        <div className="card card-pad">
          <CardHeader label="Live features" />
          <div className="row-list">
            {[
              "Supabase data reads",
              "Library material creation",
              "Assignment creation and status updates",
              "WebRTC discussion rooms",
              "Realtime room chat and presence",
            ].map((item) => (
              <div className="row" key={item}>
                <Check size={15} color="var(--forest)" />
                <span className="row-title">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export default App;
