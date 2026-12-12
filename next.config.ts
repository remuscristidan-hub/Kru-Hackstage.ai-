import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // fără cacheComponents: cu el, cookies() din clienții Supabase cere Suspense peste tot (partialPrefetching îl cere, deci pleacă și el)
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
