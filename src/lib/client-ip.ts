/**
 * The shopper's real IP address, only from a source the host itself writes. Never the first value of a raw
 * X-Forwarded-For header: a browser can send that header with anything in it, and an AWS load balancer keeps
 * what the browser sent and adds the real address at the END ("fake, real").
 *
 * Set one of these in the host's settings (see README, "Real visitor IP"):
 * - TRUSTED_IP_HEADER: a header the host writes itself, such as CloudFront-Viewer-Address.
 * - TRUSTED_PROXY_COUNT: how many proxies of the host stand in front of the app. Each adds one address to the
 *   end of X-Forwarded-For, so the real one is that many places from the end (AWS load balancer alone: 1,
 *   CloudFront then a load balancer: 2).
 * On Vercel nothing is needed: it writes x-vercel-forwarded-for itself.
 *
 * Null when no trusted source is set up: callers then skip their per-IP limit instead of putting every
 * visitor into one shared bucket (where one person's mistakes would lock everyone out).
 */
export function clientIp(headers: Headers, env: Record<string, string | undefined> = process.env): string | null {
  const name = env.TRUSTED_IP_HEADER?.trim().toLowerCase();
  if (name) {
    let value = headers.get(name)?.trim() ?? "";
    // CloudFront-Viewer-Address is "address:port"; the port changes with every connection.
    if (name === "cloudfront-viewer-address") value = value.replace(/:\d+$/, "");
    return tidy(value.split(",")[0]);
  }
  if (env.VERCEL) return tidy(headers.get("x-vercel-forwarded-for")?.split(",")[0]);
  const hops = Number(env.TRUSTED_PROXY_COUNT);
  if (Number.isInteger(hops) && hops > 0) {
    const chain = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    // Only the last `hops` entries were written by the host's own proxies; anything before them came from outside.
    return chain.length >= hops ? tidy(chain[chain.length - hops]) : null;
  }
  return null;
}

/** An IPv4 or IPv6 address, lower case; null for anything else. */
function tidy(value: string | undefined): string | null {
  const v = value?.trim().replace(/^\[|\]$/g, "").toLowerCase() ?? "";
  return v.length > 0 && v.length <= 45 && /^[0-9a-f:.]+$/.test(v) && /[.:]/.test(v) ? v : null;
}
