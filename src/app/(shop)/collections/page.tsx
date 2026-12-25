import type { Metadata } from "next";
import Link from "next/link";
import { PageBar } from "@/components/PageBar";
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
  // A new, still empty collection stays out of the shop until it has a dress (admin still lists it).
  const shown = cards.filter((c) => c.count);
  // A bento with no holes: the first collection is a big tile; the last stretches to close its row. Laptops use
  // three columns (the big tile takes two columns and two rows), phones two (the big tile takes the whole row).
  const n = shown.length;
  const spanWide = (i: number) => (i === n - 1 && n > 2 ? ((n % 3) === 1 ? 3 : (n % 3) === 2 ? 2 : undefined) : undefined);
  const spanPhone = (i: number) => (i === n - 1 && n > 2 && (n - 1) % 2 === 1 ? 2 : undefined);

  return (
    <main className="collection-page collections-index wrap">
      <h1 className="sr-only">Collections</h1>
      <PageBar title="Collections" count={shown.length} back="/" unit="collection" />
      {shown.length ? (
        <ul className="ci-grid" data-count={Math.min(n, 3)}>
          {shown.map((c, i) => (
            <li key={c.slug} data-big={i === 0 && n > 2 ? "" : undefined} data-span={spanWide(i)} data-span-m={spanPhone(i)}>
              <Link className="ci-card" href={`/collections/${encodeURIComponent(c.slug)}`}>
                <span className="ci-photo">{c.photo && <img src={c.photo} alt="" loading="lazy" decoding="async" />}</span>
                <span className="ci-text">
                <span className="ci-name">{c.name}</span>
                <span className="ci-meta">
                  {c.count} {c.count === 1 ? "dress" : "dresses"}{c.from ? ` · from ${rupees(c.from)}` : ""}
                </span>
                </span>
                <span className="ci-go" aria-hidden="true">Shop now →</span>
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
