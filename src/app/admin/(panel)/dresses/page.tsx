import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/Photo";
import { priceText } from "@/lib/format";
import { getAllProducts } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { toggleStock } from "../../actions";

export const metadata: Metadata = { title: "Dresses" };

export default async function DressesPage() {
  await requireAdmin();
  const rows = await getAllProducts();
  return (
    <>
      <div className="admin-head"><h1 className="title">Dresses</h1><Link className="btn" href="/admin/dresses/new">Add a dress</Link></div>
      {rows.length === 0 && <p className="empty">No dresses yet.</p>}
      {rows.map((p) => (
        <div className="line" key={p.id}>
          <Photo id={p.photos[0]?.imageId ?? null} />
          <div className="line-main">
            <div className="line-top"><Link href={`/admin/dresses/${p.id}`}>{p.name}</Link><span>{priceText(p.price)}</span></div>
            <span>{[p.isNew && "New arrivals", p.isBest && "Best sellers", p.inCatalogue && "Catalogue"].filter(Boolean).join(", ") || "Collection page only"}</span>
            <form action={toggleStock} className="row">
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="inStock" value={p.inStock ? "no" : "yes"} />
              <span>{p.inStock ? "In stock" : "Sold out"}</span>
              <button className="plain" aria-label={`Mark ${p.name} as ${p.inStock ? "sold out" : "in stock"}`}>{p.inStock ? "Mark sold out" : "Mark in stock"}</button>
            </form>
          </div>
        </div>
      ))}
    </>
  );
}
