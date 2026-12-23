import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/Photo";
import { priceText, rupees } from "@/lib/format";
import { isRunning, priceToday, shortDate, todayInIndia } from "@/lib/pricing";
import { discountPercent } from "@/lib/quick-view";
import { getAllProducts } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { toggleStock } from "../../actions";

export const metadata: Metadata = { title: "Dresses" };

export default async function DressesPage() {
  await requireAdmin();
  const rows = await getAllProducts();
  const today = todayInIndia();
  return (
    <>
      <div className="admin-head"><h1 className="title">Dresses</h1><Link className="btn" href="/admin/dresses/new">Add a dress</Link></div>
      {rows.length === 0 && <p className="empty">No dresses yet.</p>}
      {rows.map((p) => {
        const { price, mrp } = priceToday(p, p.collection, today);
        const off = discountPercent(price, mrp);
        const offerLater = p.offerPrice > 0 && p.offerStarts && p.offerStarts > today;
        const offerNow = p.offerPrice > 0 && isRunning(today, p.offerStarts, p.offerEnds);
        const tags = [
          p.hidden && "Hidden",
          !p.inStock && (p.stock ? "None left: not in the shop" : "Sold out"),
          p.isNew && "New arrival",
          p.inCatalogue && "Home grid first",
          offerNow && `Offer ${rupees(p.offerPrice)}${p.offerEnds ? ` till ${shortDate(p.offerEnds)}` : ""}`,
          offerLater && `Offer from ${shortDate(p.offerStarts!)}`,
          p.inStock && p.soldOutSizes.length > 0 && `Sold out: ${p.soldOutSizes.join(", ")}`,
        ].filter(Boolean) as string[];
        return (
          <div className={`line${p.hidden ? " is-hidden" : ""}`} key={p.id}>
            <Photo id={p.photos[0]?.imageId ?? null} />
            <div className="line-main">
              <div className="line-top">
                <Link href={`/admin/dresses/${p.id}`}>{p.name}</Link>
                <span>{priceText(price)}{mrp > 0 && <> <s>{rupees(mrp)}</s></>}{off > 0 && <b className="off"> −{off}%</b>}</span>
              </div>
              <span>{p.collection?.name ?? "No collection"} · {p.photos.length} of 3 photos</span>
              {tags.length > 0 && <div className="chips">{tags.map((t) => <span className="chip" key={t}>{t}</span>)}</div>}
              {p.stock ? (
                <p className="row"><span>Stock: {Object.entries(p.stock).map(([size, n]) => ` ${Math.max(0, n)}`).join(" · ")}</span></p>
              ) : (
              <form action={toggleStock} className="row">
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="inStock" value={p.inStock ? "no" : "yes"} />
                <span>{p.inStock ? "In stock" : "Sold out"}</span>
                <button className="plain" aria-label={`Mark ${p.name} as ${p.inStock ? "sold out" : "in stock"}`}>{p.inStock ? "Mark sold out" : "Mark in stock"}</button>
              </form>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
