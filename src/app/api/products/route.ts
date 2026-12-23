import { MAX_IDS_PER_REQUEST } from "@/lib/card-refresh";
import { getCardsByIds } from "@/lib/queries";

/**
 * The bag and the likes use this to refresh prices and stock: /api/products?ids=1,2,3
 * Up to MAX_IDS_PER_REQUEST ids; more is refused with 400 (never cut short), so a caller never mistakes
 * an id it was not answered about for a deleted dress. Dresses that are deleted or hidden are left out.
 */
export async function GET(request: Request) {
  const ids = (new URL(request.url).searchParams.get("ids") ?? "")
    .split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2 ** 31);
  if (ids.length > MAX_IDS_PER_REQUEST) {
    return Response.json({ error: `Ask for ${MAX_IDS_PER_REQUEST} ids or fewer at a time.` }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(ids.length ? await getCardsByIds(ids) : [], { headers: { "Cache-Control": "no-store" } });
}
