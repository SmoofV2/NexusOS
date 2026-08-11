// Spins up a throwaway Postgres container + the self-hosted Node build
// (dist/standalone/server.js, DATABASE_URL pointed at that container) for
// integration tests that need a real Postgres-backed app, not a mock.
// AUTH_MODE is deliberately left unset here (defaults to "chatgpt", a
// no-op) — these tests exercise the DB/import layer, not auth, which
// already has its own manually-verified coverage (see SELF_HOSTING.md /
// commit history) and its own Cloudflare-test-harness constraints.
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function dockerAvailable() {
  const result = spawnSync("docker", ["info"], { stdio: "ignore" });
  return result.status === 0;
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: projectRoot, stdio: "inherit", ...options });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`));
    });
    child.on("error", reject);
  });
}

async function waitForHttp(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok || response.status < 500) return;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Timed out waiting for ${url}${lastError ? `: ${lastError.message}` : ""}`);
}

async function waitForPostgres(containerName, timeoutMs) {
  // The official postgres image's entrypoint briefly runs a *temporary*
  // server (to run init scripts) before starting the real one, and
  // pg_isready can report success against that temp server just before it
  // gets torn down — a connection attempt landing in that window fails
  // with ECONNRESET even though pg_isready just said "ready". Requiring a
  // few consecutive successful checks avoids catching that window.
  const deadline = Date.now() + timeoutMs;
  let consecutiveSuccesses = 0;
  while (Date.now() < deadline) {
    const result = spawnSync("docker", ["exec", containerName, "pg_isready", "-U", "nexus_test", "-d", "nexus_test"]);
    consecutiveSuccesses = result.status === 0 ? consecutiveSuccesses + 1 : 0;
    if (consecutiveSuccesses >= 3) return;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Postgres container ${containerName} never became ready`);
}

async function runWithRetries(command, args, options, attempts = 5) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await run(command, args, options);
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }
  throw lastError;
}

/**
 * @returns {Promise<{ available: true, baseUrl: string, containerName: string, stop: () => Promise<void> } | { available: false, reason: string }>}
 */
export async function startPostgresStack({ port = 4175, pgPort = 25432 } = {}) {
  if (!dockerAvailable()) {
    return { available: false, reason: "Docker is not available/running — skipping Postgres integration tests." };
  }

  const containerName = `nexus-test-pg-${process.pid}`;
  spawnSync("docker", ["rm", "-f", containerName], { stdio: "ignore" });
  const runResult = spawnSync("docker", [
    "run", "-d", "--name", containerName,
    "-e", "POSTGRES_USER=nexus_test",
    "-e", "POSTGRES_PASSWORD=nexus_test",
    "-e", "POSTGRES_DB=nexus_test",
    "-p", `${pgPort}:5432`,
    "postgres:16-alpine",
  ]);
  if (runResult.status !== 0) {
    return { available: false, reason: `Failed to start Postgres container: ${runResult.stderr}` };
  }

  let serverProcess;
  try {
    await waitForPostgres(containerName, 30_000);

    const databaseUrl = `postgres://nexus_test:nexus_test@localhost:${pgPort}/nexus_test`;
    await runWithRetries("node", ["db/migrations/postgres/run-migrations.mjs"], {
      env: { ...process.env, DATABASE_URL: databaseUrl },
    });
    await run("bash", ["scripts/build-selfhost.sh"]);

    serverProcess = spawn("node", ["dist/standalone/server.js"], {
      cwd: projectRoot,
      env: { ...process.env, DATABASE_URL: databaseUrl, PORT: String(port), HOST: "0.0.0.0", AUTH_MODE: "" },
      stdio: "inherit",
    });

    const baseUrl = `http://localhost:${port}`;
    await waitForHttp(baseUrl, 15_000);

    return {
      available: true,
      baseUrl,
      containerName,
      async stop() {
        serverProcess.kill();
        spawnSync("docker", ["rm", "-f", containerName], { stdio: "ignore" });
      },
    };
  } catch (error) {
    serverProcess?.kill();
    spawnSync("docker", ["rm", "-f", containerName], { stdio: "ignore" });
    return { available: false, reason: error instanceof Error ? error.message : String(error) };
  }
}
