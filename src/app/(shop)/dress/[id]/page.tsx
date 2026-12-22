import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Photo } from "@/components/Photo";
import { photoUrl, priceText, rupees, whatsappUrl } from "@/lib/format";
import { priceToday, shortDate } from "@/lib/pricing";
import { getProduct, getSettings, PHOTO_SLOTS, toCard } from "@/lib/queries";
import { AddToBag } from "./AddToBag";

type Props = { params: Promise<{ id: string }> };

/** The shop's public address, the same one the root layout gives to link previews. */
const SITE = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

async function load(params: Props["params"]) {
  const id = Number((await params).id);
  const product = Number.isInteger(id) && id > 0 && id < 2 ** 31 ? await getProduct(id) : undefined;
  return product && !product.hidden ? product : notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load(params);
  const photo = photoUrl(p.photos[0]?.imageId ?? null, "full");
  return {
    title: p.name,
    description: p.description || `${p.name} from Diya Closet. ${priceText(priceToday(p, p.collection).price)}.`,
    openGraph: photo ? { title: p.name, images: [photo] } : undefined,
  };
}

export default async function DressPage({ params }: Props) {
  const [p, shop] = await Promise.all([load(params), getSettings()]);
  const { price, mrp, offerEnds } = priceToday(p, p.collection);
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
        <AddToBag card={toCard(p)} />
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
