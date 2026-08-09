import { env } from "cloudflare:workers";
import type { SqlDatabase } from "./types";

export function getSqlDatabase(): SqlDatabase {
  if (!env.DB) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` or let your control plane inject the real binding values before using the database.",
    );
  }
  return env.DB as unknown as SqlDatabase;
}
