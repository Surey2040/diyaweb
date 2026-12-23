"use client";

import { useState } from "react";
import { addToBag } from "@/components/bag-store";
import { LikeButton } from "@/components/DressCard";
import { useOpenPanel, useShopWhatsapp } from "@/components/ShopFrame";
import { SizePicker } from "@/components/SizePicker";
import { rupees, whatsappUrl } from "@/lib/format";
import type { ProductCard } from "@/lib/queries";
import { fewLeftFor } from "@/lib/quick-view";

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
  // The last few pieces of a size are asked for on WhatsApp, so the shop decides who gets them.
  const few = whatsapp && !needsPick ? fewLeftFor(card, size) : 0;
  const keepMsg = [
    `Hi Diya Closet! I'd like this dress (only ${few} left on the site):`,
    `- ${card.name}${size ? `, Size ${size}` : ""}${card.price > 0 ? ` (${rupees(card.price)})` : ""}`,
    `Could you keep it for me?`,
  ].join("\n");

  return (
    <div className="buy">
      {card.sizes.length > 0 && (
        <SizePicker sizes={card.sizes} value={size} onPick={(s) => { setSize(s); setNeedSize(false); }} />
      )}
      {needSize && <p className="gentle-hint" role="status">Choose your size above ✨</p>}
      {few > 0 && <p className="gentle-hint" role="status">Only {few} left{size ? ` in size ${size}` : ""}. Ask us on WhatsApp and we will keep it for you.</p>}
      <div className="row">
        {few > 0 && whatsapp ? (
          <a className="btn" href={whatsappUrl(whatsapp, keepMsg)} target="_blank" rel="noopener">Only {few} left · Ask on WhatsApp ↗</a>
        ) : card.inStock ? (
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
