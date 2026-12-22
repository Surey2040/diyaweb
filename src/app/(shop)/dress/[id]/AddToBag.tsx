"use client";

import { useState } from "react";
import { addToBag } from "@/components/bag-store";
import { LikeButton } from "@/components/DressCard";
import { useOpenPanel, useShopWhatsapp } from "@/components/ShopFrame";
import { SizePicker } from "@/components/SizePicker";
import { rupees, whatsappUrl } from "@/lib/format";
import type { ProductCard } from "@/lib/queries";

export function AddToBag({ card }: { card: ProductCard }) {
  const openPanel = useOpenPanel();
  const whatsapp = useShopWhatsapp();
  const [size, setSize] = useState("");
  const [needSize, setNeedSize] = useState(false);

  const needsPick = card.sizes.length > 0 && !size;

  function add() {
    if (needsPick) return setNeedSize(true);
    addToBag(card, size);
    openPanel("bag");
  }

  const expressMsg = [
    `Hi Diya Closet! I'd like to buy:`,
    `- ${card.name}${size ? `, Size ${size}` : ""}${card.price > 0 ? ` (${rupees(card.price)})` : ""}`,
    `Could you confirm availability?`,
  ].join("\n");
  const waHref = whatsapp && !needsPick ? whatsappUrl(whatsapp, expressMsg) : null;

  return (
    <div className="buy">
      {card.sizes.length > 0 && (
        <SizePicker sizes={card.sizes} value={size} onPick={(s) => { setSize(s); setNeedSize(false); }} />
      )}
      {needSize && <p className="gentle-hint" role="status">Choose your size above ✨</p>}
      <div className="row">
        {card.inStock ? (
          <>
            <button type="button" className="btn" onClick={add}>Add to bag</button>
            {waHref ? (
              <a className="btn light" href={waHref} target="_blank" rel="noopener">
                {card.price > 0 ? `Buy now · ${rupees(card.price)} ↗` : "Buy now ↗"}
              </a>
            ) : (
              whatsapp && (
                <button type="button" className="btn light" onClick={() => setNeedSize(true)}>
                  {card.price > 0 ? `Buy now · ${rupees(card.price)} ↗` : "Buy now ↗"}
                </button>
              )
            )}
          </>
        ) : (
          <p>Sold out</p>
        )}
        <LikeButton card={card} />
      </div>
    </div>
  );
}
