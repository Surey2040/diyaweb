/**
 * Browsers send here what the Content-Security-Policy (Report-Only, see next.config.ts) would have blocked.
 * Each report goes to the server log, a few a minute at most, so a noisy page cannot fill the log.
 */
let windowStart = 0;
let logged = 0;

export async function POST(request: Request) {
  const now = Date.now();
  if (now - windowStart > 60_000) {
    windowStart = now;
    logged = 0;
  }
  if (logged < 20) {
    logged++;
    const text = (await request.text()).slice(0, 2000);
    console.warn("CSP report:", text);
  }
  return new Response(null, { status: 204 });
}
