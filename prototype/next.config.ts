import type { NextConfig } from "next";

const enabled = process.env.NEXT_PUBLIC_BACKEND_ENABLED === "true";
const apiOrigin = process.env.BACKEND_API_ORIGIN?.replace(/\/+$/, "");

if (enabled && !apiOrigin) {
  throw new Error("BACKEND_API_ORIGIN is required when NEXT_PUBLIC_BACKEND_ENABLED=true.");
}

const nextConfig: NextConfig = {
  async rewrites() {
    if (!enabled || !apiOrigin) return [];
    return [{ source: "/backend-api/:path*", destination: `${apiOrigin}/api/v1/:path*` }];
  },
};

export default nextConfig;
