import path from "node:path";
import vinext from "vinext";
import { defineConfig } from "vite";
import { sites } from "./build/sites-vite-plugin";

// Used only for the self-hosted Docker build (see Dockerfile) — swapped in
// over vite.config.ts inside the ephemeral build container. No Cloudflare
// plugin, no D1/Wrangler bindings; the portable-driver specifiers resolve
// to the Postgres/Node implementations instead of the Cloudflare ones.
// vite.config.ts (the live Cloudflare build) is never touched by this file.
export default defineConfig({
  resolve: {
    alias: {
      "nexus:db-driver": path.resolve(__dirname, "./db/driver/index.selfhost.ts"),
      "nexus:runtime-env": path.resolve(__dirname, "./lib/runtime-env.selfhost.ts"),
    },
  },
  // vinext's RSC boundary analysis scans every .ts/.tsx file in the project
  // (not just what's reachable from the selfhost entry points), so it still
  // touches db/driver/cloudflare.ts and lib/runtime-env.cloudflare.ts even
  // though the aliases above mean nothing in this build actually imports
  // them. `cloudflare:workers` only exists inside workerd, so mark it
  // external here purely to satisfy that scan — it's never bundled or
  // executed in the self-hosted build.
  build: {
    rolldownOptions: {
      external: ["cloudflare:workers"],
    },
  },
  plugins: [vinext(), sites()],
});
