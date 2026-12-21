import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const sign = (text: string, secret: string) => createHmac("sha256", secret).update(text).digest("base64url");
const digest = (text: string) => createHash("sha256").update(text).digest();

/** Compares in constant time, so the answer's speed gives nothing away. */
export const sameText = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

/** The password is part of the key: changing it logs everyone out. */
const keyOf = (secret: string, password: string) => `${secret}:${password}`;

export function createToken(secret: string, password: string, lifeSeconds: number): string {
  const expires = String(Math.floor(Date.now() / 1000) + lifeSeconds);
  return `${expires}.${sign(expires, keyOf(secret, password))}`;
}

export function isValidToken(token: string | undefined, secret: string, password: string): boolean {
  const [expires, signature, extra] = (token ?? "").split(".");
  if (!expires || !signature || extra !== undefined) return false;
  return sameText(signature, sign(expires, keyOf(secret, password))) && Number(expires) > Date.now() / 1000;
}
