import type { Metadata } from "next";
import { PolicyPage } from "@/components/PolicyPage";
import { whatsappUrl } from "@/lib/format";
import { getSettings } from "@/lib/queries";
import { DEFAULT_OG_IMAGE, ogBase, SHOP_EMAIL } from "@/lib/site";

const DESCRIPTION = "What Diya Closet asks for when you order, what it keeps and why, in plain words.";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: DESCRIPTION,
  alternates: { canonical: "/privacy" },
  openGraph: { ...ogBase, url: "/privacy", title: "Privacy Policy | Diya Closet", description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
};

/*
 * Only what the site really does (see src/db/schema.ts, orders; src/components/bag-store.ts): no promise is made here
 * that the code does not keep.
 */
export default async function PrivacyPage() {
  const shop = await getSettings();
  const chat = shop.whatsapp ? whatsappUrl(shop.whatsapp, "Hi Diya Closet! A question about my details.") : null;
  return (
    <PolicyPage
      eyebrow="Privacy"
      title={<>Your details, <em>kept simple.</em></>}
      lead="What we ask for when you order, what we keep and why."
      sections={[
        {
          id: "order",
          heading: "What we ask for when you order",
          body: <p>Your name, phone number, delivery address and any note you add. We use them only to confirm your order, plan its delivery and reach you about it.</p>,
        },
        {
          id: "phone",
          heading: "What stays on your phone",
          body: (
            <p>
              Your bag, your likes, the list of orders you placed, the dresses you looked at lately, the last pincode you
              checked and, if you leave &ldquo;Remember&rdquo; ticked when you order, your name, phone and address are kept in
              this browser, not on our server. Remove them in My Account, or clear the browser&apos;s data.
            </p>
          ),
        },
        {
          id: "server",
          heading: "What our server notes",
          body: (
            <ul>
              <li>The orders you place, so we can keep your pieces and deliver them.</li>
              <li>The internet address (IP) an order comes from, only to stop too many orders from one place.</li>
              <li>
                When you tap &ldquo;Notify me&rdquo; on a sold-out dress: your phone number and that dress, only so we can tell you
                when it is back. We remove it within 180 days.
              </li>
            </ul>
          ),
        },
        {
          id: "status",
          heading: "Your order page",
          body: <p>The link to your order&apos;s status shows its pieces, total and progress, never your name, phone or address. It is private to you: share it only with people you trust.</p>,
        },
        {
          id: "others",
          heading: "Others we work with",
          body: (
            <ul>
              <li>The site has no advertising or tracking scripts, and it sends your details to no one else.</li>
              <li>When you message us on WhatsApp, WhatsApp&apos;s own privacy rules apply to that chat.</li>
              <li>Our Instagram photos may load from Instagram, and open there when you tap them.</li>
            </ul>
          ),
        },
        {
          id: "ask",
          heading: "See or remove your details",
          body: (
            <p>
              Write to <a href={`mailto:${SHOP_EMAIL}`}>{SHOP_EMAIL}</a>
              {chat ? <> or <a href={chat} target="_blank" rel="noopener">message us on WhatsApp</a></> : null} with your order code.
            </p>
          ),
        },
      ]}
    />
  );
}
