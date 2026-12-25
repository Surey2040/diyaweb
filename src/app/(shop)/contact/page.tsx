import type { Metadata } from "next";
import Link from "next/link";
import { ClockIcon, InstagramIcon, MailIcon, MessageIcon, PinIcon } from "@/components/icons";
import { PolicyPage } from "@/components/PolicyPage";
import { whatsappUrl } from "@/lib/format";
import { getSettings } from "@/lib/queries";
import { DEFAULT_OG_IMAGE, ogBase, SHOP_EMAIL } from "@/lib/site";

const DESCRIPTION = "Reach Diya Closet on WhatsApp, by email or on Instagram.";

export const metadata: Metadata = {
  title: "Contact Us",
  description: DESCRIPTION,
  alternates: { canonical: "/contact" },
  openGraph: { ...ogBase, url: "/contact", title: "Contact Us | Diya Closet", description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
};

/** Every way to reach the shop that admin has filled in, plus the shop's email. */
export default async function ContactPage() {
  const shop = await getSettings();
  const chat = shop.whatsapp ? whatsappUrl(shop.whatsapp, "Hi Diya Closet!") : null;
  const ig = shop.instagram.trim().replace(/^@/, "");
  return (
    <PolicyPage eyebrow="Contact" title={<>Say <em>hi.</em></>} lead="Questions about a dress, a size or your order: we are a message away.">
      <ul className="contact-cards">
        {chat && (
          <li><a href={chat} target="_blank" rel="noopener"><span className="contact-icon"><MessageIcon /></span><b>WhatsApp</b><span>Chat with us</span></a></li>
        )}
        <li><a href={`mailto:${SHOP_EMAIL}`}><span className="contact-icon"><MailIcon /></span><b>Email</b><span>{SHOP_EMAIL}</span></a></li>
        {ig && (
          <li><a href={`https://www.instagram.com/${encodeURIComponent(ig)}/`} target="_blank" rel="noopener"><span className="contact-icon"><InstagramIcon /></span><b>Instagram</b><span>@{ig}</span></a></li>
        )}
        {shop.address && <li><div><span className="contact-icon"><PinIcon /></span><b>Shop</b><span className="contact-pre">{shop.address}</span></div></li>}
        {shop.hours && <li><div><span className="contact-icon"><ClockIcon /></span><b>Hours</b><span>{shop.hours}</span></div></li>}
      </ul>
      <p className="contact-help">Ordering, delivery and payment are explained on the <Link href="/help">help page</Link>.</p>
    </PolicyPage>
  );
}
