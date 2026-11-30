import test from "node:test";
import assert from "node:assert/strict";
import {
  ensureUserActivityIndex,
  addUserActivityIndex,
  readUserActivityIndexPage,
  restoreLegacyUserActivityIndex
} from "../src/admin/user_activity_index.js";

class MemoryStorage {
  values = new Map();

  async get(key) {
    if (Array.isArray(key)) return new Map(key.map(item => [item, this.values.get(item)]).filter(([, value]) => value !== undefined));
    return this.values.get(key);
  }

  async put(key, value) {
    if (key && typeof key === "object" && !Array.isArray(key)) {
      for (const [itemKey, itemValue] of Object.entries(key)) this.values.set(itemKey, structuredClone(itemValue));
      return;
    }
    this.values.set(key, structuredClone(value));
  }

  async delete(key) {
    if (Array.isArray(key)) {
      for (const item of key) this.values.delete(item);
      return;
    }
    this.values.delete(key);
  }

  async list({ prefix = "", limit = 1000, startAfter = "" } = {}) {
    const entries = [...this.values.entries()]
      .filter(([key]) => key.startsWith(prefix) && (!startAfter || key > startAfter))
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, limit);
    return new Map(entries.map(([key, value]) => [key, structuredClone(value)]));
  }
}

test("legacy activity IDs migrate into pages and normalize invalid/duplicate IDs", async () => {
  const storage = new MemoryStorage();
  await storage.put("user_activity_ids", [
    "123456789012345678",
    "223456789012345678",
    "123456789012345678",
    "invalid"
  ]);

  const meta = await ensureUserActivityIndex(storage);
  assert.equal(meta.totalUsers, 2);
  assert.equal(meta.pageCount, 1);
  assert.deepEqual(await readUserActivityIndexPage(storage, 0, meta), [
    "123456789012345678",
    "223456789012345678"
  ]);
  assert.equal(await storage.get("user_activity_ids"), undefined);
});

test("rollback preparation survives later normal activity-index reads", async () => {
  const storage = new MemoryStorage();
  await storage.put("user_activity_ids", ["123456789012345678", "223456789012345678"]);
  await ensureUserActivityIndex(storage);

  const restored = await restoreLegacyUserActivityIndex(storage);
  assert.equal(restored.restored, true);
  assert.deepEqual(await storage.get("user_activity_ids"), [
    "123456789012345678",
    "223456789012345678"
  ]);

  await ensureUserActivityIndex(storage);
  assert.deepEqual(await storage.get("user_activity_ids"), [
    "123456789012345678",
    "223456789012345678"
  ]);
});

test("activity index adds users once and returns newest page first", async () => {
  const storage = new MemoryStorage();
  await addUserActivityIndex(storage, "123456789012345678");
  await addUserActivityIndex(storage, "223456789012345678");
  const meta = await addUserActivityIndex(storage, "123456789012345678");

  assert.equal(meta.totalUsers, 2);
  assert.deepEqual(await readUserActivityIndexPage(storage, 0, meta), [
    "223456789012345678",
    "123456789012345678"
  ]);
});