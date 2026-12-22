import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CollectionBrowser } from "@/components/CollectionBrowser";
import { BUILT_IN_SUBCATEGORIES } from "@/lib/collection-catalog";
import { photoUrl } from "@/lib/format";
import { getCollection, getCollectionSlides, getSubcategories } from "@/lib/queries";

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
        collectionSlug={c.slug}
        entries={entries}
        varieties={varieties.map((v) => ({ slug: v.slug, name: v.name, photo: v.photo, banner: photoUrl(v.banner, "full"), bannerLine: v.bannerLine }))}
        allPhoto={allPhoto}
        collectionName={c.name}
        card={card}
        initialSub={sp.sub}
      />
    </main>
  );
}
