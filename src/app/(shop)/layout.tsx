import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon, ClockIcon, InstagramIcon, MailIcon, MessageIcon, PinIcon } from "@/components/icons";
import { NavMemory } from "@/components/PageBar";
import { ShopFrame, type NavLink } from "@/components/ShopFrame";
import { whatsappUrl } from "@/lib/format";
import { todayInIndia } from "@/lib/pricing";
import { SHOP_EMAIL } from "@/lib/site";
import { getReviews, getSettings, getShopProducts, toCatalogItem } from "@/lib/queries";

export const dynamic = "force-dynamic"; // always today's prices and stock

/** The footer's quick links: the shop's policies, the shopper's own page and how to reach the shop. */
const FOOTER_LINKS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms and Conditions" },
  { href: "/returns", label: "Return & Refund Policy" },
  { href: "/account", label: "My Account" },
  { href: "/contact", label: "Contact Us" },
];

export default async function ShopLayout({ children }: { children: ReactNode }) {
  // The page below asks for the same lists: each is read once per page view (React cache).
  const [shop, reviews, all] = await Promise.all([getSettings(), getReviews(), getShopProducts()]);
  const today = todayInIndia();
  // Every shown dress, short (no description, care or gallery), for search, "More from" and the bag's
  // suggestions. The quick view fetches the rest of a dress when it opens it.
  const catalog = all.map((p) => toCatalogItem(p, today));
  // Delivery rules and the owner's written promises (admin, Shop details); empty promises never show.
  const delivery = {
    deliveryFee: shop.deliveryFee, freeDeliveryFrom: shop.freeDeliveryFrom,
    paymentMethods: shop.paymentMethods, sizeSwap: shop.sizeSwap, dispatchTime: shop.dispatchTime, packingPhoto: shop.packingPhoto,
    deliveryAreas: shop.deliveryAreas,
  };
  const chatUrl = shop.whatsapp ? whatsappUrl(shop.whatsapp, "Hi Diya Closet!") : null;
  const links: NavLink[] = [
    { href: "/shop", label: "Shop all" },
    ...(all.some((p) => p.isNew) ? [{ href: "/#arrivals", label: "New arrivals" }] : []),
    { href: "/collections", label: "Collections" },
    ...(reviews.length ? [{ href: "/#reviews", label: "Reviews" }] : []),
    { href: "/#instagram", label: "Instagram" },
    { href: "/help", label: "Help & delivery" },
  ];

  // The Instagram name as typed in admin: a bare handle, @handle or the profile's address.
  const igHandle = shop.instagram.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  const reviewList = reviews.map((r) => ({ id: r.id, text: r.text, name: r.name }));

  return (
    <ShopFrame links={links} chatUrl={chatUrl} whatsapp={shop.whatsapp} reviews={reviewList} catalog={catalog} delivery={delivery}>
      <NavMemory />
      {children}
      <footer className="footer" id="contact">
        <span className="footer-watermark" aria-hidden="true" />
        <div className="wrap footer-grid">
          <div className="footer-brand">
            <span className="footer-logo"><img src="/logo-plum.png" alt="Diya Closet" width={120} height={54} loading="lazy" decoding="async" /></span>
            <span className="footer-rule" aria-hidden="true" />
            {/* The owner's own words from admin (Shop details), then what the order steps themselves do. */}
            <p className="footer-about">
              {[shop.headline, shop.tagline].filter(Boolean).join(" ")} Kurtis, sarees and more: order on WhatsApp, and we check the stock before you pay.
            </p>
          </div>

          <div className="footer-col">
            <h2 className="footer-head">Contact us</h2>
            <span className="footer-rule" aria-hidden="true" />
            <ul className="footer-contact">
              {chatUrl && (
                <li><a href={chatUrl} target="_blank" rel="noopener"><span className="footer-ring"><MessageIcon /></span>Chat on WhatsApp</a></li>
              )}
              <li><a href={`mailto:${SHOP_EMAIL}`}><span className="footer-ring"><MailIcon /></span>{SHOP_EMAIL}</a></li>
              {igHandle && (
                <li><a href={`https://www.instagram.com/${encodeURIComponent(igHandle)}/`} target="_blank" rel="noopener"><span className="footer-ring"><InstagramIcon /></span>@{igHandle}</a></li>
              )}
              {shop.address && <li><span className="footer-ring"><PinIcon /></span><span className="footer-text">{shop.address}</span></li>}
              {shop.hours && <li><span className="footer-ring"><ClockIcon /></span><span className="footer-text">{shop.hours}</span></li>}
            </ul>
          </div>

          <nav className="footer-col" aria-label="Footer">
            <h2 className="footer-head">Quick links</h2>
            <span className="footer-rule" aria-hidden="true" />
            <ul className="footer-quick">
              {FOOTER_LINKS.map((l) => <li key={l.href}><Link href={l.href}>{l.label}<ArrowRightIcon /></Link></li>)}
            </ul>
          </nav>
        </div>
        <div className="footer-bottom">
          <div className="wrap footer-bottom-in">
            <p className="footer-copy">
              Copyright © {todayInIndia().slice(0, 4)} – <b>Diya Closet.</b> All Rights Reserved.
              {/* The shop owner's way in (asks for the username and password); kept out of the shoppers' nav bar. */}
              <Link className="footer-owner" href="/admin" prefetch={false}>Shop owner login</Link>
            </p>
            <p className="footer-credit">Developed by elzion Tech.</p>
          </div>
        </div>
      </footer>    </ShopFrame>
  );
}
