"use client";

import { useState } from "react";
import { photoUrl, rupees } from "@/lib/format";
import { cardFromSlide, discountPercent } from "@/lib/quick-view";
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
  initialSub,
  collectionName,
  card,
}: {
  collectionSlug: string;
  entries: ArrivalSlide[];
  /** The collection's varieties, set in admin. */
  varieties: Variety[];
  /** Photo for the round "All" chip. */
  allPhoto: string | null;
  initialSub?: string;
  collectionName: string;
  /** The collection's landing card; a picked variety shows its own. */
  card: Card;
}) {
  // Only varieties that have a dress in them get a chip.
  const subs = varieties
    .filter((s) => entries.some((e) => e.subcategories?.includes(s.slug)))
    .map((s) => ({ ...s, photo: photoUrl(s.photo || null) ?? entries.find((e) => e.subcategories?.includes(s.slug))?.image ?? "" }));
  const config = subs.length ? { allPhoto: allPhoto ?? entries[0]?.image ?? "", items: subs } : undefined;
  const validInitial = config?.items.some((s) => s.slug === initialSub) ? initialSub! : "all";
  const [activeSub, setActiveSub] = useState(validInitial);
  const openQuickView = useQuickView();
  const { likes } = useBag();

  const activeObj = config?.items.find((s) => s.slug === activeSub);

  const selectSub = (slug: string) => {
    setActiveSub(slug);
    const url = slug === "all" ? `/collections/${encodeURIComponent(collectionSlug)}` : `/collections/${encodeURIComponent(collectionSlug)}?sub=${encodeURIComponent(slug)}`;
    window.history.replaceState(null, "", url);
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
        <div className="ajio-strip" role="tablist" aria-label="Varieties in this collection">
          <button
            type="button"
            role="tab"
            className={`ajio-chip${activeSub === "all" ? " on" : ""}`}
            aria-selected={activeSub === "all"}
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
                role="tab"
                className={`ajio-chip${on ? " on" : ""}`}
                aria-selected={on}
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
          {shown.map((item) => {
            const cover = item.views?.[0]?.src ?? item.image;
            const fullBleed = item.fit === "cover";
            const off = discountPercent(item.price, item.mrp);
            const pillText = item.soldOut ? "Sold out" : off > 0 ? `−${off}%` : item.badge;
            const pCard = cardFromSlide(item);
            const liked = likes.includes(pCard.id);

            return (
              <article className="col-card" key={item.key}>
                <div
                  className={`col-card-stage${fullBleed ? " is-full" : ""}`}
                  style={{ background: item.bg ?? "#ffffff" }}
                  onClick={() => openQuickView(item)}
                >
                  {cover && <img src={cover} alt={item.title} loading="lazy" decoding="async" />}
                  {pillText && <span className="col-badge">{pillText}</span>}
                  <button
                    type="button"
                    className={`card-heart col-heart${liked ? " on" : ""}`}
                    aria-pressed={liked}
                    aria-label={liked ? `Remove ${item.title} from likes` : `Save ${item.title} to likes`}
                    onClick={(e) => { e.stopPropagation(); toggleLike(pCard); }}
                  >
                    <HeartIcon />
                  </button>
                  <QuickPick card={pCard} className="col-plus" onOpen={() => openQuickView(item)} />
                </div>
                <button type="button" className="col-card-foot" onClick={() => openQuickView(item)}>
                  <strong className="col-card-title">{item.title}</strong>
                  <span className="col-card-prices">
                    {item.price ? <b>{rupees(item.price)}</b> : <b>Ask price</b>}
                    {item.mrp && item.price && item.mrp > item.price ? <s>{rupees(item.mrp)}</s> : null}
                  </span>
                </button>
              </article>
            );
          })}


        </div>
      ) : (
        <p className="empty">Nothing here right now. Try another variety above or check back soon.</p>
      )}
    </>
  );
}
