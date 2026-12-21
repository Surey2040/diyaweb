"use client";

import { useState } from "react";
import { addToBag } from "@/components/bag-store";
import { LikeButton } from "@/components/DressCard";
import { useOpenPanel } from "@/components/ShopFrame";
import { SizePicker } from "@/components/SizePicker";
import type { ProductCard } from "@/lib/queries";

export function AddToBag({ card }: { card: ProductCard }) {
  const openPanel = useOpenPanel();
  const [size, setSize] = useState("");
  const [error, setError] = useState("");

  function add() {
    if (card.sizes.length && !size) return setError("Pick a size first.");
    addToBag(card, size);
    openPanel("bag");
  }

  return (
    <div className="buy">
      {card.sizes.length > 0 && <SizePicker sizes={card.sizes} value={size} onPick={(s) => { setSize(s); setError(""); }} />}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        {card.inStock ? <button type="button" className="btn" onClick={add}>Add to bag</button> : <p>Sold out</p>}
        <LikeButton card={card} />
      </div>
    </div>
  );
}
