import { and, asc, count, desc, eq, gte, ne, sql } from "drizzle-orm";
import Link from "next/link";
import { StatusPicker } from "@/components/admin/StatusPicker";
import { getDb } from "@/db/client";
import { orderItems, orders, orderStatus } from "@/db/schema";
import { priceText, rupees, STATUS_LABELS, whatsappUrl } from "@/lib/format";
import { todayInIndia } from "@/lib/pricing";
import { requireAdmin } from "@/lib/session";

const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const monthName = new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "Asia/Kolkata" });
const PER_PAGE = 50;

type Status = (typeof orderStatus.enumValues)[number];
type OrderForMessage = { code: string; name: string; total: number; fullyPriced: boolean; status: Status; items: { name: string; size: string; qty: number }[] };

/** A ready WhatsApp message to the customer, for the order's current status. */
function customerMessage(o: OrderForMessage): string {
  const hi = `Hi ${o.name}, this is Diya Closet.`;
  const items = o.items.map((i) => `- ${i.name}${i.size ? `, size ${i.size}` : ""} x ${i.qty}`).join("\n");
  const total = o.fullyPriced ? `\nTotal: ${rupees(o.total)}` : "";
  switch (o.status) {
    case "new": return `${hi} We got your order ${o.code}:\n${items}${total}\n\nShall we confirm it?`;
    case "confirmed": return `${hi} Your order ${o.code} is confirmed:\n${items}${total}\n\nWe will tell you when it is sent.`;
    case "sent": return `${hi} Your order ${o.code} is on its way. Thank you for shopping with us!`;
    case "done": return `${hi} Thank you for your order ${o.code}. We hope you love it! A photo of you wearing it would make our day.`;
    case "cancelled": return `${hi} Your order ${o.code} is cancelled. Message us any time if you would like something else.`;
  }
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requireAdmin();
  const query = await searchParams;
  const status = orderStatus.enumValues.find((s) => s === query.status);
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
  const link = (s?: string, p = 1) => `/admin?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  // This month, in India time.
  const today = todayInIndia();
  const monthStart = new Date(`${today.slice(0, 7)}-01T00:00:00+05:30`);

  const db = await getDb();
  const [rows, byStatus, [month]] = await Promise.all([
    db.query.orders.findMany({
      where: status ? eq(orders.status, status) : undefined,
      orderBy: desc(orders.id),
      limit: PER_PAGE + 1,
      offset: (page - 1) * PER_PAGE,
      with: { items: { orderBy: asc(orderItems.id) } },
    }),
    db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status),
    db.select({ n: count(), amount: sql<string>`coalesce(sum(${orders.total}), 0)` })
      .from(orders).where(and(gte(orders.createdAt, monthStart), ne(orders.status, "cancelled"))),
  ]);
  const counts = Object.fromEntries(byStatus.map((r) => [r.status, r.n])) as Partial<Record<Status, number>>;
  const all = byStatus.reduce((sum, r) => sum + r.n, 0);

  return (
    <>
      <h1 className="title">Orders</h1>
      <p className="note">Marking an order Confirmed takes its pieces off the stock of dresses that count pieces. Cancelled puts them back.</p>
      <div className="stats" aria-label="Summary">
        <div><small>{monthName.format(monthStart)} orders</small><b>{month?.n ?? 0}</b></div>
        <div><small>{monthName.format(monthStart)} amount</small><b>{rupees(Number(month?.amount ?? 0))}</b></div>
        <div className={counts.new ? "wait" : undefined}><small>Waiting to confirm</small><b>{counts.new ?? 0}</b></div>
        <div><small>To send</small><b>{counts.confirmed ?? 0}</b></div>
      </div>
      <p className="note">The month counts every order except cancelled ones. Prices still to confirm count as ₹0.</p>
      <nav className="filters" aria-label="Filter orders">
        <Link href={link()} aria-current={status ? undefined : "page"}>All <small>{all}</small></Link>
        {orderStatus.enumValues.map((s) => (
          <Link key={s} href={link(s)} aria-current={s === status ? "page" : undefined}>{STATUS_LABELS[s]} <small>{counts[s] ?? 0}</small></Link>
        ))}
      </nav>
      {rows.length === 0 && <p className="empty">No orders here yet.</p>}
      {rows.slice(0, PER_PAGE).map((o) => (
        <article className="order" key={o.id}>
          <header>
            <div><h2>{o.code}</h2><time dateTime={o.createdAt.toISOString()}>{when.format(o.createdAt)}</time></div>
            <StatusPicker key={o.status} id={o.id} code={o.code} status={o.status} />
          </header>
          <ul>
            {o.items.map((i) => <li key={i.id}><span>{i.name}{i.size && `, size ${i.size}`} x {i.qty}</span><span>{i.price ? rupees(i.price * i.qty) : priceText(0)}</span></li>)}
            <li><strong>Total</strong><strong>{o.fullyPriced ? rupees(o.total) : o.total ? `${rupees(o.total)} + price to confirm` : "To confirm"}</strong></li>
          </ul>
          <p><strong>{o.name}</strong>{"\n"}+{o.phone}{o.address && `\n${o.address}`}{o.note && `\nNote: ${o.note}`}</p>
          <a className="btn wa-btn" href={whatsappUrl(o.phone, customerMessage(o))} target="_blank" rel="noopener">
            WhatsApp {o.name.split(" ")[0]} · {STATUS_LABELS[o.status].toLowerCase()} message
          </a>
        </article>
      ))}
      <div className="row">
        {page > 1 && <Link className="text-link" href={link(status, page - 1)}>Newer orders</Link>}
        {rows.length > PER_PAGE && <Link className="text-link" href={link(status, page + 1)}>Older orders</Link>}
      </div>
    </>
  );
}
