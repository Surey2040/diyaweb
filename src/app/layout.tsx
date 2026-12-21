import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
// Apple's SF Pro is used where the device has it (iPhone, iPad, Mac). Elsewhere Inter, which looks close to it.
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/inter/wght-italic.css";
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
  return <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>;
}
