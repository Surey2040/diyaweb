"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { MouseEvent } from "react";
import { photoUrl, rupees } from "@/lib/format";
import { cardFromSlide, coverOf, discountPercent, isPlainClick } from "@/lib/quick-view";
import type { ArrivalSlide } from "./ArrivalsCarousel";
import { toggleLike, useBag } from "./bag-store";
import { HeartIcon } from "./icons";
import { QuickPick } from "./QuickPick";
import { useQuickView } from "./ShopFrame";

export type Variety = { slug: string; name: string; photo: string; banner?: string | null; bannerLine?: string };
type Card = { photo: string | null; line: string };

export function CollectionBrowser({
  collectionSlug,
  entries,
  varieties,
  allPhoto,
  collectionName,
  card,
}: {
  collectionSlug: string;
  entries: ArrivalSlide[];
  /** The collection's varieties, set in admin. */
  varieties: Variety[];
  /** Photo for the round "All" chip. */
  allPhoto: string | null;
  collectionName: string;
  /** The collection's landing card; a picked variety shows its own. */
  card: Card;
}) {
  // Only varieties that have a dress in them get a chip.
  const subs = varieties
    .filter((s) => entries.some((e) => e.subcategories?.includes(s.slug)))
    .map((s) => {
      const first = entries.find((e) => e.subcategories?.includes(s.slug));
      return { ...s, photo: photoUrl(s.photo || null) ?? (first ? coverOf(first) : null) ?? "" };
    });
  const config = subs.length ? { allPhoto: allPhoto ?? (entries[0] ? coverOf(entries[0]) : null) ?? "", items: subs } : undefined;
  // The address is the one record of the picked variety: a pick adds a history step (pushState, which Next keeps in
  // step with useSearchParams), so Back and Forward go through the varieties like pages. An unknown ?sub= shows all.
  const asked = useSearchParams().get("sub") ?? "";
  const activeSub = config?.items.some((s) => s.slug === asked) ? asked : "all";
  const activeObj = config?.items.find((s) => s.slug === activeSub);

  const selectSub = (slug: string) => {
    if (slug === activeSub) return;
    const url = slug === "all" ? `/collections/${encodeURIComponent(collectionSlug)}` : `/collections/${encodeURIComponent(collectionSlug)}?sub=${encodeURIComponent(slug)}`;
    window.history.pushState(null, "", url);
  };

  const shown = activeObj ? entries.filter((e) => e.subcategories?.includes(activeObj.slug)) : entries;
  const totalCount = shown.length;
  // The picked variety's card photo: its own card photo, else its chip photo, else the collection's card.
  const cardPhoto = activeObj ? activeObj.banner ?? (activeObj.photo || card.photo) : card.photo;
  const cardLine = activeObj ? activeObj.bannerLine || "" : card.line;

  return (
    <>
      <section className="col-banner" aria-label={activeObj ? activeObj.name : collectionName}>
        {cardPhoto && <img key={cardPhoto} className="col-banner-photo" src={cardPhoto} alt="" fetchPriority="high" decoding="async" />}
        <div key={activeSub} className="col-banner-text">
          <span className="col-banner-eyebrow">{activeObj ? collectionName : "Diya Closet"}</span>
          <strong className="col-banner-name">{activeObj ? activeObj.name : collectionName}</strong>
          {cardLine && <span className="col-banner-line">{cardLine}</span>}
          <span className="col-banner-count">{totalCount} {totalCount === 1 ? "piece" : "pieces"}</span>
        </div>
      </section>
      {config && (
        // Filter buttons (the picked one pressed), not tabs: the grid below is the same list, filtered.
        <div className="ajio-strip" role="group" aria-label="Varieties in this collection">
          <button
            type="button"
            className={`ajio-chip${activeSub === "all" ? " on" : ""}`}
            aria-pressed={activeSub === "all"}
            onClick={() => selectSub("all")}
          >
            <span className="ajio-circle">
              <img src={config.allPhoto} alt="" loading="eager" decoding="async" />
            </span>
            <span className="ajio-label">All</span>
          </button>

          {config.items.map((sub) => {
            const on = activeSub === sub.slug;
            return (
              <button
                key={sub.slug}
                type="button"
                className={`ajio-chip${on ? " on" : ""}`}
                aria-pressed={on}
                onClick={() => selectSub(sub.slug)}
              >
                <span className="ajio-circle">
                  <img src={sub.photo} alt="" loading="eager" decoding="async" />
                </span>
                <span className="ajio-label">{sub.name}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="col-meta">
        <span>{activeObj ? activeObj.name : "All styles"}</span>
        <span>{totalCount} {totalCount === 1 ? "piece" : "pieces"}</span>
      </div>

      {totalCount > 0 ? (
        <div className="grid wide">
          {shown.map((item) => <ColCard key={item.key} item={item} />)}


        </div>
      ) : (
        <p className="empty">Nothing here right now. Try another variety above or check back soon.</p>
      )}
    </>
  );
}

/** One dress in a shop grid: photo with badge, heart and "+", then name and price. Tapping opens its details popup. */
export function ColCard({ item }: { item: ArrivalSlide }) {
  const openQuickView = useQuickView();
  const { likes } = useBag();
  const cover = coverOf(item);
  const off = discountPercent(item.price, item.mrp);
  const pillText = item.soldOut ? "Sold out" : off > 0 ? `−${off}%` : item.badge;
  const pCard = cardFromSlide(item);
  const liked = likes.includes(pCard.id);

  // Photo and caption are real links to the dress page; a plain tap opens the quick view instead.
  const open = (e: MouseEvent) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    openQuickView(item);
  };

  return (
    <article className="col-card">
      <div className={`col-card-stage${item.fit === "cover" ? " is-full" : ""}`} style={{ background: item.bg ?? "#ffffff" }}>
        {/* The caption below is the same link with words, so keyboards and screen readers get one stop, not two. */}
        <Link href={item.href} className="col-card-link" tabIndex={-1} aria-hidden="true" draggable={false} onClick={open}>
          {cover && <img src={cover} alt={item.title} loading="lazy" decoding="async" />}
        </Link>
        {pillText && <span className="col-badge">{pillText}</span>}
        <button
          type="button"
          className={`card-heart col-heart${liked ? " on" : ""}`}
          aria-pressed={liked}
          aria-label={liked ? `Remove ${item.title} from likes` : `Save ${item.title} to likes`}
          onClick={() => toggleLike(pCard)}
        >
          <HeartIcon />
        </button>
        <QuickPick card={pCard} className="col-plus" onOpen={() => openQuickView(item)} />
      </div>
      <Link href={item.href} className="col-card-foot" onClick={open}>
        <strong className="col-card-title">{item.title}</strong>
        <span className="col-card-prices">
          {item.price ? <b>{rupees(item.price)}</b> : <b>Ask price</b>}
          {item.mrp && item.price && item.mrp > item.price ? <s>{rupees(item.mrp)}</s> : null}
        </span>
      </Link>
    </article>
  );
}