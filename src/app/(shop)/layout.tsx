import { eq } from "drizzle-orm";
import Link from "next/link";
import type { ReactNode } from "react";
import { ShopFrame, type NavLink } from "@/components/ShopFrame";
import { whatsappUrl } from "@/lib/format";
import { products } from "@/db/schema";
import { todayInIndia } from "@/lib/pricing";
import { getCards, getReviews, getSettings, getShopProducts, toSlide } from "@/lib/queries";

export const dynamic = "force-dynamic"; // always today's prices and stock

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [shop, reviews, catalogue, all] = await Promise.all([
    getSettings(), getReviews(), getCards(eq(products.inCatalogue, true)), getShopProducts(),
  ]);
  const today = todayInIndia();
  // Every shown dress, for the quick view's "More from" row and the bag's suggestions.
  const catalog = all.map((p) => toSlide(p, today));
  const delivery = { deliveryFee: shop.deliveryFee, freeDeliveryFrom: shop.freeDeliveryFrom };
  const chatUrl = shop.whatsapp ? whatsappUrl(shop.whatsapp, "Hi Diya Closet!") : null;
  const links: NavLink[] = [
    ...(all.some((p) => p.isNew) ? [{ href: "/#arrivals", label: "New arrivals" }] : []),
    { href: "/#collections", label: "Collections" },
    // The Catalogue section only shows when a dress is in it, so only link to it then.
    ...(catalogue.length ? [{ href: "/#catalogue", label: "Catalogue" }] : []),
    ...(reviews.length ? [{ href: "/#reviews", label: "Reviews" }] : []),
    { href: "/#instagram", label: "Instagram" },
  ];

  const reviewList = reviews.map((r) => ({ id: r.id, text: r.text, name: r.name }));

  return (
    <ShopFrame links={links} chatUrl={chatUrl} whatsapp={shop.whatsapp} reviews={reviewList} catalog={catalog} delivery={delivery}>
      {children}
      <footer className="footer" id="contact">
        <span className="footer-watermark" aria-hidden="true">Diya <em>Closet</em></span>
        <div className="wrap">
          <h2>Like one?<br />Say hi.</h2>
          {chatUrl && <a className="btn light" href={chatUrl} target="_blank" rel="noopener">Chat on WhatsApp</a>}
          {(shop.whatsapp || shop.address || shop.hours) && (
            <p className="contact-lines">{[shop.whatsapp && `+${shop.whatsapp}`, shop.address, shop.hours].filter(Boolean).join("\n")}</p>
          )}
          <nav className="footer-links" aria-label="Footer">
            {links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
          </nav>
        </div>
      </footer>
    </ShopFrame>
  );
}
