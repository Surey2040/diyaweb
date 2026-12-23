/*
 * Order limits the bag (in the browser) and the server share, so the bag never lets a shopper build an order
 * the server would refuse, and both say it the same friendly way.
 */

/** Most pieces one order may hold, all lines together. A bigger order is arranged on WhatsApp. */
export const MAX_PIECES = 20;

/** What the shopper reads when the bag is full. */
export const BAG_FULL = `Your bag is full: one order can hold up to ${MAX_PIECES} pieces. Remove a few to order, or message us on WhatsApp for a bigger order.`;

/** Pieces in a bag, all lines together. */
export const piecesIn = (bag: { qty: number }[]) => bag.reduce((sum, l) => sum + l.qty, 0);
