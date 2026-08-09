/**
 * Type-only declarations for the virtual specifiers resolved by
 * vite.config.ts (Cloudflare build) / vite.config.selfhost.ts (self-hosted
 * build) via `resolve.alias` — see db/driver/ and lib/runtime-env.*.
 *
 * Deliberately NOT declared via tsconfig.json's `paths` — vinext's build
 * also consults tsconfig `paths` at bundle time (see
 * node_modules/vinext/dist/config/tsconfig-paths.js), which would hardcode
 * both build targets onto whichever concrete file `paths` pointed at,
 * defeating the per-build alias swap. An ambient module declaration gives
 * editors/tsc the types without affecting module resolution.
 */
declare module "nexus:db-driver" {
  import type { SqlDatabase } from "../db/driver/types";
  export function getSqlDatabase(): SqlDatabase;
}

declare module "nexus:runtime-env" {
  export function getRuntimeEnv(name: string): string | undefined;
}
