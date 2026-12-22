import { eq } from "drizzle-orm";
import { Catalogue } from "@/components/Catalogue";
import Link from "next/link";
import { ArrivalsCarousel } from "@/components/ArrivalsCarousel";
import { HeroSlider } from "@/components/HeroSlider";
import { HERO_SLIDES } from "@/lib/hero-slides";
import { InstagramSection } from "@/components/InstagramSection";
import { getInstagramFeed } from "@/lib/instagram";
import { products } from "@/db/schema";
import { photoUrl } from "@/lib/format";
import { getArrivals, getCards, getCollections, getGallery, getReviews, getSettings } from "@/lib/queries";

/** Collection covers until a photo is set for the collection in admin. */
const COVERS: Record<string, string> = {
  "kurtis": "/arrivals/01-maroon-paisley.webp",
  "raw-silks": "/hero/red-raw-silk-fabric.webp",
  "rayon": "/arrivals/04-turquoise-bell.webp",
  "co-ord-set": "/posters/everyday-edit.webp",
  "cotton": "/arrivals/05-teal-vine.webp",
};
/**
 * 5 balanced bento cells: tall Kurtis left, Raw Silks & Rayon top-middle,
 * wide Co-ord Set bottom-middle, tall Cotton right.
 */
const BENTO_ORDER = ["kurtis", "raw-silks", "rayon", "co-ord-set", "cotton"];
const arrange = <T extends { slug: string }>(list: T[]) => {
  const at = (s: string) => { const i = BENTO_ORDER.indexOf(s); return i < 0 ? BENTO_ORDER.length : i; };
  return [...list].sort((a, b) => at(a.slug) - at(b.slug));
};
/** For collections added later in admin, with no cover above. */
const COVERS_SPARE = ["/arrivals/02-peacock-blue.webp", "/arrivals/08-rust-lotus.webp", "/arrivals/06-indigo-coin.webp", "/arrivals/03-emerald-a-line.webp"];

export default async function HomePage() {
  const [shop, instagram, catalogue, groups, reviews, arrivals] = await Promise.all([
    getSettings(), getGallery("instagram"),
    getCards(eq(products.inCatalogue, true)),
    getCollections(), getReviews(), getArrivals(),
  ]);
  const igFeed = await getInstagramFeed(instagram, shop.instagram);

  return (
    <>
      <HeroSlider
        slides={shop.heroModel ? HERO_SLIDES.map((s) => ({ ...s, model: photoUrl(shop.heroModel, "full")!, offsetX: 0 })) : HERO_SLIDES}
        background={photoUrl(shop.heroBackground, "full")}
      />

      <main>
        {arrivals.length > 0 && (
          <section className="arrivals wrap" id="arrivals">
            <h2 className="title">New <em>arrivals</em></h2>
            <ArrivalsCarousel slides={arrivals} whatsapp={shop.whatsapp} />
          </section>
        )}

        <section className="collections wrap" id="collections">
          <h2 className="title">Shop by <em>collection</em></h2>
          <div className="bento">
            {arrange(groups).map((g, i) => {
              const image = photoUrl(g.imageId, "thumb") ?? COVERS[g.slug] ?? COVERS_SPARE[i % COVERS_SPARE.length];
              return (
                <Link className="bento-card" key={g.id} href={`/collections/${encodeURIComponent(g.slug)}`}>
                  {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : <span className="photo-blank" />}
                  <span className="bento-name">{g.name}</span>
                </Link>
              );
            })}
          </div>
        </section>

        <Catalogue cards={catalogue} />

        {reviews.length > 0 && (
          <section className="reviews" id="reviews">
            <div className="wrap"><h2 className="title">Worn and loved</h2></div>
            <div className="review-row" tabIndex={0} role="group" aria-label="Customer reviews, scroll sideways">
              {reviews.map((r) => <figure className="review" key={r.id}><blockquote>{r.text}</blockquote><figcaption>{r.name}</figcaption></figure>)}
            </div>
          </section>
        )}

        <InstagramSection handle={shop.instagram} posts={igFeed.posts} isLive={igFeed.isLive} profile={igFeed.profile} />
      </main>
    </>
  );
}
