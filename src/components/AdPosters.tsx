import Link from "next/link";
import type { ReactNode } from "react";
import { AdRail } from "./AdRail";

export type HeroCollection = { slug: string; name: string };

const ARROW = <span aria-hidden="true">→</span>;
const href = (slug: string) => `/collections/${encodeURIComponent(slug)}`;

/**
 * Four fashion-ad posters, one per look, each laid out after a classic campaign style: scattered serif
 * letters, a hairline giant word, a bold sale-poster and light strips, in a swipeable rail.
 * A poster shows only while its collection exists. Not on a page yet: kept to use later.
 */
export function AdPosters({ collections }: { collections: HeroCollection[] }) {
  const has = (slug: string) => collections.find((c) => c.slug === slug);
  const ads: ReactNode[] = [];

  const silk = has("raw-silks");
  if (silk) ads.push(
    // 1. Serif letters scattered behind a full-length model, poster copy down the left.
    <Link key="serif" className="ad adz" href={href(silk.slug)}>
      <span className="adz-logo" aria-hidden="true">DIYA</span>
      <span className="adz-l adz-l1" aria-hidden="true">D</span>
      <span className="adz-l adz-l2" aria-hidden="true">I</span>
      <span className="adz-l adz-l3" aria-hidden="true">Y</span>
      <span className="adz-l adz-l4" aria-hidden="true">A</span>
      <span className="adz-side" aria-hidden="true">Diya FW26</span>
      <img className="ad-model" src="/hero/red-raw-silk.webp" alt={`Model in a red ${silk.name.toLowerCase()} kurta set`} draggable={false} fetchPriority="high" />
      <span className="adz-kicker">New collection<br />Festive 2026</span>
      <span className="adz-list">Limited drop<br />Handpicked pieces<br />Small batches<br />Order on WhatsApp</span>
      <span className="adz-head">New<br />Classic</span>
      <span className="adz-tag">Woven for those who<br />set their own standards.</span>
      <span className="adz-btn"><b>Shop now {ARROW}</b><small>Explore the {silk.name.toLowerCase()} edit</small></span>
    </Link>,
  );

  const rayon = has("rayon");
  if (rayon) ads.push(
    // 2. Hairline giant word, the fabric swept in from the corner, the model leaning in.
    <Link key="hairline" className="ad adh" href={href(rayon.slug)}>
      <span className="adh-word" aria-hidden="true">RAYON</span>
      <span className="adh-sub" aria-hidden="true">Always the softer choice</span>
      <img className="adh-fabric" src="/hero/lavender-floral-fabric.webp" alt="" draggable={false} loading="lazy" />
      <img className="ad-model" src="/hero/lavender-floral.webp" alt={`Model in a lavender floral ${rayon.name.toLowerCase()} top`} draggable={false} loading="lazy" />
    </Link>,
  );

  const kurtis = has("kurtis");
  if (kurtis) ads.push(
    // 3. Bold poster: heavy word, script line, arrow to the detail, feature icons, button and logo.
    <Link key="bold" className="ad adb" href={href(kurtis.slug)}>
      <span className="adb-light" aria-hidden="true" />
      <span className="adb-word" aria-hidden="true">KNOT</span>
      <span className="adb-script" aria-hidden="true">
        back kurti
        <svg viewBox="0 0 120 14"><path d="M3 10C35 4 80 3 117 6" /></svg>
      </span>
      <img className="ad-model" src="/hero/pink-back-knot.webp" alt={`Back view of a pink back knot kurti from ${kurtis.name}`} draggable={false} loading="lazy" />
      <svg className="adb-arrow" viewBox="0 0 60 70" aria-hidden="true"><path d="M52 4C58 30 40 52 10 62" /><path d="M20 52L9 62l13 5" /></svg>
      <span className="adb-feats" aria-hidden="true">
        <span><svg viewBox="0 0 24 24"><path d="M19 4C9 4 5 11 5 19M5 19c7 0 13-5 14-15M9 15l5-5" /></svg>Lightweight<br />&amp; Breathable</span>
        <span><svg viewBox="0 0 24 24"><path d="M12 4l1.6 4.6L18 10l-4.4 1.4L12 16l-1.6-4.6L6 10l4.4-1.4zM18 15l.7 1.8 1.8.7-1.8.7L18 20l-.7-1.8-1.8-.7 1.8-.7z" /></svg>Everyday<br />Comfort</span>
        <span><svg viewBox="0 0 24 24"><path d="M12 19s-7-4.2-7-9.3A3.8 3.8 0 0 1 12 7.4a3.8 3.8 0 0 1 7 2.3C19 14.8 12 19 12 19z" /></svg>Trendy<br />Look</span>
      </span>
      <span className="adb-follow">Follow us &amp; get a<br />new collection</span>
      <span className="adb-btn">Shop now</span>
      <span className="adb-url">Order on WhatsApp</span>
      <img className="adb-logo" src="/logo-lilac-sm.webp" alt="" draggable={false} loading="lazy" />
    </Link>,
  );

  const coord = has("co-ord-set");
  if (coord) ads.push(
    // 4. The model seen through tall strips of light, black and white, quiet serif words.
    <Link key="strips" className="ad ads" href={href(coord.slug)}>
      <span className="ads-strips" aria-hidden="true">
        <img className="ad-model" src="/hero/black-corset.webp" alt="" draggable={false} loading="lazy" />
      </span>
      <span className="ads-head">Style<br />that<br />speaks<br />before<br />you do.</span>
      <span className="ads-rule" aria-hidden="true" />
      <span className="ads-small">Timeless {coord.name.toLowerCase()}s<br />for the modern<br />woman.</span>
      <span className="ads-foot"><b>New collection</b><small>Confidence. Elegance. Individuality.</small></span>
      <span className="sr-only">Model in a black printed {coord.name.toLowerCase()}</span>
    </Link>,
  );

  return (
    <div className="adwall">
      <AdRail label="Diya Closet looks, scroll sideways">{ads}</AdRail>
    </div>
  );
}
