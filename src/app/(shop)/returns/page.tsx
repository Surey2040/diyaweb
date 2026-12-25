import type { Metadata } from "next";
import { PolicyPage, type PolicySection } from "@/components/PolicyPage";
import { whatsappUrl } from "@/lib/format";
import { getSettings } from "@/lib/queries";
import { DEFAULT_OG_IMAGE, ogBase, SHOP_EMAIL } from "@/lib/site";

const DESCRIPTION = "Diya Closet's return and refund policy, and what to do if something is wrong with your order.";

export const metadata: Metadata = {
  title: "Return & Refund Policy",
  description: DESCRIPTION,
  alternates: { canonical: "/returns" },
  openGraph: { ...ogBase, url: "/returns", title: "Return & Refund Policy | Diya Closet", description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
};

/*
 * The policy itself is the owner's, written in admin (Shop details). Without it the page states only what ordering
 * does by itself: nothing is paid before the order is confirmed.
 */
export default async function ReturnsPage() {
  const shop = await getSettings();
  const chat = shop.whatsapp ? whatsappUrl(shop.whatsapp, "Hi Diya Closet! A question about my order (code: )") : null;
  const sections: PolicySection[] = [
    ...(shop.returnPolicy
      ? [{ id: "policy", heading: "Our policy", body: <p className="policy-owner">{shop.returnPolicy}</p> }]
      : []),
    {
      id: "before",
      heading: "Before you pay",
      body: <p>You pay only after we confirm your order with you. Changed your mind before that? Tell us, and the order is cancelled with nothing to pay.</p>,
    },
    ...(shop.sizeSwap ? [{ id: "size", heading: "Size", body: <p>{shop.sizeSwap}</p> }] : []),
    {
      id: "problem",
      heading: "Something wrong with your parcel?",
      body: (
        <p>
          {chat ? <><a href={chat} target="_blank" rel="noopener">Message us on WhatsApp</a> or write</> : "Write"} to{" "}
          <a href={`mailto:${SHOP_EMAIL}`}>{SHOP_EMAIL}</a> with your order code and a photo of the piece.
        </p>
      ),
    },
  ];
  return (
    <PolicyPage
      eyebrow="Returns"
      title={<>Return &amp; refund <em>policy.</em></>}
      lead="What happens if you change your mind, or something is not right."
      sections={sections}
    />
  );
}
