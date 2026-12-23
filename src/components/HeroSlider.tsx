"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { DIYA_WORDMARK_HEIGHT, DIYA_WORDMARK_PATH, DIYA_WORDMARK_WIDTH } from "@/lib/diya-wordmark";
import { HERO_ART_PAD } from "@/lib/hero-art-pad";

export type HeroSlide = {
  /** Big words: `title` upright, `accent` in italic. */
  title: string;
  accent: string;
  /** Dress name and one line about it. */
  name: string;
  line: string;
  /** Cut-out of the model (transparent background). */
  model: string;
  /** `model` baked with the wall's light and her fade (src/lib/hero-art.ts), and her shadow on the wall. */
  lit: string;
  shadow: string;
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
/** Up to this width the phone (tall) stage shows; matches the 759px breakpoint in globals.css. */
const PHONE_MAX = "759.98px";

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
        // While it can't be seen it can't be focused either (a keyboard user would land on nothing).
        logo.style.visibility = n > 0 ? "visible" : "hidden";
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
      logo?.style.removeProperty("visibility");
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

      {/* Her picture is the first thing a visitor should see, but an SVG <image> can't be marked urgent:
          this asks for it straight away, at high priority (React puts it in <head>). */}
      {slides[0] && <link rel="preload" as="image" href={slides[0].lit} fetchPriority="high" />}

      {/* Background: the photo chosen in admin, else the bloom wall (a portrait crop on phones). */}
      <picture>
        {!background && <source media={`(max-width: ${PHONE_MAX})`} srcSet={BLOOM.tall} />}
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

      {/* The wordmark's outline (~29 KB) is written once here; every layer below points at it with <use>. */}
      <svg className="diya-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs><path id={WORDMARK_ID} fillRule="evenodd" d={DIYA_WORDMARK_PATH} /></defs>
      </svg>

      {/* Wide stage for laptops, tall one for phones; CSS shows one (the hidden one is never painted).
          The shape of each is in its viewBox, which CSS cannot change, so each keeps a small shell. */}
      <Stage layout={WIDE} slides={slides} at={at} />
      <Stage layout={TALL} slides={slides} at={at} />

      {count > 1 && (
        <div className="diya-hud">
          {/* Plain buttons, the shown one marked current (like AdRail): a picker, not tabs with panels. */}
          <div className="diya-dots" role="group" aria-label="Choose featured look">
            {slides.map((s, i) => {
              const active = i === at;
              return (
                <button
                  key={s.model}
                  type="button"
                  className={`diya-dot${active ? " on" : ""}${active && paused ? " paused" : ""}`}
                  aria-current={active ? "true" : undefined}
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

const WORDMARK_ID = "diya-wordmark";

/**
 * One stage, 3 layers, each its own <svg> so the moving ones animate as whole elements:
 * solid plum "Diya CLOSET" behind (flies up on scroll), the model, then a dark outline of the
 * wordmark that shows only over the model (masked by her silhouette, fades on scroll).
 * Her light, shadow and fade are baked into her pictures, so no SVG filter runs on the phone.
 */
function Stage({ layout: L, slides, at }: { layout: Layout; slides: HeroSlide[]; at: number }) {
  const scale = L.logo.width / DIYA_WORDMARK_WIDTH;
  const logoTransform = `translate(${L.logo.x.toFixed(1)}, ${L.logo.y.toFixed(1)}) scale(${scale.toFixed(5)})`;
  const modelX = (s: HeroSlide) => L.model.x + (L.name === "wide" ? s.offsetX ?? 0 : 0);
  const id = (part: string) => `diya-${L.name}-${part}`;
  const box = { viewBox: `0 0 ${L.width} ${L.height}`, preserveAspectRatio: L.fit, "aria-hidden": true as const };
  // The baked pictures carry extra room round the photo, so their box grows by the same share: she lands
  // exactly where the plain photo did.
  const art = (s: HeroSlide, href: string) => (
    <image
      href={href}
      x={+(modelX(s) - L.model.width * HERO_ART_PAD.x).toFixed(2)}
      y={+(L.model.y - L.model.height * HERO_ART_PAD.y).toFixed(2)}
      width={+(L.model.width * (1 + 2 * HERO_ART_PAD.x)).toFixed(2)}
      height={+(L.model.height * (1 + 2 * HERO_ART_PAD.y)).toFixed(2)}
      preserveAspectRatio="xMidYMin meet"
    />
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
          <use href={`#${WORDMARK_ID}`} fill="#4b315c" />
          <text x="3670" y="1555" textAnchor="end" fill="#4b315c" fontFamily="var(--sans)" fontWeight={700} fontSize={144} letterSpacing={46}>
            CLOSET
          </text>
        </g>
        </g>
      </svg>

      {/* Layer 2: her shadow on the wall, then her (both baked, already fading out at her feet) */}
      <svg {...box} className="diya-models diya-intro-model">
        {slides.map((s, i) => (
          <g key={s.model} className={`diya-layer${i === at ? " is-active" : ""}`}>
            {art(s, s.shadow)}
            {art(s, s.lit)}
          </g>
        ))}
      </svg>

      {/* Layer 3: dark outline of the wordmark, only where the model is */}
      <svg {...box} className="diya-outline">
        <defs>
          {slides.map((s, i) => (
            <mask key={`m-${s.model}`} id={id(`portrait-mask-${i}`)} maskUnits="userSpaceOnUse" x={-200} y={0} width={L.width + 400} height={L.height + 200} style={{ maskType: "alpha" }}>
              {art(s, s.lit)}
            </mask>
          ))}
        </defs>
        <g className="diya-intro-model">
        {slides.map((s, i) => (
          <g key={s.model} className={`diya-layer${i === at ? " is-active" : ""}`} mask={`url(#${id(`portrait-mask-${i}`)})`}>
            <g transform={logoTransform}>
              <use href={`#${WORDMARK_ID}`} fill="none" stroke="rgba(247,244,241,0.44)" strokeWidth={L.outline.halo} strokeLinejoin="round" strokeLinecap="round" />
              <use href={`#${WORDMARK_ID}`} fill="none" stroke="#180723" strokeWidth={L.outline.line} strokeLinejoin="round" strokeLinecap="round" />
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