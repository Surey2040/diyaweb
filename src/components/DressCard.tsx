"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { dressPath } from "@/lib/dress-url";
import { priceText } from "@/lib/format";
import { isPlainClick, slideFromCard } from "@/lib/quick-view";
import type { ProductCard } from "@/lib/queries";
import { toggleLike, useBag } from "./bag-store";
import { HeartIcon } from "./icons";
import { Photo } from "./Photo";
import { QuickPick } from "./QuickPick";
import { useQuickView } from "./ShopFrame";

export function LikeButton({ card, hidden }: { card: ProductCard; hidden?: boolean }) {
  const liked = useBag().likes.includes(card.id);
  return (
    <button type="button" className="icon-btn like" aria-label={`Like ${card.name}`} aria-pressed={liked} tabIndex={hidden ? -1 : undefined} onClick={() => toggleLike(card)}>
      <HeartIcon />
    </button>
  );
}

/** `copy` marks the repeated cards that only fill the moving catalogue. */
export function DressCard({ card, copy = false }: { card: ProductCard & { description?: string }; copy?: boolean }) {
  const liked = useBag().likes.includes(card.id);
  const openQuickView = useQuickView();
  // A plain tap opens the quick view popup; ctrl/cmd-click still opens the full page in a new tab.
  const quickView = (e: MouseEvent) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    openQuickView(slideFromCard(card));
  };
  const tabIndex = copy ? -1 : undefined;
  return (
    <article className={copy ? "card copy" : "card"} aria-hidden={copy || undefined}>
      <div className="photo">
        <Link href={dressPath(card.id, card.name)} tabIndex={tabIndex} aria-label={card.name} onClick={quickView}><Photo id={card.photo} alt={card.name} /></Link>
        <button
          type="button"
          className={`card-heart like${liked ? " on" : ""}`}
          aria-label={liked ? `Remove ${card.name} from likes` : `Save ${card.name} to likes`}
          aria-pressed={liked}
          tabIndex={tabIndex}
          onClick={() => toggleLike(card)}
        >
          <HeartIcon />
        </button>
        <QuickPick card={card} className="card-plus" tabIndex={tabIndex} />
      </div>
      <div className="info">
        <Link href={dressPath(card.id, card.name)} tabIndex={tabIndex} className="info-link" onClick={quickView}>
          <h3>{card.name}</h3>
          <span>{card.inStock ? priceText(card.price) : "Sold out"}</span>
        </Link>
      </div>
    </article>
  );
}
