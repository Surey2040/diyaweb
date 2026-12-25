import type { Metadata } from "next";
import { PolicyPage } from "@/components/PolicyPage";
import { whatsappUrl } from "@/lib/format";
import { MAX_PIECES } from "@/lib/order-rules";
import { deliveryRuleText } from "@/lib/pricing";
import { getSettings } from "@/lib/queries";
import { DEFAULT_OG_IMAGE, ogBase, SHOP_EMAIL } from "@/lib/site";

const DESCRIPTION = "How ordering from Diya Closet works: orders, prices, delivery and payment.";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: DESCRIPTION,
  alternates: { canonical: "/terms" },
  openGraph: { ...ogBase, url: "/terms", title: "Terms and Conditions | Diya Closet", description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
};

/* The way ordering is built (an order is saved, its pieces kept, stock confirmed before paying) and the owner's settings. */
export default async function TermsPage() {
  const shop = await getSettings();
  const chat = shop.whatsapp ? whatsappUrl(shop.whatsapp, "Hi Diya Closet! A question about ordering.") : null;
  return (
    <PolicyPage
      eyebrow="Terms"
      title={<>Terms and <em>conditions.</em></>}
      lead="How ordering from Diya Closet works, start to finish."
      sections={[
        {
          id: "order",
          heading: "Placing an order",
          body: (
            <ul>
              <li>Placing an order saves it and keeps its pieces for you. Nothing is paid at that point.</li>
              <li>We confirm the stock and delivery with you on WhatsApp{shop.whatsapp ? "" : " or by phone"} before you pay.</li>
              <li>One order holds up to {MAX_PIECES} pieces. Many orders from one place in a short time may be paused.</li>
            </ul>
          ),
        },
        {
          id: "prices",
          heading: "Prices",
          body: (
            <ul>
              <li>Prices are in Indian rupees, as shown on the dress when you order.</li>
              <li>A dress marked &ldquo;Ask price&rdquo; is priced with you before you pay.</li>
            </ul>
          ),
        },
        {
          id: "stock",
          heading: "Stock",
          body: <p>If a piece runs out before we confirm your order, we tell you, and you pay nothing for it.</p>,
        },
        {
          id: "delivery",
          heading: "Delivery",
          body: (
            <ul>
              <li>{deliveryRuleText(shop)}</li>
              {shop.dispatchTime && <li>{shop.dispatchTime}</li>}
            </ul>
          ),
        },
        {
          id: "payment",
          heading: "Payment",
          body: <p>{shop.paymentMethods ? `You pay by ${shop.paymentMethods} after we confirm your order.` : "We tell you how to pay when we confirm your order."}</p>,
        },
        {
          id: "photos",
          heading: "Photos",
          body: <p>We photograph every dress to show it as it is. Colours can look a little different from one screen to another.</p>,
        },
        {
          id: "changes",
          heading: "Changes and questions",
          body: (
            <p>
              These terms may be updated; this page always shows the latest. Questions? Write to <a href={`mailto:${SHOP_EMAIL}`}>{SHOP_EMAIL}</a>
              {chat ? <> or <a href={chat} target="_blank" rel="noopener">ask us on WhatsApp</a></> : null}.
            </p>
          ),
        },
      ]}
    />
  );
}
