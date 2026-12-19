import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // lib/team.ts reads data/*.json at runtime; make sure it ships with the API routes.
  outputFileTracingIncludes: { "/api/**": ["./data/**"] },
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
