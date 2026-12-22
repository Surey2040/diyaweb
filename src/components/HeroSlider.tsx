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
 * Editorial Diya Closet hero, one full screen on mobile and desktop:
 * - Bougainvillea-over-a-lilac-wall backdrop (or the admin's photo) fading gently into `--canvas`
 * - 3-layer woven `Diya CLOSET` wordmark (solid plum behind, portrait middle, silhouette-masked dark outline front)
 * - Scroll-choreographed transition: wordmark shrinks and docks smoothly into the top navbar on scroll.
 */
/** The built-in landing background: bougainvillea over a lilac wall (the wide one is mirrored to fill laptops). */
const BLOOM = { wide: "/hero/bloom-wall-wide.webp", tall: "/hero/bloom-wall.webp" };

export function HeroSlider({ slides, background }: { slides: HeroSlide[]; background?: string | null }) {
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

  // Scroll docking: the hero wordmark rises and shrinks while the navbar logo grows in. Only
  // transform and opacity are written, straight onto the moving elements, so the browser can
  // animate them on the GPU without repainting the masked layers.
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const flies = [...hero.querySelectorAll<SVGSVGElement>(".diya-fly")];
    const outlines = [...hero.querySelectorAll<SVGSVGElement>(".diya-outline")];
    const nav = document.querySelector<HTMLElement>(".nav");
    const logo = nav?.querySelector<HTMLElement>(".nav-logo") ?? null;
    const sparks = logo ? [...logo.querySelectorAll<HTMLElement>(".logo-spark")] : [];
    nav?.classList.add("is-docking");

    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    let range = 1;
    let raf = 0;
    let last = -1;
    const measure = () => { range = Math.max(150, hero.offsetHeight * 0.65); };
    const paint = () => {
      raf = 0;
      const p = clamp(window.scrollY / range);
      if (p === last) return;
      last = p;
      const scale = (1 - p * 0.45).toFixed(4);
      const fly = clamp(1 - p * 1.9).toFixed(3);
      for (const el of flies) {
        const shift = Number(el.dataset.shift ?? 0.35) * 100;
        el.style.transform = `translate3d(0, ${(-p * shift).toFixed(2)}%, 0) scale(${scale})`;
        el.style.opacity = fly;
      }
      const outline = clamp(1 - p * 4.5).toFixed(3);
      for (const el of outlines) el.style.opacity = outline;
      if (logo) {
        const n = clamp((p - 0.18) / 0.82);
        logo.style.opacity = n.toFixed(3);
        logo.style.transform = `translate3d(0, ${((1 - n) * 42).toFixed(2)}px, 0) scale(${(1 + (1 - n) * 0.82).toFixed(4)})`;
        const s = clamp((p - 0.72) / 0.28);
        for (const sp of sparks) { sp.style.opacity = s.toFixed(3); sp.style.transform = `scale(${(0.4 + s * 0.6).toFixed(3)})`; }
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const onResize = () => { measure(); last = -1; onScroll(); };
    measure();
    paint();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      nav?.classList.remove("is-docking");
      for (const el of [logo, ...sparks]) el?.style.removeProperty("opacity"), el?.style.removeProperty("transform");
    };
  }, []);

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

      {/* Background: the photo chosen in admin, else the bloom wall (a portrait crop on phones). */}
      <picture>
        {!background && <source media="(max-width: 759.98px)" srcSet={BLOOM.tall} />}
        <img
          className="diya-bg-photo"
          src={background ?? BLOOM.wide}
          alt=""
          aria-hidden="true"
          draggable={false}
          fetchPriority="high"
        />
      </picture>
      <span className="diya-bg-wash" aria-hidden="true" />

      {/* Wide stage for laptops, tall one for phones; CSS shows one. Both use the same images. */}
      <Stage layout={WIDE} slides={slides} at={at} />
      <Stage layout={TALL} slides={slides} at={at} />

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

/** Where the wordmark and the model sit on one stage, in its own viewBox units. */
type Layout = {
  name: "wide" | "tall";
  width: number;
  height: number;
  /** How the stage fills its box. */
  fit: string;
  logo: { x: number; y: number; width: number };
  /** The model's box; `offsetX` of a slide is added to `x` on the wide stage only. */
  model: { x: number; y: number; width: number; height: number };
  /** The thin outline of the wordmark drawn over the model, in wordmark units: light halo, dark line, CLOSET line. */
  outline: { halo: number; line: number; text: number };
};

const wideLogoWidth = 860;
const WIDE: Layout = {
  name: "wide",
  width: 1440,
  height: 620,
  fit: "xMidYMid meet",
  logo: {
    x: (1440 - wideLogoWidth) / 2,
    y: (620 - (wideLogoWidth / DIYA_WORDMARK_WIDTH) * DIYA_WORDMARK_HEIGHT) / 2 - 4,
    width: wideLogoWidth,
  },
  model: { x: 420, y: 16, width: 600, height: 638 },
  outline: { halo: 13.5, line: 8.2, text: 5.5 },
};
/** Phones: a portrait stage filling the screen, the model full height and the wordmark across her. */
const TALL: Layout = {
  name: "tall",
  width: 400,
  height: 640,
  fit: "xMidYMin slice",
  logo: { x: 14, y: 200, width: 372 },
  model: { x: 50, y: 96, width: 300, height: 428 },
  // Same look as the laptop: the wordmark is ~2.3x smaller here, so the numbers are ~2x to keep the lines as thin on screen.
  outline: { halo: 30, line: 17, text: 11 },
};

/**
 * One stage, 3 layers, each its own <svg> so the moving ones animate as whole elements:
 * solid plum "Diya CLOSET" behind (flies up on scroll), the model, then a dark outline of the
 * wordmark that shows only over the model (masked by her silhouette, fades on scroll).
 */
function Stage({ layout: L, slides, at }: { layout: Layout; slides: HeroSlide[]; at: number }) {
  const scale = L.logo.width / DIYA_WORDMARK_WIDTH;
  const logoTransform = `translate(${L.logo.x.toFixed(1)}, ${L.logo.y.toFixed(1)}) scale(${scale.toFixed(5)})`;
  const modelX = (s: HeroSlide) => L.model.x + (L.name === "wide" ? s.offsetX ?? 0 : 0);
  const id = (part: string) => `diya-${L.name}-${part}`;
  const box = { viewBox: `0 0 ${L.width} ${L.height}`, preserveAspectRatio: L.fit, "aria-hidden": true as const };
  const model = (s: HeroSlide, extra: Record<string, string>) => (
    <image href={s.model} x={modelX(s)} y={L.model.y} width={L.model.width} height={L.model.height} preserveAspectRatio="xMidYMin meet" {...extra} />
  );
  // How far the wordmark rises when fully docked (share of the stage height), and the point it shrinks to.
  const shift = L.name === "wide" ? 215 / 620 : 240 / 640;
  const origin = L.name === "wide" ? "50% 45%" : "50% 44%";

  return (
    <div className={`diya-stage is-${L.name}`}>
      {/* Layer 1: Solid plum Diya CLOSET */}
      <svg {...box} className="diya-fly" data-shift={shift.toFixed(3)} style={{ transformOrigin: origin }}>
        <g className="diya-intro-logo">
        <g transform={logoTransform}>
          <path fill="#4b315c" fillRule="evenodd" d={DIYA_WORDMARK_PATH} />
          <text x="3670" y="1555" textAnchor="end" fill="#4b315c" fontFamily="var(--sans)" fontWeight={700} fontSize={144} letterSpacing={46}>
            CLOSET
          </text>
        </g>
        </g>
      </svg>

      {/* Layer 2: the model, fading out at her feet */}
      <svg {...box} className="diya-models diya-intro-model">
        <defs>
          <linearGradient id={id("bottom-fade")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="72%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="96%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          {/* Wider than her photo, so her shadow on the wall is never cut off at the sides. */}
          <mask id={id("model-fade")} maskUnits="objectBoundingBox" x="-0.5" y="-0.1" width="2" height="1.2" maskContentUnits="objectBoundingBox">
            <rect x="-0.5" y="0" width="2" height="1" fill={`url(#${id("bottom-fade")})`} />
          </mask>
          {/* Her shadow on the wall: light comes from the upper left, like the flowers' shadows. */}
          <filter id={id("wall-shadow")} filterUnits="userSpaceOnUse" x={-100} y={-50} width={L.width + 200} height={L.height + 150} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="0 0 0 0 0.24  0 0 0 0 0.12  0 0 0 0 0.32  0 0 0 0.42 0" />
            <feGaussianBlur stdDeviation={L.name === "wide" ? 9 : 5} />
            <feOffset dx={L.name === "wide" ? 26 : 12} dy={L.name === "wide" ? 12 : 6} />
          </filter>
          {/* Shot in the same light: a touch of the wall's lilac in her shadows, softer contrast, and a
              faint glow of the wall around her edges. */}
          <filter id={id("in-light")} filterUnits="userSpaceOnUse" x={-100} y={-50} width={L.width + 200} height={L.height + 150} colorInterpolationFilters="sRGB">
            <feColorMatrix in="SourceGraphic" type="saturate" values="0.9" result="calm" />
            <feComponentTransfer in="calm" result="graded">
              <feFuncR type="linear" slope="0.9" intercept="0.06" />
              <feFuncG type="linear" slope="0.88" intercept="0.05" />
              <feFuncB type="linear" slope="0.88" intercept="0.09" />
            </feComponentTransfer>
            <feMorphology in="SourceAlpha" operator="erode" radius="2" result="inner" />
            <feComposite in="SourceAlpha" in2="inner" operator="out" result="rim" />
            <feGaussianBlur in="rim" stdDeviation="1.5" result="rimSoft" />
            <feFlood floodColor="#f3e8f7" floodOpacity="0.55" />
            <feComposite in2="rimSoft" operator="in" result="wrap" />
            <feComposite in="wrap" in2="SourceAlpha" operator="in" result="wrapIn" />
            <feMerge>
              <feMergeNode in="graded" />
              <feMergeNode in="wrapIn" />
            </feMerge>
          </filter>
        </defs>
        {slides.map((s, i) => (
          <g key={s.model} className={`diya-layer${i === at ? " is-active" : ""}`}>
            {/* Filters sit on groups, not on the <image>: Safari cuts a filtered image off at its own box. */}
            <g mask={`url(#${id("model-fade")})`}><g filter={`url(#${id("wall-shadow")})`}>{model(s, {})}</g></g>
            <g mask={`url(#${id("model-fade")})`}><g filter={`url(#${id("in-light")})`}>{model(s, {})}</g></g>
          </g>
        ))}
      </svg>

      {/* Layer 3: dark outline of the wordmark, only where the model is */}
      <svg {...box} className="diya-outline">
        <defs>
          {slides.map((s, i) => (
            <mask key={`m-${s.model}`} id={id(`portrait-mask-${i}`)} maskUnits="userSpaceOnUse" x={-200} y={0} width={L.width + 400} height={L.height + 200} style={{ maskType: "alpha" }}>
              {model(s, {})}
            </mask>
          ))}
        </defs>
        <g className="diya-intro-model">
        {slides.map((s, i) => (
          <g key={s.model} className={`diya-layer${i === at ? " is-active" : ""}`} mask={`url(#${id(`portrait-mask-${i}`)})`}>
            <g transform={logoTransform}>
              <path fill="none" stroke="rgba(247,244,241,0.44)" strokeWidth={L.outline.halo} strokeLinejoin="round" strokeLinecap="round" d={DIYA_WORDMARK_PATH} />
              <path fill="none" fillRule="evenodd" stroke="#180723" strokeWidth={L.outline.line} strokeLinejoin="round" strokeLinecap="round" d={DIYA_WORDMARK_PATH} />
              <text x="3670" y="1555" textAnchor="end" fill="none" stroke="#180723" strokeWidth={L.outline.text} strokeLinejoin="round" fontFamily="var(--sans)" fontWeight={700} fontSize={144} letterSpacing={46}>
                CLOSET
              </text>
            </g>
          </g>
        ))}
        </g>
      </svg>
    </div>
  );
}