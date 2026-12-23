import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CollectionBrowser } from "@/components/CollectionBrowser";
import { BUILT_IN_SUBCATEGORIES } from "@/lib/collection-catalog";
import { photoUrl, rupees } from "@/lib/format";
import { priceToday, todayInIndia } from "@/lib/pricing";
import { getCollection, getCollectionSlides, getShopProducts, getSubcategories } from "@/lib/queries";
import { DEFAULT_OG_IMAGE, ogBase, ogPhoto } from "@/lib/site";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sub?: string }>;
};

/**
 * The collection named in the address. Next hands the slug over still percent-encoded (a Tamil slug arrives as
 * %E0%AE%95…), so it is decoded here, once; a broken encoding like %E0%A4 is simply no collection (404, not 500).
 */
async function load(params: Props["params"]) {
  const raw = (await params).slug;
  let slug: string;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    notFound();
  }
  return (await getCollection(slug)) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load(params);
  const today = todayInIndia();
  const dresses = (await getShopProducts()).filter((p) => p.collectionId === c.id);
  const prices = dresses.map((p) => priceToday(p, p.collection, today).price).filter((n) => n > 0);
  const description = [
    `${c.name} from Diya Closet`,
    dresses.length ? `: ${dresses.length} ${dresses.length === 1 ? "dress" : "dresses"}${prices.length ? ` from ${rupees(Math.min(...prices))}` : ""}` : "",
    ". Pick your size and order on WhatsApp.",
  ].join("");
  // The preview picture: the collection's own banner or photo, else its newest dress, else the shop's.
  const stored = (id: string | null) => (id && !id.startsWith("/") ? id : null);
  const photo = stored(c.banner) ?? stored(c.imageId) ?? dresses.find((p) => p.photos[0])?.photos[0]?.imageId ?? null;
  const url = `/collections/${encodeURIComponent(c.slug)}`;
  return {
    title: c.name,
    description,
    // ?sub= variety filters show this same page: search engines are pointed at the plain collection address.
    alternates: { canonical: url },
    openGraph: { ...ogBase, url, title: `${c.name} | Diya Closet`, description, images: [photo ? ogPhoto(photo, c.name) : DEFAULT_OG_IMAGE] },
  };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  // The ?sub= variety is read in the browser from the address itself (CollectionBrowser), so Back and Forward move it.
  await searchParams;
  const c = await load(params);
  const [entries, varieties] = await Promise.all([getCollectionSlides(c.id), getSubcategories(c.id)]);
  const allPhoto = photoUrl(c.imageId, "thumb") ?? BUILT_IN_SUBCATEGORIES[c.slug]?.allPhoto ?? null;
  // The landing card: the photo set for it in admin, else the collection's own photo, else its first dress.
  const card = {
    photo: photoUrl(c.banner, "full") ?? photoUrl(c.imageId, "full") ?? BUILT_IN_SUBCATEGORIES[c.slug]?.allPhoto ?? entries[0]?.image ?? null,
    line: c.bannerLine,
  };
  return (
    <main className="collection-page wrap">
      <div className="col-head">
        <Link className="col-back" href="/#collections">← Collections</Link>
        {/* The landing card below shows the name big. */}
        <h1 className="sr-only">{c.name}</h1>
      </div>
      <CollectionBrowser
        key={c.slug}
        collectionSlug={c.slug}
        entries={entries}
        varieties={varieties.map((v) => ({ slug: v.slug, name: v.name, photo: v.photo, banner: photoUrl(v.banner, "full"), bannerLine: v.bannerLine }))}
        allPhoto={allPhoto}
        collectionName={c.name}
        card={card}
      />
    </main>
  );
}
