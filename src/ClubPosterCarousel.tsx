import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Link2,
  MapPin,
  Maximize2,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { repository } from "./data/repository";
import type { ClubPoster } from "./data/types";

const noticeFields = [
  ["What is happening", "What"],
  ["Date and time", "When"],
  ["Place or platform", "Where"],
  ["Deadline", "Deadline"],
  ["Link or contact", "Link or contact"],
  ["Key details", "Key details"],
] as const;

const organizeAnalysis = (analysis: string) => {
  const values: Record<string, string> = {};
  let current = "Key details";
  for (const rawLine of analysis.split(/\r?\n/)) {
    const line = rawLine.trim().replace(/^[-*•]\s*/, "");
    if (!line) continue;
    const heading = noticeFields.find(([label]) =>
      line.toLowerCase().startsWith(`${label.toLowerCase()}:`),
    );
    if (heading) {
      current = heading[0];
      values[current] = line.slice(heading[0].length + 1).trim();
    } else {
      values[current] = [values[current], line].filter(Boolean).join(" ");
    }
  }
  return values;
};

export default function ClubPosterCarousel() {
  const [posters, setPosters] = useState<ClubPoster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [imageZoom, setImageZoom] = useState(1);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const rows = await repository.getActiveClubPosters();
        if (!cancelled) {
          setPosters(rows);
          setActive(0);
        }
      } catch (cause) {
        if (!cancelled) {
          setPosters([]);
          setError(cause instanceof Error ? cause.message : "News could not be loaded.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (posters.length < 2 || open || imageOpen) return;
    const timer = window.setInterval(
      () => setActive((current) => (current + 1) % posters.length),
      10000,
    );
    return () => window.clearInterval(timer);
  }, [imageOpen, open, posters.length]);
  if (loading) return <section className="home-poster-carousel home-poster-state" aria-label="LawHub news"><div><span className="home-poster-kicker">LAWHUB NEWS</span><h2>Loading current notices…</h2><p>Fetching the latest verified announcements.</p></div></section>;
  if (error) return <section className="home-poster-carousel home-poster-state" aria-label="LawHub news"><div><span className="home-poster-kicker">LAWHUB NEWS</span><h2>News is temporarily unavailable</h2><p>{error}</p><button type="button" className="home-poster-details" onClick={() => window.location.reload()}>Try again <ArrowUpRight size={14} /></button></div></section>;
  if (!posters.length) return null;
  const poster = posters[active % posters.length];
  const organized = organizeAnalysis(poster.ai_analysis);
  const imageUrl = poster.image_url || (poster.storage_path ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/club-posters/${poster.storage_path}` : "");
  const move = (direction: number) => {
    setActive(
      (current) => (current + direction + posters.length) % posters.length,
    );
    setOpen(false);
    setImageOpen(false);
    setImageZoom(1);
  };
  return (
    <section className="home-poster-carousel" aria-label="LawHub news and notices">
      <button
        type="button"
        className="home-poster-image-wrap"
        aria-label={`View full image for ${poster.title}`}
        onClick={() => {
          setImageZoom(1);
          setImageOpen(true);
        }}
      >
        <img
          src={imageUrl}
          alt={poster.title}
          className="home-poster-image"
          onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
        />
        <div className="home-poster-badge">
          <Sparkles size={13} /> LAWHUB NEWS
        </div>
        <span className="home-poster-expand-hint">
          <Maximize2 size={13} /> View full image
        </span>
      </button>
      <div className="home-poster-content">
        <div className="home-poster-kicker">
          {active + 1} / {posters.length}
        </div>
        <h2>{poster.title}</h2>
        {open ? (
          <div className="home-poster-analysis">
            <div className="home-poster-details-panel">
              {noticeFields.map(([label, shortLabel]) => {
                const value = organized[label] || "Not stated";
                const Icon =
                  label === "Date and time"
                    ? CalendarDays
                    : label === "Place or platform"
                      ? MapPin
                      : label === "Link or contact"
                        ? Link2
                        : label === "Key details"
                          ? CheckCircle2
                          : Clock3;
                return (
                  <div className="home-poster-detail" key={label}>
                    <Icon size={14} />
                    <div>
                      <span>{shortLabel}</span>
                      <p>{value}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            {poster.link_url && (
              <a href={poster.link_url} target="_blank" rel="noreferrer">
                Open notice link <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        ) : (
          <>
            <div className="home-poster-summary">
              <p>{organized["What is happening"] || "New LawHub notice"}</p>
              {organized["Date and time"] && <small><Clock3 size={13} /> {organized["Date and time"]}</small>}
            </div>
            <button
              className="home-poster-details"
              onClick={() => setOpen(true)}
            >
              View time, place & details <ArrowUpRight size={14} />
            </button>
          </>
        )}
        {!open && poster.link_url && (
          <a
            className="home-poster-link"
            href={poster.link_url}
            target="_blank"
            rel="noreferrer"
          >
            <MapPin size={13} /> Open related link
          </a>
        )}
        <div className="home-poster-controls">
          <button aria-label="Previous notice" onClick={() => move(-1)}>
            <ChevronLeft size={16} />
          </button>
          <button aria-label="Next notice" onClick={() => move(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      {imageOpen && (
        <div
          className="home-poster-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={`Full image: ${poster.title}`}
          onClick={() => setImageOpen(false)}
        >
          <div
            className="home-poster-viewer-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="home-poster-viewer-toolbar">
              <strong>{poster.title}</strong>
              <div>
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setImageZoom((current) => Math.max(1, current - 0.25))}
                  disabled={imageZoom <= 1}
                >
                  <ZoomOut size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Reset zoom"
                  onClick={() => setImageZoom(1)}
                >
                  {Math.round(imageZoom * 100)}%
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setImageZoom((current) => Math.min(3, current + 0.25))}
                  disabled={imageZoom >= 3}
                >
                  <ZoomIn size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Close full image"
                  onClick={() => setImageOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="home-poster-viewer-canvas">
              <img
                src={poster.image_url}
                alt={poster.title}
                style={{ transform: `scale(${imageZoom})` }}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
