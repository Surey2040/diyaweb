"use client";

import type { PickOption } from "./PickMenu";

export type FilterGroup = {
  title: string;
  value: string;
  /** The first option is the "any" one (value ""). */
  options: PickOption[];
  onChange: (value: string) => void;
  /** Small square boxes in a wrap (sizes) instead of a list. */
  boxes?: boolean;
};

/**
 * Laptops: the filters as lists down the left of the dresses, always open, so a tap filters straight away
 * (phones keep the row of small chips). Only groups with something to choose are shown.
 */
export function FilterSidebar({ groups, onClear, canClear }: { groups: FilterGroup[]; onClear: () => void; canClear: boolean }) {
  const shown = groups.filter((g) => g.options.length > 1);
  return (
    <aside className="filter-side" aria-label="Filters">
      <div className="filter-side-head">
        <strong>Filters</strong>
        {canClear && <button type="button" className="filter-side-clear" onClick={onClear}>Clear all</button>}
      </div>
      {shown.map((g) => (
        <section className="filter-side-group" key={g.title} aria-label={g.title}>
          <h3>{g.title}</h3>
          <div className={g.boxes ? "filter-side-boxes" : "filter-side-list"} role="group" aria-label={g.title}>
            {(g.boxes ? g.options.filter((o) => o.value) : g.options).map((o) => {
              const on = g.value === o.value;
              return (
                <button
                  key={o.value || "any"}
                  type="button"
                  className={on ? "on" : undefined}
                  aria-pressed={on}
                  // A size box tapped again lets go of it.
                  onClick={() => g.onChange(g.boxes && on ? "" : o.value)}
                >
                  {!g.boxes && <span className="filter-side-dot" aria-hidden="true" />}
                  {g.boxes ? o.label.replace(/^Size /, "") : o.label}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </aside>
  );
}
