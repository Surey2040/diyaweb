/**
 * What this phone or browser remembers for the shopper, besides the bag: the dresses looked at lately and the
 * order details typed last time. Read back from storage that may be old, cut short or edited by hand, so every
 * value is checked here (no sign-in; nothing of this goes to the server until an order is sent).
 */

export const MAX_VIEWED = 12;

/** The dresses looked at lately, newest first: no repeats, real ids only, at most MAX_VIEWED. */
export function cleanViewed(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const ids = raw.filter((n): n is number => Number.isInteger(n) && n > 0 && n < 2 ** 31);
  return [...new Set(ids)].slice(0, MAX_VIEWED);
}

/** The list after looking at dress `id`: it moves to the front. */
export const addViewed = (list: number[], id: number): number[] => cleanViewed([id, ...list.filter((n) => n !== id)]);

export type SavedDetails = { name: string; phone: string; address: string };
export const NO_DETAILS: SavedDetails = { name: "", phone: "", address: "" };

/** The same limits the order form and the server keep, so a saved value always fits the form again. */
const LIMITS = { name: 80, phone: 30, address: 400 } as const;

export function cleanDetails(raw: unknown): SavedDetails {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return NO_DETAILS;
  const r = raw as Record<string, unknown>;
  const field = (k: keyof SavedDetails) => (typeof r[k] === "string" ? (r[k] as string).trim().slice(0, LIMITS[k]) : "");
  return { name: field("name"), phone: field("phone"), address: field("address") };
}

export const hasDetails = (d: SavedDetails) => Boolean(d.name || d.phone || d.address);
