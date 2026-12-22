"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { DIYA_WORDMARK_HEIGHT, DIYA_WORDMARK_PATH, DIYA_WORDMARK_WIDTH } from "@/lib/diya-wordmark";

export type HeroSlide = {
  /** Big words: `title` upright, `accent` in italic. */
  title: string;
  accent: string;
  /** Dress name and one line about it. */
  name: string;
  line: string;
  /** Cut-out of the model (transparent background). */
  model: string;
  /** Close-up of the fabric. */
  fabric: string;
  /** Collection link. */
  href: string;
  /** Soft glow colour. */
  glow: string;
  /** Optional base colour. */
  tone?: string;
  /** Horizontal optical nudge in the 1440px hero stage. */
  offsetX?: number;
};

const EVERY = 3000;

/**
 * Unified editorial Diya Closet hero across mobile and desktop:
 * - Sunlit Venetian plaster archway backdrop fading gently into `--canvas`
 * - 3-layer woven `Diya CLOSET` wordmark (solid plum behind, portrait middle, silhouette-masked dark outline front)
 * - Scroll-choreographed transition: wordmark shrinks and docks smoothly into the top navbar on scroll.
 */
export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const count = slides.length;

  const go = useCallback((n: number) => {
    setAt(((n % count) + count) % count);
  }, [count]);

  useEffect(() => {
    if (paused || count < 2) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => go(at + 1), EVERY);
    return () => clearTimeout(timer);
  }, [at, paused, count, go]);

  useEffect(() => {
    let raf = 0;
    const syncDock = () => {
      raf = 0;
      const hero = heroRef.current;
      if (!hero) return;
      const range = Math.max(150, hero.offsetHeight * 0.65);
      const p = Math.min(1, Math.max(0, window.scrollY / range));
      document.documentElement.style.setProperty("--dock", p.toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(syncDock);
    };
    syncDock();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.documentElement.style.removeProperty("--dock");
    };
  }, []);

  const logoWidth = 860;
  const logoScale = logoWidth / DIYA_WORDMARK_WIDTH;
  const logoX = (1440 - logoWidth) / 2;
  const logoY = (620 - logoScale * DIYA_WORDMARK_HEIGHT) / 2 - 4;

  return (
    <header
      ref={heroRef}
      className="vibe diya-hero"
      style={{ "--every": `${EVERY}ms` } as CSSProperties}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <h1 className="sr-only">Diya Closet</h1>

      {/* Sunlit Venetian-plaster & billowing organza architectural studio backdrop (39 KB WebP) */}
      <img
        className="diya-bg-photo"
        src="/hero/diya-atelier-bg.webp"
        alt=""
        aria-hidden="true"
        draggable={false}
        fetchPriority="high"
      />
      <span className="diya-bg-wash" aria-hidden="true" />

      {/* Unified vector coordinate stage shared by solid logo, portrait silhouette mask & front outline */}
      <svg
        className="diya-stage-svg"
        viewBox="0 0 1440 620"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="diya-bottom-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="72%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="96%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <mask id="diya-model-fade" maskContentUnits="objectBoundingBox">
            <rect x="0" y="0" width="1" height="1" fill="url(#diya-bottom-fade)" />
          </mask>

          <filter id="diya-alpha-white" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"
            />
          </filter>

          {slides.map((s, i) => {
            const mx = 420 + (s.offsetX ?? 0);
            return (
              <mask
                key={`m-${s.model}`}
                id={`diya-portrait-mask-${i}`}
                maskUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={1440}
                height={620}
              >
                <image
                  href={s.model}
                  x={mx}
                  y={16}
                  width={600}
                  height={638}
                  preserveAspectRatio="xMidYMin meet"
                  filter="url(#diya-alpha-white)"
                />
              </mask>
            );
          })}
        </defs>

        {/* Layer 1: Solid plum Diya CLOSET (rises smoothly toward navbar on scroll) */}
        <g className="diya-word-fly">
          <g transform={`translate(${logoX.toFixed(1)}, ${logoY.toFixed(1)}) scale(${logoScale.toFixed(5)})`}>
            <path fill="#4b315c" fillRule="evenodd" d={DIYA_WORDMARK_PATH} />
            <text
              x="3670"
              y="1555"
              textAnchor="end"
              fill="#4b315c"
              fontFamily="var(--sans)"
              fontWeight={700}
              fontSize={144}
              letterSpacing={46}
            >
              CLOSET
            </text>
          </g>
        </g>

        {/* Layer 2 & 3 per slide: portrait cutout + silhouette-masked dark outline */}
        {slides.map((s, i) => {
          const active = i === at;
          const mx = 420 + (s.offsetX ?? 0);
          return (
            <g key={s.model} className={`diya-layer${active ? " is-active" : ""}`}>
              <image
                href={s.model}
                x={mx}
                y={16}
                width={600}
                height={638}
                preserveAspectRatio="xMidYMin meet"
                mask="url(#diya-model-fade)"
              />
              <g className="diya-outline-fade" mask={`url(#diya-portrait-mask-${i})`}>
                <g transform={`translate(${logoX.toFixed(1)}, ${logoY.toFixed(1)}) scale(${logoScale.toFixed(5)})`}>
                  <path
                    fill="none"
                    stroke="rgba(247,244,241,0.44)"
                    strokeWidth="13.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    d={DIYA_WORDMARK_PATH}
                  />
                  <path
                    fill="none"
                    stroke="#180723"
                    strokeWidth="8.2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    d={DIYA_WORDMARK_PATH}
                  />
                  <text
                    x="3670"
                    y="1555"
                    textAnchor="end"
                    fill="none"
                    stroke="#180723"
                    strokeWidth="5.5"
                    strokeLinejoin="round"
                    fontFamily="var(--sans)"
                    fontWeight={700}
                    fontSize={144}
                    letterSpacing={46}
                  >
                    CLOSET
                  </text>
                </g>
              </g>
            </g>
          );
        })}
      </svg>

      {count > 1 && (
        <div className="diya-hud">
          <div className="diya-dots" role="tablist" aria-label="Choose featured look">
            {slides.map((s, i) => {
              const active = i === at;
              return (
                <button
                  key={s.model}
                  type="button"
                  role="tab"
                  className={`diya-dot${active ? " on" : ""}${active && paused ? " paused" : ""}`}
                  aria-selected={active}
                  aria-label={`Show ${s.name}`}
                  onClick={() => go(i)}
                >
                  <span aria-hidden="true"><b key={active ? `d-${at}` : `di-${i}`} /></span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
