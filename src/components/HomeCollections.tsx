"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { coverOf } from "@/lib/quick-view";
import { useShopCatalog } from "./ShopFrame";

export type HomeCollection = { slug: string; name: string; photo: string | null };

/**
 * Collections as photo cards, under the hero. A card opens that collection's own page. Plain markup and CSS only
 * (see .rail in globals.css): no script runs here after the page loads, and the photos load only as they scroll near.
 */
export function HomeCollections({ collections }: { collections: HomeCollection[] }) {
  const catalog = useShopCatalog();

  // Every collection gets a card, even a new one with no dresses yet.
  const hangs = collections.map((c) => {
    const first = catalog.find((s) => s.collection === c.slug);
    return { ...c, photo: c.photo ?? (first ? coverOf(first) : null) };
  });

  // Laptop rows hold at most 4 cards and are kept even: 7 → 4 + 3, 5 → 3 + 2, 6 → 3 + 3, 9 → 3 + 3 + 3.
  // The shorter last row sits in the centre (CSS).
  const rows = Math.ceil(hangs.length / 4);
  const perRow = Math.max(1, Math.ceil(hangs.length / Math.max(rows, 1)));
  // Phones: always 3 to a row (7 → 3 + 3 + 1, 5 → 3 + 2, 4 → 3 + 1); the 1 or 2 left over sit in the centre.
  const rowsPhone = Math.ceil(hangs.length / 3);
  const perRowPhone = Math.max(1, Math.min(3, hangs.length));
  // Cards in each last row: when it is short, lotus motifs fill the empty room on its two sides.
  const last = hangs.length - (rows - 1) * perRow;
  const lastPhone = hangs.length - (rowsPhone - 1) * perRowPhone;
  // Wide laptops (1100px and up): rows of up to 6, kept even the same way (6 → one row, 7 → 4 + 3, 8 → 4 + 4).
  const rowsWide = Math.ceil(hangs.length / 6);
  const perRowWide = Math.max(1, Math.ceil(hangs.length / Math.max(rowsWide, 1)));
  const lastWide = hangs.length - (rowsWide - 1) * perRowWide;

  return (
    <nav
      className="rail"
      aria-label="Collections"
      data-short={rows > 1 && last < perRow ? "" : undefined}
      data-short-w={rowsWide > 1 && lastWide < perRowWide ? "" : undefined}
      data-short-m={rowsPhone > 1 && lastPhone < perRowPhone ? lastPhone : undefined}
      style={{ "--per4": perRow, "--last4": last, "--per6": perRowWide, "--last6": lastWide, "--per-m": perRowPhone, "--last-m": lastPhone } as CSSProperties}
    >
      <div className="rail-track">
        <span className="gap-lotus" aria-hidden="true" />
        <span className="gap-lotus is-right" aria-hidden="true" />
        {hangs.map((c) => (
          <Link key={c.slug} className="hang" href={`/collections/${encodeURIComponent(c.slug)}`}>
            <span className="hang-swing">
              <span className="garment">
                {c.photo && <img src={c.photo} alt="" loading="lazy" decoding="async" />}
              </span>
            </span>
            <span className="hang-name">{c.name}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
