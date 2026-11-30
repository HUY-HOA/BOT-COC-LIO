import { describe, it, expect } from "vitest";
import { env } from "cloudflare:workers";
import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";

const CHANNEL_ID = "523456789012345678";
const GUILD_ID = "123456789012345678";
const TRACKING_CHANNEL_ID = "223456789012345678";
const PLAYER_TAG = "#2P0";

function makeInput(overrides = {}) {
  return {
    kind: "player",
    guildId: GUILD_ID,
    tag: PLAYER_TAG,
    channelId: TRACKING_CHANNEL_ID,
    locale: "vi",
    content: "FULL EVENT: War changed; Hero level changed; Clan details changed.",
    changes: [
      { key: "warStars", labelVi: "Sao chiến tranh" },
      { key: "heroes.King", labelVi: "Anh hùng" },
      { key: "clanName", labelVi: "Tên hội" }
    ],
    previousLastPollAt: 1000,
    previousSnapshot: { expLevel: 200, trophies: 5000 },
    nextSnapshot: { expLevel: 201, trophies: 5100 },
    subscribers: [
      {
        userId: "123456789012345678",
        channelId: "223456789012345678",
        username: "subscriber-one",
        locale: "vi",
        content: "DM ONE: only Hero changed."
      },
      {
        userId: "323456789012345678",
        channelId: "423456789012345678",
        username: "subscriber-two",
        locale: "en",
        content: "DM TWO: only War changed."
      }
    ],
    ...overrides
  };
}

async function createGateway(name) {
  const stub = env.BOT_GATEWAY.getByName(name + "-" + crypto.randomUUID());
  return stub;
}

async function inspectOutbox(stub, historyKey) {
  return runInDurableObject(stub, async (instance, state) => {
    const outbox = await state.storage.list({ prefix: "change_alert_outbox:" });
    const history = await state.storage.get(historyKey);
    return {
      ownerChannelId: await instance.getOwnerNotificationChannel(),
      outbox: [...outbox.entries()].map(([key, value]) => ({ key, value })),
      history: Array.isArray(history) ? history : []
    };
  });
}

describe("BOT-COC-LIO Durable Object notification outbox", () => {
  it("queues exactly one event and keeps owner/DM content independent", async () => {
    const stub = await createGateway("outbox-owner-dm");
    await stub.setOwnerNotificationChannel(CHANNEL_ID);

    const input = makeInput();
    const first = await stub.queueChangeNotification(input);
    const second = await stub.queueChangeNotification(input);
    const historyKey = "tracked_player_history:" + GUILD_ID + ":" + PLAYER_TAG;
    const state = await inspectOutbox(stub, historyKey);

    expect(first.queued).toBe(true);
    expect(second.queued).toBe(false);
    expect(second.eventId).toBe(first.eventId);
    expect(state.ownerChannelId).toBe(CHANNEL_ID);
    expect(state.outbox).toHaveLength(1);
    expect(state.history).toHaveLength(1);

    const targets = state.outbox[0].value.targets;
    const dmTargets = targets.filter((target) => target.kind === "dm");
    const ownerTargets = targets.filter((target) => target.kind === "owner_channel");

    expect(dmTargets).toHaveLength(2);
    expect(ownerTargets).toHaveLength(1);
    expect(dmTargets[0].content).toContain("DM ONE");
    expect(dmTargets[0].content).not.toContain("FULL EVENT");
    expect(dmTargets[1].content).toContain("DM TWO");
    expect(dmTargets[1].content).not.toContain("FULL EVENT");
    expect(ownerTargets[0].destinationId).toBe(CHANNEL_ID);
    expect(ownerTargets[0].content).toBe(input.content);
  });

  it("queues a different event when the monitored snapshot transition changes", async () => {
    const stub = await createGateway("outbox-distinct-events");
    await stub.setOwnerNotificationChannel(CHANNEL_ID);

    const firstInput = makeInput();
    const secondInput = {
      ...firstInput,
      previousLastPollAt: 2000,
      nextSnapshot: { expLevel: 202, trophies: 5100 },
      content: "A second independent change."
    };

    const first = await stub.queueChangeNotification(firstInput);
    const second = await stub.queueChangeNotification(secondInput);
    const historyKey = "tracked_player_history:" + GUILD_ID + ":" + PLAYER_TAG;
    const state = await inspectOutbox(stub, historyKey);

    expect(first.eventId).not.toBe(second.eventId);
    expect(state.outbox).toHaveLength(2);
    expect(state.history).toHaveLength(2);
  });

  it("does not create an owner-channel target when the owner destination is disabled", async () => {
    const stub = await createGateway("outbox-owner-disabled");
    await stub.setOwnerNotificationChannel("");

    const result = await stub.queueChangeNotification(makeInput());
    const historyKey = "tracked_player_history:" + GUILD_ID + ":" + PLAYER_TAG;
    const state = await inspectOutbox(stub, historyKey);

    expect(result.queued).toBe(true);
    expect(state.outbox).toHaveLength(1);
    expect(state.outbox[0].value.targets.map((target) => target.kind)).toEqual(["dm", "dm"]);
  });

  it("records a cancelled history event when there is no DM or owner destination", async () => {
    const stub = await createGateway("outbox-no-destinations");
    await stub.setOwnerNotificationChannel("");

    const result = await stub.queueChangeNotification(makeInput({ subscribers: [] }));
    const historyKey = "tracked_player_history:" + GUILD_ID + ":" + PLAYER_TAG;
    const state = await inspectOutbox(stub, historyKey);

    expect(result.queued).toBe(false);
    expect(state.outbox).toHaveLength(0);
    expect(state.history).toHaveLength(1);
    expect(state.history[0].deliveryStatus).toBe("cancelled");
  });

  it("preserves queued outbox and history across Durable Object eviction", async () => {
    const stub = await createGateway("outbox-eviction");
    await stub.setOwnerNotificationChannel(CHANNEL_ID);
    const result = await stub.queueChangeNotification(makeInput());
    const historyKey = "tracked_player_history:" + GUILD_ID + ":" + PLAYER_TAG;

    await evictDurableObject(stub);
    const state = await inspectOutbox(stub, historyKey);

    expect(result.queued).toBe(true);
    expect(state.ownerChannelId).toBe(CHANNEL_ID);
    expect(state.outbox).toHaveLength(1);
    expect(state.outbox[0].value.eventId).toBe(result.eventId);
    expect(state.history).toHaveLength(1);
  });

  it("deduplicates concurrent queue calls for the same snapshot transition", async () => {
    const stub = await createGateway("outbox-concurrent-dedup");
    await stub.setOwnerNotificationChannel(CHANNEL_ID);
    const input = makeInput();

    const calls = [0, 1, 2, 3].map(delay =>
      new Promise(resolve => setTimeout(resolve, delay)).then(() => stub.queueChangeNotification(input))
    );
    const results = await Promise.all(calls);
    const historyKey = "tracked_player_history:" + GUILD_ID + ":" + PLAYER_TAG;
    const state = await inspectOutbox(stub, historyKey);

    expect(new Set(results.map(result => result.eventId)).size).toBe(1);
    expect(results.filter(result => result.queued).length).toBe(1);
    expect(state.outbox).toHaveLength(1);
    expect(state.history).toHaveLength(1);
  });


  it("runs an empty tracking alarm, stores status and schedules the next alarm", async () => {
    const stub = await createGateway("outbox-alarm-cycle");
    await runInDurableObject(stub, async (_instance, durableState) => {
      await durableState.storage.setAlarm(Date.now());
    });
    await runDurableObjectAlarm(stub);

    const state = await runInDurableObject(stub, async (_instance, durableState) => ({
      status: await durableState.storage.get("tracking_alarm_status"),
      nextAlarmAt: await durableState.storage.getAlarm()
    }));

    expect(state.status).toBeDefined();
    expect(state.status.players.state).toBe("ok");
    expect(state.status.clans.state).toBe("ok");
    expect(state.status.delivery.state).toBe("ok");
    expect(state.status.delivery.result.checked).toBe(0);
    expect(state.nextAlarmAt).toBeGreaterThan(Date.now());
  });

});
