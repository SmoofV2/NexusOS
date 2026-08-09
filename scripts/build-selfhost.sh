#!/usr/bin/env bash
# Builds the self-hosted (Postgres/Node) bundle by temporarily swapping
# vite.config.ts/next.config.ts for their *.selfhost.ts variants, then
# always restoring the originals — even on failure or Ctrl-C (trap).
#
# The Dockerfile does the equivalent swap differently and more safely (it
# COPYs the selfhost configs over the defaults inside an ephemeral, throwaway
# build container, so the real repo files are never touched at all). This
# script exists only for building/testing the self-hosted bundle directly on
# a workstation, outside Docker.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

restore() {
  status=$?
  mv -f vite.config.ts.cloudflare-backup vite.config.ts 2>/dev/null || true
  mv -f next.config.ts.cloudflare-backup next.config.ts 2>/dev/null || true
  exit "$status"
}
trap restore EXIT INT TERM

cp vite.config.ts vite.config.ts.cloudflare-backup
cp next.config.ts next.config.ts.cloudflare-backup
cp vite.config.selfhost.ts vite.config.ts
cp next.config.selfhost.ts next.config.ts

WRANGLER_LOG_PATH=.wrangler/wrangler.log vinext build
