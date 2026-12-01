import { env } from "cloudflare:workers";
import { evictDurableObject, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { DiscordGateway } from "../../worker/index.js";

const GUILD_ID = "111111111111111111";
const CHANNEL_ID = "222222222222222222";
const USER_ID = "333333333333333333";
const PLAYER_TAG = "#2PP";

describe("DiscordGateway SQLite Durable Object integration", () => {
  it("persists tracked Player records, batch writes, pagination and alarms across eviction", async () => {
    const instanceName = "sqlite-v298-candidate-" + crypto.randomUUID();
    const id = env.BOT_GATEWAY.idFromName(instanceName);
    const stub = env.BOT_GATEWAY.get(id);
    const recordKey = "tracked_player:" + GUILD_ID + ":" + PLAYER_TAG;
    const indexKey = "tracked_player_tags:" + GUILD_ID;
    const probePrefix = "sqlite_probe:" + crypto.randomUUID() + ":";

    const seeded = await runInDurableObject(stub, async (instance, state) => {
      expect(instance).toBeInstanceOf(DiscordGateway);

      const result = await instance.trackPlayer(
        GUILD_ID,
        CHANNEL_ID,
        { tag: PLAYER_TAG, name: "SQLite Persistence Player" },
        "en",
        { userId: USER_ID }
      );
      expect(result.added).toBe(true);

      const record = await state.storage.get(recordKey);
      const tags = await state.storage.get(indexKey);
      expect(record?.tag).toBe(PLAYER_TAG);
      expect(record?.name).toBe("SQLite Persistence Player");
      expect(tags).toContain(PLAYER_TAG);

      await state.storage.put({
        [probePrefix + "001"]: { version: 1, marker: "first" },
        [probePrefix + "002"]: { version: 1, marker: "second" }
      });

      const firstPage = await state.storage.list({ prefix: probePrefix, limit: 1 });
      expect(firstPage.size).toBe(1);
      const firstCursor = [...firstPage.keys()][0];
      const secondPage = await state.storage.list({
        prefix: probePrefix,
        limit: 1,
        startAfter: firstCursor
      });
      expect(secondPage.size).toBe(1);
      expect([...secondPage.values()][0].marker).toBe("second");

      const alarmAt = Date.now() + 60_000;
      await state.storage.setAlarm(alarmAt);
      expect(await state.storage.getAlarm()).toBe(alarmAt);
      expect(state.storage.sql.databaseSize).toBeGreaterThan(0);

      return {
        result,
        alarmAt,
        databaseSize: state.storage.sql.databaseSize
      };
    });

    expect(seeded.result.added).toBe(true);
    expect(seeded.databaseSize).toBeGreaterThan(0);

    const otherStub = env.BOT_GATEWAY.get(
      env.BOT_GATEWAY.idFromName(instanceName + "-other")
    );
    await runInDurableObject(otherStub, async (_instance, state) => {
      expect(await state.storage.get(recordKey)).toBeUndefined();
    });

    // Eviction destroys the in-memory instance but must leave SQLite-backed storage intact.
    await evictDurableObject(stub);

    const restored = await runInDurableObject(stub, async (instance, state) => {
      expect(instance).toBeInstanceOf(DiscordGateway);
      const record = await state.storage.get(recordKey);
      const tags = await state.storage.get(indexKey);
      const probes = await state.storage.list({ prefix: probePrefix });
      return {
        record,
        tags,
        probes: [...probes.values()],
        alarmAt: await state.storage.getAlarm(),
        databaseSize: state.storage.sql.databaseSize
      };
    });

    expect(restored.record?.tag).toBe(PLAYER_TAG);
    expect(restored.record?.name).toBe("SQLite Persistence Player");
    expect(restored.tags).toContain(PLAYER_TAG);
    expect(restored.probes).toHaveLength(2);
    expect(restored.probes.map((row) => row.marker).sort()).toEqual(["first", "second"]);
    expect(restored.alarmAt).toBe(seeded.alarmAt);
    expect(restored.databaseSize).toBeGreaterThan(0);
  });
});
