import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/session";
import { logout } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s | Diya Closet admin" }, robots: { index: false } };

const PAGES = [["/admin", "Orders"], ["/admin/dresses", "Dresses"], ["/admin/arrivals", "New arrivals"], ["/admin/collections", "Collections"], ["/admin/alerts", "Back in stock"], ["/admin/reviews", "Reviews"],["/admin/shop", "Shop details"]] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="admin">
      <nav className="admin-nav" aria-label="Admin">
        {PAGES.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        <Link href="/">View shop</Link>
        <form action={logout}><button>Log out</button></form>
      </nav>
      <main className="wrap">{children}</main>
    </div>
  );
}
