import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { startPostgresStack } from "./support/postgres-stack.mjs";

// Automates what was manually verified during the self-hosting migration
// (see commit history): the trigger-free rewrite of addPfandEvent() in
// db/counter-store.ts — a guarded insert + subquery-scoped increment that
// replaced a SQLite-only trigger — must behave identically against real
// Postgres to how it already behaves against D1 (see
// tests/rendered-html.test.mjs / the Cloudflare test harness, which can't
// exercise a real database at all). Requires Docker; skips itself if
// unavailable rather than failing the whole suite.
//
// Tests run sequentially (node:test's default within one file) and share
// one running stack/balance, so ordering matters — the negative-balance
// rejection test runs right after the pristine seed check specifically so
// a -25 delta (the API's max magnitude) is guaranteed to land below zero,
// before any of the later tests accumulate the balance further.

let stack;

before(async () => {
  stack = await startPostgresStack({ port: 4175, pgPort: 25432 });
});

after(async () => {
  if (stack?.available) await stack.stop();
});

async function getCounter() {
  return (await fetch(`${stack.baseUrl}/api/counters/pfand`)).json();
}

async function postEvent(body) {
  const response = await fetch(`${stack.baseUrl}/api/counters/pfand`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

test("counter-store (Postgres): seeds the Pfand counter at 17 bottles with no events", async (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const data = await getCounter();
  assert.equal(data.counter.currentCount, 17);
  assert.deepEqual(data.counter.events, []);
});

test("counter-store (Postgres): a Removed event that would take the balance negative is rejected and leaves the balance unchanged", async (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const initial = await getCounter();
  const { status, body } = await postEvent({ delta: -25, action: "Removed", source: "App", idempotencyKey: "pg-suite-reject-negative" });
  assert.equal(status, 409);
  assert.equal(body.error, "Der Pfandstand kann nicht unter 0 fallen.");
  assert.equal(body.counter.currentCount, initial.counter.currentCount);
});

test("counter-store (Postgres): Added event increments the balance and is recorded", async (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const { status, body } = await postEvent({ delta: 3, action: "Added", source: "App", idempotencyKey: "pg-suite-increment-1" });
  assert.equal(status, 201);
  assert.equal(body.inserted, true);
  assert.equal(body.counter.currentCount, 20);
});

test("counter-store (Postgres): replaying the same idempotency key is a no-op duplicate, not a double-apply", async (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const key = "pg-suite-idempotent-replay";
  const first = await postEvent({ delta: 5, action: "Added", source: "App", idempotencyKey: key });
  assert.equal(first.status, 201);
  assert.equal(first.body.counter.currentCount, 25);

  const second = await postEvent({ delta: 5, action: "Added", source: "App", idempotencyKey: key });
  assert.equal(second.status, 200);
  assert.equal(second.body.duplicate, true);
  assert.equal(second.body.inserted, false);
  assert.equal(second.body.counter.currentCount, 25);
});

test("counter-store (Postgres): current_count matches the sum of applied events across several requests", async (t) => {
  if (!stack.available) return t.skip(stack.reason);
  const initial = await getCounter();
  const startCount = initial.counter.currentCount;

  await postEvent({ delta: 4, action: "Added", source: "App", idempotencyKey: "pg-suite-seq-1" });
  await postEvent({ delta: -2, action: "Removed", source: "App", idempotencyKey: "pg-suite-seq-2" });
  const { body } = await postEvent({ delta: 10, action: "Added", source: "App", idempotencyKey: "pg-suite-seq-3" });

  assert.equal(body.counter.currentCount, startCount + 4 - 2 + 10);
});
