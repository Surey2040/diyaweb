const rupeeFormat = new Intl.NumberFormat("en-IN");

export const rupees = (amount: number) => `₹${rupeeFormat.format(amount)}`;
export const priceText = (price: number) => (price > 0 ? rupees(price) : "Ask price");
export const photoUrl = (id: string | null, size: "full" | "thumb" = "thumb") =>
  id ? (id.startsWith("/") ? id : `/img/${id}?s=${size}`) : null;

/** "98765 43210" → "919876543210". Returns null when it cannot be a phone number. */
export function cleanPhone(input: string): string | null {
  let digits = input.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}

/**
 * An ordered piece's size as the shop reads it. An empty size is a free-size dress (a saree, a dupatta): the
 * server never saves an empty size for a dress that has sizes.
 */
export const sizeLabel = (size: string) => (size ? `size ${size}` : "Free size");

export const whatsappUrl = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

export const slugify = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "collection";

export const STATUS_LABELS = { new: "New", confirmed: "Confirmed", sent: "Sent", done: "Done", cancelled: "Cancelled" } as const;
