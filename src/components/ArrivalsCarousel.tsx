"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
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
  /** This dress's colour in words ("Black"), and the word shared by every colour of the same dress. */
  colourName?: string;
  colourGroup?: string;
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
 * New arrivals as cards: two to a row on phones; on laptops one row of as many as fit, scrolled sideways
 * (trackpad, shift+wheel or the arrows), so the section stays one screen tall.
 */
export function ArrivalsCarousel({ slides }: { slides: ArrivalSlide[]; whatsapp?: string }) {
  const openQuickView = useQuickView();
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = () => {
    const el = track.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const go = (dir: number) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="arrival-mobile" role="region" aria-label="New arrivals">
      <button type="button" className="arrival-arrow prev" aria-label="Earlier new arrivals" disabled={edges.start} onClick={() => go(-1)}>
        <ChevronLeftIcon />
      </button>
      <div className="arrival-mobile-track" ref={track} onScroll={measure}>
        {slides.map((s) => (
          <MobileArrivalCard key={s.key} s={s} onOpenQuickView={() => openQuickView(s)} />
        ))}
      </div>
      <button type="button" className="arrival-arrow next" aria-label="More new arrivals" disabled={edges.end} onClick={() => go(1)}>
        <ChevronRightIcon />
      </button>
    </div>
  );
}