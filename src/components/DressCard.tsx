"use client";

import Link from "next/link";
import { priceText } from "@/lib/format";
import type { ProductCard } from "@/lib/queries";
import { addToBag, toggleLike, useBag } from "./bag-store";
import { HeartIcon, PlusIcon } from "./icons";
import { Photo } from "./Photo";
import { useOpenPanel } from "./ShopFrame";

export function LikeButton({ card, hidden }: { card: ProductCard; hidden?: boolean }) {
  const liked = useBag().likes.includes(card.id);
  return (
    <button type="button" className="icon-btn like" aria-label={`Like ${card.name}`} aria-pressed={liked} tabIndex={hidden ? -1 : undefined} onClick={() => toggleLike(card)}>
      <HeartIcon />
    </button>
  );
}

/** `copy` marks the repeated cards that only fill the moving catalogue. */
export function DressCard({ card, copy = false }: { card: ProductCard; copy?: boolean }) {
  const openPanel = useOpenPanel();
  const tabIndex = copy ? -1 : undefined;
  return (
    <article className={copy ? "card copy" : "card"} aria-hidden={copy || undefined}>
      <div className="photo">
        <Link href={`/dress/${card.id}`} tabIndex={tabIndex} aria-label={card.name}><Photo id={card.photo} alt={card.name} /></Link>
        <LikeButton card={card} hidden={copy} />
      </div>
      <div className="info">
        <div><h3>{card.name}</h3><span>{card.inStock ? priceText(card.price) : "Sold out"}</span></div>
        {card.inStock && (
          <button type="button" className="icon-btn add" aria-label={`Add ${card.name} to bag`} tabIndex={tabIndex} onClick={() => { addToBag(card); openPanel("bag"); }}>
            <PlusIcon />
          </button>
        )}
      </div>
    </article>
  );
}
