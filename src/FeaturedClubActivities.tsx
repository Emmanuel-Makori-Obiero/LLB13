import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { repository } from "./data/repository";
import type { LawClubFeaturedActivity } from "./data/types";
import "./featured-club-activities.css";

const MAX_FEATURED_ACTIVITIES = 8;

function formatActivityDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function FeaturedClubActivities() {
  const [activities, setActivities] = useState<LawClubFeaturedActivity[]>([]);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isCurrent = true;
    void repository
      .getFeaturedLawClubActivities()
      .then((results) => {
        if (isCurrent) setActivities(results.slice(0, MAX_FEATURED_ACTIVITIES));
      })
      .catch(() => {
        // Keep this optional landing-page feature quiet if its data is unavailable.
        if (isCurrent) setActivities([]);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || activities.length < 2) return;

    const updateScrollControls = () => {
      setCanScrollBack(rail.scrollLeft > 2);
      setCanScrollForward(rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2);
    };

    updateScrollControls();
    rail.addEventListener("scroll", updateScrollControls, { passive: true });
    const resizeObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(updateScrollControls);
    resizeObserver?.observe(rail);
    if (!resizeObserver) window.addEventListener("resize", updateScrollControls);

    return () => {
      rail.removeEventListener("scroll", updateScrollControls);
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener("resize", updateScrollControls);
    };
  }, [activities.length]);

  if (!activities.length) return null;

  const moveRail = (direction: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    const card = rail.querySelector<HTMLElement>(".lc-carousel-card");
    const distance = card ? card.getBoundingClientRect().width + 16 : rail.clientWidth * 0.8;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    rail.scrollBy({ left: direction * distance, behavior });
  };

  return (
    <section className="lc-carousel-section" aria-labelledby="lc-carousel-heading">
      <div className="lc-carousel-heading-row">
        <div className="lc-carousel-heading-copy">
          <p className="lc-carousel-eyebrow">Across the law clubs</p>
          <h2 id="lc-carousel-heading">Club activities</h2>
          <p className="lc-carousel-intro">Meet the ideas, gatherings and work bringing student law clubs together.</p>
        </div>
        {activities.length > 1 && (
          <div className="lc-carousel-controls" role="group" aria-label="Activity carousel controls">
            <button
              type="button"
              className="lc-carousel-arrow"
              aria-label="Scroll to previous club activities"
              onClick={() => moveRail(-1)}
              disabled={!canScrollBack}
            >
              <ArrowLeft aria-hidden="true" size={19} />
            </button>
            <button
              type="button"
              className="lc-carousel-arrow"
              aria-label="Scroll to more club activities"
              onClick={() => moveRail(1)}
              disabled={!canScrollForward}
            >
              <ArrowRight aria-hidden="true" size={19} />
            </button>
          </div>
        )}
      </div>

      <div
        className="lc-carousel-rail"
        ref={railRef}
        role="region"
        aria-label="Featured law club activities"
        tabIndex={0}
      >
        {activities.map(({ activity, club }) => {
          const date = formatActivityDate(activity.starts_at);
          return (
            <a className="lc-carousel-card" href={`/clubs/${club.slug}`} key={activity.id}>
              <div className="lc-carousel-cover">
                {activity.cover_url ? (
                  <img className="lc-carousel-cover-image" src={activity.cover_url} alt="" loading="lazy" />
                ) : (
                  <span className="lc-carousel-cover-placeholder" aria-hidden="true">LC</span>
                )}
                {club.logo_url && (
                  <img className="lc-carousel-logo" src={club.logo_url} alt={`${club.name} logo`} loading="lazy" />
                )}
              </div>
              <div className="lc-carousel-card-content">
                <p className="lc-carousel-club">{club.name}<span>{club.university}</span></p>
                <h3>{activity.title}</h3>
                <p className="lc-carousel-summary">{activity.summary}</p>
                {(date || activity.venue) && (
                  <ul className="lc-carousel-meta" aria-label="Activity details">
                    {date && <li><CalendarDays aria-hidden="true" size={14} /><span>{date}</span></li>}
                    {activity.venue && <li><MapPin aria-hidden="true" size={14} /><span>{activity.venue}</span></li>}
                  </ul>
                )}
                <span className="lc-carousel-card-link">Explore club <ArrowRight aria-hidden="true" size={15} /></span>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
