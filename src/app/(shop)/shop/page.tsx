import type { Metadata } from "next";
import { ShopAll } from "@/components/ShopAll";
import { photoUrl } from "@/lib/format";
import { getCollections, getRankedShopIds, getShopProducts } from "@/lib/queries";
import { parseShopQuery } from "@/lib/shop-filter";
import { DEFAULT_OG_IMAGE, ogBase } from "@/lib/site";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const DESCRIPTION = "Every dress at Diya Closet in one place: filter by collection, size and price, then order on WhatsApp.";

export const metadata: Metadata = {
  title: "All dresses",
  description: DESCRIPTION,
  // Filtered addresses (?size=M…) show this same list: search engines are pointed at the plain one.
  alternates: { canonical: "/shop" },
  openGraph: { ...ogBase, url: "/shop", title: "All dresses | Diya Closet", description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
};

export default async function ShopPage({ searchParams }: Props) {
  const [ranked, groups, all, params] = await Promise.all([getRankedShopIds(), getCollections(), getShopProducts(), searchParams]);
  // The photo for its round chip: the one set in admin, else (in the browser) its first dress.
  const initial = parseShopQuery(params);
  const withDresses =groups.filter((g) => all.some((p) => p.collectionId === g.id)).map((g) => ({ slug: g.slug, name: g.name, photo: photoUrl(g.imageId, "thumb") ?? null }));
  return (
    <main className="collection-page shop-page wrap">
      {/* The page bar (in ShopAll) shows the name with back and the count. */}
      <h1 className="sr-only">All dresses</h1>
      {/* Keyed by the search: a new search from the search bar starts the list afresh. */}
      <ShopAll key={initial.q} ranked={ranked} collections={withDresses} initial={initial} />
    </main>
  );
}
