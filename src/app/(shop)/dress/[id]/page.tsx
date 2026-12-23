import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { dressIdFrom, dressPath } from "@/lib/dress-url";
import { photoUrl, rupees } from "@/lib/format";
import { priceToday } from "@/lib/pricing";
import { getProduct, getReviews, toCard, toSlide } from "@/lib/queries";
import { DEFAULT_OG_IMAGE, ogBase, ogPhoto, shortText, SITE } from "@/lib/site";
import { breadcrumbJsonLd, dressJsonLd, jsonLdScript } from "@/lib/structured-data";
import { DressDetail } from "./DressDetail";

type Props = { params: Promise<{ id: string }> };

/**
 * The dress in the address (/dress/maroon-kurti-12: the number finds it). An old /dress/12, or a name changed
 * since the link was shared, is sent on (308) to today's address, so every dress has one address.
 */
async function load(params: Props["params"]) {
  const part = (await params).id;
  const id = dressIdFrom(part);
  const product = id ? await getProduct(id) : undefined;
  if (!product || product.hidden) notFound();
  const path = dressPath(product.id, product.name);
  if (`/dress/${part}` !== path) permanentRedirect(path);
  return product;
}

const pageUrl = (p: { id: number; name: string }) => dressPath(p.id, p.name);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load(params);
  const { price, mrp } = priceToday(p, p.collection);
  const sold = !toCard(p).inStock;
  // The price leads, so a WhatsApp preview shows it before anyone opens the link.
  const lead = [
    price > 0 ? `${rupees(price)}${mrp > price ? ` (MRP ${rupees(mrp)})` : ""}` : "Price on WhatsApp",
    sold ? "Sold out" : null,
    p.collection?.name ?? null,
  ].filter(Boolean).join(" · ");
  const description = shortText(`${lead}. ${p.description || `${p.name} from Diya Closet. Order on WhatsApp.`}`);
  const cover = p.photos[0]?.imageId;
  return {
    title: p.name,
    description,
    alternates: { canonical: pageUrl(p) },
    openGraph: { ...ogBase, url: pageUrl(p), title: `${p.name} | Diya Closet`, description, images: [cover ? ogPhoto(cover, p.name) : DEFAULT_OG_IMAGE] },
  };
}

export default async function DressPage({ params }: Props) {
  const [p, reviews] = await Promise.all([load(params), getReviews()]);
  const { price, offerEnds } = priceToday(p, p.collection);
  const card = toCard(p);
  const link = new URL(pageUrl(p), SITE).href;
  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Collections", href: "/collections" },
    ...(p.collection ? [{ name: p.collection.name, href: `/collections/${encodeURIComponent(p.collection.slug)}` }] : []),
    { name: p.name, href: pageUrl(p) },
  ];
  const jsonLd = dressJsonLd({
    id: p.id,
    name: p.name,
    description: p.description,
    collection: p.collection?.name ?? null,
    price,
    inStock: card.inStock,
    offerEnds: offerEnds ?? null,
    images: p.photos.map((photo) => new URL(photoUrl(photo.imageId, "full")!, SITE).href),
    url: link,
  });
  return (
    <main className="dress-page wrap">
      {/* For search engines: name, price and stock, and where the dress sits (see src/lib/structured-data.ts). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd(crumbs.map((c) => ({ name: c.name, url: new URL(c.href, SITE).href })))) }} />
      <nav className="crumbs" aria-label="Breadcrumb">
        <ol>
          {crumbs.map((c, i) => (
            <li key={c.href}>
              {i < crumbs.length - 1 ? <Link href={c.href}>{c.name}</Link> : <span aria-current="page">{c.name}</span>}
            </li>
          ))}
        </ol>
      </nav>
      <DressDetail slide={toSlide(p)} reviews={reviews.map((r) => ({ id: r.id, text: r.text, name: r.name }))} pageLink={link} />
    </main>
  );
}
