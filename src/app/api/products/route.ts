import { getCardsByIds } from "@/lib/queries";

/** The bag and the likes use this to refresh prices and stock: /api/products?ids=1,2,3 */
export async function GET(request: Request) {
  const ids = (new URL(request.url).searchParams.get("ids") ?? "")
    .split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2 ** 31).slice(0, 100);
  return Response.json(ids.length ? await getCardsByIds(ids) : [], { headers: { "Cache-Control": "no-store" } });
}
