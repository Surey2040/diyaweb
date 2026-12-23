import type { Metadata } from "next";
import Link from "next/link";
import { photoUrl, rupees } from "@/lib/format";
import { priceToday, todayInIndia } from "@/lib/pricing";
import { getCollections, getShopProducts } from "@/lib/queries";
import { DEFAULT_OG_IMAGE, ogBase } from "@/lib/site";

const DESCRIPTION = "Every Diya Closet collection in one place: pick one to see its dresses, then order on WhatsApp.";

export const metadata: Metadata = {
  title: "Collections",
  description: DESCRIPTION,
  alternates: { canonical: "/collections" },
  openGraph: { ...ogBase, url: "/collections", title: "Collections | Diya Closet", description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
};

/** All collections in the order set in admin, each with its photo (else its newest dress), count and lowest price. */
export default async function CollectionsPage() {
  const [groups, all] = await Promise.all([getCollections(), getShopProducts()]);
  const today = todayInIndia();
  const cards = groups.map((c) => {
    const dresses = all.filter((p) => p.collectionId === c.id);
    const prices = dresses.map((p) => priceToday(p, p.collection, today).price).filter((n) => n > 0);
    const firstPhoto = dresses.find((p) => p.photos[0])?.photos[0]?.imageId ?? null;
    return {
      slug: c.slug,
      name: c.name,
      photo: photoUrl(c.imageId, "thumb") ?? photoUrl(firstPhoto, "thumb"),
      count: dresses.length,
      from: prices.length ? Math.min(...prices) : 0,
    };
  });
  // Collections with dresses first; a new, still empty one keeps its card at the end.
  const shown = [...cards.filter((c) => c.count), ...cards.filter((c) => !c.count)];

  return (
    <main className="collections-index wrap">
      <div className="col-head">
        <Link className="col-back" href="/">← Home</Link>
        <h1 className="title">Collections</h1>
      </div>
      {shown.length ? (
        <ul className="ci-grid">
          {shown.map((c) => (
            <li key={c.slug}>
              <Link className="ci-card" href={`/collections/${encodeURIComponent(c.slug)}`}>
                <span className="ci-photo">{c.photo && <img src={c.photo} alt="" loading="lazy" decoding="async" />}</span>
                <span className="ci-name">{c.name}</span>
                <span className="ci-meta">
                  {c.count ? `${c.count} ${c.count === 1 ? "dress" : "dresses"}${c.from ? ` · from ${rupees(c.from)}` : ""}` : "No dresses yet"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">No collections yet.</p>
      )}
      <Link className="text-link ci-all" href="/shop">Or see every dress</Link>
    </main>
  );
}
