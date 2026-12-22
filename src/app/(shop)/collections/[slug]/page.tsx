import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CollectionBrowser } from "@/components/CollectionBrowser";
import { getCollection, getCollectionEntries } from "@/lib/queries";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sub?: string }>;
};

const load = async (params: Props["params"]) => (await getCollection(decodeURIComponent((await params).slug))) ?? notFound();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load(params);
  return { title: c.name, description: `${c.name} from Diya Closet. Order on WhatsApp.` };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const [c, sp] = await Promise.all([load(params), searchParams]);
  const entries = await getCollectionEntries(c.id);
  return (
    <main className="collection-page wrap">
      <div className="col-head">
        <Link className="col-back" href="/#collections">← Collections</Link>
        <h1 className="title">{c.name}</h1>
      </div>
      <CollectionBrowser collectionSlug={c.slug} entries={entries} initialSub={sp.sub} />
    </main>
  );
}
