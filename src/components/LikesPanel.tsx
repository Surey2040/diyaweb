"use client";

import Link from "next/link";
import { priceText } from "@/lib/format";
import { slideFromCard } from "@/lib/quick-view";
import { addToBag, toggleLike, useBag } from "./bag-store";
import { Photo } from "./Photo";
import { useOpenPanel, useQuickView } from "./ShopFrame";

export function LikesPanel() {
  const { likes, cards } = useBag();
  const openPanel = useOpenPanel();
  const openQuickView = useQuickView();
  if (!likes.length) return <p className="empty">Tap the heart on a dress and it waits for you here.</p>;

  return likes.map((id) => {
    const card = cards[id];
    if (!card) return null;
    const isDb = id > 0;
    const quickPick = () => openQuickView(slideFromCard(card));

    return (
      <div className="line" key={id}>
        <Photo id={card.photo} alt={card.name} />
        <div className="line-main">
          <div className="line-top">
            {isDb ? (
              <Link href={`/dress/${id}`} onClick={() => openPanel(null)}>{card.name}</Link>
            ) : (
              <button type="button" className="likes-link" onClick={quickPick}>{card.name}</button>
            )}
            <span>{card.inStock ? priceText(card.price) : "Sold out"}</span>
          </div>
          <div className="row">
            {card.inStock && (
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  if (card.sizes.length > 0) quickPick();
                  else { addToBag(card); openPanel("bag"); }
                }}
              >
                {card.sizes.length > 0 ? "Pick size & add" : "Add to bag"}
              </button>
            )}
            <button type="button" className="plain" aria-label={`Remove ${card.name} from likes`} onClick={() => toggleLike(card)}>Remove</button>
          </div>
        </div>
      </div>
    );
  });
}
