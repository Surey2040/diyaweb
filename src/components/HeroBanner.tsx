"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

export type BannerSlide = {
  /** 2400px wide (laptops) and 1200px wide copies of one picture. */
  wide: string;
  small: string;
  alt: string;
  /** The picture's own shape (the 2400px copy). */
  width: number;
  height: number;
  /** Which part stays in view when the picture is not 5:2 (CSS object-position), e.g. "50% 34%". */
  focus?: string;
  /** A 4:5 picture made for phones. Once any slide has one, phones show only the slides that do. */
  phone?: string;
  /** Where a tap on the picture goes; with it, a Shop now button shows on the picture. */
  href?: string;
  /** The button's centre on the laptop picture and on the phone one, as "left top" in %, e.g. "50% 64%". */
  cta?: string;
  phoneCta?: string;
};

/** How long each picture stays, in ms. */
const EVERY = 5000;
/** Up to this width it is a phone; matches the 759px breakpoint in globals.css. */
const PHONE = "(max-width: 759.98px)";

/**
 * The home page's first thing: pictures that cross-fade one to the next. It waits while a mouse is over it or a
 * button has focus, never moves for people who ask for less motion, and swipes on touch screens.
 */
export function HeroBanner({ slides }: { slides: BannerSlide[] }) {
  const phoneArt = slides.some((s) => s.phone);
  const [isPhone, setIsPhone] = useState(false);
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);

  useEffect(() => {
    const mq = matchMedia(PHONE);
    const update = () => setIsPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // The slides this screen can show, by their place in `slides`.
  const shown = slides.map((_, i) => i).filter((i) => !(isPhone && phoneArt) || slides[i]?.phone);
  const count = shown.length;
  const go = useCallback((n: number) => setAt(((n % count) + count) % count), [count]);
  const pos = Math.min(at, count - 1);
  const active = shown[pos];

  useEffect(() => {
    if (paused || count < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => go(pos + 1), EVERY);
    return () => clearTimeout(timer);
  }, [pos, paused, count, go]);

  const phoneCount = slides.filter((s) => s.phone).length;
  // A phone's first picture, asked for at once like the laptop's (before this script runs, CSS picks it).
  const firstPhone = slides.findIndex((s) => s.phone);

  return (
    <header
      className={`hero-banner${phoneArt ? " phone-art" : ""}${phoneArt && phoneCount < 2 ? " solo-phone" : ""}`}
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
        go(pos + (end < start ? 1 : -1));
      }}
    >
      <h1 className="sr-only">Diya Closet</h1>
      {slides.map((s, i) => {
        const className = [
          "hb-slide",
          s.focus && "focused",
          s.phone && "has-phone",
          phoneArt && !s.phone && "desk-only",
          i === active && "on",
        ].filter(Boolean).join(" ");
        const style = s.focus ? ({ "--focus": s.focus } as CSSProperties) : undefined;
        const [x = "50%", y = "64%"] = (s.cta ?? "").split(" ").filter(Boolean);
        const [px = x, py = y] = (s.phoneCta ?? "").split(" ").filter(Boolean);
        const cta = { "--x": x, "--y": y, "--px": px, "--py": py } as CSSProperties;
        const urgent = i === 0 || i === firstPhone;
        const picture = (
          <picture>
            <source media={PHONE} srcSet={s.phone ?? s.small} />
            {/* The first picture is what a visitor sees first: asked for at once; the others when the page is idle. */}
            <img
              src={s.wide}
              alt={s.alt}
              width={s.width}
              height={s.height}
              draggable={false}
              fetchPriority={urgent ? "high" : "low"}
              loading={urgent ? "eager" : "lazy"}
              decoding={urgent ? "sync" : "async"}
            />
          </picture>
        );
        // A picture with a link is itself the link, so a tap anywhere on it works; the button shows where it goes.
        return s.href ? (
          <a key={s.wide} className={className} style={style} href={s.href} aria-hidden={i !== active || undefined} tabIndex={i === active ? undefined : -1}>
            {picture}
            <span className="hb-cta" style={cta}>Shop now</span>
          </a>
        ) : (
          <div key={s.wide} className={className} style={style} aria-hidden={i !== active || undefined}>{picture}</div>
        );
      })}
      {slides.length > 1 && (
        <>
          <button type="button" className="hb-arrow prev" aria-label="Previous look" onClick={() => go(pos - 1)}><ChevronLeftIcon /></button>
          <button type="button" className="hb-arrow next" aria-label="Next look" onClick={() => go(pos + 1)}><ChevronRightIcon /></button>
          {/* On a phone with fewer than two phone pictures there is nothing to choose: CSS hides the dots. */}
          <div className={`hb-dots${phoneArt && phoneCount < 2 ? " solo-phone" : ""}`} role="group" aria-label="Choose a look">
            {shown.map((i, n) => (
              <button
                key={slides[i]?.wide ?? n}
                type="button"
                className={`hb-dot${n === pos ? " on" : ""}${n === pos && paused ? " paused" : ""}`}
                aria-current={n === pos ? "true" : undefined}
                aria-label={`Show look ${n + 1}`}
                onClick={() => go(n)}
              >
                <span aria-hidden="true"><b key={n === pos ? `on-${pos}` : `off-${n}`} /></span>
              </button>
            ))}
          </div>
        </>
      )}
    </header>
  );
}
