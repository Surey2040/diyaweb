"use client";

import { useSyncExternalStore } from "react";
import type { ProductCard } from "@/lib/queries";

export type BagLine = { id: number; size: string; qty: number };
type State = { likes: number[]; bag: BagLine[]; cards: Record<number, ProductCard> };

const KEY = "diya-closet";
const EMPTY: State = { likes: [], bag: [], cards: {} };
export const MAX_QTY = 20;

let state: State | undefined;
const listeners = new Set<() => void>();

function read(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<State> | null;
    if (saved && Array.isArray(saved.likes) && Array.isArray(saved.bag) && saved.cards) {
      const { likes, bag, cards } = saved;
      return { likes: likes.filter((id) => cards[id]), bag: bag.filter((l) => cards[l.id] && l.qty > 0), cards };
    }
  } catch {
    // Storage is blocked or damaged: start with an empty bag.
  }
  return EMPTY;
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

/** Joins lines with the same dress and size. */
function tidy(bag: BagLine[]): BagLine[] {
  const out: BagLine[] = [];
  for (const line of bag) {
    const i = out.findIndex((l) => same(l, line));
    const found = out[i];
    if (found) out[i] = { ...found, qty: Math.min(MAX_QTY, found.qty + line.qty) };
    else if (line.qty > 0) out.push(line);
  }
  return out;
}

export function toggleLike(card: ProductCard) {
  const s = current();
  const likes = s.likes.includes(card.id) ? s.likes.filter((id) => id !== card.id) : [...s.likes, card.id];
  update({ ...s, likes, cards: { ...s.cards, [card.id]: card } });
}

export function addToBag(card: ProductCard, size = "") {
  const s = current();
  update({ ...s, bag: tidy([...s.bag, { id: card.id, size, qty: 1 }]), cards: { ...s.cards, [card.id]: card } });
}

/** Pass null to remove the line. */
export function changeLine(line: BagLine, change: Partial<BagLine> | null) {
  const s = current();
  update({ ...s, bag: tidy(s.bag.flatMap((l) => (same(l, line) ? (change ? [{ ...l, ...change }] : []) : [l]))) });
}

export const emptyBag = () => update({ ...current(), bag: [] });

/** Gets today's prices and stock. Dresses that were deleted leave the bag. */
export async function refreshCards() {
  const before = current();
  const all = [...new Set([...before.likes, ...before.bag.map((l) => l.id)])];
  if (!all.length) return;
  // Ids below 1 belonged to dresses that were built into the old shop code. They live in the database now, under new ids.
  const ids = all.filter((id) => id > 0);
  try {
    let fresh: ProductCard[] = [];
    if (ids.length) {
      const response = await fetch(`/api/products?ids=${ids.join(",")}`);
      if (!response.ok) return;
      fresh = (await response.json()) as ProductCard[];
    }
    const s = current();
    const cards = Object.fromEntries(fresh.map((c) => [c.id, c]));
    const gone = (id: number) => id < 1 || (ids.includes(id) && !cards[id]);
    update({ likes: s.likes.filter((id) => !gone(id)), bag: s.bag.filter((l) => !gone(l.id)), cards: { ...s.cards, ...cards } });
  } catch {
    // Offline: keep showing what we have. The server checks prices again when ordering.
  }
}
