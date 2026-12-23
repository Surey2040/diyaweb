import Link from "next/link";
import type { ReactNode } from "react";
import { ShopFrame, type NavLink } from "@/components/ShopFrame";
import { whatsappUrl } from "@/lib/format";
import { todayInIndia } from "@/lib/pricing";
import { getCatalogueCards, getReviews, getSettings, getShopProducts, toCatalogItem } from "@/lib/queries";

export const dynamic = "force-dynamic"; // always today's prices and stock

export default async function ShopLayout({ children }: { children: ReactNode }) {
  // The page below asks for the same lists: each is read once per page view (React cache).
  const [shop, reviews, catalogue, all] = await Promise.all([
    getSettings(), getReviews(), getCatalogueCards(), getShopProducts(),
  ]);
  const today = todayInIndia();
  // Every shown dress, short (no description, care or gallery), for search, "More from" and the bag's
  // suggestions. The quick view fetches the rest of a dress when it opens it.
  const catalog = all.map((p) => toCatalogItem(p, today));
  // Delivery rules and the owner's written promises (admin, Shop details); empty promises never show.
  const delivery = {
    deliveryFee: shop.deliveryFee, freeDeliveryFrom: shop.freeDeliveryFrom,
    paymentMethods: shop.paymentMethods, sizeSwap: shop.sizeSwap, dispatchTime: shop.dispatchTime, packingPhoto: shop.packingPhoto,
  };
  const chatUrl = shop.whatsapp ? whatsappUrl(shop.whatsapp, "Hi Diya Closet!") : null;
  const links: NavLink[] = [
    { href: "/shop", label: "Shop all" },
    ...(all.some((p) => p.isNew) ? [{ href: "/#arrivals", label: "New arrivals" }] : []),
    { href: "/#collections", label: "Collections" },
    // The Catalogue section only shows when a dress is in it, so only link to it then.
    ...(catalogue.length ? [{ href: "/#catalogue", label: "Catalogue" }] : []),
    ...(reviews.length ? [{ href: "/#reviews", label: "Reviews" }] : []),
    { href: "/#instagram", label: "Instagram" },
    { href: "/help", label: "Help & delivery" },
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
          {/* The shop owner's way in (asks for the username and password); kept out of the shoppers' nav bar. */}
          <Link className="footer-owner" href="/admin" prefetch={false}>Shop owner login</Link>
        </div>
      </footer>
    </ShopFrame>
  );
}
