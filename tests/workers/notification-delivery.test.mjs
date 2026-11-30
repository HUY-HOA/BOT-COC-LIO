import { describe, it, expect } from "vitest";
import { env } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
import { http, HttpResponse } from "msw";
import { network } from "./network.js";

const OWNER_CHANNEL = "523456789012345678";
const GUILD_ID = "123456789012345678";
const TRACKING_CHANNEL = "223456789012345678";
const USER_ONE = "123456789012345678";
const USER_TWO = "323456789012345678";
const DM_ONE = "723456789012345678";
const DM_TWO = "823456789012345678";
const PLAYER_TAG = "#2P0";

function fullEventContent() {
  return [
    "🔔 **Dữ liệu người chơi thay đổi: Test Player (#2P0)**",
    "• Sao chiến tranh: 1 → 2",
    "• Anh hùng: 80 → 81",
    "• Tên hội: Old Clan → New Clan"
  ].join("\n");
}

function testChanges() {
  return [
    {
      key: "warStars",
      type: "number",
      labelVi: "Sao chiến tranh",
      labelEn: "War stars",
      before: 1,
      after: 2
    },
    {
      key: "heroes.King",
      type: "number",
      labelVi: "Anh hùng",
      labelEn: "Hero level",
      before: 80,
      after: 81
    },
    {
      key: "clanName",
      type: "text",
      labelVi: "Tên hội",
      labelEn: "Clan name",
      before: "Old Clan",
      after: "New Clan"
    }
  ];
}

function makeInput() {
  return {
    kind: "player",
    guildId: GUILD_ID,
    tag: PLAYER_TAG,
    channelId: TRACKING_CHANNEL,
    locale: "vi",
    content: fullEventContent(),
    changes: testChanges(),
    previousLastPollAt: 1000,
    previousSnapshot: { expLevel: 200, trophies: 5000 },
    nextSnapshot: { expLevel: 201, trophies: 5100 },
    subscribers: [
      {
        userId: USER_ONE,
        channelId: "223456789012345678",
        username: "subscriber-one",
        locale: "vi",
        content: "private content for subscriber one"
      },
      {
        userId: USER_TWO,
        channelId: "423456789012345678",
        username: "subscriber-two",
        locale: "en",
        content: "private content for subscriber two"
      }
    ]
  };
}

const activeRecord = {
  tag: PLAYER_TAG,
  name: "Test Player",
  channelId: TRACKING_CHANNEL,
  locale: "vi",
  addedAt: 1000,
  lastPollAt: 1000,
  snapshot: { expLevel: 200, trophies: 5000 },
  subscribers: [
    {
      userId: USER_ONE,
      channelId: "223456789012345678",
      username: "subscriber-one",
      displayName: "Subscriber One",
      locale: "vi",
      addedAt: 1000,
      preferences: { war: false, heroes: true, clan: false }
    },
    {
      userId: USER_TWO,
      channelId: "423456789012345678",
      username: "subscriber-two",
      displayName: "Subscriber Two",
      locale: "en",
      addedAt: 1000,
      preferences: { war: true, heroes: false, clan: false }
    }
  ]
};

async function createStub(label) {
  return env.BOT_GATEWAY.getByName(label + "-" + crypto.randomUUID());
}

async function seedAndQueue(stub) {
  await stub.setOwnerNotificationChannel(OWNER_CHANNEL);
  await runInDurableObject(stub, async (_instance, state) => {
    await state.storage.put("tracked_player:" + GUILD_ID + ":" + PLAYER_TAG, activeRecord);
  });
  return stub.queueChangeNotification(makeInput());
}

function collectText(components, result = []) {
  for (const component of Array.isArray(components) ? components : []) {
    if (!component || typeof component !== "object") continue;
    if (component.type === 10) result.push(String(component.content || ""));
    if (Array.isArray(component.components)) collectText(component.components, result);
    if (component.accessory) collectText([component.accessory], result);
  }
  return result.join("\n");
}

async function readDeliveryState(stub) {
  const historyKey = "tracked_player_history:" + GUILD_ID + ":" + PLAYER_TAG;
  return runInDurableObject(stub, async (instance, state) => {
    const outbox = await state.storage.list({ prefix: "change_alert_outbox:" });
    const history = await state.storage.get(historyKey);
    return {
      ownerChannelId: await instance.getOwnerNotificationChannel(),
      outbox: [...outbox.values()],
      history: Array.isArray(history) ? history : []
    };
  });
}

function installDmChannelHandler() {
  return http.post("https://discord.com/api/v10/users/@me/channels", async ({ request }) => {
    const body = await request.json();
    const id = body.recipient_id === USER_ONE ? DM_ONE : DM_TWO;
    return HttpResponse.json({ id });
  });
}

describe("BOT-COC-LIO Discord delivery integration", () => {
  it("sends filtered DMs and one full owner-channel event", async () => {
    const stub = await createStub("delivery-full-success");
    const queued = await seedAndQueue(stub);
    const sent = [];

    network.use(
      installDmChannelHandler(),
      http.post("https://discord.com/api/v10/channels/:channelId/messages", async ({ params, request }) => {
        const body = await request.json();
        sent.push({ channelId: String(params.channelId), body });
        return HttpResponse.json({ id: "923456789012345678" });
      })
    );

    const result = await stub.flushChangeNotificationOutbox();
    const state = await readDeliveryState(stub);

    expect(queued.queued).toBe(true);
    expect(result.checked).toBe(3);
    expect(result.delivered).toBe(1);
    expect(state.outbox).toHaveLength(0);
    expect(state.history).toHaveLength(1);
    expect(state.history[0].deliveryStatus).toBe("delivered");
    expect(sent).toHaveLength(3);

    const dmOne = sent.find(item => item.channelId === DM_ONE);
    const dmTwo = sent.find(item => item.channelId === DM_TWO);
    const owner = sent.find(item => item.channelId === OWNER_CHANNEL);
    expect(dmOne).toBeDefined();
    expect(dmTwo).toBeDefined();
    expect(owner).toBeDefined();

    const dmOneText = collectText(dmOne.body.components);
    const dmTwoText = collectText(dmTwo.body.components);
    const ownerText = collectText(owner.body.components);

    expect(dmOneText).toContain("Anh hùng");
    expect(dmOneText).not.toContain("Sao chiến tranh");
    expect(dmOneText).not.toContain("Tên hội");
    expect(dmTwoText).toContain("War stars");
    expect(dmTwoText).not.toContain("Hero level");
    expect(dmTwoText).not.toContain("Clan name");
    expect(ownerText).toContain("Sao chiến tranh");
    expect(ownerText).toContain("Anh hùng");
    expect(ownerText).toContain("Tên hội");
  });

  it("keeps a 5xx target pending with backoff while other destinations deliver", async () => {
    const stub = await createStub("delivery-retry-5xx");
    await seedAndQueue(stub);
    const sent = [];

    network.use(
      installDmChannelHandler(),
      http.post("https://discord.com/api/v10/channels/:channelId/messages", async ({ params, request }) => {
        const body = await request.json();
        if (String(params.channelId) === DM_ONE) {
          return HttpResponse.json({ message: "temporary Discord failure" }, { status: 503 });
        }
        sent.push({ channelId: String(params.channelId), body });
        return HttpResponse.json({ id: "923456789012345678" });
      })
    );

    const now = Date.now();
    const result = await stub.flushChangeNotificationOutbox();
    const state = await readDeliveryState(stub);
    const item = state.outbox[0];
    const pending = item.targets.find(target => target.id === "dm:" + USER_ONE);
    const delivered = item.targets.filter(target => target.state === "delivered");

    expect(result.checked).toBe(3);
    expect(result.failed).toBe(1);
    expect(state.outbox).toHaveLength(1);
    expect(pending.state).toBe("pending");
    expect(pending.attempts).toBe(1);
    expect(pending.nextAttemptAt).toBeGreaterThanOrEqual(now + 60_000);
    expect(delivered).toHaveLength(2);
    expect(sent.map(item => item.channelId)).toContain(DM_TWO);
    expect(sent.map(item => item.channelId)).toContain(OWNER_CHANNEL);
  });

  it("retries a 429 response after Discord's bounded retry window is exceeded", async () => {
    const stub = await createStub("delivery-retry-429");
    await seedAndQueue(stub);
    let firstAttempts = 0;

    network.use(
      installDmChannelHandler(),
      http.post("https://discord.com/api/v10/channels/:channelId/messages", async ({ params }) => {
        if (String(params.channelId) === DM_ONE) {
          firstAttempts++;
          return HttpResponse.json(
            { message: "rate limited", retry_after: 90 },
            { status: 429, headers: { "Retry-After": "90" } }
          );
        }
        return HttpResponse.json({ id: "923456789012345678" });
      })
    );

    const now = Date.now();
    await stub.flushChangeNotificationOutbox();
    const state = await readDeliveryState(stub);
    const pending = state.outbox[0].targets.find(target => target.id === "dm:" + USER_ONE);

    expect(firstAttempts).toBe(1);
    expect(pending.state).toBe("pending");
    expect(pending.attempts).toBe(1);
    expect(pending.nextAttemptAt).toBeGreaterThanOrEqual(now + 90_000);
  });

  it("marks a blocked DM as failed but records a partial owner/subscriber delivery", async () => {
    const stub = await createStub("delivery-permanent-403");
    await seedAndQueue(stub);
    const sent = [];

    network.use(
      installDmChannelHandler(),
      http.post("https://discord.com/api/v10/channels/:channelId/messages", async ({ params, request }) => {
        const channelId = String(params.channelId);
        const body = await request.json();
        if (channelId === DM_ONE) {
          return HttpResponse.json({ message: "Missing permissions" }, { status: 403 });
        }
        sent.push({ channelId, body });
        return HttpResponse.json({ id: "923456789012345678" });
      })
    );

    const result = await stub.flushChangeNotificationOutbox();
    const state = await readDeliveryState(stub);

    expect(result.checked).toBe(3);
    expect(result.delivered).toBe(1);
    expect(state.outbox).toHaveLength(0);
    expect(state.history[0].deliveryStatus).toBe("partial");
    expect(sent.map(item => item.channelId)).toContain(DM_TWO);
    expect(sent.map(item => item.channelId)).toContain(OWNER_CHANNEL);
  });

  it("reuses the same Discord nonce when retrying a previously failed target", async () => {
    const stub = await createStub("delivery-retry-stable-nonce");
    await seedAndQueue(stub);
    const attempts = [];

    network.use(
      installDmChannelHandler(),
      http.post("https://discord.com/api/v10/channels/:channelId/messages", async ({ params, request }) => {
        const channelId = String(params.channelId);
        const body = await request.json();

        if (channelId === DM_ONE) {
          attempts.push({
            nonce: body.nonce,
            enforceNonce: body.enforce_nonce
          });
          if (attempts.length === 1) {
            return HttpResponse.json({ message: "temporary Discord failure" }, { status: 503 });
          }
        }

        return HttpResponse.json({ id: "923456789012345678" });
      })
    );

    await stub.flushChangeNotificationOutbox();
    let state = await readDeliveryState(stub);
    expect(state.outbox).toHaveLength(1);

    await runInDurableObject(stub, async (_instance, durableState) => {
      const entries = await durableState.storage.list({ prefix: "change_alert_outbox:" });
      const [key, item] = [...entries.entries()][0];
      const target = item.targets.find(entry => entry.id === "dm:" + USER_ONE);
      target.nextAttemptAt = 0;
      item.nextAttemptAt = 0;
      await durableState.storage.put(key, item);
    });

    const result = await stub.flushChangeNotificationOutbox();
    state = await readDeliveryState(stub);

    expect(result.delivered).toBe(1);
    expect(state.outbox).toHaveLength(0);
    expect(state.history[0].deliveryStatus).toBe("delivered");
    expect(attempts).toHaveLength(2);
    expect(attempts[0].nonce).toMatch(/^[a-f0-9]{24}$/);
    expect(attempts[1].nonce).toBe(attempts[0].nonce);
    expect(attempts.every(attempt => attempt.enforceNonce === true)).toBe(true);
  });


  it("keeps the owner alert when one subscriber disables every DM category after queueing", async () => {
    const stub = await createStub("delivery-owner-independent-preferences");
    await seedAndQueue(stub);

    await runInDurableObject(stub, async (_instance, durableState) => {
      const key = "tracked_player:" + GUILD_ID + ":" + PLAYER_TAG;
      const record = await durableState.storage.get(key);
      const subscriber = record.subscribers.find(entry => entry.userId === USER_ONE);
      subscriber.preferences = {
        war: false,
        capital: false,
        heroes: false,
        magic: false,
        army: false,
        resources: false,
        trophies: false,
        village: false,
        achievements: false,
        clan: false
      };
      await durableState.storage.put(key, record);
    });

    const sent = [];
    network.use(
      installDmChannelHandler(),
      http.post("https://discord.com/api/v10/channels/:channelId/messages", async ({ params, request }) => {
        const body = await request.json();
        sent.push({ channelId: String(params.channelId), body });
        return HttpResponse.json({ id: "923456789012345678" });
      })
    );

    const result = await stub.flushChangeNotificationOutbox();
    const state = await readDeliveryState(stub);
    const owner = sent.find(item => item.channelId === OWNER_CHANNEL);

    expect(result.delivered).toBe(1);
    expect(state.outbox).toHaveLength(0);
    expect(state.history[0].deliveryStatus).toBe("delivered");
    expect(sent.map(item => item.channelId)).not.toContain(DM_ONE);
    expect(sent.map(item => item.channelId)).toContain(DM_TWO);
    expect(owner).toBeDefined();

    const ownerText = collectText(owner.body.components);
    expect(ownerText).toContain("Sao chiến tranh");
    expect(ownerText).toContain("Anh hùng");
    expect(ownerText).toContain("Tên hội");
  });


  it("does not create a duplicate when Discord accepted a message but the response was lost", async () => {
    const stub = await createStub("delivery-lost-ack-idempotency");
    await seedAndQueue(stub);
    const acceptedByNonce = new Map();
    const receivedNonces = [];
    let acceptedMessageCount = 0;

    network.use(
      installDmChannelHandler(),
      http.post("https://discord.com/api/v10/channels/:channelId/messages", async ({ params, request }) => {
        const channelId = String(params.channelId);
        const body = await request.json();

        if (channelId === DM_ONE) {
          receivedNonces.push({
            nonce: body.nonce,
            enforceNonce: body.enforce_nonce
          });

          // Simulate Discord accepting the first message but the HTTP response
          // being lost before the Worker can confirm delivery.
          if (!acceptedByNonce.has(body.nonce)) {
            acceptedMessageCount++;
            acceptedByNonce.set(body.nonce, "923456789012345678");
            return HttpResponse.error();
          }

          // Discord's enforce_nonce behavior returns the original accepted
          // message instead of creating a duplicate.
          return HttpResponse.json({ id: acceptedByNonce.get(body.nonce) });
        }

        return HttpResponse.json({ id: "923456789012345678" });
      })
    );

    await stub.flushChangeNotificationOutbox();
    let state = await readDeliveryState(stub);
    expect(state.outbox).toHaveLength(1);

    await runInDurableObject(stub, async (_instance, durableState) => {
      const entries = await durableState.storage.list({ prefix: "change_alert_outbox:" });
      const [key, item] = [...entries.entries()][0];
      item.nextAttemptAt = 0;
      item.targets.find(target => target.id === "dm:" + USER_ONE).nextAttemptAt = 0;
      await durableState.storage.put(key, item);
    });

    const result = await stub.flushChangeNotificationOutbox();
    state = await readDeliveryState(stub);

    expect(result.delivered).toBe(1);
    expect(state.outbox).toHaveLength(0);
    expect(state.history[0].deliveryStatus).toBe("delivered");
    expect(receivedNonces).toHaveLength(2);
    expect(receivedNonces[0].nonce).toMatch(/^[a-f0-9]{24}$/);
    expect(receivedNonces[1].nonce).toBe(receivedNonces[0].nonce);
    expect(receivedNonces.every(item => item.enforceNonce === true)).toBe(true);
    expect(acceptedMessageCount).toBe(1);
  });

});
