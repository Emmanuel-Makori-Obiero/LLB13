import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Maximize2,
  Pause,
  Play,
  ShieldCheck,
  Square,
  Timer,
} from "lucide-react";
import "./focus-timer.css";

const STORAGE_KEY = "lawhub-focus-timer-end-at";
const DEFAULT_MINUTES = 25;
type FocusModeBridge = {
  isEnabled: () => Promise<{ enabled: boolean }>;
  openSettings: () => Promise<void>;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  allowAnyway: () => Promise<void>;
};
const focusBridge = () =>
  (
    window as Window & {
      Capacitor?: { Plugins?: { FocusMode?: FocusModeBridge } };
    }
  ).Capacitor?.Plugins?.FocusMode;

function formatRemaining(seconds: number) {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const rest = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${rest}`;
}

export default function FocusTimer() {
  const [minutes, setMinutes] = useState(
    () =>
      Number(localStorage.getItem("lawhub-focus-minutes")) || DEFAULT_MINUTES,
  );
  useEffect(
    () => localStorage.setItem("lawhub-focus-minutes", String(minutes)),
    [minutes],
  );
  const [endAt, setEndAt] = useState<number | null>(() => {
    const value = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(value) && value > Date.now() ? value : null;
  });
  const [now, setNow] = useState(Date.now());
  const [focusOpen, setFocusOpen] = useState(false);
  const [returnPrompt, setReturnPrompt] = useState(false);
  const [permissionGuide, setPermissionGuide] = useState(false);

  const remaining = endAt ? Math.max(0, Math.ceil((endAt - now) / 1000)) : 0;
  const progress = endAt
    ? Math.max(
        0,
        Math.min(
          100,
          ((endAt - now) / (Math.max(1, minutes * 60) * 1000)) * 100,
        ),
      )
    : 0;
  const label = useMemo(
    () => (remaining ? formatRemaining(remaining) : `${minutes}:00`),
    [remaining, minutes],
  );

  useEffect(() => {
    if (!endAt) return;
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(tick);
  }, [endAt]);

  useEffect(() => {
    if (!endAt) return;
    localStorage.setItem(STORAGE_KEY, String(endAt));
    if (remaining === 0) {
      localStorage.removeItem(STORAGE_KEY);
      setEndAt(null);
      setFocusOpen(false);
      setReturnPrompt(false);
    }
  }, [endAt, remaining]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible" && endAt && endAt > Date.now())
        setReturnPrompt(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [endAt]);

  const enterFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      /* Fullscreen is optional on some WebViews. */
    }
  };
  const start = async () => {
    const bridge = focusBridge();
    if (bridge) {
      const status = await bridge.isEnabled();
      if (!status.enabled) {
        setPermissionGuide(true);
        return;
      }
      await bridge.start();
    }
    const next = Date.now() + Math.max(1, minutes) * 60 * 1000;
    setEndAt(next);
    setNow(Date.now());
    setReturnPrompt(false);
    setFocusOpen(true);
    void enterFullscreen();
  };
  const stop = () => {
    void focusBridge()?.stop();
    localStorage.removeItem(STORAGE_KEY);
    setEndAt(null);
    setFocusOpen(false);
    setReturnPrompt(false);
    if (document.fullscreenElement)
      void document.exitFullscreen?.().catch(() => {});
  };

  return (
    <>
      <section className="focus-timer-card" aria-label="Study focus timer">
        <div className="focus-timer-head">
          <span className="focus-timer-head-icon" aria-hidden="true">
            <Timer size={26} />
          </span>
          <div>
            <h2>Protect your study block</h2>
            <p>Start a {minutes} min focused reading or revision session</p>
          </div>
        </div>
        <div
          className="focus-timer-presets"
          role="group"
          aria-label="Timer length"
        >
          {[15, 25, 45, 60].map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={minutes === value}
              disabled={Boolean(endAt)}
              onClick={() => setMinutes(value)}
            >
              {value}m
            </button>
          ))}
          <button
            type="button"
            aria-label="5 minutes less"
            disabled={Boolean(endAt)}
            onClick={() => setMinutes((value) => Math.max(1, value - 5))}
          >
            −5
          </button>
          <button
            type="button"
            aria-label="5 minutes more"
            disabled={Boolean(endAt)}
            onClick={() => setMinutes((value) => Math.min(240, value + 5))}
          >
            +5
          </button>
        </div>
        <div className="focus-timer-controls">
          <label>
            Minutes
            <input
              type="number"
              min="1"
              max="240"
              value={minutes}
              onChange={(event) =>
                setMinutes(
                  Math.max(1, Math.min(240, Number(event.target.value) || 1)),
                )
              }
              disabled={Boolean(endAt)}
            />
          </label>
          <button
            type="button"
            className="home-primary"
            onClick={endAt ? () => setFocusOpen(true) : () => void start()}
          >
            {endAt ? (
              <>
                <Maximize2 size={15} /> Return to focus
              </>
            ) : (
              <>
                <Play size={15} /> Start focus timer ({minutes}m)
              </>
            )}
          </button>
        </div>
      </section>
      {permissionGuide && (
        <div
          className="focus-return-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Enable Android Focus Mode permission"
        >
          <div className="focus-permission-card">
            <span className="focus-timer-kicker">
              <ShieldCheck size={16} /> ONE-TIME ANDROID PERMISSION
            </span>
            <h2>Allow LawHub to protect your focus session.</h2>
            <p>
              Android requires your permission before LawHub can return you to
              the focus screen when another app opens.
            </p>
            <ol>
              <li>
                Tap <strong>Open Android settings</strong>.
              </li>
              <li>
                Find <strong>Law Hub</strong> under Accessibility.
              </li>
              <li>Turn the service on, then press Back to return here.</li>
            </ol>
            <button
              type="button"
              className="focus-return-primary"
              onClick={() => void focusBridge()?.openSettings()}
            >
              <Maximize2 size={16} /> Open Android settings
            </button>
            <button
              type="button"
              className="focus-return-secondary"
              onClick={async () => {
                const enabled = await focusBridge()?.isEnabled();
                if (enabled?.enabled) {
                  setPermissionGuide(false);
                  await start();
                }
              }}
            >
              I enabled it — continue
            </button>
            <button
              type="button"
              className="focus-guide-cancel"
              onClick={() => setPermissionGuide(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {focusOpen && endAt && (
        <div
          className="focus-timer-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Focus mode"
        >
          <div className="focus-timer-shell">
            <span className="focus-timer-kicker">
              <ShieldCheck size={16} /> LAWHUB FOCUS MODE
            </span>
            <div
              className="focus-timer-ring"
              style={
                { "--focus-progress": `${progress}%` } as React.CSSProperties
              }
            >
              <strong>{label}</strong>
              <span>remaining</span>
            </div>
            <h1>Stay with the work.</h1>
            <p>
              Other apps are outside this focus screen. If you leave, come back
              here to continue your timer.
            </p>
            <div className="focus-timer-actions">
              <button type="button" className="focus-timer-stop" onClick={stop}>
                <Square size={15} /> Close focus mode
              </button>
              <button
                type="button"
                className="focus-timer-pause"
                onClick={() => setFocusOpen(false)}
              >
                <Pause size={15} /> Minimize
              </button>
            </div>
          </div>
        </div>
      )}
      {returnPrompt && endAt && !focusOpen && (
        <div
          className="focus-return-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Return to focus mode"
        >
          <div className="focus-return-card">
            <span className="focus-timer-kicker">
              <ShieldCheck size={16} /> FOCUS SESSION ACTIVE
            </span>
            <strong>{formatRemaining(remaining)}</strong>
            <p>Your focus timer is still running.</p>
            <button
              type="button"
              className="focus-return-primary"
              onClick={() => {
                setReturnPrompt(false);
                setFocusOpen(true);
                void enterFullscreen();
              }}
            >
              <Maximize2 size={16} /> Return to focus mode
            </button>
            <button
              type="button"
              className="focus-return-secondary"
              onClick={() => {
                void focusBridge()?.allowAnyway();
                setReturnPrompt(false);
              }}
            >
              <ArrowLeft size={15} /> Open anyway
            </button>
          </div>
        </div>
      )}
    </>
  );
}
