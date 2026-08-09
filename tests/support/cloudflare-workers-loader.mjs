// Node.js ESM loader hook that makes `cloudflare:workers` resolvable
// outside workerd, for tests that load the built Cloudflare Worker bundle
// directly via plain `import()` (see tests/rendered-html.test.mjs).
//
// Real workerd (production, `wrangler dev`/`vinext dev`) already resolves
// `cloudflare:workers` natively — this shim only exists for this
// Node-only test shortcut. It exposes an empty `env`, which every call
// site already handles gracefully (getSqlDatabase() throws a clear "not
// connected" error if actually used; getRuntimeEnv() just returns
// `undefined`, so e.g. AUTH_MODE correctly falls back to its "chatgpt"
// default) — so tests exercise the same no-op/default behavior the real
// live deployment has today.
const SHIM_URL = "cloudflare-workers-shim:env";

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "cloudflare:workers") {
    return { url: SHIM_URL, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url === SHIM_URL) {
    return {
      format: "module",
      source: "export const env = {};",
      shortCircuit: true,
    };
  }
  return nextLoad(url, context);
}
