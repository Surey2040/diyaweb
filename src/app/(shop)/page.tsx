import type { Metadata } from "next";
import Link from "next/link";
import { ArrivalsCarousel } from "@/components/ArrivalsCarousel";
import { HeroBanner, type BannerSlide } from "@/components/HeroBanner";
import { HomeCollections } from "@/components/HomeCollections";
import { HomeShopGrid } from "@/components/HomeShopGrid";
import { InstagramSection } from "@/components/InstagramSection";
import { getInstagramFeed } from "@/lib/instagram";
import { photoUrl } from "@/lib/format";
import { orderSteps } from "@/lib/help-content";
import { deliveryRuleText } from "@/lib/pricing";
import { getArrivals, getCollections, getGallery, getHomeGrid, getReviews, getSettings, getShopProducts } from "@/lib/queries";

// Title, text and link preview come from the root layout.
export const metadata: Metadata = { alternates: { canonical: "/" } };

/** The hero's pictures, in order (public/hero/slides: 2400px for laptops, 1200px for phones). */
const HERO: BannerSlide[] = [
  {
    wide: "/hero/slides/new-arrivals-2400.webp", small: "/hero/slides/new-arrivals-1200.webp", width: 2400, height: 1000, href: "/#arrivals", phone: "/hero/slides/new-arrivals-phone.webp", cta: "50% 64.3%", phoneCta: "50% 28.5%",
    alt: "New arrivals: Anarkali. Shop now",
  },
  {
    wide: "/hero/slides/anarkali-olive-2400.webp", small: "/hero/slides/anarkali-olive-1200.webp", width: 2400, height: 1000, href: "/#arrivals", phone: "/hero/slides/anarkali-olive-phone.webp", cta: "35% 62.5%", phoneCta: "50% 24.8%",
    alt: "Anarkali: a black anarkali with gold embroidery and an olive dupatta. Shop now",
  },
];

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
  // Only collections with a dress to show: a new, empty one would open onto nothing.
  const listed = await getShopProducts();
  const withDresses = groups.filter((g) => listed.some((p) => p.collectionId === g.id));

  // After the hero: what can be bought first (the categories, four new arrivals, the shop grid), then how ordering
  // works, real reviews and Instagram; the footer holds the contact.
  return (
    <>
      <HeroBanner slides={HERO} />

      <main>

        <section className="collections home-cols wrap" id="collections">
          <header className="sec-head">
            <p className="eyebrow">Shop by categories</p>
            <h2 className="title">Select your <em>style.</em></h2>
          </header>
          <HomeCollections
            collections={arrange(withDresses).map((g, i) => ({
              slug: g.slug,
              name: g.name,
              photo: photoUrl(g.imageId, "thumb") ?? COVERS[g.slug] ?? COVERS_SPARE[i % COVERS_SPARE.length] ?? null,
            }))}
          />
        </section>

        {/* The four newest on the page; the rest are a tap away in the shop, newest first. */}
        {arrivals.length > 0 && (
          <section className="arrivals wrap" id="arrivals">
            <header className="sec-head">
              <p className="eyebrow">New arrivals</p>
              <h2 className="title">Draped in colour. Made for <em>you.</em></h2>
            </header>
            <ArrivalsCarousel slides={arrivals.slice(0, 4)} whatsapp={shop.whatsapp} />
            <Link className="view-all" href="/shop?sort=newest">
              View all
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Link>
          </section>
        )}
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

      </main>
    </>
  );
}
