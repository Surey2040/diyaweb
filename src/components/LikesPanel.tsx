"use client";

import Link from "next/link";
import { priceText } from "@/lib/format";
import { addToBag, toggleLike, useBag } from "./bag-store";
import { Photo } from "./Photo";
import { useOpenPanel } from "./ShopFrame";

export function LikesPanel() {
  const { likes, cards } = useBag();
  const openPanel = useOpenPanel();
  if (!likes.length) return <p className="empty">Tap the heart on a dress and it waits for you here.</p>;

  return likes.map((id) => {
    const card = cards[id];
    if (!card) return null;
    return (
      <div className="line" key={id}>
        <Photo id={card.photo} />
        <div className="line-main">
          <div className="line-top">
            <Link href={`/dress/${id}`} onClick={() => openPanel(null)}>{card.name}</Link>
            <span>{card.inStock ? priceText(card.price) : "Sold out"}</span>
          </div>
          <div className="row">
            {card.inStock && (
              <button type="button" className="btn small" onClick={() => { addToBag(card); openPanel("bag"); }}>Add to bag</button>
            )}
            <button type="button" className="plain" aria-label={`Remove ${card.name} from likes`} onClick={() => toggleLike(card)}>Remove</button>
          </div>
        </div>
      </div>
    );
  });
}
