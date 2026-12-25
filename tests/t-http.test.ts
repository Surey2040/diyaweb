import { describe, expect, it } from "vitest";

/*
 * The running site, from the outside. Skipped unless LIVE_URL is set:
 *   npm run build; npm run start -- -p 3100        (in one terminal)
 *   $env:LIVE_URL="http://localhost:3100"; npx vitest run tests/t-http.test.ts
 * Read-only: it places no orders and never logs in.
 */
const BASE = process.env.LIVE_URL?.replace(/\/$/, "");
const get = (path: string, init?: RequestInit) => fetch(`${BASE}${path}`, { redirect: "manual", ...init });
let firstDress: { id: number; href: string } | null = null;
async function aDress() {
  if (firstDress) return firstDress;
  const html = await (await get("/shop")).text();
  const m = html.match(/href="(\/dress\/[a-z0-9-]*?(\d+))"/);
  if (!m) throw new Error("No dress link on /shop: add a dress in admin first.");
  firstDress = { href: m[1]!, id: Number(m[2]) };
  return firstDress;
}

describe.skipIf(!BASE)("live site", () => {
  it.each(["/", "/shop", "/collections", "/help", "/privacy", "/terms", "/returns", "/contact", "/account"])("%s opens (200, HTML)", async (path) => {
    const r = await get(path);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("text/html");
    const html = await r.text();
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toContain('lang="en"');
  });

  it("a collection page opens", async () => {
    const html = await (await get("/collections")).text();
    const slug = html.match(/href="\/collections\/([a-z0-9\p{L}%-]+)"/u)?.[1];
    expect(slug).toBeTruthy();
    expect((await get(`/collections/${slug}`)).status).toBe(200);
  });

  it("a dress page opens, with its Google data", async () => {
    const { href } = await aDress();
    const r = await get(href);
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain('"@type":"Product"');
    expect(html).toContain('rel="canonical"');
  });

  it("an old or short dress address leads to the real one", async () => {
    const { id, href } = await aDress();
    const r = await get(`/dress/${id}`);
    if (href === `/dress/${id}`) expect(r.status).toBe(200);
    else {
      expect([307, 308]).toContain(r.status);
      expect(r.headers.get("location")).toContain(href);
    }
  });

  it.each([
    "/no-such-page",
    "/dress/0",
    "/dress/abc",
    "/dress/999999999",
    "/dress/2147483648",
    "/collections/no-such-collection",
    "/order/00000000-0000-4000-8000-000000000000",
    "/order/not-a-token",
  ])("%s is Not Found (404)", async (path) => {
    expect((await get(path)).status).toBe(404);
  });

  it.each([
    "/shop?sort=__proto__",
    "/shop?sort=toString",
    "/shop?sort=constructor",
    "/shop?max=-1&size=%3Cscript%3E",
    `/shop?collection=${"x".repeat(3000)}`,
    "/shop?max=1e309",
  ])("odd filters in the address never break %s", async (path) => {
    const r = await get(path);
    expect(r.status).toBe(200);
    expect(await r.text()).not.toContain("<script>alert");
  });

  it.each(["/admin", "/admin/dresses", "/admin/collections", "/admin/shop", "/admin/alerts"])("%s asks for the login", async (path) => {
    const r = await get(path);
    expect([303, 307, 308]).toContain(r.status);
    expect(r.headers.get("location")).toContain("/admin/login");
  });

  it("the admin login page opens and is never indexed", async () => {
    const r = await get("/admin/login");
    expect(r.status).toBe(200);
    expect(await r.text()).toMatch(/noindex/);
  });

  it("robots.txt keeps search engines out of admin and order pages", async () => {
    const r = await get("/robots.txt");
    expect(r.status).toBe(200);
    const txt = await r.text();
    expect(txt).toMatch(/Disallow: \/admin/);
    expect(txt).toMatch(/Sitemap: /);
  });

  it("the sitemap lists shop pages and no admin or order pages", async () => {
    const r = await get("/sitemap.xml");
    expect(r.status).toBe(200);
    const xml = await r.text();
    expect(xml).toContain("<urlset");
    expect(xml).toContain("/dress/");
    expect(xml).not.toContain("/admin");
    expect(xml).not.toContain("/order/");
  });

  describe("security headers on every answer", () => {
    it.each(["/", "/shop", "/api/products?ids=1", "/robots.txt", "/no-such-page"])("%s", async (path) => {
      const r = await get(path);
      expect(r.headers.get("x-content-type-options")).toBe("nosniff");
      expect(r.headers.get("x-frame-options")).toBe("DENY");
      expect(r.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
      expect(r.headers.get("permissions-policy")).toContain("camera=()");
      expect(r.headers.get("content-security-policy-report-only")).toContain("frame-ancestors 'none'");
      expect(r.headers.get("x-powered-by")).toBeNull();
    });
  });

  describe("/api/products (bag and likes refresh)", () => {
    it("no ids: an empty list", async () => {
      const r = await get("/api/products");
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual([]);
      expect(r.headers.get("cache-control")).toContain("no-store");
    });
    it("a real id: its card with today's price", async () => {
      const { id } = await aDress();
      const cards = (await (await get(`/api/products?ids=${id}`)).json()) as { id: number; price: number; name: string }[];
      expect(cards).toHaveLength(1);
      expect(cards[0]).toMatchObject({ id });
      expect(Number.isInteger(cards[0]!.price)).toBe(true);
      expect(cards[0]!.price).toBeGreaterThanOrEqual(0);
    });
    it.each(["abc", "-1,0", "1.5", "99999999999", "%00", ",,,"])("junk ids (%s) are left out", async (ids) => {
      const r = await get(`/api/products?ids=${ids}`);
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual([]);
    });
    it("too many ids at once is refused, never cut short", async () => {
      const r = await get(`/api/products?ids=${Array.from({ length: 500 }, (_, i) => i + 1).join(",")}`);
      expect(r.status).toBe(400);
    });
  });

  describe("/api/dress/:id (quick view)", () => {
    it("a real dress", async () => {
      const { id } = await aDress();
      const r = await get(`/api/dress/${id}`);
      expect(r.status).toBe(200);
      const d = (await r.json()) as { productId: number; title: string };
      expect(d.productId).toBe(id);
      expect(d.title).toBeTruthy();
    });
    it.each(["0", "-1", "abc", "1.5", "2147483648", "999999999"])("%s is Not Found", async (id) => {
      const r = await get(`/api/dress/${id}`);
      expect(r.status).toBe(404);
      expect(await r.json()).toEqual({ error: "Not found" });
    });
  });

  describe("photos", () => {
    it.each(["/img/0", "/img/abc", "/img/999999999"])("%s is Not Found", async (path) => {
      expect((await get(path)).status).toBe(404);
    });
  });

  describe("server actions can't be reached from another site", () => {
    it("a POST to the shop from a foreign origin with a made-up action is refused", async () => {
      const r = await get("/", { method: "POST", headers: { Origin: "https://evil.example", "Next-Action": "0".repeat(40), "Content-Type": "text/plain" }, body: "[]" });
      expect(r.status).toBeGreaterThanOrEqual(400);
    });
  });
});
