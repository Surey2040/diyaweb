import type { Metadata } from "next";
import Link from "next/link";
import { ShopAll } from "@/components/ShopAll";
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
  const withDresses = groups.filter((g) => all.some((p) => p.collectionId === g.id)).map((g) => ({ slug: g.slug, name: g.name }));
  return (
    <main className="collection-page shop-page wrap">
      <div className="col-head">
        <Link className="col-back" href="/">← Home</Link>
        <h1 className="title">All dresses</h1>
      </div>
      <ShopAll ranked={ranked} collections={withDresses} initial={parseShopQuery(params)} />
    </main>
  );
}
