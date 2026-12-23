import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
// Fraunces for headings and dress names (a soft editorial serif), Plus Jakarta Sans for everything else.
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/fraunces/opsz-italic.css";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "@fontsource-variable/plus-jakarta-sans/wght-italic.css";
// Bodoni Moda and Caveat: the poster serif and hand-written script on the phone landing's ad cards.
import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/bodoni-moda/opsz-italic.css";
import "@fontsource-variable/caveat/wght.css";
import "./globals.css";
import { DEFAULT_OG_IMAGE, ogBase, SITE } from "@/lib/site";

const TITLE = "Diya Closet | Sarees, kurtis, gowns and kidswear";
const DESCRIPTION = "Sarees, kurtis, gowns and kidswear from Diya Closet. Pick what you like and order on WhatsApp.";

// The tab icon is the D monogram: app/icon.png (512px) and app/apple-icon.png, found by Next on their own.
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s | Diya Closet" },
  description: DESCRIPTION,
  openGraph: { ...ogBase, title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  // X (Twitter) reads the Open Graph title, text and picture; this asks for the big picture card.
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#4b315c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  // suppressHydrationWarning: some browsers (Chrome on iPhone) add their own attributes to <html> before React loads.
  return <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning><body>{children}</body></html>;
}
