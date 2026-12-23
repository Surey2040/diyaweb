import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { images } from "@/db/schema";
import { heroArtFor } from "@/lib/hero-art";
import { makeOgImage } from "@/lib/og-image";

/** A photo never changes once stored, so browsers may keep it for a year. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response("Not found", { status: 404 });

  const size = new URL(request.url).searchParams.get("s");
  const db = await getDb();

  // The landing model's baked light and shadow (only for the photo chosen as the landing model).
  if (size === "lit" || size === "shadow") {
    const art = await heroArtFor(db, id.data);
    if (!art) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(art[size]), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  }

  const wantsFull = size === "full" || size === "og";
  const [row] = await db.select({ data: wantsFull ? images.full : images.thumb }).from(images).where(eq(images.id, id.data));
  if (!row) return new Response("Not found", { status: 404 });

  // Link previews (WhatsApp and the like): a 1200x630 JPEG, made when a preview asks for it.
  if (size === "og") {
    return new Response(new Uint8Array(await makeOgImage(row.data)), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  }

  return new Response(new Uint8Array(row.data), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
