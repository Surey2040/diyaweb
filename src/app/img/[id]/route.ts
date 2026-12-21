import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { images } from "@/db/schema";

/** A photo never changes once stored, so browsers may keep it for a year. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response("Not found", { status: 404 });

  const wantsFull = new URL(request.url).searchParams.get("s") === "full";
  const db = await getDb();
  const [row] = await db.select({ data: wantsFull ? images.full : images.thumb }).from(images).where(eq(images.id, id.data));
  if (!row) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(row.data), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
