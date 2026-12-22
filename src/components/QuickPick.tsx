"use client";

import { slideFromCard } from "@/lib/quick-view";
import type { ProductCard } from "@/lib/queries";
import { PlusIcon } from "./icons";
import { useQuickView } from "./ShopFrame";

/**
 * The "+" on a dress photo: opens the dress's details popup, where the size is picked and the dress added.
 * `onOpen` lets a card open its own richer slide; by default the popup is built from the card.
 * `className` keeps each card's own placement of the button.
 */
export function QuickPick({ card, className, tabIndex, onOpen }: { card: ProductCard; className: string; tabIndex?: number; onOpen?: () => void }) {
  const openQuickView = useQuickView();
  if (!card.inStock) return null;
  return (
    <button
      type="button"
      className={`${className} qp-btn`}
      aria-label={`Details and sizes for ${card.name}`}
      tabIndex={tabIndex}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        if (onOpen) onOpen();
        else openQuickView(slideFromCard(card));
      }}
    >
      <PlusIcon />
    </button>
  );
}

/**
 * A small copy of the photo arcs from `from` into the bag, which then bumps.
 * It aims at the shop's bag button when that is on screen and not hidden under the open popup;
 * otherwise (the full-page popup on phones) at `fallback`, such as the popup's own "Add to bag" button.
 */
export function flyToBag(src: string, from: DOMRect, fallback?: HTMLElement | null) {
  const dialog = document.querySelector<HTMLDialogElement>("dialog[open]");
  const shell = dialog?.querySelector(".qv-shell")?.getBoundingClientRect();
  const covered = (r: DOMRect) => !!shell && r.left < shell.right && r.right > shell.left && r.top < shell.bottom && r.bottom > shell.top;
  const shopBag = [...document.querySelectorAll<HTMLElement>('.m-dock-item[aria-label^="Open bag"], .nav .bag-btn')]
    .find((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && !covered(r); });
  const bag = shopBag ?? fallback;
  if (!bag) return;
  const bump = () => { bag.classList.remove("qp-bump"); void bag.offsetWidth; bag.classList.add("qp-bump"); };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { bump(); return; }

  const to = bag.getBoundingClientRect();
  const size = 54;
  const x0 = from.left + from.width / 2 - size / 2;
  const y0 = from.top + from.height / 2 - size / 2;
  const dx = to.left + to.width / 2 - size / 2 - x0;
  const dy = to.top + to.height / 2 - size / 2 - y0;
  const img = document.createElement("img");
  img.src = src;
  img.alt = "";
  img.className = "qp-fly";
  Object.assign(img.style, { left: `${x0}px`, top: `${y0}px`, width: `${size}px`, height: `${size}px` });
  // Inside the open popup it must sit in the popup's top layer, or the popup would hide it.
  (dialog ?? document.body).append(img);
  const lift = Math.min(dy, 0) - 90;
  img.animate(
    [
      { transform: "translate(0, 0) scale(.6) rotate(0deg)", opacity: 0 },
      { transform: "translate(0, -14px) scale(1.05) rotate(-6deg)", opacity: 1, offset: 0.18 },
      { transform: `translate(${dx * 0.55}px, ${lift}px) scale(.8) rotate(8deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${dx}px, ${dy}px) scale(.2) rotate(0deg)`, opacity: 0.4 },
    ],
    { duration: 820, easing: "cubic-bezier(.45, 0, .3, 1)" },
  ).onfinish = () => { img.remove(); bump(); };
}
