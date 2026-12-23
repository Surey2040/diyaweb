const rupeeFormat = new Intl.NumberFormat("en-IN");

export const rupees = (amount: number) => `₹${rupeeFormat.format(amount)}`;
export const priceText = (price: number) => (price > 0 ? rupees(price) : "Ask price");
export const photoUrl = (id: string | null, size: "full" | "thumb" = "thumb") =>
  id ? (id.startsWith("/") ? id : `/img/${id}?s=${size}`) : null;

/** An Indian mobile number without 91: ten digits starting with 6, 7, 8 or 9. */
const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/** What the shopper reads when the number is not one we can message. */
export const PHONE_HELP = "Enter a 10 digit mobile number, like 98765 43210. Outside India? Start with + and your country code.";

/**
 * A phone number as WhatsApp wants it: country code and number, digits only ("919876543210"), or null.
 * India: 10 digits starting 6 to 9, with or without 0, 91 or +91 in front; spaces and dashes are fine.
 * Elsewhere: + (or 00) and the country code, 8 to 15 digits in all (E.164). Anything else is refused, so the
 * shop never gets an order it cannot message back.
 */
export function cleanPhone(input: string): string | null {
  const text = input.trim();
  if (!text || /[^\d\s()+.-]/.test(text)) return null;
  const abroad = /^(\+|00)/.test(text);
  const all = text.replace(/\D/g, "");
  const digits = text.startsWith("00") ? all.slice(2) : all;
  if (abroad) {
    if (digits.startsWith("91")) return INDIAN_MOBILE.test(digits.slice(2)) ? digits : null;
    return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
  }
  const local = digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  if (INDIAN_MOBILE.test(local)) return `91${local}`;
  if (local.length === 12 && local.startsWith("91") && INDIAN_MOBILE.test(local.slice(2))) return local;
  return null;
}

/** True when a saved number (digits with the country code, as cleanPhone gives) can get a WhatsApp message. */
export const canMessage = (phone: string) => /^\d+$/.test(phone) && cleanPhone(`+${phone}`) === phone;

/**
 * An ordered piece's size as the shop reads it. An empty size is a free-size dress (a saree, a dupatta): the
 * server never saves an empty size for a dress that has sizes.
 */
export const sizeLabel = (size: string) => (size ? `size ${size}` : "Free size");

export const whatsappUrl = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

export const slugify = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "collection";

export const STATUS_LABELS = { new: "New", confirmed: "Confirmed", sent: "Sent", done: "Done", cancelled: "Cancelled" } as const;
