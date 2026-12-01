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


  it("persists API snapshots, event history and v3 notification outbox across Durable Object eviction", async () => {
    const instanceName = "sqlite-api-history-outbox-" + crypto.randomUUID();
    const id = env.BOT_GATEWAY.idFromName(instanceName);
    const stub = env.BOT_GATEWAY.get(id);

    const seeded = await runInDurableObject(stub, async (instance, state) => {
      await instance.setOwnerAccessGuildId(GUILD_ID);
      await instance.setOwnerNotificationChannel(CHANNEL_ID);
      await instance.setOwnerNotificationLocale("en");

      const firstSnapshot = await instance.captureApiResponseSnapshot(
        "player",
        GUILD_ID,
        PLAYER_TAG,
        "profile",
        { tag: PLAYER_TAG, name: "SQLite API Player", expLevel: 120 },
        true
      );
      expect(firstSnapshot).toEqual([]);

      const changes = await instance.captureApiResponseSnapshot(
        "player",
        GUILD_ID,
        PLAYER_TAG,
        "profile",
        {
          tag: PLAYER_TAG,
          name: "SQLite API Player Renamed",
          expLevel: 121,
          runtimeDiscoveredField: { enabled: false, revision: 2 }
        },
        true
      );
      expect(changes.length).toBeGreaterThan(0);

      const queued = await instance.queueChangeNotification({
        kind: "player",
        guildId: GUILD_ID,
        tag: PLAYER_TAG,
        channelId: CHANNEL_ID,
        entityName: "SQLite API Player Renamed",
        subscribers: [],
        locale: "vi",
        content: "SQLite persistence test",
        changes: [{
          key: "name",
          type: "text",
          labelVi: "Tên người chơi",
          labelEn: "Player name",
          before: "SQLite API Player",
          after: "SQLite API Player Renamed",
          apiSchemaEndpoint: "profile"
        }],
        previousLastPollAt: 1000,
        previousSnapshot: { revision: 1 },
        nextSnapshot: { revision: 2 },
        batchIndex: 0,
        batchCount: 1
      });
      expect(queued.queued).toBe(true);

      const outboxEntries = await state.storage.list({ prefix: "change_alert_outbox:" });
      expect(outboxEntries.size).toBe(1);
      const [outboxKey, outbox] = [...outboxEntries.entries()][0];
      expect(outbox.version).toBe(3);
      expect(outbox.state).toBe("pending");
      expect(outbox.targets.some((target) => target.kind === "owner_channel")).toBe(true);

      const headKey = "coc_api_snapshot:player:" + GUILD_ID + ":" + PLAYER_TAG.slice(1) + ":profile:head";
      const head = await state.storage.get(headKey);
      expect(head?.currentVersion).toBeTruthy();
      const snapshotChunkKeys = Array.from(
        { length: head.chunkCount },
        (_, index) => "coc_api_snapshot:player:" + GUILD_ID + ":" + PLAYER_TAG.slice(1) +
          ":profile:v:" + head.currentVersion + ":" + String(index).padStart(3, "0")
      );
      const chunks = await state.storage.get(snapshotChunkKeys);
      const snapshotText = snapshotChunkKeys.map((key) => chunks.get(key)).join("");
      const snapshot = JSON.parse(snapshotText);
      expect(snapshot.runtimeDiscoveredField).toEqual({ enabled: false, revision: 2 });

      const historyEventKey = outbox.historyEventKey;
      expect(typeof historyEventKey).toBe("string");
      const historyEvent = await state.storage.get(historyEventKey);
      expect(historyEvent?.eventId).toBe(outbox.eventId);
      expect(historyEvent?.changes).toHaveLength(1);

      const registry = await state.storage.get(
        "coc_api_snapshot:player:" + GUILD_ID + ":" + PLAYER_TAG.slice(1) + ":profile:fields"
      );
      expect(registry.some((row) => row.path === "runtimeDiscoveredField.enabled" && row.types.includes("boolean"))).toBe(true);

      return {
        outboxKey,
        eventId: outbox.eventId,
        historyEventKey,
        headKey,
        snapshotChunkKeys,
        snapshotText,
        registryKey: "coc_api_snapshot:player:" + GUILD_ID + ":" + PLAYER_TAG.slice(1) + ":profile:fields"
      };
    });

    await evictDurableObject(stub);

    const restored = await runInDurableObject(stub, async (_instance, state) => {
      const outbox = await state.storage.get(seeded.outboxKey);
      const historyEvent = await state.storage.get(seeded.historyEventKey);
      const head = await state.storage.get(seeded.headKey);
      const chunks = await state.storage.get(seeded.snapshotChunkKeys);
      const registry = await state.storage.get(seeded.registryKey);
      return {
        outbox,
        historyEvent,
        head,
        snapshotText: seeded.snapshotChunkKeys.map((key) => chunks.get(key)).join(""),
        registry
      };
    });

    expect(restored.outbox?.eventId).toBe(seeded.eventId);
    expect(restored.outbox?.version).toBe(3);
    expect(restored.outbox?.state).toBe("pending");
    expect(restored.historyEvent?.eventId).toBe(seeded.eventId);
    expect(restored.historyEvent?.deliveryStatus).toBe("pending");
    expect(restored.head?.currentVersion).toBeTruthy();
    expect(restored.snapshotText).toBe(seeded.snapshotText);
    expect(JSON.parse(restored.snapshotText).runtimeDiscoveredField.revision).toBe(2);
    expect(restored.registry.some((row) => row.path === "runtimeDiscoveredField.enabled")).toBe(true);
  });


  it("migrates a pending v298 version-2 notification target into a durable single-part v3 cursor", async () => {
    const instanceName = "sqlite-v298-outbox-migration-" + crypto.randomUUID();
    const id = env.BOT_GATEWAY.idFromName(instanceName);
    const stub = env.BOT_GATEWAY.get(id);
    const now = Date.now();
    const outboxKey = "change_alert_outbox:" + String(now - 500).padStart(13, "0") + ":aaaaaaaaaaaaaaaaaaaaaaaa";
    const historyKey = "tracked_player_history:" + GUILD_ID + ":" + PLAYER_TAG;
    const legacyContent = "v298 stored DM text — exact legacy content must remain intact.";
    const ownerLegacyContent = "v298 stored owner-channel text — retain independently from DM."

    await runInDurableObject(stub, async (instance, state) => {
      await instance.setOwnerAccessGuildId(GUILD_ID);
      await instance.setOwnerNotificationChannel(CHANNEL_ID);
      // Treat this legacy target as created after the live epoch so the test exercises v2-to-v3 migration,
      // not the separate pre-epoch cancellation behavior.
      await state.storage.put("tracking_notifications_live_since", now - 1000);
      const subscriber = {
        userId: USER_ID,
        username: "SQLite legacy subscriber",
        displayName: "SQLite legacy subscriber",
        locale: "en",
        addedAt: now - 1000
      };
      await state.storage.put({
        ["tracked_player:" + GUILD_ID + ":" + PLAYER_TAG]: {
          tag: PLAYER_TAG,
          name: "Legacy SQLite Player",
          channelId: CHANNEL_ID,
          locale: "en",
          subscribers: [subscriber]
        },
        [historyKey]: [{
          eventId: "aaaaaaaaaaaaaaaaaaaaaaaa",
          outboxKey,
          detectedAt: now - 500,
          content: legacyContent,
          changes: [{ key: "name", before: "Old", after: "New" }],
          deliveryStatus: "pending"
        }],
        [outboxKey]: {
          version: 2,
          eventId: "aaaaaaaaaaaaaaaaaaaaaaaa",
          nonce: "aaaaaaaaaaaaaaaaaaaaaaaa",
          kind: "player",
          guildId: GUILD_ID,
          tag: PLAYER_TAG,
          channelId: CHANNEL_ID,
          locale: "en",
          content: legacyContent,
          changes: [{ key: "name", before: "Old", after: "New" }],
          iconUrl: "",
          targets: [{
            id: "dm:" + USER_ID,
            kind: "dm",
            destinationId: USER_ID,
            content: legacyContent,
            iconUrl: "",
            state: "pending",
            attempts: 0,
            nextAttemptAt: now + 60 * 60 * 1000,
            leaseUntil: 0
          }, {
            id: "owner-channel",
            kind: "owner_channel",
            destinationId: CHANNEL_ID,
            content: ownerLegacyContent,
            locale: "en",
            iconUrl: "",
            state: "pending",
            attempts: 0,
            nextAttemptAt: now + 60 * 60 * 1000,
            leaseUntil: 0
          }],
          historyKey,
          createdAt: now - 500,
          attempts: 0,
          state: "pending",
          nextAttemptAt: 0,
          leaseUntil: 0
        }
      });

      const result = await instance.flushChangeNotificationOutbox();
      // Migration is persisted even when the legacy target is not due for delivery yet.
      expect(result.checked).toBe(0);
      const migrated = await state.storage.get(outboxKey);
      expect(migrated?.version).toBe(3);
      expect(migrated?.eventId).toBe("aaaaaaaaaaaaaaaaaaaaaaaa");
      expect(migrated?.targets).toHaveLength(2);
      const migratedDm = migrated.targets.find((target) => target.kind === "dm");
      const migratedOwner = migrated.targets.find((target) => target.kind === "owner_channel");
      expect(migratedDm?.parts).toEqual([legacyContent]);
      expect(migratedOwner?.parts).toEqual([ownerLegacyContent]);
      for (const target of [migratedDm, migratedOwner]) {
        expect(target?.partIndex).toBe(0);
        expect(target?.partCount).toBe(1);
        expect(target?.legacySinglePart).toBe(true);
        expect(target?.state).toBe("pending");
      }
      expect(migratedDm?.content).toBe(legacyContent);
      expect(migratedOwner?.content).toBe(ownerLegacyContent);
      expect(await state.storage.get(historyKey)).toHaveLength(1);
    });

    await evictDurableObject(stub);
    const restored = await runInDurableObject(stub, async (_instance, state) => ({
      outbox: await state.storage.get(outboxKey),
      history: await state.storage.get(historyKey)
    }));
    expect(restored.outbox?.version).toBe(3);
    expect(restored.outbox?.targets.find((target) => target.kind === "dm")?.parts).toEqual([legacyContent]);
    expect(restored.outbox?.targets.find((target) => target.kind === "owner_channel")?.parts).toEqual([ownerLegacyContent]);
    expect(restored.outbox?.targets.every((target) => target.partIndex === 0)).toBe(true);
    expect(restored.history).toHaveLength(1);
    expect(restored.history[0].eventId).toBe("aaaaaaaaaaaaaaaaaaaaaaaa");
  });


  it("archives Player Battle Log records beyond the rolling API window and survives eviction", async () => {
    const instanceName = "sqlite-player-battle-archive-" + crypto.randomUUID();
    const stub = env.BOT_GATEWAY.get(env.BOT_GATEWAY.idFromName(instanceName));
    const firstBattle = {
      key: "2026-12-01T10:00:00.000Z|A|#2P0|ranked",
      battleTimestamp: "2026-12-01T10:00:00.000Z",
      battleType: "ranked",
      attack: true,
      opponentPlayerTag: "#2P0",
      stars: 2,
      destructionPercentage: 76,
      availableLoot: [{ name: "Gold", amount: 120000 }]
    };
    const secondBattle = {
      key: "2026-12-01T10:05:00.000Z|D|#9Q2|ranked",
      battleTimestamp: "2026-12-01T10:05:00.000Z",
      battleType: "ranked",
      attack: false,
      opponentPlayerTag: "#9Q2",
      stars: 1,
      destructionPercentage: 45,
      availableLoot: [{ name: "Elixir", amount: 90000 }]
    };
    const thirdBattle = {
      key: "2026-12-01T10:10:00.000Z|A|#V2P|ranked",
      battleTimestamp: "2026-12-01T10:10:00.000Z",
      battleType: "ranked",
      attack: true,
      opponentPlayerTag: "#V2P",
      stars: 3,
      destructionPercentage: 100,
      availableLoot: [{ name: "Dark Elixir", amount: 800 }]
    };

    const seeded = await runInDurableObject(stub, async (instance) => {
      const first = await instance.persistTrackedPlayerBattleHistory(
        GUILD_ID,
        PLAYER_TAG,
        [firstBattle, secondBattle]
      );
      expect(first.inserted).toBe(2);
      expect(first.refreshed).toBe(0);

      const pageOne = await instance.getTrackedPlayerBattleHistory(GUILD_ID, PLAYER_TAG, 1);
      expect(pageOne.items).toHaveLength(1);
      expect(pageOne.hasMore).toBe(true);
      expect(typeof pageOne.nextCursor).toBe("string");

      const pageTwo = await instance.getTrackedPlayerBattleHistory(
        GUILD_ID,
        PLAYER_TAG,
        1,
        pageOne.nextCursor
      );
      expect(pageTwo.items).toHaveLength(1);
      expect(pageTwo.hasMore).toBe(false);

      const replay = await instance.persistTrackedPlayerBattleHistory(
        GUILD_ID,
        PLAYER_TAG,
        [firstBattle, secondBattle]
      );
      expect(replay.inserted).toBe(0);
      expect(replay.refreshed).toBe(2);

      // The latest API response no longer includes the first battle.
      const nextWindow = await instance.persistTrackedPlayerBattleHistory(
        GUILD_ID,
        PLAYER_TAG,
        [secondBattle, thirdBattle]
      );
      expect(nextWindow.inserted).toBe(1);
      expect(nextWindow.refreshed).toBe(1);

      const all = await instance.getTrackedPlayerBattleHistory(GUILD_ID, PLAYER_TAG, 100);
      expect(all.items).toHaveLength(3);
      expect(all.items.map((entry) => entry.battle.key)).toContain(firstBattle.key);
      expect(all.items.map((entry) => entry.battle.key)).toContain(secondBattle.key);
      expect(all.items.map((entry) => entry.battle.key)).toContain(thirdBattle.key);
      const archivedFirst = all.items.find((entry) => entry.battle.key === firstBattle.key);
      expect(archivedFirst.battle.availableLoot[0].amount).toBe(120000);
      return { firstBattleKey: firstBattle.key, secondBattleKey: secondBattle.key, thirdBattleKey: thirdBattle.key };
    });

    await evictDurableObject(stub);
    const restored = await runInDurableObject(stub, async (instance) => {
      const all = await instance.getTrackedPlayerBattleHistory(GUILD_ID, PLAYER_TAG, 100);
      return all.items.map((entry) => entry.battle.key);
    });
    expect(restored).toHaveLength(3);
    expect(restored).toContain(seeded.firstBattleKey);
    expect(restored).toContain(seeded.secondBattleKey);
    expect(restored).toContain(seeded.thirdBattleKey);
  });

});
