# NEXUS OS V3 — self-hosted image (Postgres/Node, not the Cloudflare Worker
# build). See SELF_HOSTING.md. Builds the standalone Node server via
# vite.config.selfhost.ts / next.config.selfhost.ts, swapped in only inside
# this ephemeral build stage — the real vite.config.ts / next.config.ts used
# by the live Cloudflare deployment are never touched.

FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.34.5 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
WORKDIR /app
COPY . .
# Overwrite the Cloudflare configs with the self-hosted ones for this build
# only — this container is thrown away afterward, nothing here is written
# back to the source tree.
COPY vite.config.selfhost.ts vite.config.ts
COPY next.config.selfhost.ts next.config.ts
RUN pnpm exec vinext build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
RUN addgroup -S nexus && adduser -S nexus -G nexus
COPY --from=build --chown=nexus:nexus /app/dist/standalone/ ./
# Raw source (not bundled by vinext, since neither is part of the app's
# route/page graph) needed for the `migrate` service and for running
# scripts/create-user.mjs inside the app container — see docker-compose.yml
# and SELF_HOSTING.md. Both land next to the standalone server's own
# node_modules (which already bundles `pg`, see db/driver/postgres.ts), so
# Node's normal module resolution finds it by walking up directories.
COPY --from=build --chown=nexus:nexus /app/db/migrations ./db/migrations
COPY --from=build --chown=nexus:nexus /app/scripts ./scripts
USER nexus
EXPOSE 3000
CMD ["node", "server.js"]
