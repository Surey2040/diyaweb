import "server-only";
import { count, eq, gt, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { loginFailures } from "@/db/schema";
import { createToken, isValidToken, sameText } from "./token";

const COOKIE = "diya_admin";
const WEEK = 7 * 24 * 60 * 60;

function secrets() {
  const password = process.env.ADMIN_PASSWORD ?? "";
  const secret = process.env.SESSION_SECRET ?? "";
  if (password.length < 12 || secret.length < 32) {
    throw new Error("Set ADMIN_PASSWORD (12 letters or more) and SESSION_SECRET (32 or more). Run: npm run setup");
  }
  return { password, secret };
}

export async function isAdmin(): Promise<boolean> {
  const { password, secret } = secrets();
  return isValidToken((await cookies()).get(COOKIE)?.value, secret, password);
}

/** Every admin page and every admin action calls this first. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

export async function tryLogin(attempt: string): Promise<{ ok: boolean; error?: string }> {
  const { password, secret } = secrets();
  const db = await getDb();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

  const since = new Date(Date.now() - 15 * 60 * 1000);
  await db.delete(loginFailures).where(lt(loginFailures.createdAt, since));
  const [mine] = await db.select({ n: count() }).from(loginFailures).where(eq(loginFailures.ip, ip));
  const [all] = await db.select({ n: count() }).from(loginFailures).where(gt(loginFailures.createdAt, since));
  if ((mine?.n ?? 0) >= 5 || (all?.n ?? 0) >= 40) return { ok: false, error: "Too many wrong tries. Wait 15 minutes." };

  if (!sameText(attempt, password)) {
    await db.insert(loginFailures).values({ ip });
    return { ok: false, error: "Wrong password." };
  }
  (await cookies()).set(COOKIE, createToken(secret, password, WEEK), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: WEEK,
  });
  return { ok: true };
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
