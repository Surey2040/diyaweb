import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { images } from "@/db/schema";
import { heroArtFor } from "@/lib/hero-art";
import { makeOgImage } from "@/lib/og-image";

/**
 * A stored photo never changes, but the owner may delete one. So browsers keep a photo for a day, not for ever,
 * and then ask again with its tag (ETag): a photo still there answers "not changed" (304, nothing sent again),
 * a deleted one answers 404 and stops showing. A CDN in front may keep photos longer only with a purge on delete
 * (to set up with the hosting).
 */
const CACHE = "public, max-age=86400";
const headers = (type: string, tag: string) => ({ "Content-Type": type, "Cache-Control": CACHE, ETag: tag });

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response("Not found", { status: 404 });

  const size = new URL(request.url).searchParams.get("s");
  const tag = `"${id.data}-${size ?? "thumb"}"`;
  const db = await getDb();

  // The browser already has this photo: only check that it was not deleted.
  if (request.headers.get("if-none-match") === tag) {
    const [still] = await db.select({ id: images.id }).from(images).where(eq(images.id, id.data));
    if (still) return new Response(null, { status: 304, headers: { "Cache-Control": CACHE, ETag: tag } });
    return new Response("Not found", { status: 404 });
  }

  // The landing model's baked light and shadow (only for the photo chosen as the landing model).
  if (size === "lit" || size === "shadow") {
    const art = await heroArtFor(db, id.data);
    if (!art) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(art[size]), { headers: headers("image/webp", tag) });
  }

  const wantsFull = size === "full" || size === "og";
  const [row] = await db.select({ data: wantsFull ? images.full : images.thumb }).from(images).where(eq(images.id, id.data));
  if (!row) return new Response("Not found", { status: 404 });

  // Link previews (WhatsApp and the like): a 1200x630 JPEG, made when a preview asks for it.
  if (size === "og") return new Response(new Uint8Array(await makeOgImage(row.data)), { headers: headers("image/jpeg", tag) });

  return new Response(new Uint8Array(row.data), { headers: headers("image/webp", tag) });
}
