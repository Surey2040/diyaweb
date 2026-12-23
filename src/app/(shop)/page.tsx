import type { Metadata } from "next";
import Link from "next/link";
import { ArrivalsCarousel } from "@/components/ArrivalsCarousel";
import { HeroSlider } from "@/components/HeroSlider";
import { HomeCollections } from "@/components/HomeCollections";
import { HomeShopGrid } from "@/components/HomeShopGrid";
import { HERO_SLIDES } from "@/lib/hero-slides";
import { InstagramSection } from "@/components/InstagramSection";
import { getInstagramFeed } from "@/lib/instagram";
import { photoUrl, whatsappUrl } from "@/lib/format";
import { helpFaq, orderSteps } from "@/lib/help-content";
import { deliveryRuleText } from "@/lib/pricing";
import { getArrivals, getCollections, getGallery, getHomeGrid, getReviews, getSettings } from "@/lib/queries";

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
  const [shop, instagram, groups, reviews, arrivals, grid] = await Promise.all([
    getSettings(), getGallery("instagram"),
    getCollections(), getReviews(), getArrivals(), getHomeGrid(),
  ]);
  const igFeed = await getInstagramFeed(instagram, shop.instagram);
  const chat = shop.whatsapp ? whatsappUrl(shop.whatsapp, "Hi Diya Closet! I have a question.") : null;

  // After the hero: what can be bought first (new arrivals, collections, the shop grid), then how ordering
  // works, real reviews, Instagram, and the questions just above the footer's contact.
  return (
    <>
      <HeroSlider
        slides={shop.heroModel ? HERO_SLIDES.map((s) => ({ ...s, ...heroArtUrls(shop.heroModel!), offsetX: 0 })) : HERO_SLIDES}
        background={photoUrl(shop.heroBackground, "full")}
      />

      <main>
        {arrivals.length > 0 && (
          <section className="arrivals wrap" id="arrivals">
            <header className="sec-head">
              <p className="eyebrow">New arrivals</p>
              <h2 className="title">Draped in colour. Made for <em>you.</em></h2>
            </header>
            <ArrivalsCarousel slides={arrivals} whatsapp={shop.whatsapp} />
          </section>
        )}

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

        {grid.ids.length > 0 && (
          <section className="home-shop wrap" id="shop-all">
            <header className="sec-head">
              <p className="eyebrow">Shop all</p>
              <h2 className="title">Ready to <em>order.</em></h2>
            </header>
            <HomeShopGrid ids={grid.ids} total={grid.total} />
          </section>
        )}

        {/* How ordering works: the same steps as /help, and only the promises written in admin (Shop details). */}
        <section className="home-how wrap" id="how-to-order">
          <header className="sec-head">
            <p className="eyebrow">How ordering works</p>
            <h2 className="title">Order in a few <em>taps.</em></h2>
          </header>
          <ol className="how-steps">
            {orderSteps(shop).map((s, i) => (
              <li key={s.lead}><span className="how-num" aria-hidden="true">{i + 1}</span><b>{s.lead}</b><span>{s.text}</span></li>
            ))}
          </ol>
          <ul className="how-facts">
            <li>{deliveryRuleText(shop)}</li>
            {shop.sizeSwap && <li>{shop.sizeSwap}</li>}
            {shop.dispatchTime && <li>{shop.dispatchTime}</li>}
          </ul>
          <Link className="text-link" href="/help">Delivery, payment and size help</Link>
        </section>

        {/* Reviews: only real words from customers, added in admin; no section until the first one. */}
        {reviews.length > 0 && (
          <section className="reviews" id="reviews">
            <header className="sec-head wrap">
              <p className="eyebrow">Kind words</p>
              <h2 className="title">Worn and <em>loved.</em></h2>
            </header>
            <div className="review-row" tabIndex={0} role="group" aria-label="Customer reviews, scroll sideways" data-count={Math.min(reviews.length, 3)}>
              {reviews.map((r) => (
                <figure className="review" key={r.id}>
                  <span className="review-mark" aria-hidden="true" />
                  <blockquote>{r.text}</blockquote>
                  <figcaption>{r.name}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        <InstagramSection handle={shop.instagram} posts={igFeed.posts} isLive={igFeed.isLive} profile={igFeed.profile} />

        <section className="home-faq wrap" id="faq">
          <header className="sec-head">
            <p className="eyebrow">Questions</p>
            <h2 className="title">Good to <em>know.</em></h2>
          </header>
          <div className="help-faq">
            {helpFaq(shop).map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
          <div className="home-faq-more">
            <Link className="text-link" href="/help">All help</Link>
            {chat && <a className="text-link" href={chat} target="_blank" rel="noopener">Ask us on WhatsApp</a>}
          </div>
        </section>
      </main>
    </>
  );
}