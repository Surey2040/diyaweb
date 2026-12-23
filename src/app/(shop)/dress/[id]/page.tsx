import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Photo } from "@/components/Photo";
import { photoUrl, priceText, rupees, whatsappUrl } from "@/lib/format";
import { priceToday, shortDate } from "@/lib/pricing";
import { getProduct, getSettings, PHOTO_SLOTS, toCard } from "@/lib/queries";
import { DEFAULT_OG_IMAGE, ogBase, ogPhoto, shortText, SITE } from "@/lib/site";
import { dressJsonLd, jsonLdScript } from "@/lib/structured-data";
import { AddToBag } from "./AddToBag";

type Props = { params: Promise<{ id: string }> };

async function load(params: Props["params"]) {
  const id = Number((await params).id);
  const product = Number.isInteger(id) && id > 0 && id < 2 ** 31 ? await getProduct(id) : undefined;
  return product && !product.hidden ? product : notFound();
}

const pageUrl = (id: number) => `/dress/${id}`;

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
    alternates: { canonical: pageUrl(p.id) },
    openGraph: { ...ogBase, url: pageUrl(p.id), title: `${p.name} | Diya Closet`, description, images: [cover ? ogPhoto(cover, p.name) : DEFAULT_OG_IMAGE] },
  };
}

export default async function DressPage({ params }: Props) {
  const [p, shop] = await Promise.all([load(params), getSettings()]);
  const { price, mrp, offerEnds } = priceToday(p, p.collection);
  const card = toCard(p);
  const jsonLd = dressJsonLd({
    id: p.id,
    name: p.name,
    description: p.description,
    collection: p.collection?.name ?? null,
    price,
    inStock: card.inStock,
    offerEnds: offerEnds ?? null,
    images: p.photos.map((photo) => new URL(photoUrl(photo.imageId, "full")!, SITE).href),
    url: new URL(pageUrl(p.id), SITE).href,
  });
  const askMessage = [
    "Hi Diya Closet! I have a question about this dress:",
    "",
    `Dress: ${p.name}`,
    ...(p.collection ? [`Collection: ${p.collection.name}`] : []),
    ...(price > 0 ? [`Price: ${rupees(price)}${mrp > price ? ` (MRP ${rupees(mrp)})` : ""}`] : []),
    `Link: ${new URL(`/dress/${p.id}`, SITE)}`,
    "",
    "Please share fit, stock & care details.",
  ].join("\n");
  return (
    <main className="dress wrap">
      {/* For search engines: name, price and stock (see src/lib/structured-data.ts). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      <div className="dress-photos">
        {p.photos.length
          ? p.photos.map((photo, i) => <Photo key={photo.id} id={photo.imageId} alt={`${p.name}, ${PHOTO_SLOTS[photo.position] ?? `photo ${i + 1}`}`} full eager={i === 0} />)
          : <Photo id={null} alt={p.name} />}
      </div>
      <div className="dress-text">
        {p.collection && <Link className="text-link" href={`/collections/${p.collection.slug}`}>{p.collection.name}</Link>}
        <h1 className="title">{p.name}</h1>
        <p className="dress-price">
          {priceText(price)}
          {mrp > 0 && <> <s>{rupees(mrp)}</s></>}
          {offerEnds && <small> · Offer till {shortDate(offerEnds)}</small>}
        </p>
        <AddToBag card={card} />
        {p.description && <p className="dress-about">{p.description}</p>}
        {shop.whatsapp && (
          <a className="text-link" href={whatsappUrl(shop.whatsapp, askMessage)} target="_blank" rel="noopener">
            Ask about this dress
          </a>
        )}
      </div>
    </main>
  );
}
