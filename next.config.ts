import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  // Dev preview / publish-app screenshot uses 127.0.0.1; allow hydration there.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
