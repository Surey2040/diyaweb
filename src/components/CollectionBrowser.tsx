"use client";

import { useState } from "react";
import { rupees } from "@/lib/format";
import { ALL_SHOWCASE_ITEMS, COLLECTION_SUBCATEGORIES } from "@/lib/collection-catalog";
import { cardFromSlide, discountPercent } from "@/lib/quick-view";
import type { CollectionProductCard } from "@/lib/queries";
import { toggleLike, useBag } from "./bag-store";
import { DressCard } from "./DressCard";
import { HeartIcon, PlusIcon } from "./icons";
import { useQuickView } from "./ShopFrame";

export function CollectionBrowser({
  collectionSlug,
  entries,
  initialSub,
}: {
  collectionSlug: string;
  entries: CollectionProductCard[];
  initialSub?: string;
}) {
  const config = COLLECTION_SUBCATEGORIES[collectionSlug];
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

  const filteredDb = activeSub === "all" || !activeObj
    ? entries
    : entries.filter((e) => {
        const hay = `${e.name} ${e.description}`.toLowerCase();
        return activeObj.keywords.some((kw) => hay.includes(kw));
      });

  const filteredShowcase = ALL_SHOWCASE_ITEMS.filter((item) => {
    if (activeSub === "all") return item.collection === collectionSlug;
    return item.subcategories.includes(activeSub);
  });

  const totalCount = filteredDb.length + filteredShowcase.length;

  return (
    <>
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
          {filteredShowcase.map((item) => {
            const cover = item.views?.[0]?.src ?? item.image;
            const fullBleed = item.fit === "cover";
            const off = discountPercent(item.price, item.mrp);
            const pillText = item.badge === "New" ? "New" : off > 0 ? `−${off}%` : item.badge;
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
                  <button
                    type="button"
                    className="col-plus"
                    aria-label={`Quick view ${item.title}`}
                    onClick={(e) => { e.stopPropagation(); openQuickView(item); }}
                  >
                    <PlusIcon />
                  </button>
                </div>
                <button type="button" className="col-card-foot" onClick={() => openQuickView(item)}>
                  <strong className="col-card-title">{item.title}</strong>
                  <span className="col-card-prices">
                    {item.price !== undefined && <b>{rupees(item.price)}</b>}
                    {item.mrp !== undefined && <s>{rupees(item.mrp)}</s>}
                  </span>
                </button>
              </article>
            );
          })}

          {filteredDb.map((card) => <DressCard key={card.id} card={card} />)}
        </div>
      ) : (
        <p className="empty">Nothing here right now. Try another variety above or check back soon.</p>
      )}
    </>
  );
}
