import "server-only";
import { count, eq, gt, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { loginFailures } from "@/db/schema";
import { createToken, isValidToken, sameText } from "./token";

const COOKIE = "diya_admin";
/** A login lasts until the browser is closed, and never more than 12 hours. */
const LOGIN_FOR = 12 * 60 * 60;

function secrets() {
  const username = process.env.ADMIN_USERNAME ?? "";
  const password = process.env.ADMIN_PASSWORD ?? "";
  const secret = process.env.SESSION_SECRET ?? "";
  if (!username || password.length < 12 || secret.length < 32) {
    throw new Error("Set ADMIN_USERNAME, ADMIN_PASSWORD (12 letters or more) and SESSION_SECRET (32 or more). Run: npm run setup");
  }
  // Changing the username or the password logs out every open session.
  return { username, password, secret, signWith: `${username}\n${password}` };
}

export async function isAdmin(): Promise<boolean> {
  // Cookies first: that marks the page as made per visit, so `next build` does not render it and does not need
  // the admin settings (a host can build the shop before they are set).
  const token = (await cookies()).get(COOKIE)?.value;
  const { signWith, secret } = secrets();
  return isValidToken(token, secret, signWith);
}

/** Every admin page and every admin action calls this first. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

export async function tryLogin(name: string, attempt: string): Promise<{ ok: boolean; error?: string }> {
  const { username, password, secret, signWith } = secrets();
  const db = await getDb();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

  const since = new Date(Date.now() - 15 * 60 * 1000);
  await db.delete(loginFailures).where(lt(loginFailures.createdAt, since));
  const [mine] = await db.select({ n: count() }).from(loginFailures).where(eq(loginFailures.ip, ip));
  const [all] = await db.select({ n: count() }).from(loginFailures).where(gt(loginFailures.createdAt, since));
  if ((mine?.n ?? 0) >= 5 || (all?.n ?? 0) >= 40) return { ok: false, error: "Too many wrong tries. Wait 15 minutes." };

  // Both are always compared, so the reply time does not tell which one was wrong.
  const nameOk = sameText(name.trim(), username);
  const passwordOk = sameText(attempt, password);
  if (!nameOk || !passwordOk) {
    await db.insert(loginFailures).values({ ip });
    return { ok: false, error: "Wrong username or password." };
  }
  // No maxAge: the browser forgets the cookie when it closes; the token itself stops working after 12 hours.
  (await cookies()).set(COOKIE, createToken(secret, signWith, LOGIN_FOR), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
  });
  return { ok: true };
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
