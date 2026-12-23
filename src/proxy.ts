import { NextResponse, type NextRequest } from "next/server";

/**
 * An address with a broken percent-encoding (like /dress/%E0%A4, half a Tamil letter) makes Next fail while it
 * reads the page's [slug] or [id], before any shop code runs: a 500. Such an address names no dress or collection,
 * so it gets a plain 404 here. (A rewrite to the shop's not-found page does not help: Next still reads the original
 * address and fails the same way.)
 */
export function proxy(request: NextRequest) {
  try {
    decodeURIComponent(request.nextUrl.pathname);
    return NextResponse.next();
  } catch {
    return new NextResponse("This page does not exist. Go to the shop: /", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}

// Only the pages with a slug or id in the address; everything else never runs this.
export const config = { matcher: ["/collections/:path*", "/dress/:path*"] };
