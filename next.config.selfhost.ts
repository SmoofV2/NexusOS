import type { NextConfig } from "next";

// Used only for the self-hosted Docker build (see Dockerfile) — swapped in
// over next.config.ts inside the ephemeral build container so `vinext build`
// emits a standalone Node server (dist/standalone/server.js) instead of a
// Cloudflare Worker bundle. next.config.ts itself is never touched.
const nextConfig: NextConfig = {
  output: "standalone",
};

export default nextConfig;
