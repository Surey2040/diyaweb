"use client";

import Link from "next/link";
import { priceText } from "@/lib/format";
import { slideFromCard } from "@/lib/quick-view";
import type { ProductCard } from "@/lib/queries";
import { toggleLike, useBag } from "./bag-store";
import { HeartIcon, PlusIcon } from "./icons";
import { Photo } from "./Photo";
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
  const openQuickView = useQuickView();
  const liked = useBag().likes.includes(card.id);
  const tabIndex = copy ? -1 : undefined;
  return (
    <article className={copy ? "card copy" : "card"} aria-hidden={copy || undefined}>
      <div className="photo">
        <Link href={`/dress/${card.id}`} tabIndex={tabIndex} aria-label={card.name}><Photo id={card.photo} alt={card.name} /></Link>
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
        {card.inStock && (
          <button
            type="button"
            className="card-plus"
            aria-label={`Quick view ${card.name}`}
            tabIndex={tabIndex}
            onClick={() => openQuickView(slideFromCard(card))}
          >
            <PlusIcon />
          </button>
        )}
      </div>
      <div className="info">
        <Link href={`/dress/${card.id}`} tabIndex={tabIndex} className="info-link">
          <h3>{card.name}</h3>
          <span>{card.inStock ? priceText(card.price) : "Sold out"}</span>
        </Link>
      </div>
    </article>
  );
}
