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

const host = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(host),
  title: { default: "Diya Closet | Sarees, kurtis, gowns and kidswear", template: "%s | Diya Closet" },
  description: "Sarees, kurtis, gowns and kidswear from Diya Closet. Pick what you like and order on WhatsApp.",
  icons: { icon: "/logo-plum.png" },
};
export const viewport: Viewport = { themeColor: "#4b315c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  // suppressHydrationWarning: some browsers (Chrome on iPhone) add their own attributes to <html> before React loads.
  return <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning><body>{children}</body></html>;
}
