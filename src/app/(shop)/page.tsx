import { eq } from "drizzle-orm";
import { Catalogue } from "@/components/Catalogue";
import Link from "next/link";
import { ArrivalsCarousel, type ArrivalSlide } from "@/components/ArrivalsCarousel";
import { HeroSlider, type HeroSlide } from "@/components/HeroSlider";
import { InstagramIcon } from "@/components/icons";
import { Photo } from "@/components/Photo";
import { products } from "@/db/schema";
import { photoUrl } from "@/lib/format";
import { getCards, getCollections, getGallery, getReviews, getSettings } from "@/lib/queries";

/** Landing slides. Pictures are in public/hero: `model` is a cut-out, `fabric` a close-up. */
const SLIDES: HeroSlide[] = [
  {
    title: "Midnight", accent: "Muse", name: "Black Corset Kurti", line: "Paisley prints on a fitted corset kurti with halter straps.",
    model: "/hero/black-corset.webp", fabric: "/hero/black-corset-fabric.webp", href: "/collections/short-kurthi", glow: "#c9a3d6", tone: "#201228",
  },
  {
    title: "Lavender", accent: "Dreams", name: "Lavender Floral Tunic", line: "Soft florals, side tie-ups and flared bell sleeves.",
    model: "/hero/lavender-floral.webp", fabric: "/hero/lavender-floral-fabric.webp", href: "/collections/cotton", glow: "#b7c6e6", tone: "#262146",
  },
  {
    title: "Red", accent: "Romance", name: "Red Raw Silk Set", line: "A raw silk kurti and pants set, made for festive days.",
    model: "/hero/red-raw-silk.webp", fabric: "/hero/red-raw-silk-fabric.webp", href: "/collections/raw-silk-set", glow: "#e0898f", tone: "#3d1018",
  },
  {
    title: "Knot", accent: "Ordinary", name: "Pink Back Knot Kurti", line: "A lace-up back knot with tassels. Every exit, an entrance.",
    model: "/hero/pink-back-knot.webp", fabric: "/hero/pink-back-knot-fabric.webp", href: "/collections/short-kurthi-back-knot", glow: "#efb8cc", tone: "#401a2e",
  },
];

/** 6 boutique kurtis with all 5 studio views (extracted from Boutique_6_Kurtis_All_Views_HD_JPG.zip into public/arrivals/views). */
const MULTIVIEW_ARRIVALS: ArrivalSlide[] = [
  {
    slug: "indigo-geometric", title: "Indigo Geometric", tag1: "Coin work", tag2: "Bell sleeves",
    href: "/collections/short-kurthi", accent: "#27496d", price: 799, mrp: 1299, rating: 4.9, reviews: 148,
    fabric: "Pure Cotton", soldOutSizes: ["XXL"],
    details: "Hand-block indigo cotton kurti elevated with oxidized silver coin neckline and breezy flared bell sleeves.",
  },
  {
    slug: "teal-cotton", title: "Teal Embroidered", tag1: "Hand yoke", tag2: "Cotton",
    href: "/collections/cotton", accent: "#2d6f80", price: 849, mrp: 1399, rating: 4.8, reviews: 112,
    fabric: "Soft Cotton", soldOutSizes: [],
    details: "Breathable peacock-teal cotton crafted with delicate ivory botanical embroidery across the neckline and cuffs.",
  },
  {
    slug: "turquoise-lace", title: "Turquoise Lace", tag1: "Lace trim", tag2: "Flared",
    href: "/collections/rayon-top", accent: "#1a8899", price: 749, mrp: 1199, rating: 4.7, reviews: 96,
    fabric: "Rayon Blend", soldOutSizes: ["S"],
    details: "Festive turquoise print paired with crochet lace placket, antique gold buttons, and easy flared bell sleeves.",
  },
  {
    slug: "emerald-floral", title: "Emerald Floral", tag1: "Block print", tag2: "Gota hem",
    href: "/collections/short-kurthi", accent: "#236148", price: 899, mrp: 1499, rating: 4.9, reviews: 184,
    fabric: "Cotton Slub", soldOutSizes: [],
    details: "Rich emerald A-line silhouette detailed with gold floral block prints and a playful scalloped gota tassel hem.",
  },
  {
    slug: "rust-lotus", title: "Rust Lotus", tag1: "Lotus work", tag2: "Buttoned",
    href: "/collections/raw-silk-top", accent: "#a84a2d", price: 949, mrp: 1599, rating: 4.8, reviews: 136,
    fabric: "Handloom Cotton", soldOutSizes: ["XL"],
    details: "Warm terracotta kurti finished with intricate ivory lotus threadwork and natural wooden buttons at the placket.",
  },
  {
    slug: "olive-dori", title: "Olive Dori", tag1: "Tassel yoke", tag2: "Mirror work",
    href: "/collections/short-kurthi-back-knot", accent: "#5c683d", price: 829, mrp: 1299, rating: 4.9, reviews: 161,
    fabric: "Linen Cotton", soldOutSizes: [],
    details: "Earthy olive kurti highlighting mirror-studded yoke embroidery with handmade tie-up dori and matching tassels.",
  },
].map((k) => ({
  key: k.slug,
  href: k.href,
  image: `/arrivals/views/${k.slug}/front.webp`,
  title: k.title,
  description: `${k.tag1} · ${k.tag2}`,
  tags: [k.tag1, k.tag2],
  badge: "New",
  fit: "contain" as const,
  bg: "#ffffff",
  accent: k.accent,
  price: k.price,
  mrp: k.mrp,
  rating: k.rating,
  reviews: k.reviews,
  fabric: k.fabric,
  details: k.details,
  soldOutSizes: k.soldOutSizes,
  sizes: ["S", "M", "L", "XL", "XXL"],
  views: [
    { label: "Front", src: `/arrivals/views/${k.slug}/front.webp` },
    { label: "Back", src: `/arrivals/views/${k.slug}/back.webp` },
    { label: "Side", src: `/arrivals/views/${k.slug}/side.webp` },
    { label: "Neck", src: `/arrivals/views/${k.slug}/neck.webp`, full: true },
    { label: "Design", src: `/arrivals/views/${k.slug}/fabric.webp`, full: true },
  ],
}));

/** Collection covers until a photo is set for the collection in admin. */
const COVERS: Record<string, string> = {
  "short-kurthi": "/arrivals/01-maroon-paisley.webp",
  "short-kurthi-back-knot": "/hero/pink-back-knot-fabric.webp",
  "raw-silk-top": "/arrivals/07-olive-tassel.webp",
  "raw-silk-set": "/hero/red-raw-silk-fabric.webp",
  "rayon-top": "/arrivals/04-turquoise-bell.webp",
  "cotton": "/arrivals/05-teal-vine.webp",
};
/**
 * Which cell each collection takes in the bento, by slug: the two tall side cards first and last,
 * full-length kurthis there, close-ups in the wide cells. Collections not listed follow after.
 */
const BENTO_ORDER = ["short-kurthi", "short-kurthi-back-knot", "raw-silk-set", "raw-silk-top", "cotton", "rayon-top"];
const arrange = <T extends { slug: string }>(list: T[]) => {
  const at = (s: string) => { const i = BENTO_ORDER.indexOf(s); return i < 0 ? BENTO_ORDER.length : i; };
  return [...list].sort((a, b) => at(a.slug) - at(b.slug));
};
/** For collections added later in admin, with no cover above. */
const COVERS_SPARE = ["/arrivals/02-peacock-blue.webp", "/arrivals/08-rust-lotus.webp", "/arrivals/06-indigo-coin.webp", "/arrivals/03-emerald-a-line.webp"];

export default async function HomePage() {
  const [shop, instagram, catalogue, groups, reviews] = await Promise.all([
    getSettings(), getGallery("instagram"),
    getCards(eq(products.inCatalogue, true)),
    getCollections(), getReviews(),
  ]);

  return (
    <>
      <HeroSlider slides={SLIDES} />

      <main>
        <section className="arrivals wrap" id="arrivals">
          <h2 className="title">New <em>arrivals</em></h2>
          <ArrivalsCarousel slides={MULTIVIEW_ARRIVALS} whatsapp={shop.whatsapp} />
        </section>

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

        <section className="instagram" id="instagram">
          <div className="instagram-head">
            <div><h2 className="title">Instagram</h2>{shop.instagram && <p>@{shop.instagram}</p>}</div>
            {shop.instagram && (
              <a className="follow" href={`https://www.instagram.com/${encodeURIComponent(shop.instagram)}`} target="_blank" rel="noopener"><InstagramIcon />Follow</a>
            )}
          </div>
          <div className="ig-grid">{instagram.map((id, i) => <Photo key={i} id={id} />)}</div>
        </section>
      </main>
    </>
  );
}
