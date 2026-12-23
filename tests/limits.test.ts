import { beforeEach, describe, expect, it } from "vitest";
import { openLocal, type Db } from "@/db/client";
import { products } from "@/db/schema";
import { seedIfEmpty } from "@/db/seed";
import { clientIp } from "@/lib/client-ip";
import { ORDER_LIMITS, placeOrder } from "@/lib/orders";

const h = (init: Record<string, string>) => new Headers(init);

describe("real visitor IP", () => {
  it("never trusts a raw X-Forwarded-For when nothing is set up", () => {
    expect(clientIp(h({ "x-forwarded-for": "1.1.1.1" }), {})).toBeNull();
  });

  it("takes the address the AWS load balancer added at the end, whatever the browser sent", () => {
    const env = { TRUSTED_PROXY_COUNT: "1" };
    for (const fake of ["6.6.6.6", "1.2.3.4, 5.6.7.8", "not-an-ip"]) {
      expect(clientIp(h({ "x-forwarded-for": `${fake}, 203.0.113.7` }), env)).toBe("203.0.113.7");
    }
    expect(clientIp(h({ "x-forwarded-for": "203.0.113.7" }), env)).toBe("203.0.113.7");
    expect(clientIp(h({}), env)).toBeNull();
  });

  it("counts back past CloudFront and the load balancer", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 198.51.100.4, 10.0.0.1" }), { TRUSTED_PROXY_COUNT: "2" })).toBe("198.51.100.4");
    expect(clientIp(h({ "x-forwarded-for": "10.0.0.1" }), { TRUSTED_PROXY_COUNT: "2" })).toBeNull();
  });

  it("reads a header the host writes, dropping CloudFront's port", () => {
    const env = { TRUSTED_IP_HEADER: "CloudFront-Viewer-Address" };
    expect(clientIp(h({ "cloudfront-viewer-address": "203.0.113.7:46532", "x-forwarded-for": "6.6.6.6" }), env)).toBe("203.0.113.7");
    expect(clientIp(h({ "cloudfront-viewer-address": "2001:db8::1:8000" }), env)).toBe("2001:db8::1");
    expect(clientIp(h({ "cloudfront-viewer-address": "<script>" }), env)).toBeNull();
  });

  it("uses Vercel's own header on Vercel", () => {
    expect(clientIp(h({ "x-vercel-forwarded-for": "203.0.113.9", "x-forwarded-for": "6.6.6.6" }), { VERCEL: "1" })).toBe("203.0.113.9");
  });
});

describe("order flood limits: phone + IP + shop", () => {
  let db: Db;
  let dress: number;
  const phone = (i: number) => `9${String(i).padStart(9, "0")}`;
  const order = (i: number) => ({ name: "Test Customer", phone: phone(i), address: "", note: "", items: [{ id: dress, size: "", qty: 1 }] });

  beforeEach(async () => {
    db = await openLocal();
    await seedIfEmpty(db);
    const [row] = await db.insert(products).values({ name: "Flood test kurti", price: 500 }).returning();
    dress = row!.id;
  }, 60_000);

  it("stops new phone numbers from the same IP, and still takes a real shopper from another IP", async () => {
    for (let i = 1; i <= ORDER_LIMITS.perIp; i++) expect((await placeOrder(db, order(i), "203.0.113.50")).ok).toBe(true);
    expect(await placeOrder(db, order(99), "203.0.113.50")).toMatchObject({ ok: false, error: expect.stringMatching(/many orders/) });
    expect((await placeOrder(db, order(100), "198.51.100.20")).ok).toBe(true);
  });

  it("stops the flood shop-wide when both phone and IP keep changing", async () => {
    for (let i = 1; i <= ORDER_LIMITS.shop; i++) expect((await placeOrder(db, order(i), `10.0.${i}.1`)).ok).toBe(true);
    expect(await placeOrder(db, order(500), "10.9.9.9")).toMatchObject({ ok: false, error: expect.stringMatching(/message us on WhatsApp/i) });
  });

  it("with an unknown IP, skips only the IP limit (no shared bucket); phone and shop limits stay", async () => {
    for (let i = 1; i <= ORDER_LIMITS.perIp + 2; i++) expect((await placeOrder(db, order(i), null)).ok).toBe(true);
    for (let i = 0; i < ORDER_LIMITS.perPhone; i++) expect((await placeOrder(db, order(700), null)).ok).toBe(true);
    expect((await placeOrder(db, order(700), null)).ok).toBe(false);
  });
});
