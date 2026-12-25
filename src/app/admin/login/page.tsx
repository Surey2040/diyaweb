import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/admin/ActionForm";
import { isAdmin } from "@/lib/session";
import { login } from "../actions";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <main className="login">
      <img src="/logo-plum.png" alt="Diya Closet" width={180} height={80} />
      <ActionForm action={login} button="Log in">
        <label>Username<input type="text" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required /></label>
        <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
      </ActionForm>
    </main>
  );
}
