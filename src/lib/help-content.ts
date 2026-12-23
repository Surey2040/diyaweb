import { MAX_PIECES } from "./order-rules";

/**
 * The help words the home page and /help share. Each is either how the shop's ordering really works (an order is
 * saved, its pieces kept, stock confirmed on WhatsApp before anyone pays) or what the owner wrote in admin, Shop
 * details. A policy the owner has not written is left out: nothing here promises what the shop has not decided.
 */
type ShopWords = { whatsapp: string; paymentMethods: string };

const payWords = (shop: ShopWords) => (shop.paymentMethods ? ` by ${shop.paymentMethods}` : "");

/** How ordering works, step by step: a bold lead and one line. */
export function orderSteps(shop: ShopWords): { lead: string; text: string }[] {
  return [
    { lead: "Pick your dress and size.", text: "Kurtis have a size guide on the dress; for anything else, ask us your size." },
    { lead: "Add to bag, or Buy now.", text: "Then give your name and phone number." },
    { lead: "Your order is saved.", text: "You get an order number, and the pieces are kept for you." },
    { lead: shop.whatsapp ? "Send it on WhatsApp." : "We call you.", text: "We confirm the stock and your delivery." },
    { lead: `Pay${payWords(shop)} after we confirm.`, text: "Nothing is paid before that." },
  ];
}

/** Short questions and answers. */
export function helpFaq(shop: ShopWords): { q: string; a: string }[] {
  return [
    { q: "Do I pay when I place the order?", a: `No. We save your order and check the stock first; you pay${payWords(shop)} only after we confirm it with you.` },
    { q: "How do I know my order went through?", a: "You get an order number like DC-AB12CD as soon as it is saved, and a link to see its status." },
    { q: "Are the pieces kept for me?", a: "Yes. The pieces in your order are kept for you from the moment it is saved." },
    ...(shop.whatsapp ? [{ q: "Only one or two pieces left?", a: "When only a few pieces of a size are left, order it on WhatsApp: ask us and we will keep it for you." }] : []),
    { q: "Can I order a lot of pieces?", a: `One order holds up to ${MAX_PIECES} pieces.${shop.whatsapp ? " For more, message us on WhatsApp." : ""}` },
  ];
}
