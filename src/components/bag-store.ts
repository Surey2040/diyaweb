"use client";

import { useSyncExternalStore } from "react";
import { dropGone, fetchCards } from "@/lib/card-refresh";
import { BAG_FULL, MAX_PIECES, piecesIn } from "@/lib/order-rules";
import type { ProductCard } from "@/lib/queries";
import { cleanSavedBag, EMPTY_BAG, freeSizeCard, MAX_LIKES, tidyLines as tidy, type BagLine, type SavedBag as State } from "@/lib/saved-bag";

export { freeSizeCard, MAX_LIKES, type BagLine };

const KEY = "diya-closet";
const EMPTY = EMPTY_BAG;

let state: State | undefined;
const listeners = new Set<() => void>();

/** The saved bag, checked and put right as it is read (see src/lib/saved-bag.ts). */
function read(): State {
  try {
    return cleanSavedBag(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    // Storage is blocked or the saved text is not JSON at all: start with an empty bag.
    return EMPTY;
  }
}
const current = () => (state ??= read());

function update(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The bag still works until the page closes.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    state = undefined;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const useBag = () => useSyncExternalStore(subscribe, current, () => EMPTY);

const same = (a: BagLine, b: BagLine) => a.id === b.id && a.size === b.size;

/** Likes or unlikes a dress. Returns false when the likes are full (MAX_LIKES) and nothing changed. */
export function toggleLike(card: ProductCard): boolean {
  const s = current();
  const liked = s.likes.includes(card.id);
  if (!liked && s.likes.length >= MAX_LIKES) {
    say(`You can keep up to ${MAX_LIKES} likes. Remove some to add more.`);
    return false;
  }
  const likes = liked ? s.likes.filter((id) => id !== card.id) : [...s.likes, card.id];
  update({ ...s, likes, cards: { ...s.cards, [card.id]: card } });
  return true;
}

/**
 * Adds one piece. Returns false when the bag already holds MAX_PIECES (the most one order may hold, the same
 * limit the server checks): nothing changes and a message says to remove some or ask on WhatsApp.
 */
export function addToBag(card: ProductCard, size = ""): boolean {
  const s = current();
  if (piecesIn(s.bag) >= MAX_PIECES) {
    say(BAG_FULL);
    return false;
  }
  // A free-size dress never carries a size.
  update({ ...s, bag: tidy([...s.bag, { id: card.id, size: freeSizeCard(card) ? "" : size, qty: 1 }]), cards: { ...s.cards, [card.id]: card } });
  return true;
}

/** Pass null to remove the line. A bigger quantity past MAX_PIECES in all is refused with the bag-full message. */
export function changeLine(line: BagLine, change: Partial<BagLine> | null) {
  const s = current();
  const bag = tidy(s.bag.flatMap((l) => (same(l, line) ? (change ? [{ ...l, ...change }] : []) : [l])));
  if (piecesIn(bag) > MAX_PIECES && piecesIn(bag) > piecesIn(s.bag)) {
    say(BAG_FULL);
    return;
  }
  update({ ...s, bag });
}

/**
 * After an order is saved: takes out only what was ordered (those sizes, that many pieces). Whatever was added
 * meanwhile, say in another tab, stays in the bag.
 */
export function removeOrdered(ordered: BagLine[]) {
  const s = current();
  const bag = s.bag.flatMap((l) => {
    const sent = ordered.filter((o) => same(o, l)).reduce((sum, o) => sum + o.qty, 0);
    return l.qty - sent > 0 ? [{ ...l, qty: l.qty - sent }] : [];
  });
  update({ ...s, bag });
}

/** Numbers each refresh: an answer that comes back after a newer refresh started is old and is left out. */
let refreshRun = 0;

/**
 * Gets today's prices and stock, in chunks (see src/lib/card-refresh.ts). Only dresses the server says are
 * deleted leave the bag and likes; ids it was not asked about, or a chunk that failed (offline), stay.
 */
export async function refreshCards() {
  const run = ++refreshRun;
  const before = current();
  const all = [...new Set([...before.likes, ...before.bag.map((l) => l.id)])];
  if (!all.length) return;
  // Ids below 1 belonged to dresses that were built into the old shop code. They live in the database now, under new ids.
  const ids = all.filter((id) => id > 0);
  const { cards, checked } = await fetchCards(ids, async (chunk) => {
    const response = await fetch(`/api/products?ids=${chunk.join(",")}`);
    return response.ok ? ((await response.json()) as ProductCard[]) : null;
  });
  // Two refreshes at once (the bag opened twice quickly): only the newest one's prices and stock are kept.
  if (run !== refreshRun) return;
  const s = current();
  const next = dropGone(s, checked, cards);
  // Say which dresses left the bag, so a shorter bag is never a mystery.
  const left = [...new Set(s.bag.filter((l) => !next.bag.some((n) => n.id === l.id)).map((l) => s.cards[l.id]?.name ?? "A dress"))];
  update({ ...next, cards: { ...s.cards, ...cards } });
  if (left.length) say(`${left.join(", ")} ${left.length === 1 ? "is" : "are"} no longer in the shop, so we took ${left.length === 1 ? "it" : "them"} out of your bag.`);
}

/*
 * "Buy now": one dress checked out on its own, through the same order form as the bag (saved, kept, then sent on
 * WhatsApp), without touching what is in the bag. Lives until the bag panel closes; never stored.
 */
export type BuyNow = { line: BagLine; card: ProductCard };
let buyNow: BuyNow | null = null;
const buyNowListeners = new Set<() => void>();
const setBuyNowState = (next: BuyNow | null) => { buyNow = next; buyNowListeners.forEach((l) => l()); };
const subscribeBuyNow = (listener: () => void) => { buyNowListeners.add(listener); return () => buyNowListeners.delete(listener); };
export const useBuyNow = () => useSyncExternalStore(subscribeBuyNow, () => buyNow, () => null);
/** Starts a Buy now checkout of one piece; open the bag panel after. */
export const startBuyNow = (card: ProductCard, size = "") => setBuyNowState({ line: { id: card.id, size, qty: 1 }, card });
export const endBuyNow = () => { if (buyNow) setBuyNowState(null); };

/* A short message for the shopper (like "likes are full"), shown by <BagNotice /> in the shop frame. */
let notice = { text: "", at: 0 };
const noticeListeners = new Set<() => void>();
function say(text: string) {
  notice = { text, at: Date.now() };
  noticeListeners.forEach((l) => l());
}
const subscribeNotice = (listener: () => void) => { noticeListeners.add(listener); return () => noticeListeners.delete(listener); };
const NO_NOTICE = { text: "", at: 0 };
export const useBagNotice = () => useSyncExternalStore(subscribeNotice, () => notice, () => NO_NOTICE);
