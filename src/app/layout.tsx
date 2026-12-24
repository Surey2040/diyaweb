import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
// Mulish for every word: a clean, quiet sans (open source, SIL Open Font License), served from the site itself.
import "@fontsource-variable/mulish/wght.css";
import "@fontsource-variable/mulish/wght-italic.css";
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
// cover: the page runs to the screen's edges on iPhones, so bars fixed at the bottom reach the very bottom
// (their padding adds the home-bar gap through env(safe-area-inset-bottom)).
export const viewport: Viewport = { themeColor: "#4b315c", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  // suppressHydrationWarning: some browsers (Chrome on iPhone) add their own attributes to <html> before React loads.
  return <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning><body>{children}</body></html>;
}
