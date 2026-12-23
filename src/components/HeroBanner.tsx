"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

export type BannerSlide = {
  /** 2400px wide (laptops) and 1200px wide (phones) copies of one 5:2 picture. */
  wide: string;
  small: string;
  alt: string;
};

/** How long each picture stays, in ms. */
const EVERY = 5000;

/**
 * The home page's first thing: 5:2 pictures that cross-fade one to the next. It waits while a mouse is over it
 * or a button has focus, never moves for people who ask for less motion, and swipes on touch screens.
 */
export function HeroBanner({ slides }: { slides: BannerSlide[] }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);
  const count = slides.length;
  const go = useCallback((n: number) => setAt(((n % count) + count) % count), [count]);

  useEffect(() => {
    if (paused || count < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => go(at + 1), EVERY);
    return () => clearTimeout(timer);
  }, [at, paused, count, go]);

  return (
    <header
      className="hero-banner"
      style={{ "--every": `${EVERY}ms` } as CSSProperties}
      aria-roledescription="carousel"
      aria-label="Diya Closet looks"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0]?.clientX ?? null; }}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        const end = e.changedTouches[0]?.clientX;
        if (start == null || end == null || Math.abs(end - start) < 40) return;
        go(at + (end < start ? 1 : -1));
      }}
    >
      <h1 className="sr-only">Diya Closet</h1>
      {slides.map((s, i) => (
        <picture key={s.wide} className={`hb-slide${i === at ? " on" : ""}`} aria-hidden={i !== at || undefined}>
          <source media="(max-width: 759.98px)" srcSet={s.small} />
          {/* The first picture is what a visitor sees first: asked for at once; the others when the page is idle. */}
          <img
            src={s.wide}
            alt={s.alt}
            width={2400}
            height={960}
            draggable={false}
            fetchPriority={i === 0 ? "high" : "low"}
            loading={i === 0 ? "eager" : "lazy"}
            decoding={i === 0 ? "sync" : "async"}
          />
        </picture>
      ))}

      {count > 1 && (
        <>
          <button type="button" className="hb-arrow prev" aria-label="Previous look" onClick={() => go(at - 1)}><ChevronLeftIcon /></button>
          <button type="button" className="hb-arrow next" aria-label="Next look" onClick={() => go(at + 1)}><ChevronRightIcon /></button>
          <div className="hb-dots" role="group" aria-label="Choose a look">
            {slides.map((s, i) => (
              <button
                key={s.wide}
                type="button"
                className={`hb-dot${i === at ? " on" : ""}${i === at && paused ? " paused" : ""}`}
                aria-current={i === at ? "true" : undefined}
                aria-label={`Show look ${i + 1}`}
                onClick={() => go(i)}
              >
                <span aria-hidden="true"><b key={i === at ? `on-${at}` : `off-${i}`} /></span>
              </button>
            ))}
          </div>
        </>
      )}
    </header>
  );
}
