import type { Metadata } from "next";
import { PolicyPage } from "@/components/PolicyPage";
import { MyAccount } from "./MyAccount";

export const metadata: Metadata = {
  title: "My Account",
  description: "Your orders, likes, bag and saved details on this phone or browser.",
  alternates: { canonical: "/account" },
  robots: { index: false },
};

/** No sign-in on this shop: the account is what this browser remembers. */
export default function AccountPage() {
  return (
    <PolicyPage eyebrow="My account" title={<>Your <em>corner.</em></>} lead="No sign-in needed: your orders, likes and bag on this phone or browser.">
      <MyAccount />
    </PolicyPage>
  );
}
