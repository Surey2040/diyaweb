import { asc, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { StatusPicker } from "@/components/admin/StatusPicker";
import { getDb } from "@/db/client";
import { orderItems, orders, orderStatus } from "@/db/schema";
import { priceText, rupees, STATUS_LABELS, whatsappUrl } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const PER_PAGE = 50;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requireAdmin();
  const query = await searchParams;
  const status = orderStatus.enumValues.find((s) => s === query.status);
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
  const link = (s?: string, p = 1) => `/admin?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  const db = await getDb();
  const rows = await db.query.orders.findMany({
    where: status ? eq(orders.status, status) : undefined,
    orderBy: desc(orders.id),
    limit: PER_PAGE + 1,
    offset: (page - 1) * PER_PAGE,
    with: { items: { orderBy: asc(orderItems.id) } },
  });

  return (
    <>
      <h1 className="title">Orders</h1>
      <nav className="filters" aria-label="Filter orders">
        <Link href={link()} aria-current={status ? undefined : "page"}>All</Link>
        {orderStatus.enumValues.map((s) => <Link key={s} href={link(s)} aria-current={s === status ? "page" : undefined}>{STATUS_LABELS[s]}</Link>)}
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
          <a className="text-link" href={whatsappUrl(o.phone, `Hi ${o.name}, this is Diya Closet about your order ${o.code}.`)} target="_blank" rel="noopener">Message on WhatsApp</a>
        </article>
      ))}
      <div className="row">
        {page > 1 && <Link className="text-link" href={link(status, page - 1)}>Newer orders</Link>}
        {rows.length > PER_PAGE && <Link className="text-link" href={link(status, page + 1)}>Older orders</Link>}
      </div>
    </>
  );
}
