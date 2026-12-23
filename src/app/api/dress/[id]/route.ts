import { getDressSlide } from "@/lib/queries";

/**
 * One dress in full (description, care, all photos, today's price and stock): /api/dress/12
 * Shop pages carry only a short slide per dress; the quick view asks here when it opens one.
 * Hidden or deleted dresses are not found.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const headers = { "Cache-Control": "no-store" };
  if (!Number.isInteger(id) || id <= 0 || id >= 2 ** 31) return Response.json({ error: "Not found" }, { status: 404, headers });
  const slide = await getDressSlide(id);
  if (!slide) return Response.json({ error: "Not found" }, { status: 404, headers });
  return Response.json(slide, { headers });
}
