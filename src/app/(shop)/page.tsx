import type { Metadata } from "next";
import { Catalogue } from "@/components/Catalogue";
import { ArrivalsCarousel } from "@/components/ArrivalsCarousel";
import { HeroSlider } from "@/components/HeroSlider";
import { HomeCollections } from "@/components/HomeCollections";
import { HERO_SLIDES } from "@/lib/hero-slides";
import { InstagramSection } from "@/components/InstagramSection";
import { getInstagramFeed } from "@/lib/instagram";
import { photoUrl, whatsappUrl } from "@/lib/format";
import { getArrivals, getCatalogueCards, getCollections, getGallery, getReviews, getSettings } from "@/lib/queries";

// Title, text and link preview come from the root layout.
export const metadata: Metadata = { alternates: { canonical: "/" } };

/** The admin's landing model photo, baked by /img (src/lib/hero-art.ts). `v` changes if the baking ever does. */
const heroArtUrls = (id: string) => ({
  model: photoUrl(id, "full")!,
  lit: `/img/${id}?s=lit&v=2`,
  shadow: `/img/${id}?s=shadow&v=2`,
});

/** Collection covers until a photo is set for the collection in admin. */
const COVERS: Record<string, string> = {
  "kurtis": "/arrivals/01-maroon-paisley.webp",
  "raw-silks": "/hero/red-raw-silk-fabric.webp",
  "rayon": "/arrivals/04-turquoise-bell.webp",
  "co-ord-set": "/posters/everyday-edit.webp",
  "cotton": "/arrivals/05-teal-vine.webp",
};
/** The order of the collection circles; collections added later in admin follow. */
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
    getCatalogueCards(),
    getCollections(), getReviews(), getArrivals(),
  ]);
  const igFeed = await getInstagramFeed(instagram, shop.instagram);

  return (
    <>
      <HeroSlider
        slides={shop.heroModel ? HERO_SLIDES.map((s) => ({ ...s, ...heroArtUrls(shop.heroModel!), offsetX: 0 })) : HERO_SLIDES}
        background={photoUrl(shop.heroBackground, "full")}
      />

      <main>
        <section className="collections home-cols wrap" id="collections">
          <header className="sec-head">
            <p className="eyebrow">Shop by collection</p>
            <h2 className="title">Find your style, one <em>drape</em> at a time.</h2>
          </header>
          <HomeCollections
            collections={arrange(groups).map((g, i) => ({
              slug: g.slug,
              name: g.name,
              photo: photoUrl(g.imageId, "thumb") ?? COVERS[g.slug] ?? COVERS_SPARE[i % COVERS_SPARE.length] ?? null,
            }))}
          />
        </section>

        {arrivals.length > 0 && (
          <section className="arrivals wrap" id="arrivals">
            <header className="sec-head">
              <p className="eyebrow">New arrivals</p>
              <h2 className="title">Draped in colour. Made for <em>you.</em></h2>
            </header>
            <ArrivalsCarousel slides={arrivals} whatsapp={shop.whatsapp} />
          </section>
        )}

        <Catalogue cards={catalogue} />

        {/* Reviews: only real words from customers, added in admin. Until the first one, an invitation to share. */}
        <section className="reviews" id="reviews">
          <header className="sec-head wrap">
            <p className="eyebrow">Kind words</p>
            <h2 className="title">Worn and <em>loved.</em></h2>
          </header>
          {reviews.length > 0 ? (
            <div className="review-row" tabIndex={0} role="group" aria-label="Customer reviews, scroll sideways" data-count={Math.min(reviews.length, 3)}>
              {reviews.map((r) => (
                <figure className="review" key={r.id}>
                  <span className="review-mark" aria-hidden="true" />
                  <blockquote>{r.text}</blockquote>
                  <figcaption>{r.name}</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <div className="review-invite">
              <span className="review-mark" aria-hidden="true" />
              <p>Wore something from Diya? We&rsquo;d love to hear how it felt.</p>
              {shop.whatsapp ? (
                <a className="btn" href={whatsappUrl(shop.whatsapp, "Hi Diya Closet! Here's my review:")} target="_blank" rel="noopener">Share your review</a>
              ) : shop.instagram ? (
                <a className="btn" href={`https://instagram.com/${shop.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener">Tell us on Instagram</a>
              ) : null}
            </div>
          )}
        </section>

        <InstagramSection handle={shop.instagram} posts={igFeed.posts} isLive={igFeed.isLive} profile={igFeed.profile} />
      </main>
    </>
  );
}
