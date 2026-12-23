import type { Metadata } from "next";
import Link from "next/link";
import { whatsappUrl } from "@/lib/format";
import { helpFaq, orderSteps } from "@/lib/help-content";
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
  const faq = helpFaq(shop);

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
          {orderSteps(shop).map((s) => <li key={s.lead}><b>{s.lead}</b> {s.text}</li>)}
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
