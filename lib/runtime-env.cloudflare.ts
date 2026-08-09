import { env } from "cloudflare:workers";

export function getRuntimeEnv(name: string): string | undefined {
  return (env as unknown as Record<string, string | undefined>)[name];
}
