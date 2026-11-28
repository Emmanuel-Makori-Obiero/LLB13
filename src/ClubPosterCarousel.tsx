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
  Sparkles,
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
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    void repository
      .getActiveClubPosters()
      .then(setPosters)
      .catch(() => setPosters([]));
  }, []);
  useEffect(() => {
    if (posters.length < 2 || open) return;
    const timer = window.setInterval(
      () => setActive((current) => (current + 1) % posters.length),
      10000,
    );
    return () => window.clearInterval(timer);
  }, [open, posters.length]);
  if (!posters.length)
    return (
      <section
        className="home-poster-carousel home-poster-empty"
        aria-label="Club notices"
      >
        <div>
          <div className="home-poster-kicker">
            <Sparkles size={13} /> CLUB NOTICES
          </div>
          <h2>No notices published yet</h2>
          <p>
            Super-admin club announcements, event posters and submission notices
            will appear here.
          </p>
        </div>
      </section>
    );
  const poster = posters[active % posters.length];
  const organized = organizeAnalysis(poster.ai_analysis);
  const move = (direction: number) => {
    setActive(
      (current) => (current + direction + posters.length) % posters.length,
    );
    setOpen(false);
  };
  return (
    <section className="home-poster-carousel" aria-label="Club notices">
      <div className="home-poster-image-wrap">
        <img
          src={poster.image_url}
          alt={poster.title}
          className="home-poster-image"
        />
        <div className="home-poster-badge">
          <Sparkles size={13} /> CLUB NOTICE
        </div>
      </div>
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
            <p className="home-poster-teaser">
              <Clock3 size={14} /> AI-read details available
            </p>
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
    </section>
  );
}
