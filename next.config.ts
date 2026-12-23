import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy: what the pages may load. Everything comes from the shop itself, except the Instagram
 * pictures Behold sends (src/lib/instagram.ts). Next's own small inline scripts need 'unsafe-inline' (no nonces,
 * so pages stay cacheable); outside scripts are still refused. Sent as Report-Only first: nothing is blocked, the
 * browser console and /api/csp-report show what would be. Switch to enforcing once the live site shows no reports.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://behold.pictures https://*.behold.pictures https://*.cdninstagram.com https://*.fbcdn.net",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "report-uri /api/csp-report",
].join("; ");

const config: NextConfig = {
  // These load native code or WebAssembly, so Next.js must not bundle them.
  serverExternalPackages: ["@electric-sql/pglite", "sharp"],
  poweredByHeader: false,
  // Lets a phone on the same Wi-Fi open the dev server (npm run dev) at this computer's address. Dev only.
  allowedDevOrigins: ["192.168.1.42"],
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The shop uses none of these: no page may ask for the camera, microphone, location, payment or USB.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
          { key: "Content-Security-Policy-Report-Only", value: csp },
          // HSTS (Strict-Transport-Security) waits until the hosting serves every address over HTTPS.
        ],
      },
    ];
  },
};

export default config;
