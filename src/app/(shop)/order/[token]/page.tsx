import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { orderItems, orders } from "@/db/schema";
import { rupees, sizeLabel, whatsappUrl } from "@/lib/format";
import { getSettings } from "@/lib/queries";

type Props = { params: Promise<{ token: string }> };

// A private page: kept out of search engines, and never cached in between.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STEPS = ["new", "confirmed", "sent", "done"] as const;
const STEP_NAMES = { new: "Placed", confirmed: "Confirmed", sent: "Sent", done: "Delivered" } as const;

/**
 * The shopper's own order page, reached only by the random link given when the order was saved (and in its
 * WhatsApp message). It shows the status, pieces and total: never the name, phone or address.
 */
export default async function OrderStatusPage({ params }: Props) {
  const { token } = await params;
  if (!UUID.test(token)) notFound();
  const db = await getDb();
  const [order, shop] = await Promise.all([
    db.query.orders.findFirst({
      where: eq(orders.viewToken, token.toLowerCase()),
      columns: { code: true, total: true, fullyPriced: true, status: true, createdAt: true },
      with: { items: { columns: { name: true, size: true, qty: true, price: true }, orderBy: asc(orderItems.id) } },
    }),
    getSettings(),
  ]);
  if (!order) notFound();

  const itemsTotal = order.items.reduce((sum, l) => sum + l.price * l.qty, 0);
  const delivery = order.total - itemsTotal;
  const cancelled = order.status === "cancelled";
  const reached = STEPS.indexOf(order.status as (typeof STEPS)[number]);
  const placedOn = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(order.createdAt);
  const chat = shop.whatsapp ? whatsappUrl(shop.whatsapp, `Hi Diya Closet! A question about my order ${order.code}.`) : null;
  const say = {
    new: chat ? "We have your order. We confirm the stock and delivery with you on WhatsApp." : "We have your order. We will call you to confirm it.",
    confirmed: "Your order is confirmed. We are getting it ready.",
    sent: "Your order is on its way.",
    done: "Your order is delivered. Thank you for shopping with us!",
    cancelled: "This order was cancelled.",
  }[order.status];

  return (
    <main className="order-page wrap">
      <div className="col-head">
        <Link className="col-back" href="/">← Home</Link>
        <h1 className="title">Order {order.code}</h1>
        <p className="help-lead">Placed on {placedOn}</p>
      </div>

      <section className="help-block" aria-labelledby="o-status">
        <h2 id="o-status">{cancelled ? "Cancelled" : STEP_NAMES[order.status as keyof typeof STEP_NAMES]}</h2>
        <p className="order-say">{say}</p>
        {!cancelled && (
          <ol className="order-steps" aria-label="Order progress">
            {STEPS.map((s, i) => (
              <li key={s} data-done={i <= reached ? "" : undefined} aria-current={i === reached ? "step" : undefined}>{STEP_NAMES[s]}</li>
            ))}
          </ol>
        )}
      </section>

      <section className="help-block" aria-labelledby="o-items">
        <h2 id="o-items">Your pieces</h2>
        <ul className="order-lines">
          {order.items.map((l, i) => (
            <li key={i}>
              <span>{l.name}<small>{sizeLabel(l.size)} × {l.qty}</small></span>
              <b>{l.price > 0 ? rupees(l.price * l.qty) : "Price on WhatsApp"}</b>
            </li>
          ))}
        </ul>
        {order.fullyPriced && (
          <dl className="order-sum">
            <div><dt>Delivery</dt><dd>{delivery > 0 ? rupees(delivery) : "Free"}</dd></div>
            <div className="order-total"><dt>Total</dt><dd>{rupees(order.total)}</dd></div>
          </dl>
        )}
      </section>

      <section className="help-block help-contact" aria-label="Questions">
        {chat && <a className="btn" href={chat} target="_blank" rel="noopener">Ask about this order</a>}
        <Link className="text-link" href="/help">Delivery and payment help</Link>
      </section>
    </main>
  );
}
