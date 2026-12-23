import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { openLocal } from "@/db/client";
import { collections, productPhotos, products, settings, subcategories } from "@/db/schema";
import { seedIfEmpty, syncLegacyCollections } from "@/db/seed";

describe("legacy collection merge", () => {
  it("preserves subcategories, photo, banner and offer, logs what it did, and runs only once", async () => {
    const db = await openLocal();
    await seedIfEmpty(db);
    const [photo] = await db.select().from(productPhotos).limit(1);
    const bySlug = async (slug: string) => (await db.select().from(collections).where(eq(collections.slug, slug)))[0];
    const kurtis = (await bySlug("kurtis"))!;
    const rayon = (await bySlug("rayon"))!;
    await db.update(collections).set({ name: "My Kurtis", position: 3 }).where(eq(collections.id, kurtis.id));
    await db.update(collections).set({ discountPercent: 15 }).where(eq(collections.id, rayon.id));
    await db.insert(subcategories).values({ collectionId: kurtis.id, slug: "full", name: "Full Kurthi", photo: "" });

    // An old database: a legacy collection with its own photo, banner, offer, varieties and a dress.
    const [old] = await db.insert(collections).values({
      slug: "short-kurthi", name: "Short Kurthi", position: 9, imageId: photo!.imageId,
      bannerLine: "Old banner line", discountPercent: 20, discountStarts: "2026-12-01", discountEnds: "2026-12-31",
    }).returning();
    await db.insert(subcategories).values([
      { collectionId: old!.id, slug: "back-knot", name: "Back Knot", photo: "/hero/back.webp" },
      { collectionId: old!.id, slug: "full", name: "Full", photo: "/hero/full.webp" },
    ]);
    const [dress] = await db.insert(products).values({ name: "Legacy kurti", collectionId: old!.id, subcategories: ["back-knot"] }).returning();
    const [rayonTop] = await db.insert(collections).values({ slug: "rayon-top", name: "Rayon Top", discountPercent: 10 }).returning();

    const lines: string[] = [];
    const summary = await syncLegacyCollections(db, (l) => lines.push(l));

    // The dress and both varieties are in Kurtis now; its variety tag still matches.
    expect((await db.select().from(products).where(eq(products.id, dress!.id)))[0]).toMatchObject({ collectionId: kurtis.id, subcategories: ["back-knot"] });
    const varieties = await db.select().from(subcategories).where(eq(subcategories.collectionId, kurtis.id));
    expect(varieties.map((v) => v.slug).sort()).toEqual(["back-knot", "full"]);
    expect(varieties.find((v) => v.slug === "back-knot")).toMatchObject({ name: "Back Knot", photo: "/hero/back.webp" });
    // Kurtis' own "full" had no photo: it took the old one.
    expect(varieties.find((v) => v.slug === "full")).toMatchObject({ name: "Full Kurthi", photo: "/hero/full.webp" });

    // Kurtis had no photo, banner or offer: it took them. Its own name and place stayed.
    expect(await bySlug("kurtis")).toMatchObject({
      name: "My Kurtis", position: 3, imageId: photo!.imageId, bannerLine: "Old banner line",
      discountPercent: 20, discountStarts: "2026-12-01", discountEnds: "2026-12-31",
    });
    // Rayon already had an offer: it kept its own, and the log says the old one was not used.
    expect((await bySlug("rayon"))!.discountPercent).toBe(15);
    expect(summary!.kept.join("\n")).toMatch(/Rayon kept its own offer \(Rayon Top had 10% off\)/);

    expect(await bySlug("short-kurthi")).toBeUndefined();
    expect(await bySlug("rayon-top")).toBeUndefined();
    expect(rayonTop).toBeDefined();
    expect(summary!.removed).toHaveLength(2);
    expect(lines.some((l) => l.startsWith("Moved: Variety Back Knot from Short Kurthi to My Kurtis"))).toBe(true);
    expect(lines.some((l) => l.startsWith("Not merged:"))).toBe(true);
    expect((await db.select().from(settings))[0]!.legacyCollectionsMerged).toBe(true);

    // Later the owner makes a collection called "Short Kurthi": it is never touched again.
    await db.insert(collections).values({ slug: "short-kurthi", name: "Short Kurthi" });
    expect(await syncLegacyCollections(db, () => {})).toBeNull();
    expect(await bySlug("short-kurthi")).toBeDefined();
  }, 60_000);
});
