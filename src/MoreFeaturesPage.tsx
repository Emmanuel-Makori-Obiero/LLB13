import { ArrowRight, type LucideIcon } from "lucide-react";
import "./more-features.css";

type FeatureItem = { id: string; label: string; icon: LucideIcon };
type FeatureGroup = { label: string; items: FeatureItem[] };

type Props = {
  groups: FeatureGroup[];
  onNavigate: (id: string) => void;
};

export default function MoreFeaturesPage({ groups, onNavigate }: Props) {
  return (
    <main className="more-features-page" aria-labelledby="more-features-title">
      <div className="more-features-heading">
        <span className="home-section-eyebrow">LAW HUB / TOOLS</span>
        <h1 id="more-features-title">More features</h1>
        <p>Choose a feature to open it. Each row takes you straight to that part of LawHub.</p>
      </div>
      <div className="more-features-groups">
        {groups.map((group) => (
          <section className="more-features-group" key={group.label} aria-labelledby={`more-features-${group.label}`}>
            <h2 id={`more-features-${group.label}`}>{group.label}</h2>
            <div className="more-features-list">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button type="button" className="more-feature-row" key={item.id} onClick={() => onNavigate(item.id)}>
                    <span className="more-feature-icon"><Icon size={17} /></span>
                    <span className="more-feature-name">{item.label}</span>
                    <ArrowRight size={17} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
