import { useState, type ReactNode } from "react";
import { Bookmark, Check, Scale, Search } from "lucide-react";
import type { Material } from "./data/types";
import "./mobile-library.css";

type Props = {
  header: ReactNode;
  search: string;
  setSearch: (value: string) => void;
  all: Material[];
  visible: Material[];
  paged: Material[];
  unit: string;
  setUnit: (value: string) => void;
  type: string;
  setType: (value: string) => void;
  savedOnly: boolean;
  setSavedOnly: (value: boolean) => void;
  savedIds: string[];
  toggleSaved: (material: Material) => void;
  page: number;
  pages: number;
  setPage: (page: number) => void;
  preview: (material: Material) => void;
  openTextbook: (material: Material) => void;
  showAllTools: () => void;
};

const addedOn = (value: string) => {
  const time = Date.parse(value);
  return Number.isNaN(time) ? value : new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

export default function MobileLibrary(p: Props) {
  const [allUnits, setAllUnits] = useState(false);
  const counts = new Map<string, number>();
  const types = new Set<string>();
  for (const item of p.all) {
    if (item.unit) counts.set(item.unit, (counts.get(item.unit) ?? 0) + 1);
    if (item.type) types.add(item.type);
  }
  const units = [...counts].sort((a, b) => b[1] - a[1]);
  const shown = allUnits ? units : units.slice(0, 6);
  const tint = (name: string) => units.findIndex(([unit]) => unit === name) % 6;

  return (
    <div className="mlib">
      {p.header}
      <label className="mlib-search">
        <Search size={17} aria-hidden="true" />
        <input value={p.search} onChange={(event) => p.setSearch(event.target.value)} placeholder="Search papers, units, or codes…" aria-label="Search the library" />
      </label>

      <section className="mlib-units">
        <div className="mlib-units-head">
          <div>
            <h2>Select unit</h2>
            <p>Quick filter by your courses</p>
          </div>
          {units.length > 6 && (
            <button type="button" className="mlib-button" onClick={() => setAllUnits(!allUnits)}>{allUnits ? "Show fewer" : "View all units"}</button>
          )}
        </div>
        <div className="mlib-unit-list">
          {[["all", p.all.length] as const, ...shown].map(([name, count]) => (
            <button type="button" key={name} aria-pressed={p.unit === name} className={`mlib-unit ${name === "all" ? "all" : `t${tint(name)}`}`} onClick={() => p.setUnit(name)}>
              {p.unit === name ? <Check size={18} /> : <Scale size={18} />}
              <span><strong>{name === "all" ? "All units" : name}</strong><small>({count})</small></span>
            </button>
          ))}
        </div>
      </section>

      <div className="mlib-types">
        <button type="button" aria-pressed={p.type === "all" && !p.savedOnly} onClick={() => { p.setType("all"); p.setSavedOnly(false); }}>All materials</button>
        {[...types].sort().map((name) => (
          <button type="button" key={name} aria-pressed={p.type === name && !p.savedOnly} onClick={() => { p.setType(name); p.setSavedOnly(false); }}>{name}</button>
        ))}
        <button type="button" aria-pressed={p.savedOnly} onClick={() => { p.setType("all"); p.setSavedOnly(true); }}>Saved ({p.savedIds.length})</button>
      </div>

      <div className="mlib-list">
        {p.paged.map((item) => (
          <article key={item.id} className="mlib-card">
            <h3>{item.title}</h3>
            <span className={`mlib-tag t${tint(item.unit)}`}>{[item.type, item.unit].filter(Boolean).join(" • ")}</span>
            <small>Added {addedOn(item.date)}</small>
            <div className="mlib-actions">
              <button type="button" className="mlib-button" aria-label={`${p.savedIds.includes(item.id) ? "Remove" : "Save"} ${item.title}`} onClick={() => p.toggleSaved(item)}>
                <Bookmark size={15} fill={p.savedIds.includes(item.id) ? "currentColor" : "none"} />
              </button>
              {item.url && <button type="button" className="mlib-button" onClick={() => p.preview(item)}>Preview</button>}
              {item.url && <button type="button" className="mlib-button primary" onClick={() => p.openTextbook(item)}>Open textbook</button>}
            </div>
          </article>
        ))}
        {!p.visible.length && <p className="mlib-empty">No materials match. Try another unit or search.</p>}
      </div>

      {p.pages > 1 && (
        <div className="mlib-pages">
          <button type="button" className="mlib-button" disabled={p.page <= 1} onClick={() => p.setPage(p.page - 1)}>Previous</button>
          <span>Page {p.page} of {p.pages}</span>
          <button type="button" className="mlib-button" disabled={p.page >= p.pages} onClick={() => p.setPage(p.page + 1)}>Next</button>
        </div>
      )}
      <button type="button" className="mlib-button mlib-tools" onClick={p.showAllTools}>More library tools (add, filter, import)</button>
    </div>
  );
}
