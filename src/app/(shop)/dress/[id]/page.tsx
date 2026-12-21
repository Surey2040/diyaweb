import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Photo } from "@/components/Photo";
import { photoUrl, priceText, whatsappUrl } from "@/lib/format";
import { getProduct, getSettings, toCard } from "@/lib/queries";
import { AddToBag } from "./AddToBag";

type Props = { params: Promise<{ id: string }> };

async function load(params: Props["params"]) {
  const id = Number((await params).id);
  const product = Number.isInteger(id) && id > 0 && id < 2 ** 31 ? await getProduct(id) : undefined;
  return product ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load(params);
  const photo = photoUrl(p.photos[0]?.imageId ?? null, "full");
  return {
    title: p.name,
    description: p.description || `${p.name} from Diya Closet. ${priceText(p.price)}.`,
    openGraph: photo ? { title: p.name, images: [photo] } : undefined,
  };
}

export default async function DressPage({ params }: Props) {
  const [p, shop] = await Promise.all([load(params), getSettings()]);
  return (
    <main className="dress wrap">
      <div className="dress-photos">
        {p.photos.length
          ? p.photos.map((photo, i) => <Photo key={photo.id} id={photo.imageId} alt={i ? `${p.name}, photo ${i + 1}` : p.name} full eager={i === 0} />)
          : <Photo id={null} alt={p.name} />}
      </div>
      <div className="dress-text">
        {p.collection && <Link className="text-link" href={`/collections/${p.collection.slug}`}>{p.collection.name}</Link>}
        <h1 className="title">{p.name}</h1>
        <p className="dress-price">{priceText(p.price)}</p>
        <AddToBag card={toCard(p)} />
        {p.description && <p className="dress-about">{p.description}</p>}
        {shop.whatsapp && (
          <a className="text-link" href={whatsappUrl(shop.whatsapp, `Hi Diya Closet! I have a question about ${p.name}.`)} target="_blank" rel="noopener">
            Ask about this dress
          </a>
        )}
      </div>
    </main>
  );
}
