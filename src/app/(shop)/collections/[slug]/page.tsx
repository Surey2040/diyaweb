import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DressCard } from "@/components/DressCard";
import { getCardsInCollection, getCollection } from "@/lib/queries";

type Props = { params: Promise<{ slug: string }> };

const load = async (params: Props["params"]) => (await getCollection(decodeURIComponent((await params).slug))) ?? notFound();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load(params);
  return { title: c.name, description: `${c.name} from Diya Closet. Order on WhatsApp.` };
}

export default async function CollectionPage({ params }: Props) {
  const c = await load(params);
  const cards = await getCardsInCollection(c.id);
  return (
    <main className="collection-page wrap">
      <h1 className="title">{c.name}</h1>
      {cards.length
        ? <div className="grid wide">{cards.map((card) => <DressCard key={card.id} card={card} />)}</div>
        : <><p className="empty">Nothing here right now. New pieces are on the way.</p><Link className="btn" href="/#arrivals">See new arrivals</Link></>}
    </main>
  );
}
