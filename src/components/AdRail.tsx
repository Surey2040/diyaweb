"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

/** Sideways rail of ad cards: swipe, or tap a dot to jump to a card. */
export function AdRail({ children, label }: { children: ReactNode; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const count = Children.count(children);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => {
      const cards = Array.from(el.children) as HTMLElement[];
      const left = el.scrollLeft;
      let best = 0;
      cards.forEach((c, i) => { if (Math.abs(c.offsetLeft - el.offsetLeft - left) < Math.abs(cards[best]!.offsetLeft - el.offsetLeft - left)) best = i; });
      const end = left + el.clientWidth >= el.scrollWidth - 4;
      setActive(end ? cards.length - 1 : best);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { el.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);

  const goTo = (i: number) => {
    const el = track.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: "smooth" });
  };

  return (
    <div className="adrail">
      <div className="adrail-track" ref={track} role="region" aria-label={label} tabIndex={0}>
        {children}
      </div>
      <div className="adrail-dots">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" className={i === active ? "on" : undefined} onClick={() => goTo(i)} aria-label={`Show ad ${i + 1} of ${count}`} aria-current={i === active ? "true" : undefined} />
        ))}
      </div>
    </div>
  );
}
