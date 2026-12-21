"use client";

import { useState, type CSSProperties } from "react";
import type { ProductCard } from "@/lib/queries";
import { DressCard } from "./DressCard";
import { PauseIcon, PlayIcon } from "./icons";

const FEWEST = 12; // enough cards to fill a wide screen

export function Catalogue({ cards }: { cards: ProductCard[] }) {
  const [moving, setMoving] = useState(true);
  if (!cards.length) return null;

  const half = Array.from({ length: Math.ceil(FEWEST / cards.length) }, () => cards).flat();
  return (
    <section className="catalogue" id="catalogue">
      <div className="wrap catalogue-head">
        <h2 className="title">The catalogue</h2>
        <button type="button" className="icon-btn outline big-btn" aria-label={moving ? "Pause the catalogue" : "Play the catalogue"} onClick={() => setMoving(!moving)}>
          {moving ? <PauseIcon /> : <PlayIcon />}
        </button>
      </div>
      <div className={moving ? "rail" : "rail stopped"}>
        <div className="track" style={{ "--time": `${half.length * 5}s` } as CSSProperties}>
          {[...half, ...half].map((card, i) => <DressCard key={i} card={card} copy={i >= cards.length} />)}
        </div>
      </div>
    </section>
  );
}
