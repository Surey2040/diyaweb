import type { NextConfig } from "next";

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
        ],
      },
    ];
  },
};

export default config;
