import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync("worker/index.js", "utf8");

function extractFunction(name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Missing function: ${name}`);
  const functionStart = source.slice(0, start).endsWith("async ") ? start - 6 : start;
  const brace = source.indexOf("{", start);
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = brace; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (lineComment) { if (ch === "\n") lineComment = false; continue; }
    if (blockComment) { if (ch === "*" && next === "/") { blockComment = false; i++; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === "\\") { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "/") { lineComment = true; i++; continue; }
    if (ch === "/" && next === "*") { blockComment = true; i++; continue; }
    if (ch === "\"" || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    if (ch === "}" && --depth === 0) return source.slice(functionStart, i + 1);
  }
  throw new Error(`Unterminated function: ${name}`);
}

function loadFunctions(names, extra = {}) {
  const code = names.map(extractFunction).join("\n") + "\n" +
    "globalThis.__testExports = {" + names.join(",") + "};";
  const context = { ...extra, Set, Map, Object, Array, String, Number, Math, Date, Promise };
  vm.createContext(context);
  vm.runInContext(code, context, { timeout: 1000 });
  return context.__testExports;
}

// API field inventory: unknown nested fields are found; curated fields and secret-like keys are ignored.
{
  const { buildUnknownApiFieldInventory, diffUnknownApiFieldInventory } = loadFunctions([
    "buildUnknownApiFieldInventory", "diffUnknownApiFieldInventory"
  ]);
  const handled = new Set(["name", "league.name"]);
  const first = buildUnknownApiFieldInventory({
    name: "Player", league: { name: "Gold" },
    newMetric: 12,
    profile: {
      futureFlag: true, credential: "must-not-leak",
      apiToken: "secret-token", clientSecret: "secret-client",
      api_key: "secret-key", authorization: "secret-auth",
      privateKey: "secret-private", email: "private@example.invalid"
    },
    troops: [{ id: 1, name: "Barbarian", nextField: "new" }]
  }, handled);
  assert.ok(Object.keys(first).some((key) => key === "newMetric"));
  assert.ok(Object.keys(first).some((key) => key.includes("futureFlag")));
  assert.ok(Object.keys(first).some((key) => key.includes("nextField")));
  for (const sensitive of ["credential","apiToken","clientSecret","api_key","authorization","privateKey","email"]) {
    assert.ok(!Object.keys(first).some((key) => key.toLowerCase().includes(sensitive.toLowerCase())), `Sensitive field leaked into inventory: ${sensitive}`);
  }
  assert.ok(!Object.keys(first).some((key) => key === "name" || key === "league.name"));

  const changes = [];
  diffUnknownApiFieldInventory({}, first, changes, "player");
  assert.ok(changes.some((item) => item.key.includes("newMetric.added")));
  assert.ok(changes.every((item) => item.labelVi && item.labelEn && item.beforeVi !== undefined && item.beforeEn !== undefined));

  const next = { ...first, newMetric: { ...first.newMetric, value: "13" } };
  const diff = [];
  diffUnknownApiFieldInventory(first, next, diff, "player");
  assert.ok(diff.some((item) => item.key.includes("newMetric.changed")));

  const removed = [];
  diffUnknownApiFieldInventory(first, {}, removed, "clan");
  assert.ok(removed.some((item) => item.key.includes("newMetric.removed")));

  const bounded = buildUnknownApiFieldInventory(
    Object.fromEntries(Array.from({ length: 300 }, (_, i) => ["field" + i, i])),
    new Set(), 20
  );
  assert.ok(Object.keys(bounded).length <= 21);
}

// Retry helpers: failure schedules a bounded retry; success clears retry state.
{
  const { extraPollIsDue, markExtraPollSuccess, markExtraPollFailure } = loadFunctions([
    "extraPollIsDue", "markExtraPollSuccess", "markExtraPollFailure"
  ]);
  const store = new Map();
  const fakeStorage = {
    async get(key) { return store.get(key); },
    async put(key, value) { store.set(key, value); },
    async delete(key) { store.delete(key); }
  };
  const now = 1_800_000_000_000;
  assert.equal(extraPollIsDue(now, 0, null, 60_000), true);
  await markExtraPollFailure(fakeStorage, "warlog", { code: "COC_RATE_LIMITED", retryAfterMs: 120_000 }, now);
  const retry = await fakeStorage.get("warlog:retry");
  assert.equal(retry.attempts, 1);
  assert.ok(retry.nextAttemptAt >= now + 120_000);
  assert.equal(extraPollIsDue(now + 60_000, 0, retry, 60_000), false);
  assert.equal(extraPollIsDue(retry.nextAttemptAt, 0, retry, 60_000), true);
  await markExtraPollSuccess(fakeStorage, "warlog", now + 300_000);
  assert.equal(await fakeStorage.get("warlog"), now + 300_000);
  assert.equal(await fakeStorage.get("warlog:retry"), undefined);
}

for (const marker of [
  "owner_notification_locale",
  "ownerContent",
  "buildTrackingChangeComponents",
  "buildUnknownApiFieldInventory",
  "markExtraPollFailure"
]) assert.ok(source.includes(marker), `Missing required implementation marker: ${marker}`);
assert.ok(source.includes("clipped(ownerTarget.content || item.ownerContent || item.content ||"), "Owner outbox refresh must preserve owner-specific language.");
assert.ok(source.includes("ownerContent: String(input.ownerContent || input.content ||"), "Owner-specific body must be persisted in the outbox.");

console.log("BOT-COC-LIO feature validation: PASS");
