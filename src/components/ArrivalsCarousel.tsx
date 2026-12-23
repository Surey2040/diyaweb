"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { rupees } from "@/lib/format";
import { cardFromSlide, discountPercent, isPlainClick } from "@/lib/quick-view";
import { toggleLike, useBag } from "./bag-store";
import { ChevronLeftIcon, ChevronRightIcon, HeartIcon } from "./icons";
import { QuickPick } from "./QuickPick";
import { useQuickView } from "./ShopFrame";

export type ArrivalView = {
  label: string;
  /** The full photo (1400px): only for the quick view's big stage and the dress page. */
  src: string;
  /** The small photo (600px) for cards, search and filmstrips. Missing: `src`. */
  thumb?: string;
  /** True for full-bleed close-up photos (neck, fabric); false for white-studio cut-outs. */
  full?: boolean;
};

export type ArrivalSlide = {
  key: string;
  /** The dress's database id, used by the bag and likes. */
  productId?: number;
  href: string;
  image: string | null;
  /** Small version of `image`, for cards and lists. */
  thumb?: string | null;
  title: string;
  description: string;
  badge: string;
  /** "contain" for cut-outs that sit on the `bg` colour, "cover" for full photos. */
  fit: "cover" | "contain";
  bg?: string;
  /** Optional jewel-tone color swatch shown beside the title on mobile cards. */
  accent?: string;
  /** Short 1–2 word craft tags rendered as borderless tinted chips. */
  tags?: string[];
  /** Optional quick-view pricing, fabric, and details. `price` is today's price, `mrp` the crossed-out one. */
  price?: number;
  mrp?: number;
  /** Last day of a running offer, YYYY-MM-DD. */
  offerEnds?: string;
  fabric?: string;
  details?: string;
  /** Wash care set in admin, one line each. Empty: care advice from the fabric.
      Missing on the short slides of lists, the bag and likes: see `hasFullDetails`. */
  care?: string[];
  soldOutSizes?: string[];
  sizes?: string[];
  /** True when the whole dress is sold out. */
  soldOut?: boolean;
  /** Counted sizes with only a few pieces left ("" for a free-size dress): asked for on WhatsApp, not bagged. */
  fewLeft?: Record<string, number>;
  /** Collection slug and name, and its variety slugs. */
  collection?: string;
  collectionName?: string;
  subcategories?: string[];
  /** Optional multi-view gallery (Front, Back, Side). */
  views?: ArrivalView[];
};

/** `radius` is the curve's radius and `step` the angle between cards (radians). */
type Config = { distance: number; velocity: number; sensitivity: number; radius: number; step: number };

/** `card` is the front card's width (CSS sets it from the screen size). Cards sit 1.06 card widths apart along the curve (1.1 on phones). */
const configFor = (w: number, card: number): Config => {
  const radius = card * (w < 640 ? 2.6 : w < 1024 ? 2.9 : 3.2);
  const base = w < 640 ? { distance: 120, velocity: 500, sensitivity: 180 }
    : w < 1024 ? { distance: 160, velocity: 650, sensitivity: 220 }
    : { distance: 200, velocity: 800, sensitivity: 250 };
  return { ...base, radius, step: (card * (w < 640 ? 1.1 : 1.06)) / radius };
};

/** Rounds to 2 decimals, so server and browser write the same style text. */
const r2 = (n: number) => Math.round(n * 100) / 100 || 0;

/** Maps a value through matching stops, like a tiny keyframe lookup. */
const lerp = (v: number, from: number[], to: number[]): number => {
  const at = (list: number[], i: number) => list[i] ?? 0;
  if (v <= at(from, 0)) return at(to, 0);
  for (let i = 1; i < from.length; i++) {
    const f0 = at(from, i - 1), f1 = at(from, i), t0 = at(to, i - 1), t1 = at(to, i);
    if (v <= f1) return f1 === f0 ? t1 : t0 + ((v - f0) / (f1 - f0)) * (t1 - t0);
  }
  return at(to, to.length - 1);
};

/** Mobile 2-col card: swipe sideways inside the card to browse all views, tap to jump straight to Back view. */
function MobileArrivalCard({
  s,
  onOpenQuickView,
}: {
  s: ArrivalSlide;
  onOpenQuickView: () => void;
}) {
  const { likes } = useBag();
  const card = cardFromSlide(s);
  const liked = likes.includes(card.id);
  const views = s.views?.length ? s.views : s.image ? [{ label: "Front", src: s.image, thumb: s.thumb ?? s.image, full: s.fit === "cover" }] : [];
  const hasMulti = views.length > 1;
  const backIdx = Math.max(0, views.findIndex((v) => v.label.toLowerCase() === "back"));
  const [viewAt, setViewAt] = useState(0);
  const trackRef = useRef<HTMLAnchorElement>(null);
  const scrollFrame = useRef(0);
  const programmatic = useRef(false);

  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);

  // The photos and the caption are real links to the dress page (long-press, share, new tab, Google);
  // a plain tap still flips the photo or opens the quick view.
  const onPhotoClick = (e: MouseEvent) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    onPhotoTap();
  };
  const onCaptionClick = (e: MouseEvent) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    onOpenQuickView();
  };

  const goView = (idx: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(views.length - 1, idx));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    programmatic.current = true;
    setViewAt(clamped);
    track.scrollTo({ left: clamped * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
    setTimeout(() => { programmatic.current = false; }, 380);
  };

  const onTrackScroll = () => {
    if (programmatic.current) return;
    cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      const track = trackRef.current;
      if (!track || !track.clientWidth) return;
      const next = Math.round(track.scrollLeft / track.clientWidth);
      setViewAt(Math.max(0, Math.min(views.length - 1, next)));
    });
  };

  const onPhotoTap = () => {
    if (!hasMulti) {
      onOpenQuickView();
      return;
    }
    const target = viewAt === 0 ? (backIdx > 0 ? backIdx : 1) : 0;
    goView(target);
  };

  const currentView = views[viewAt];
  const price = s.price ?? 0;
  const mrp = s.mrp ?? 0;

  return (
    <article className="arrival-mobile-card">
      <div className="mv-media">
        {views.length ? (
          <Link
            href={s.href}
            className="mv-track"
            ref={trackRef}
            draggable={false}
            onScroll={onTrackScroll}
            onClick={onPhotoClick}
            aria-label={hasMulti ? `${s.title}, showing ${currentView?.label ?? "Front"} view. Tap to toggle back view or swipe for more views.` : s.title}
            onKeyDown={(e) => {
              if (hasMulti && e.key === "ArrowRight") { e.preventDefault(); goView(viewAt + 1); }
              if (hasMulti && e.key === "ArrowLeft") { e.preventDefault(); goView(viewAt - 1); }
            }}
          >
            {views.map((v, i) => (
              // Keyed by slot, not by photo: the same photo may be in two slots.
              <div key={`${i}-${v.label}`} className={`mv-pane${v.full ? " is-full" : ""}`}>
                {/* A card is ~170px wide: the 600px photo is plenty. The section sits below the hero, so nothing here
                    loads early and competes with it; the second view loads when swiped near. */}
                <img
                  src={v.thumb ?? v.src}
                  alt={`${s.title} - ${v.label} view`}
                  draggable={false}
                  loading="lazy"
                  decoding="async"
                  fetchPriority={i === 0 ? "auto" : "low"}
                />
              </div>
            ))}
          </Link>
        ) : (
          <span className="photo-blank" />
        )}

        <span className="mv-new-pill">{s.soldOut ? "Sold out" : discountPercent(price, mrp) > 0 ? `−${discountPercent(price, mrp)}%` : "New"}</span>

        <button
          type="button"
          className={`card-heart mv-heart${liked ? " on" : ""}`}
          aria-pressed={liked}
          aria-label={liked ? `Remove ${s.title} from likes` : `Save ${s.title} to likes`}
          onClick={() => toggleLike(card)}
        >
          <HeartIcon />
        </button>

        <QuickPick card={card} className="mv-plus-pill" onOpen={onOpenQuickView} />
      </div>

      <Link href={s.href} className="mv-caption" onClick={onCaptionClick}>
        <strong>{s.title}</strong>
        {price > 0 && (
          <span className="mv-prices">
            <b>{rupees(price)}</b>
            {mrp > price && <s>{rupees(mrp)}</s>}
          </span>
        )}
      </Link>
    </article>
  );
}

/**
 * Paints the arch behind a product photo in the colour of the photo's own top corners, so the photo's
 * backdrop and the arch read as one surface and no box shows around the dress.
 */
function matchPhotoEdge(img: HTMLImageElement) {
  const card = img.closest<HTMLElement>(".stack-card");
  // Once per photo: the carousel re-renders on every drag frame.
  if (!card || !img.naturalWidth || card.dataset.edgeFor === img.currentSrc) return;
  card.dataset.edgeFor = img.currentSrc;
  try {
    const c = document.createElement("canvas");
    c.width = 2; c.height = 1;
    const x = c.getContext("2d", { willReadFrequently: true });
    if (!x) return;
    const w = img.naturalWidth * 0.06, h = img.naturalHeight * 0.05;
    x.drawImage(img, 0, 0, w, h, 0, 0, 1, 1);
    x.drawImage(img, img.naturalWidth - w, 0, w, h, 1, 0, 1, 1);
    const d = x.getImageData(0, 0, 2, 1).data;
    card.style.setProperty("--edge", `rgb(${(d[0]! + d[4]!) >> 1} ${(d[1]! + d[5]!) >> 1} ${(d[2]! + d[6]!) >> 1})`);
  } catch { /* a photo from another site cannot be read: the default arch colour stays */ }
}

/** Cards on a gentle curve on desktop; swipeable multi-view 2-col grid on mobile. */
export function ArrivalsCarousel({ slides: given }: { slides: ArrivalSlide[]; whatsapp?: string }) {
  const openQuickView = useQuickView();
  const { likes } = useBag();
  const repeat = Math.max(1, Math.ceil(7 / Math.max(given.length, 1)));
  const slides = Array.from({ length: repeat }, (_, r) => given.map((s) => ({ ...s, key: `${s.key}~${r}` }))).flat();
  const total = slides.length;
  const [progress, setProgress] = useState(0);
  const [frontView, setFrontView] = useState<Record<string, number>>({});
  const [size, setSize] = useState({ w: 1280, card: 256 });
  const stage = useRef<HTMLDivElement>(null);
  const live = useRef(0);
  const frame = useRef(0);
  const drag = useRef<{ x: number; start: number; lastX: number; lastT: number; v: number; moved: boolean } | null>(null);
  const cfg = configFor(size.w, size.card);

  useEffect(() => {
    const resize = () => setSize({ w: window.innerWidth, card: stage.current?.querySelector<HTMLElement>(".stack-card")?.offsetWidth || 256 });
    resize();
    window.addEventListener("resize", resize);
    return () => { window.removeEventListener("resize", resize); cancelAnimationFrame(frame.current); };
  }, []);

  const set = (p: number) => { live.current = p; setProgress(p); };

  /** Springs to a whole-number position (stiffness 200, damping 30). */
  const settle = useCallback((target: number) => {
    cancelAnimationFrame(frame.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { set(target); return; }
    let v = 0, last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      v += (-200 * (live.current - target) - 30 * v) * dt;
      const next = live.current + v * dt;
      if (Math.abs(next - target) < 0.001 && Math.abs(v) < 0.01) { set(target); return; }
      set(next);
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  const go = (by: number) => settle(Math.round(live.current) + by);

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(frame.current);
    drag.current = { x: e.clientX, start: live.current, lastX: e.clientX, lastT: e.timeStamp, v: 0, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
    if (!d.moved) return;
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.v = ((e.clientX - d.lastX) / dt) * 1000;
    d.lastX = e.clientX; d.lastT = e.timeStamp;
    set(d.start - dx / cfg.sensitivity);
  };
  const onUp = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved) { drag.current = null; return; }
    const shift = Math.max(-3, Math.min(3, Math.round(-(e.clientX - d.x) / cfg.distance - d.v / cfg.velocity)));
    settle(Math.round(d.start) + shift);
    setTimeout(() => { drag.current = null; }, 0);
  };

  const active = ((Math.round(progress) % total) + total) % total;
  const activeSlide = slides[active];
  const activeBaseKey = activeSlide ? activeSlide.key.split("~")[0]! : "";

  return (
    <>
      <div className="arrival-mobile" role="region" aria-label="New arrivals">
        <div className="arrival-mobile-track">
          {given.map((s) => (
            <MobileArrivalCard
              key={s.key}
              s={s}
              onOpenQuickView={() => openQuickView(s)}
            />
          ))}
        </div>
      </div>

      <div className="stack" role="group" aria-roledescription="carousel" aria-label="New arrivals"
        onKeyDown={(e) => { if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); }}>
        <div className="stack-wrap">
          <button type="button" className="stack-arrow prev" aria-label="Previous new arrival" onClick={() => go(-1)}>
            <ChevronLeftIcon />
          </button>

          <div className="stack-stage" ref={stage} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
            {slides.map((s, i) => {
              let o = (i - progress) % total;
              if (o > total / 2) o -= total;
              if (o < -total / 2) o += total;
              const a = Math.abs(o);
              const turn = o * cfg.step;
              const style = {
                transform: `translate3d(${r2(cfg.radius * Math.sin(turn))}px, 0px, ${r2(cfg.radius * (1 - Math.cos(turn)))}px) rotateY(${r2((-turn * 180) / Math.PI)}deg)`,
                opacity: r2(lerp(o, [-total / 2, -total / 2 + 0.5, 0, total / 2 - 0.5, total / 2], [0, 1, 1, 1, 0])),
                zIndex: Math.round(100 - a * 10),
                "--shade": r2(lerp(a, [0, 0.5, 3], [0, 0.08, 0.2])),
                "--text": r2(lerp(a, [0, 0.5], [1, 0])),
                "--bg": s.bg,
              } as CSSProperties;
              const front = i === active;
              const baseKey = s.key.split("~")[0]!;
              const match = given.find((g) => g.key === baseKey) ?? s;
              const picked = s.views?.length ? s.views[frontView[baseKey] ?? 0] ?? s.views[0] : undefined;
              // Cards are about 260px wide: the 600px photo is sharp even on a 2x screen.
              const src = picked ? picked.thumb ?? picked.src : s.thumb ?? s.image;
              const isFull = picked ? Boolean(picked.full) : s.fit === "cover";
              const card = cardFromSlide(match);
              const liked = likes.includes(card.id);
              const off = discountPercent(s.price, s.mrp);
              return (
                <div
                  key={s.key}
                  className={`stack-card${isFull ? " cover" : " contain"}${s.views?.length ? " is-studio" : ""}`}
                  style={style}
                  aria-hidden={!front || undefined}
                >
                  <Link
                    href={s.href}
                    className="stack-hit"
                    draggable={false}
                    tabIndex={front ? 0 : -1}
                    aria-label={s.title}
                    onClick={(e) => {
                      if (drag.current?.moved) { e.preventDefault(); return; }
                      if (!front) { e.preventDefault(); settle(Math.round(live.current) + Math.round(o)); return; }
                      // Ctrl/cmd-click, middle-click: the dress page, like any link.
                      if (!isPlainClick(e)) return;
                      if (s.views?.length) {
                        e.preventDefault();
                        const cur = frontView[baseKey] ?? 0;
                        const back = Math.max(1, s.views.findIndex((v) => v.label.toLowerCase() === "back"));
                        setFrontView((old) => ({ ...old, [baseKey]: cur === 0 ? back : 0 }));
                        return;
                      }
                      // A plain tap opens the quick view popup.
                      const match = given.find((g) => g.key === baseKey);
                      if (match) { e.preventDefault(); openQuickView(match); }
                    }}
                  >
                    {src ? <img src={src} alt="" draggable={false} loading="lazy" decoding="async" onLoad={(e) => matchPhotoEdge(e.currentTarget)} ref={(el) => { if (el?.complete) matchPhotoEdge(el); }} /> : <span className="photo-blank" />}
                    {!s.views?.length && (
                      <span className="stack-text"><strong>{s.title}</strong><small>{s.description}</small></span>
                    )}
                  </Link>
                  {/* A thin inner line that follows the arch, like a carved window frame. */}
                  <span className="stack-frame" aria-hidden="true" />
                  <span className="stack-badge">{s.soldOut ? "Sold out" : s.badge || (off > 0 ? `−${off}%` : "New")}</span>
                  {front && (
                    <>
                      <button
                        type="button"
                        className={`card-heart stack-heart${liked ? " on" : ""}`}
                        aria-pressed={liked}
                        aria-label={liked ? `Remove ${s.title} from likes` : `Save ${s.title} to likes`}
                        onClick={(e) => { e.stopPropagation(); toggleLike(card); }}
                      >
                        <HeartIcon />
                      </button>
                      <QuickPick card={card} className="stack-plus" onOpen={() => { const match = given.find((g) => g.key === baseKey); if (match) openQuickView(match); }} />
                    </>
                  )}
                </div>
              );
            })}
          </div>

          <button type="button" className="stack-arrow next" aria-label="Next new arrival" onClick={() => go(1)}>
            <ChevronRightIcon />
          </button>
        </div>

        {activeSlide && (
          <div className="stack-meta">
            <button
              type="button"
              className="stack-caption"
              onClick={() => {
                const match = given.find((g) => g.key === activeBaseKey);
                if (match) openQuickView(match);
              }}
            >
              <strong>{activeSlide.title}</strong>
              {(activeSlide.price ?? 0) > 0 && (
                <span className="stack-prices">
                  <b>{rupees(activeSlide.price!)}</b>
                  {(activeSlide.mrp ?? 0) > activeSlide.price! && <s>{rupees(activeSlide.mrp!)}</s>}
                </span>
              )}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
