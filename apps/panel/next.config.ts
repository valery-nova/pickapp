import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // The browser keeps calling same-origin /api/*; those requests are proxied to apps/backend.
  async rewrites() {
    const backend = process.env.BACKEND_URL ?? "http://localhost:4000";
    return [
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
      // Demo logos and product illustrations are served by the backend.
      { source: "/mock/:path*", destination: `${backend}/mock/:path*` },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
