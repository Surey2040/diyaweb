import type { Metadata } from "next";
import Link from "next/link";
import { whatsappUrl } from "@/lib/format";
import { MAX_PIECES } from "@/lib/order-rules";
import { deliveryRuleText } from "@/lib/pricing";
import { getSettings } from "@/lib/queries";
import { DEFAULT_OG_IMAGE, ogBase } from "@/lib/site";

const DESCRIPTION = "How to order from Diya Closet, delivery, payment and size help, in one place.";

export const metadata: Metadata = {
  title: "Help: ordering, delivery and payment",
  description: DESCRIPTION,
  alternates: { canonical: "/help" },
  openGraph: { ...ogBase, url: "/help", title: "Help | Diya Closet", description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
};

/*
 * Everything here is either how the shop's ordering works (it is built that way: an order is saved, its pieces
 * kept, and stock confirmed on WhatsApp before anyone pays), or what the owner wrote in admin, Shop details.
 * A policy the owner has not written is left out: the page never promises what the shop has not decided.
 */
export default async function HelpPage() {
  const shop = await getSettings();
  const chat = shop.whatsapp ? whatsappUrl(shop.whatsapp, "Hi Diya Closet! I have a question.") : null;
  const pay = shop.paymentMethods ? ` by ${shop.paymentMethods}` : "";

  const faq: { q: string; a: string }[] = [
    { q: "Do I pay when I place the order?", a: `No. We save your order and check the stock first; you pay${pay} only after we confirm it with you.` },
    { q: "How do I know my order went through?", a: "You get an order number like DC-AB12CD as soon as it is saved. Keep it for any question about your order." },
    { q: "Are the pieces kept for me?", a: "Yes. The pieces in your order are kept for you from the moment it is saved." },
    ...(shop.whatsapp ? [{ q: "Only one or two pieces left?", a: "When only a few pieces of a size are left, order it on WhatsApp: ask us and we will keep it for you." }] : []),
    { q: "Can I order a lot of pieces?", a: `One order holds up to ${MAX_PIECES} pieces.${shop.whatsapp ? " For more, message us on WhatsApp." : ""}` },
  ];

  return (
    <main className="help-page wrap">
      <div className="col-head">
        <Link className="col-back" href="/">← Home</Link>
        <h1 className="title">Help</h1>
        <p className="help-lead">Ordering, delivery and payment, in plain words.</p>
      </div>

      <section className="help-block" aria-labelledby="h-order">
        <h2 id="h-order">How ordering works</h2>
        <ol className="help-steps">
          <li><b>Pick your dress and size.</b> Kurtis have a size guide on the dress; for anything else, ask us your size.</li>
          <li><b>Add to bag, or Buy now.</b> Then give your name and phone number.</li>
          <li><b>Your order is saved.</b> You get an order number, and the pieces are kept for you.</li>
          <li><b>Send it on WhatsApp.</b> We confirm the stock and your delivery there.</li>
          <li><b>Pay{pay} after we confirm.</b> Nothing is paid before that.</li>
        </ol>
      </section>

      <section className="help-block" aria-labelledby="h-delivery">
        <h2 id="h-delivery">Delivery</h2>
        <ul className="help-list">
          <li>{deliveryRuleText(shop)}</li>
          {shop.dispatchTime && <li>{shop.dispatchTime}</li>}
          {shop.packingPhoto && <li>{shop.packingPhoto}</li>}
        </ul>
      </section>

      <section className="help-block" aria-labelledby="h-pay">
        <h2 id="h-pay">Payment</h2>
        <ul className="help-list">
          <li>No payment when you place the order.</li>
          <li>{shop.paymentMethods ? `Pay by ${shop.paymentMethods} after we confirm your order.` : "We tell you how to pay when we confirm your order."}</li>
        </ul>
      </section>

      {shop.sizeSwap && (
        <section className="help-block" aria-labelledby="h-size">
          <h2 id="h-size">Size swap</h2>
          <ul className="help-list"><li>{shop.sizeSwap}</li></ul>
        </section>
      )}

      <section className="help-block" aria-labelledby="h-faq">
        <h2 id="h-faq">Questions</h2>
        <div className="help-faq">
          {faq.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="help-block help-contact" aria-labelledby="h-contact">
        <h2 id="h-contact">Still a question?</h2>
        {chat && <a className="btn" href={chat} target="_blank" rel="noopener">Ask us on WhatsApp</a>}
        {(shop.whatsapp || shop.address || shop.hours) && (
          <p className="help-contact-lines">{[shop.whatsapp && `+${shop.whatsapp}`, shop.address, shop.hours].filter(Boolean).join("\n")}</p>
        )}
        <Link className="text-link" href="/shop">Shop all dresses</Link>
      </section>
    </main>
  );
}
