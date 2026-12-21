"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronLeftIcon, ChevronRightIcon, CrossIcon } from "./icons";

export type HeroSlide = {
  /** Big words: `title` upright, `accent` in italic. */
  title: string;
  accent: string;
  /** Dress name and one line about it, shown bottom-left. */
  name: string;
  line: string;
  /** Cut-out of the model (transparent background). */
  model: string;
  /** Close-up of the fabric, for the small card. */
  fabric: string;
  /** Where "Shop now" goes. */
  href: string;
  /** Soft glow colour in the panel behind the model. */
  glow: string;
  /** Deep base colour used for the mobile slide card backdrop. */
  tone?: string;
};

const EVERY = 3000; // ms between slides

/**
 * Landing hero:
 * - Desktop (`>=760px`): big words, a colour panel and a cut-out model standing in front of both.
 * - Mobile (`<760px`): smooth horizontal swipe carousel with peeking next card, fabric swatch preview, and progress rail.
 */
export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [fabricOpen, setFabricOpen] = useState<number | null>(null);
  const [touching, setTouching] = useState(false);
  const touchX = useRef<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollFrame = useRef(0);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isProgrammatic = useRef(false);
  const count = slides.length;

  const scrollMobileTo = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const target = track.children[index] as HTMLElement | undefined;
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const offsetLeft = Math.max(0, target.offsetLeft - track.offsetLeft - 16);
    isProgrammatic.current = true;
    track.scrollTo({ left: offsetLeft, behavior: reduce ? "auto" : "smooth" });
    setTimeout(() => { isProgrammatic.current = false; }, 480);
  }, []);

  const go = useCallback((n: number, scrollMobile = true) => {
    const wrapped = ((n % count) + count) % count;
    setAt(wrapped);
    setFabricOpen(null);
    if (scrollMobile && typeof window !== "undefined" && window.innerWidth < 760) {
      scrollMobileTo(wrapped);
    }
  }, [count, scrollMobileTo]);

  useEffect(() => {
    if (paused || touching || fabricOpen !== null || count < 2) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => go(at + 1), EVERY);
    return () => clearTimeout(timer);
  }, [at, paused, touching, fabricOpen, count, go]);

  useEffect(() => () => {
    cancelAnimationFrame(scrollFrame.current);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
  }, []);

  const onMobileScroll = () => {
    if (isProgrammatic.current) return;
    cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      const track = trackRef.current;
      if (!track || !track.children.length) return;
      const cards = track.children;
      const anchor = track.scrollLeft + 16;
      let closest = 0;
      let best = Infinity;
      for (let i = 0; i < cards.length; i++) {
        const el = cards[i] as HTMLElement;
        const dist = Math.abs(el.offsetLeft - track.offsetLeft - anchor);
        if (dist < best) { best = dist; closest = i; }
      }
      setAt((prev) => {
        if (prev !== closest) setFabricOpen(null);
        return closest;
      });
    });
  };

  const pauseTouch = () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    setTouching(true);
  };
  const resumeTouch = () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setTouching(false), 1800);
  };

  const slide = slides[at]!;
  const next = slides[(at + 1) % count]!;
  const autoPaused = paused || touching || fabricOpen !== null;

  return (
    <>
      <section
        className="m-hero"
        aria-roledescription="carousel"
        aria-label="Featured looks"
        style={{ "--every": `${EVERY}ms` } as CSSProperties}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div
          className="m-hero-track"
          ref={trackRef}
          onScroll={onMobileScroll}
          onTouchStart={pauseTouch}
          onTouchEnd={resumeTouch}
          onTouchCancel={resumeTouch}
          onPointerDown={(e) => { if (e.pointerType === "touch") pauseTouch(); }}
          onPointerUp={(e) => { if (e.pointerType === "touch") resumeTouch(); }}
        >
          {slides.map((s, i) => {
            const active = i === at;
            const previewing = fabricOpen === i;
            return (
              <article
                key={s.model}
                className={`m-slide${active ? " is-active" : ""}${previewing ? " is-preview" : ""}`}
                style={{ "--glow": s.glow, "--tone": s.tone ?? "#2a1735" } as CSSProperties}
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}: ${s.name}`}
              >
                <span className="m-slide-watermark" aria-hidden="true">{s.accent}</span>

                <img
                  className="m-slide-model"
                  src={s.model}
                  alt={s.name}
                  draggable={false}
                  fetchPriority={i === 0 ? "high" : "low"}
                />

                <div className="m-slide-top">
                  <button
                    type="button"
                    className="m-slide-swatch"
                    aria-label={previewing ? `Close fabric preview of ${s.name}` : `See fabric of ${s.name}`}
                    aria-expanded={previewing}
                    onClick={() => setFabricOpen(previewing ? null : i)}
                  >
                    <img src={s.fabric} alt="" />
                    <span>Fabric</span>
                  </button>
                </div>

                {previewing && (
                  <div className="m-fabric-pop" role="dialog" aria-label={`Fabric close-up of ${s.name}`}>
                    <img src={s.fabric} alt={`Close-up fabric of ${s.name}`} />
                    <div className="m-fabric-pop-bar">
                      <div>
                        <strong>{s.name}</strong>
                        <small>Closer look at the weave</small>
                      </div>
                      <button type="button" className="m-fabric-close" aria-label="Close fabric preview" onClick={() => setFabricOpen(null)}>
                        <CrossIcon />
                      </button>
                    </div>
                  </div>
                )}

                <div className="m-slide-copy">
                  <p className="m-slide-title">{s.title} <em>{s.accent}</em></p>
                  <p className="m-slide-name">{s.name}</p>
                  <p className="m-slide-line">{s.line}</p>
                  <Link className="m-slide-btn" href={s.href}>
                    Shop now <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <div className="m-hero-controls">
          <div className="m-hero-bars" role="tablist" aria-label="Choose featured look">
            {slides.map((s, i) => {
              const active = i === at;
              return (
                <button
                  key={s.model}
                  type="button"
                  role="tab"
                  className={`m-bar${active ? " on" : ""}${active && autoPaused ? " paused" : ""}`}
                  aria-selected={active}
                  aria-label={`Show ${s.name}`}
                  onClick={() => go(i)}
                >
                  <span aria-hidden="true"><b key={active ? `fill-${at}` : `idle-${i}`} /></span>
                </button>
              );
            })}
          </div>

          <div className="m-hero-nav">
            <button type="button" className="m-hero-arrow" aria-label="Previous look" onClick={() => go(at - 1)}>
              <ChevronLeftIcon />
            </button>
            <button type="button" className="m-hero-arrow" aria-label="Next look" onClick={() => go(at + 1)}>
              <ChevronRightIcon />
            </button>
          </div>
        </div>
      </section>

      <header
        className="vibe"
        // --len lets long titles shrink so they always fit on one line.
        style={{ "--glow": slide.glow, "--len": slide.title.length + slide.accent.length + 1 } as CSSProperties}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={(e) => { touchX.current = e.touches[0]!.clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0]!.clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1), false);
        }}
      >
        <h1 className="vibe-title" key={`t${at}`}>{slide.title} <em>{slide.accent}</em></h1>

        <div className="vibe-panel">
          <div className="vibe-copy" key={`c${at}`}>
            <h2>{slide.name}</h2>
            <p>{slide.line}</p>
            <Link className="vibe-btn" href={slide.href}>Shop now <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="vibe-card one" key={`f${at}`}>
            <img src={slide.fabric} alt={`Fabric of the ${slide.name}`} />
            <span>The <b>Fabric</b></span>
          </div>
          <button type="button" className="vibe-card two" onClick={() => go(at + 1, false)} aria-label={`Next: ${next.name}`}>
            <img src={next.model} alt="" />
            <span>Up <b>Next</b></span>
          </button>
          <div className="vibe-dots">
            {slides.map((s, i) => (
              <button key={s.model} type="button" className={i === at ? "on" : undefined} aria-label={`Show ${s.name}`} aria-current={i === at} onClick={() => go(i, false)} />
            ))}
          </div>
        </div>

        {slides.map((s, i) => (
          <img
            key={s.model}
            className={`vibe-model${i === at ? " on" : ""}`}
            src={s.model}
            alt={i === at ? s.name : ""}
            aria-hidden={i !== at}
            fetchPriority={i === 0 ? "high" : "low"}
          />
        ))}
      </header>
    </>
  );
}
