import type { Metadata } from "next";
import Link from "next/link";
import { ShieldIcon, SizeIcon, TruckIcon } from "@/components/icons";
import { rupees, whatsappUrl } from "@/lib/format";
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
  const steps = orderSteps(shop);
  const freeAbove = shop.deliveryFee > 0 && shop.freeDeliveryFrom > 0 ? shop.freeDeliveryFrom : 0;
  const jumps = [
    { id: "order", label: "Ordering" },
    { id: "delivery", label: "Delivery" },
    { id: "payment", label: "Payment" },
    { id: "size", label: "Size" },
    { id: "questions", label: "Questions" },
  ];

  return (
    <main className="help-page hp wrap">
      <Link className="col-back" href="/">← Home</Link>

      <header className="hp-hero">
        <span className="hp-hero-lotus" aria-hidden="true" />
        <p className="hp-eyebrow">Help desk</p>
        <h1 className="hp-title">Ordering, made <em>simple.</em></h1>
        <p className="hp-lead">How to order, what delivery costs and when you pay, in plain words.</p>
        <nav className="hp-jumps" aria-label="On this page">
          {jumps.map((j) => <a key={j.id} href={`#${j.id}`}>{j.label}</a>)}
        </nav>
      </header>

      <section className="hp-section" id="order" aria-labelledby="h-order">
        <h2 className="hp-h2" id="h-order">How ordering <em>works</em></h2>
        <ol className="hp-steps">
          {steps.map((s, i) => (
            <li key={s.lead}>
              <span className="hp-step-num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              <b>{s.lead}</b>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="hp-cards">
        <section className="hp-card" id="delivery" aria-labelledby="h-delivery">
          <span className="hp-card-icon" aria-hidden="true"><TruckIcon /></span>
          <h2 id="h-delivery">Delivery</h2>
          <p className="hp-figure">
            {shop.deliveryFee > 0 ? rupees(shop.deliveryFee) : "Free"}
            {freeAbove > 0 && <small>Free above {rupees(freeAbove)}</small>}
          </p>
          <ul>
            <li>{deliveryRuleText(shop)}</li>
            {shop.dispatchTime && <li>{shop.dispatchTime}</li>}
            {shop.packingPhoto && <li>{shop.packingPhoto}</li>}
          </ul>
        </section>

        <section className="hp-card" id="payment" aria-labelledby="h-pay">
          <span className="hp-card-icon" aria-hidden="true"><ShieldIcon /></span>
          <h2 id="h-pay">Payment</h2>
          <p className="hp-figure">₹0 <small>when you order</small></p>
          <ul>
            <li>No payment when you place the order.</li>
            <li>{shop.paymentMethods ? `Pay by ${shop.paymentMethods} after we confirm your order.` : "We tell you how to pay when we confirm your order."}</li>
          </ul>
        </section>

        <section className="hp-card" id="size" aria-labelledby="h-size">
          <span className="hp-card-icon" aria-hidden="true"><SizeIcon /></span>
          <h2 id="h-size">Size</h2>
          <p className="hp-figure hp-figure-text">Size guide <small>on every kurti</small></p>
          <ul>
            <li>Kurtis show a size chart on the dress. For anything else, ask us your size{chat ? " on WhatsApp" : ""}.</li>
            {shop.sizeSwap && <li>{shop.sizeSwap}</li>}
          </ul>
        </section>
      </div>

      <section className="hp-section" id="questions" aria-labelledby="h-faq">
        <h2 className="hp-h2" id="h-faq">Good to <em>know</em></h2>
        <div className="help-faq">
          {faq.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="hp-contact" aria-labelledby="h-contact">
        <div>
          <h2 id="h-contact">Still a <em>question?</em></h2>
          {(shop.whatsapp || shop.address || shop.hours) && (
            <p className="hp-contact-lines">{[shop.whatsapp && `+${shop.whatsapp}`, shop.address, shop.hours].filter(Boolean).join("\n")}</p>
          )}
        </div>
        <div className="hp-contact-acts">
          {chat && <a className="btn light" href={chat} target="_blank" rel="noopener">Ask us on WhatsApp</a>}
          <Link className="hp-contact-shop" href="/shop">Shop all dresses →</Link>
        </div>
      </section>
    </main>
  );
}