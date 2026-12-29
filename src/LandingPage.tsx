import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Menu,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CircleHelp,
  Download,
  FileText,
  Film,
  GraduationCap,
  Headphones,
  Library,
  LockKeyhole,
  Moon,
  RotateCcw,
  Search,
  Scale,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import InstallButton from "./InstallButton";
import { useTheme } from "./theme";
import FeaturedClubActivities from "./FeaturedClubActivities";
import { repository } from "./data/repository";
import type { LawReel, Material } from "./data/types";
import "./landing.css";

const ANDROID_APK_URL = "/lawhub-android.apk";

type LandingPageProps = {
  configured: boolean;
  onSignIn: () => void;
  onSignUp: () => void;
  signedInPreview?: boolean;
  onEnterWorkspace?: () => void;
};

type LandingDesign = "new" | "old";

type DesignToggleProps = {
  design: LandingDesign;
  onDesignChange: (design: LandingDesign) => void;
};

function DesignToggle({ design, onDesignChange }: DesignToggleProps) {
  return (
    <div className="lawhub-design-toggle" role="group" aria-label="Landing page design">
      <span className="lawhub-design-toggle-label">View</span>
      {(["new", "old"] as const).map((option) => (
        <button
          key={option}
          type="button"
          className={design === option ? "is-active" : ""}
          aria-pressed={design === option}
          onClick={() => onDesignChange(option)}
        >
          {option === "new" ? "New design" : "Old design"}
        </button>
      ))}
    </div>
  );
}

type LandingMobileMenuProps = {
  design: LandingDesign;
  open: boolean;
  onClose: () => void;
  onDesignChange: (design: LandingDesign) => void;
  onSignIn: () => void;
  onSignUp: () => void;
  signedInPreview?: boolean;
  onEnterWorkspace?: () => void;
  theme?: string;
  onToggleTheme?: () => void;
};

function useCloseMobileMenuOnEscape(open: boolean, setOpen: (open: boolean) => void) {
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, setOpen]);
}

function LandingMobileMenu({
  design,
  open,
  onClose,
  onDesignChange,
  onSignIn,
  onSignUp,
  signedInPreview = false,
  onEnterWorkspace,
  theme,
  onToggleTheme,
}: LandingMobileMenuProps) {
  const panelId = design === "new" ? "lawhub-new-mobile-menu" : "lawhub-old-mobile-menu";
  const run = (action: () => void) => {
    onClose();
    action();
  };
  const changeDesign = (next: LandingDesign) => run(() => onDesignChange(next));

  return (
    <div id={panelId} className={`landing-mobile-menu landing-mobile-menu--${design}`} hidden={!open}>
      <nav className="landing-mobile-menu-links" aria-label="Mobile navigation">
        {design === "new" ? (
          <>
            <a href="#lawhub-features" onClick={onClose}>Explore features</a>
            <a href="/library" onClick={onClose}>Library</a>
            <a href="/cases" onClick={onClose}>Case law</a>
            <a href="/features" onClick={onClose}>Community features</a>
          </>
        ) : (
          <>
            <a href="#the-method" onClick={onClose}>The method</a>
            <a href="#inside" onClick={onClose}>Inside the hub</a>
            <a href="/clubs" onClick={onClose}>Law clubs</a>
            <a href="/features" onClick={onClose}>All features</a>
            <a href="/cases" onClick={onClose}>Case law</a>
          </>
        )}
      </nav>
      {onToggleTheme && (
        <button
          type="button"
          className="landing-mobile-theme-toggle"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          onClick={() => run(onToggleTheme)}
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          <span>{theme === "dark" ? "Light appearance" : "Dark appearance"}</span>
        </button>
      )}
      <div className="landing-mobile-menu-tools">
        <span>Landing page</span>
        <DesignToggle design={design} onDesignChange={changeDesign} />
      </div>
      <div className="landing-mobile-menu-actions">
        {signedInPreview ? (
          <button
            type="button"
            className="landing-mobile-action landing-mobile-action--primary"
            onClick={() => run(onEnterWorkspace ?? onSignIn)}
          >
            Open workspace <ArrowRight size={15} />
          </button>
        ) : (
          <>
            <button type="button" className="landing-mobile-action" onClick={() => run(onSignIn)}>Sign in</button>
            <button type="button" className="landing-mobile-action landing-mobile-action--primary" onClick={() => run(onSignUp)}>
              Create account <ArrowRight size={15} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

type HelpButtonProps = {
  onNavigate?: (page: string) => void;
  onSignUp?: () => void;
  floating?: boolean;
};

const chapters = [
  {
    number: "01",
    label: "Read with purpose",
    title: "A book becomes a path.",
    copy: "Build a source-grounded syllabus from your books and notes. Work through one clear lesson at a time, with the original material kept in view.",
    icon: BookOpen,
    tag: "Guided study",
  },
  {
    number: "02",
    label: "Practise what matters",
    title: "Recall it. Apply it. Own it.",
    copy: "Short quizzes, written checkpoints and exam-style questions turn passive reading into active legal reasoning, with space to repeat the hard parts.",
    icon: CheckCircle2,
    tag: "Quizzes and exams",
  },
  {
    number: "03",
    label: "Learn in your own voice",
    title: "Study that moves with you.",
    copy: "Ask the study assistant, shape a two-speaker podcast, listen to lessons, and return to your saved progress when you are ready.",
    icon: Headphones,
    tag: "Audio and AI tools",
  },
];

function Brand({ className = "" }: { className?: string }) {
  return (
    <a className={`landing-brand ${className}`.trim()} href="/" aria-label="Law Student Community Hub home">
      <img className="landing-brand-mark" src="/brand/llb13-law-hub-logo.png" alt="" />
      <span className="landing-brand-copy">
        <strong>LAW STUDENT</strong>
        <small>COMMUNITY HUB</small>
      </span>
    </a>
  );
}

export function HelpButton({
  onNavigate,
  onSignUp,
  floating = false,
}: HelpButtonProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const getFocusable = () => Array.from(
      dialog?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    );
    (getFocusable()[0] ?? dialog)?.focus();
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = getFocusable();
      if (!items.length) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const currentIndex = items.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey && currentIndex <= 0) {
        event.preventDefault();
        items[items.length - 1].focus();
      } else if (!event.shiftKey && (currentIndex < 0 || currentIndex === items.length - 1)) {
        event.preventDefault();
        items[0].focus();
      }
    };
    window.addEventListener("keydown", handleDialogKeys);
    return () => {
      window.removeEventListener("keydown", handleDialogKeys);
      triggerRef.current?.focus();
    };
  }, [open]);

  const navigate = (page: string) => {
    setOpen(false);
    onNavigate?.(page);
  };

  return (
    <div className={`g13-help ${floating ? "g13-help-floating" : ""}`}>
      <button
        type="button"
        className="g13-help-trigger"
        ref={triggerRef}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <CircleHelp size={16} /> <span>Help</span>
      </button>
      {open && (
        <div className="g13-help-scrim" onMouseDown={() => setOpen(false)}>
          <section
            className="g13-help-dialog"
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="g13-help-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="g13-help-head">
              <div>
                <span className="g13-help-kicker">LAW HUB · QUICK GUIDE</span>
                <h2 id="g13-help-title">Find your way around.</h2>
              </div>
              <button
                type="button"
                className="g13-help-close"
                aria-label="Close help"
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <p className="g13-help-intro">
              One private place for your law-school materials, study practice and
              class workspace.
            </p>
            <div className="g13-help-links">
          <button type="button" onClick={() => navigate("guide")}>
                <GraduationCap size={17} />
                <span><strong>Guided study</strong><small>Turn source books into lessons, quizzes and checkpoints.</small></span>
                <ArrowRight size={15} />
              </button>
              <button type="button" onClick={() => navigate("library")}>
                <Library size={17} />
                <span><strong>Library</strong><small>Find shared materials, readings and saved documents.</small></span>
                <ArrowRight size={15} />
              </button>
              <button type="button" onClick={() => navigate("assistant")}>
                <Headphones size={17} />
                <span><strong>Study assistant</strong><small>Ask questions or create a podcast from selected sources.</small></span>
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="g13-help-note">
              <strong>Can’t sign up?</strong>
              <span>Accounts are limited to approved student accounts. Ask a class administrator to add your address.</span>
            </div>
            <div className="g13-help-install">
              <div><strong>Install on your phone</strong><small>Use your browser menu to choose “Install app” or “Add to Home Screen”. On iPhone, open the site in Safari and use Share → Add to Home Screen.</small></div>
              <InstallButton className="g13-help-install-button" label="Install app" />
            </div>
            {onSignUp && (
              <button
                type="button"
                className="g13-help-cta"
                onClick={() => { setOpen(false); onSignUp(); }}
              >
                Create an account <ArrowRight size={15} />
              </button>
            )}
            <p className="g13-help-foot">
              AI study tools support learning; verify legal authorities in the
              original source.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

function OldLandingPage({
  configured,
  onSignIn,
  onSignUp,
  signedInPreview = false,
  onEnterWorkspace,
  design,
  onDesignChange,
}: LandingPageProps & DesignToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useCloseMobileMenuOnEscape(mobileMenuOpen, setMobileMenuOpen);
  const [activeChapter, setActiveChapter] = useState(0);
  const [bookOpen, setBookOpen] = useState(false);
  const [gavelImpact, setGavelImpact] = useState(false);
  const judgeSceneRef = useRef<HTMLElement>(null);
  const judgeVideoRef = useRef<HTMLVideoElement>(null);
  const wasJudgeSceneVisible = useRef(false);
  const current = chapters[activeChapter];
  const ActiveIcon = current.icon;
  const openWorkspace = onEnterWorkspace ?? onSignIn;

  useEffect(() => {
    const section = judgeSceneRef.current;
    const video = judgeVideoRef.current;
    if (!section || !video) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let hasLanded = false;
    const observer = new IntersectionObserver(([entry]) => {
      const inView = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.35);
      if (inView && !wasJudgeSceneVisible.current) {
        wasJudgeSceneVisible.current = true;
        if (!reduceMotion) {
          video.currentTime = 0;
          hasLanded = false;
          setGavelImpact(false);
          void video.play().catch(() => {});
        }
      } else if (!inView && wasJudgeSceneVisible.current) {
        wasJudgeSceneVisible.current = false;
        video.pause();
      }
    }, { threshold: [0, 0.35] });
    const updateImpact = () => {
      const landed = video.currentTime >= 3.8;
      if (landed !== hasLanded) {
        hasLanded = landed;
        setGavelImpact(landed);
      }
    };
    video.addEventListener("timeupdate", updateImpact);
    observer.observe(section);
    return () => {
      observer.disconnect();
      wasJudgeSceneVisible.current = false;
      video.removeEventListener("timeupdate", updateImpact);
      video.pause();
    };
  }, []);

  const replayJudgeScene = () => {
    const video = judgeVideoRef.current;
    if (!video) return;
    video.currentTime = 0;
    setGavelImpact(false);
    void video.play().catch(() => {});
  };

  const exploreSection = (page: string) => {
    const target = page === "guide" ? "inside" : page === "library" || page === "assistant" ? "features" : "the-method";
    document.getElementById(target)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className={`g13-landing${signedInPreview ? " g13-landing-preview" : ""}`}>
      <header className="g13-site-header">
        <Brand />
        <nav className="g13-site-nav" aria-label="Main navigation">
          <a href="#the-method">The method</a>
          <a href="#inside">Inside the hub</a>
          <a href="/clubs">Law clubs</a>
          <a href="/features">All features</a>
          <a href="/cases">Case law</a>
          <button className="g13-theme-button" type="button" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>{theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}</button>
          <HelpButton onSignUp={signedInPreview ? undefined : onSignUp} onNavigate={exploreSection} />
        </nav>
        <div className="g13-header-actions">
          <DesignToggle design={design} onDesignChange={onDesignChange} />
          {signedInPreview ? (
            <button className="g13-signup-button" type="button" onClick={openWorkspace}>Open workspace <ArrowRight size={15} /></button>
          ) : (
            <>
              <button className="g13-login-button" type="button" onClick={onSignIn}>Sign in</button>
              <button className="g13-signup-button" type="button" onClick={onSignUp}>Create account <ArrowRight size={15} /></button>
            </>
          )}
        </div>
        <button
          type="button"
          className="landing-mobile-menu-toggle landing-mobile-menu-toggle--old"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="lawhub-old-mobile-menu"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
          <span>{mobileMenuOpen ? "Close" : "Menu"}</span>
        </button>
        <LandingMobileMenu
          design={design}
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          onDesignChange={onDesignChange}
          onSignIn={onSignIn}
          onSignUp={onSignUp}
          signedInPreview={signedInPreview}
          onEnterWorkspace={onEnterWorkspace}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </header>

      <main>
        <section className="g13-hero">
          <div className="g13-hero-image" aria-hidden="true" />
          <div className="g13-hero-vignette" aria-hidden="true" />
          <div className="g13-hero-copy">
            <div className="g13-hero-eyebrow"><span /> A STUDY COMMUNITY FOR KENYAN LAW STUDENTS</div>
            <h1>Study the law.<br /><strong>Find your argument.</strong></h1>
            <p className="g13-hero-lede">
              Keep casebooks, lecture notes, lessons and exam practice together,
              so more of your study time goes into understanding the law.
            </p>
            <div className="g13-hero-actions">
              {signedInPreview ? (
                <button className="g13-hero-primary" type="button" onClick={openWorkspace}>
                  Enter the study hub <ArrowRight size={17} />
                </button>
              ) : (
                <>
                  <button className="g13-hero-primary" type="button" onClick={onSignUp}>
                    Create your account <ArrowRight size={17} />
                  </button>
                  <button className="g13-hero-secondary" type="button" onClick={onSignIn}>
                    Sign in <span aria-hidden="true">↗</span>
                  </button>
                </>
              )}
            </div>
            <div className="g13-hero-public-links">
              <a className="g13-hero-guide-link" href="/features">See all platform features <ArrowRight size={14} /></a>
              <a className="g13-hero-guide-link" href="/cases">Search Kenyan case law <ArrowRight size={14} /></a>
              <a className="g13-hero-guide-link" href="/clubs">Law clubs <ArrowRight size={14} /></a>
            </div>
            <p className="g13-access-note" role={signedInPreview ? "status" : undefined} aria-live={signedInPreview ? "polite" : undefined}>
              {signedInPreview ? <><span className="g13-opening-dot" /> Opening your workspace…</> : <><LockKeyhole size={13} /> For approved student accounts.</>}
            </p>
          </div>
          <div className="g13-hero-index"><span>FIELD NOTES</span><strong>LS</strong><small>LEARN · REASON · REPEAT</small></div>
          <a className="g13-scroll-cue" href="#the-method"><span>Scroll to explore</span><ArrowDown size={14} /></a>
          <div className="g13-hero-caption">A QUIETER WAY TO THINK CLEARLY</div>
        </section>

        <section className="g13-manifesto" id="the-method">
          <div className="g13-manifesto-stamp">THE LAW STUDENT METHOD<br />READ · RECALL · REASON</div>
          <p className="g13-manifesto-copy">
            The work is demanding.<br />Your study space should <strong>make it clearer.</strong>
          </p>
          <p className="g13-manifesto-side">
            A focused home for the reading, questions and small daily steps that
            make legal thinking yours.
          </p>
        </section>

        <section className="g13-judge-scene" ref={judgeSceneRef} aria-labelledby="g13-judge-title">
          <div className="g13-judge-copy">
            <div className="g13-scene-index"><span>IN THE COURTROOM</span><span>01 / 03</span></div>
            <span className="g13-kicker">THE MOMENT A REASON BECOMES A RULING</span>
            <h2 id="g13-judge-title">Every argument<br /><strong>must land.</strong></h2>
            <p>Read closely. Test the rule against the facts. Then make the case for what should happen next.</p>
            <p className="g13-judge-instruction">Scroll into the scene. The gavel falls; the question becomes yours.</p>
            <button type="button" className="g13-judge-replay" onClick={replayJudgeScene}>
              <RotateCcw size={15} /> Replay the moment
            </button>
          </div>
          <figure className="g13-judge-frame" data-impact={gavelImpact ? "true" : "false"}>
            <video
              ref={judgeVideoRef}
              className="g13-judge-video"
              src="/landing-judge-gavel.mp4"
              poster="/landing-judge-gavel-poster.webp"
              muted
              playsInline
              preload="metadata"
              aria-label="Muted footage of a judge bringing a wooden gavel down onto its block"
            />
            <span className="g13-impact-ring" aria-hidden="true" />
            <figcaption><span>THE DECISION IS IN THE DETAILS</span><span>Video: Katrin Bolovtsova / Pexels</span></figcaption>
          </figure>
          <span className="g13-judge-side-note" aria-hidden="true">READ · REASON · RESPOND</span>
        </section>

        <section className="g13-experience" id="inside">
          <div className="g13-section-heading">
            <div><span className="g13-kicker">A WORKING STUDY SYSTEM</span><h2>Make each session count.</h2></div>
            <span className="g13-section-index">01 / 03</span>
          </div>
          <div className="g13-experience-grid">
            <div className="g13-chapter-list" role="tablist" aria-label="Explore the learning method">
              {chapters.map((chapter, index) => (
                <button
                  key={chapter.number}
                  type="button"
                  role="tab"
                  aria-selected={activeChapter === index}
                  className={activeChapter === index ? "active" : ""}
                  onClick={() => setActiveChapter(index)}
                >
                  <span>{chapter.number}</span><strong>{chapter.label}</strong><ArrowRight size={15} />
                </button>
              ))}
            </div>
            <article className="g13-chapter-detail" role="tabpanel" aria-live="polite" key={activeChapter}>
              <div className="g13-chapter-icon"><ActiveIcon size={20} /></div>
              <span className="g13-kicker">{current.tag.toUpperCase()}</span>
              <h3>{current.title}</h3>
              <p>{current.copy}</p>
              <button type="button" className="g13-text-link" onClick={signedInPreview ? openWorkspace : onSignUp}>{signedInPreview ? "Open the hub" : "Explore the hub"} <ArrowRight size={14} /></button>
              <span className="g13-detail-index">{current.number} / 03</span>
            </article>
          </div>
        </section>

        <FeaturedClubActivities />

        <section className="g13-reading-room" aria-labelledby="g13-reading-title">
          <div className="g13-reading-copy">
            <span className="g13-kicker">A SOURCE IS WHERE THINKING STARTS</span>
            <h2 id="g13-reading-title">Open the book.<br /><strong>Find your way in.</strong></h2>
            <p>Tap the cover to open a sample casebook. In the hub, your own long readings become an ordered path of lessons, recall and exam practice.</p>
            <button
              type="button"
              className="g13-book-toggle"
              aria-expanded={bookOpen}
              onClick={() => setBookOpen((open) => !open)}
            >
              {bookOpen ? "Close the sample book" : "Open the sample book"}
              <ArrowRight size={15} />
            </button>
          </div>
          <button
            type="button"
            className={`g13-book-control${bookOpen ? " is-open" : ""}`}
            aria-label={bookOpen ? "Close the sample legal-method book" : "Open the sample legal-method book"}
            aria-expanded={bookOpen}
            onClick={() => setBookOpen((open) => !open)}
          >
            <span className="g13-book-object" aria-hidden="true">
              <span className="g13-book-pages">
                <span className="g13-book-page g13-book-page-left">
                  <small>FIELD NOTE 01</small>
                  <strong>Begin with<br />a question.</strong>
                  <span className="g13-book-lines" />
                  <span className="g13-book-lines short" />
                </span>
                <span className="g13-book-page g13-book-page-right">
                  <small>READING METHOD</small>
                  <strong>What is the point?</strong>
                  <span className="g13-book-lines" />
                  <span className="g13-book-lines" />
                  <span className="g13-book-lines short" />
                  <span className="g13-book-page-number">LS</span>
                </span>
              </span>
              <span className="g13-book-cover">
                <span className="g13-book-front">
                  <small>LAW STUDENT HUB · STUDY EDITION</small>
                  <strong>LEGAL<br />METHOD</strong>
                  <span className="g13-book-emblem">LS</span>
                  <span className="g13-book-front-foot">READ / REASON / RECALL</span>
                </span>
                <span className="g13-book-inside">
                  <small>THE READING ROOM</small>
                  <strong>Start with<br />the source.</strong>
                  <span className="g13-book-lines" />
                </span>
              </span>
              <span className="g13-book-spine" />
            </span>
            <span className="g13-book-control-label">{bookOpen ? "Click to close" : "Click to open"}</span>
          </button>
        </section>

        <section className="g13-tools" id="features" aria-label="What is inside the Law Student Community Hub">
          <div className="g13-tools-intro">
            <span className="g13-kicker">ONE HUB. MORE ROOM TO THINK.</span>
            <h2>Built around your<br /><strong>real study day.</strong></h2>
            <p>Move from the source to understanding, then test what you know, without losing your place.</p>
            <button type="button" className="g13-text-link" onClick={signedInPreview ? openWorkspace : onSignUp}>{signedInPreview ? "Open the hub" : "See what you can do"} <ArrowRight size={14} /></button>
          </div>
          <div className="g13-tool-card g13-tool-card-large">
            <span className="g13-tool-number">A / 01</span><GraduationCap size={22} />
            <h3>Guided study</h3><p>Turn long texts into ordered lessons, active-recall quizzes, and exam checkpoints.</p>
          </div>
          <div className="g13-tool-card">
            <span className="g13-tool-number">B / 02</span><Library size={20} />
            <h3>Library & notes</h3><p>Keep course materials and source-based work close to your studies.</p>
          </div>
          <div className="g13-tool-card g13-tool-audio">
            <span className="g13-tool-number">C / 03</span><Headphones size={20} />
            <h3>Audio learning</h3><p>Listen to fluent study narration and conversational learning episodes.</p>
          </div>
        </section>

        <section className="g13-install-band">
          <div><span className="g13-kicker">TAKE YOUR STUDY SPACE WITH YOU</span><h2>One tap away from your next session.</h2><p>Use the Law Student Community Hub in your browser, or add it to your home screen for an app-like shortcut.</p></div>
          <div className="g13-install-actions">
            <a className="g13-install-button" href={ANDROID_APK_URL} download><Download size={14} /> Download Android app</a>
            <InstallButton className="g13-install-button" label="Install Study Hub" />
          </div>
        </section>

        <section className="g13-final-cta">
          <div className="g13-final-mark">LS</div>
          <span className="g13-kicker">{signedInPreview ? "YOUR LAW HUB WORKSPACE" : "YOUR NEXT GOOD STUDY SESSION STARTS HERE"}</span>
          <h2>{signedInPreview ? <>Welcome back.<br /><strong>Pick up your work.</strong></> : <>Read closely.<br /><strong>Think boldly.</strong></>}</h2>
          <div className="g13-final-actions">
            <button type="button" className="g13-hero-primary" onClick={signedInPreview ? openWorkspace : onSignUp}>{signedInPreview ? "Open your workspace" : "Create your account"} <ArrowRight size={17} /></button>
            {!signedInPreview && <button type="button" className="g13-final-login" onClick={onSignIn}>Already have an account? Sign in</button>}
          </div>
          <a className="g13-final-guide-link" href="/features">See every feature and how to use it <ArrowRight size={14} /></a>
          {!signedInPreview && <p>Account creation is available to approved student accounts.</p>}
        </section>
      </main>

      <footer className="g13-footer"><Brand /><span>Private academic workspace · Law Hub</span><a href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to top ↑</a></footer>
      <HelpButton floating onSignUp={signedInPreview ? undefined : onSignUp} />
      {!configured && <div className="g13-config-note" role="status">The public overview is available. Sign-in will open as soon as the workspace configuration is complete.</div>}
    </div>
  );
}

type NewLandingProps = LandingPageProps & DesignToggleProps;

const newFeatures = [
  { icon: BookOpen, title: "View notes", copy: "Keep lecture notes close. Return to the ideas you need.", action: "Open feature", href: "/library" },
  { icon: Scale, title: "View cases", copy: "Read Kenyan judgments and build better authorities.", action: "Open feature", href: "/cases" },
  { icon: CalendarDays, title: "Court dates", copy: "Check scheduled causes without losing your week.", action: "Open feature", href: "/scheduled-cases" },
  { icon: GraduationCap, title: "Guided study", copy: "Turn source material into clear lessons and practice.", action: "Open feature", href: "/guide" },
  { icon: FileText, title: "Past papers", copy: "Find exam papers and practise with purpose.", action: "Open feature", href: "/library" },
  { icon: ClipboardCheck, title: "Exam review", copy: "Test your recall and see where to focus next.", action: "Open feature", href: "/exam-review" },
  { icon: Film, title: "Law Reels", copy: "Learn in short, memorable visual moments.", action: "Open feature", href: "/reels" },
  { icon: Users, title: "Law clubs", copy: "Meet peers and make study less solitary.", action: "Open feature", href: "/clubs" },
  { icon: Headphones, title: "Study assistant", copy: "Ask questions across your study materials.", action: "Open feature", href: "/assistant" },
  { icon: Library, title: "Find resources", copy: "Browse the complete LawHub feature directory.", action: "Open feature", href: "/features" },
];

function NewLandingPage({
  configured,
  onSignIn,
  onSignUp,
  signedInPreview = false,
  onEnterWorkspace,
  design,
  onDesignChange,
}: NewLandingProps) {
  const openWorkspace = onEnterWorkspace ?? onSignIn;
  const [reelMuted, setReelMuted] = useState(true);
  const [featuredReels, setFeaturedReels] = useState<LawReel[]>([]);
  const [activeReelIndex, setActiveReelIndex] = useState(0);
  const [reelImageFallback, setReelImageFallback] = useState<string | null>(null);
  const [reelLoading, setReelLoading] = useState(true);
  const [libraryBook, setLibraryBook] = useState<Material | null>(null);
  const [libraryBookLoading, setLibraryBookLoading] = useState(true);
  const [readerPage, setReaderPage] = useState(0);
  const [readerOpen, setReaderOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useCloseMobileMenuOnEscape(mobileMenuOpen, setMobileMenuOpen);
  const reelRef = useRef<HTMLVideoElement>(null);
  const featuredReel = featuredReels[activeReelIndex] ?? null;
  const readerPages = [
    ["A reading note", "Start with the question.", "Before the rule, name the problem the court is being asked to solve."],
    ["The source", "Stay close to the authority.", "A good argument can be traced back to the words that support it."],
    ["The rule", "Separate rule from instinct.", "Write the doctrine plainly, then ask what facts give it work to do."],
    ["The application", "Make the facts move.", "Compare, distinguish and explain why this fact changes the result."],
    ["The takeaway", "Leave with a clearer mind.", "Close the book knowing what you can recall, apply and revisit."],
  ] as const;
  useEffect(() => {
    const timer = window.setInterval(() => setReaderPage((page) => (page + 1) % readerPages.length), 4800);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let cancelled = false;
    const loadFeaturedReel = async () => {
      try {
        const reels = await repository.getLawReels();
        if (cancelled) return;
        const published = reels.filter((reel) => reel.is_published);
        const videoReels = published.filter(
          (reel) => reel.media_type === "video" && Boolean(reel.video_url),
        );
        const imageReel = published.find((reel) => Boolean(reel.image_url || reel.cover_url));
        setFeaturedReels(videoReels);
        setActiveReelIndex(0);
        setReelImageFallback(imageReel?.image_url ?? imageReel?.cover_url ?? null);
      } catch {
        if (!cancelled) {
          setFeaturedReels([]);
          setReelImageFallback(null);
        }
      } finally {
        if (!cancelled) setReelLoading(false);
      }
    };
    void loadFeaturedReel();
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    const loadLibraryBook = async () => {
      try {
        const materials = await repository.getMaterials();
        if (cancelled) return;
        const readable = materials.filter((material) => Boolean(material.title && (material.url || material.storage_path)));
        const tortLawBook = readable.find((material) => /\btort\b/i.test(`${material.title} ${material.type} ${material.topic} ${material.unit}`));
        const bookLikeMaterial = readable.find((material) => /book|textbook|casebook|reading/i.test(`${material.title} ${material.type} ${material.topic}`));
        setLibraryBook(tortLawBook ?? bookLikeMaterial ?? readable[0] ?? null);
      } catch {
        if (!cancelled) setLibraryBook(null);
      } finally {
        if (!cancelled) setLibraryBookLoading(false);
      }
    };
    void loadLibraryBook();
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    const video = reelRef.current;
    if (!video) return;
    video.muted = reelMuted;
    if (video.paused) void video.play().catch(() => {});
  }, [reelMuted, activeReelIndex, featuredReel?.video_url]);
  const playReel = () => {
    const video = reelRef.current;
    if (!video) return;
    video.muted = reelMuted;
    void video.play().catch(() => {});
  };
  const advanceReel = () => {
    if (!featuredReels.length) return;
    setActiveReelIndex((index) => (index + 1) % featuredReels.length);
  };
  const openLibraryBook = () => {
    if (!libraryBook) {
      activate("/library");
      return;
    }
    try {
      window.localStorage.setItem(`llb13-reader-style:${libraryBook.id}`, "notebook");
    } catch {
      // The reader will still open normally if local storage is unavailable.
    }
    activate(`/library/materials/${libraryBook.id}`);
  };
  const activate = (href: string) => {
    if (!signedInPreview && href !== "/features") {
      window.sessionStorage.setItem("group13-post-auth-path", href);
      onSignUp();
      return;
    }
    window.location.assign(href);
  };

  return (
    <div className={`lawhub-new-landing${signedInPreview ? " is-preview" : ""}`}>
      <header className="lawhub-new-header">
        <Brand className="lawhub-new-brand" />
        <nav aria-label="Main navigation">
          <a href="/library">Library</a>
          <a href="/cases">Case law</a>
          <a href="/features">Community features</a>
        </nav>
        <div className="lawhub-new-header-actions">
          <DesignToggle design={design} onDesignChange={onDesignChange} />
          {signedInPreview ? (
            <button type="button" className="lawhub-new-button dark" onClick={openWorkspace}>Open workspace <ArrowRight size={15} /></button>
          ) : (
            <>
              <button type="button" className="lawhub-new-text-button" onClick={onSignIn}>Sign in</button>
              <button type="button" className="lawhub-new-button dark" onClick={onSignUp}>Create account <ArrowRight size={15} /></button>
            </>
          )}
        </div>
        <button
          type="button"
          className="landing-mobile-menu-toggle landing-mobile-menu-toggle--new"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="lawhub-new-mobile-menu"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
          <span>{mobileMenuOpen ? "Close" : "Menu"}</span>
        </button>
        <LandingMobileMenu
          design={design}
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          onDesignChange={onDesignChange}
          onSignIn={onSignIn}
          onSignUp={onSignUp}
          signedInPreview={signedInPreview}
          onEnterWorkspace={onEnterWorkspace}
        />
      </header>

      <main>
        <section className="lawhub-new-hero">
          <div className="lawhub-new-hero-photo" aria-hidden="true" />
          <div className="lawhub-new-hero-copy">
            <span className="lawhub-new-eyebrow">LAW STUDENT COMMUNITY HUB</span>
            <h1>Everything you need to think like a lawyer.</h1>
            <p>Notes, cases, court dates and study tools in one focused place so you spend less time finding your work and more time understanding it.</p>
            <div className="lawhub-new-actions">
              <button type="button" className="lawhub-new-button light" onClick={signedInPreview ? openWorkspace : onSignUp}>{signedInPreview ? "Enter the study hub" : "Create your account"} <ArrowRight size={17} /></button>
              <a className="lawhub-new-button light" href={ANDROID_APK_URL} download><Download size={16} /> Download Android app</a>
              <a href="#lawhub-features" className="lawhub-new-outline-button">Explore features</a>
            </div>
            <p className="lawhub-new-access"><LockKeyhole size={14} /> For approved student accounts</p>
          </div>
        </section>

        <section className="lawhub-new-manifesto">
          <div><span className="lawhub-new-eyebrow">A CLEARER PLACE TO STUDY</span><h2>The work is demanding.<br /><strong>Your study space should make it clearer.</strong></h2><p>A focused home for the reading, questions and small daily steps that make legal thinking yours.</p></div>
          <div className="lawhub-new-reel-wrap"><button type="button" className="lawhub-new-reel" onClick={() => activate("/reels")} aria-label="Open Law Reels">{featuredReel?.video_url ? <video ref={reelRef} src={featuredReel.video_url} poster={featuredReel.cover_url ?? undefined} muted={reelMuted} autoPlay playsInline preload="auto" onCanPlay={playReel} onEnded={advanceReel} onError={advanceReel} aria-label={`Muted preview of ${featuredReel.title}`} /> : reelImageFallback ? <img src={reelImageFallback} alt="Published Law Reel preview" /> : <span className="lawhub-new-reel-fallback">{reelLoading ? "Loading Law Reel" : "Explore Law Reels"}</span>}{featuredReel?.video_url && <span className="lawhub-new-reel-mute" onClick={(event) => { event.stopPropagation(); setReelMuted((muted) => !muted); }} aria-label={reelMuted ? "Unmute Reel preview" : "Mute Reel preview"}>{reelMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}</span>}</button><button type="button" className="lawhub-new-reel-link" onClick={() => activate("/reels")}>Go to Reels <ArrowRight size={14} /></button></div>
        </section>

        <section className="lawhub-new-features" id="lawhub-features">
          <div className="lawhub-new-section-heading"><div><span className="lawhub-new-eyebrow">CLICK TO ACCESS FEATURES</span><h2>Find the right place to begin.</h2></div><p>Every card opens the real LawHub feature. Sign in once and keep moving.</p></div>
          <div className="lawhub-new-feature-grid">{newFeatures.map(({ icon: Icon, title, copy, action, href }) => <button type="button" className="lawhub-new-feature-card" key={title} onClick={() => activate(href)}><Icon size={18} strokeWidth={1.8} /><strong>{title}</strong><span>{copy}</span><em>{action} <ArrowRight size={13} /></em></button>)}</div>
        </section>

        <section className="lawhub-new-clarity">
          <div><span className="lawhub-new-eyebrow">LESS SEARCHING. MORE THINKING.</span><h2>Open the right thing at the right time.</h2><p>Keep source material close and give your next study session a clear place to start.</p><button type="button" className="lawhub-new-button dark" onClick={() => activate("/library")}>Open Library <ArrowRight size={15} /></button></div>
          <div className={`lawhub-new-reader${readerOpen ? " is-open" : ""}`} aria-label="Library book preview"><button type="button" className="lawhub-new-reader-cover" onClick={() => setReaderOpen((open) => !open)} aria-label={readerOpen ? "Close the Library book" : libraryBook ? `Open ${libraryBook.title}` : "Open a Library book"}><span>LAW HUB LIBRARY</span><strong>{libraryBook ? libraryBook.title : libraryBookLoading ? "Finding a book…" : "Open Library"}</strong><small>{readerOpen ? "Click to close" : libraryBook ? `${libraryBook.author || libraryBook.unit || "Published Library material"} · Click to open` : "Choose a real book from the Library"}</small></button><div className="lawhub-new-reader-paper"><span>{libraryBook ? (libraryBook.unit || libraryBook.type || "LawHub Library") : readerPages[readerPage][0]}</span><h3>{libraryBook ? "Open this book in the Library." : readerPages[readerPage][1]}</h3><p>{libraryBook ? `${libraryBook.author ? `By ${libraryBook.author}. ` : ""}Read the complete material in the LawHub reader.` : readerPages[readerPage][2]}</p><i aria-hidden="true" /><div><button type="button" aria-label="Previous demo page" onClick={(event) => { event.stopPropagation(); setReaderPage((readerPage + 4) % 5); }}><ChevronLeft size={15} /></button><button type="button" aria-label="Next demo page" onClick={(event) => { event.stopPropagation(); setReaderPage((readerPage + 1) % 5); }}><ChevronRight size={15} /></button><button type="button" className="lawhub-new-reader-open" onClick={(event) => { event.stopPropagation(); openLibraryBook(); }}>{libraryBook ? "Read book" : "Open Library"} <ArrowRight size={13} /></button></div><button type="button" className="lawhub-new-reader-close" onClick={() => setReaderOpen(false)}>Click to close</button></div></div>
        </section>

        <section className="lawhub-new-final">
          <span className="lawhub-new-eyebrow"><span /> {signedInPreview ? "YOUR WORKSPACE IS READY" : "START WITH A CLEARER SPACE"}</span>
          <h2>{signedInPreview ? <>Pick up your work.<br /><strong>Keep going.</strong></> : <>Read closely.<br /><strong>Think boldly.</strong></>}</h2>
          <button type="button" className="lawhub-new-button light" onClick={signedInPreview ? openWorkspace : onSignUp}>{signedInPreview ? "Open your workspace" : "Create your account"} <ArrowRight size={17} /></button>
          {!signedInPreview && <button type="button" className="lawhub-new-final-signin" onClick={onSignIn}>Already have an account? Sign in</button>}
        </section>
      </main>
      <footer className="lawhub-new-footer"><Brand /><span>Private academic workspace · Law Hub</span><a href="#lawhub-features">Explore features ↑</a></footer>
      <HelpButton floating onSignUp={signedInPreview ? undefined : onSignUp} />
      {!configured && <div className="lawhub-new-config-note" role="status">The public overview is available. Sign-in will open as soon as the workspace configuration is complete.</div>}
    </div>
  );
}

export default function LandingPage(props: LandingPageProps) {
  const [design, setDesign] = useState<LandingDesign>(() => {
    if (typeof window === "undefined") return "new";
    return window.localStorage.getItem("lawhub-landing-design") === "old" ? "old" : "new";
  });
  const changeDesign = (next: LandingDesign) => {
    setDesign(next);
    window.localStorage.setItem("lawhub-landing-design", next);
  };
  const branchProps = { ...props, design, onDesignChange: changeDesign };
  return design === "new" ? <NewLandingPage {...branchProps} /> : <OldLandingPage {...branchProps} />;
}
