import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { getDb } from "@/db/client";
import { products, stockAlerts } from "@/db/schema";
import { dressPath } from "@/lib/dress-url";
import { canMessage, sizeLabel, whatsappUrl } from "@/lib/format";
import { SITE } from "@/lib/site";
import { requireAdmin } from "@/lib/session";
import { forgetOldAlerts } from "@/lib/stock-alerts";
import { deleteAlert, setAlertDone } from "../../actions";

export const metadata: Metadata = { title: "Back in stock" };

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Shoppers who asked to hear when a sold-out dress or size is back: message them by hand, then mark them told. */
export default async function AlertsPage() {
  await requireAdmin();
  const db = await getDb();
  await forgetOldAlerts(db);
  const rows = await db
    .select({
      id: stockAlerts.id, size: stockAlerts.size, phone: stockAlerts.phone, done: stockAlerts.done, createdAt: stockAlerts.createdAt,
      productId: products.id, name: products.name, inStock: products.inStock, hidden: products.hidden, soldOutSizes: products.soldOutSizes,
    })
    .from(stockAlerts)
    .innerJoin(products, eq(products.id, stockAlerts.productId))
    .orderBy(stockAlerts.done, desc(stockAlerts.createdAt))
    .limit(300);
  const open = rows.filter((r) => !r.done);
  const told = rows.filter((r) => r.done).slice(0, 30);
  // Back on sale: the dress is shown and in stock, and the size asked for (if any) is no longer sold out.
  const isBack = (r: (typeof rows)[number]) => !r.hidden && r.inStock && !(r.size && r.soldOutSizes.includes(r.size));
  const backFirst = [...open].sort((a, b) => Number(isBack(b)) - Number(isBack(a)));

  const card = (r: (typeof rows)[number]) => {
    const link = new URL(dressPath(r.productId, r.name), SITE).href;
    const message = [`Hi! Good news from Diya Closet: ${r.name}${r.size ? ` in size ${r.size}` : ""} is back in stock.`, "", link, "", "Reply here if you would like us to keep one for you."].join("\n");
    return (
      <article className={`order alert-row${isBack(r) && !r.done ? " is-back" : ""}`} key={r.id}>
        <header>
          <div>
            <h2><Link href={`/admin/dresses/${r.productId}`}>{r.name}</Link></h2>
            <time dateTime={r.createdAt.toISOString()}>{when.format(r.createdAt)}</time>
            {!r.done && (isBack(r) ? <span className="back-tag">Back in stock</span> : <span className="stale-tag">Still sold out</span>)}
          </div>
        </header>
        <p>{r.size ? sizeLabel(r.size) : "Any size"} · +{r.phone}</p>
        <div className="row">
          {!r.done && canMessage(r.phone) && isBack(r) && (
            <a className="btn wa-btn" href={whatsappUrl(r.phone, message)} target="_blank" rel="noopener">WhatsApp: it is back</a>
          )}
          <form action={setAlertDone}>
            <input type="hidden" name="id" value={r.id} />
            <input type="hidden" name="done" value={r.done ? "no" : "yes"} />
            <button className="plain">{r.done ? "Not told yet" : "Mark told"}</button>
          </form>
          <ConfirmButton action={deleteAlert} id={r.id} question={`Delete this ask from +${r.phone}?`}>Delete</ConfirmButton>
        </div>
      </article>
    );
  };

  return (
    <div className="narrow">
      <h1 className="title">Back in stock</h1>
      <p className="note">
        Shoppers who tapped &ldquo;Notify me&rdquo; on a sold-out dress or size. Nothing is sent by itself: once the piece is back
        on sale, the WhatsApp button shows; message them, then mark them told. Told asks go after 60 days, any ask after 180.
      </p>
      {open.length === 0 && <p className="empty">No one is waiting for a piece right now.</p>}
      {backFirst.map(card)}
      {told.length > 0 && (
        <>
          <h2 className="sub">Told</h2>
          {told.map(card)}
        </>
      )}
    </div>
  );
}
