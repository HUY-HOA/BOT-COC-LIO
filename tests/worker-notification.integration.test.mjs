import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

globalThis.crypto ??= webcrypto;
globalThis.DurableObject ??= class DurableObject {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
};

const workerSource = await readFile(new URL("../worker/index.js", import.meta.url), "utf8");
const cloudflareImport = 'import { DurableObject } from "cloudflare:workers";';
assert.ok(workerSource.includes(cloudflareImport), "Worker bundle should declare its Cloudflare DurableObject import.");
const tempWorkerPath = join(tmpdir(), "bot-coc-lio-worker-test-" + process.pid + ".mjs");
await writeFile(tempWorkerPath, workerSource.replace(cloudflareImport, "const DurableObject = globalThis.DurableObject;"), "utf8");
const { DiscordGateway } = await import(pathToFileURL(tempWorkerPath).href);
await unlink(tempWorkerPath);


if (DiscordGateway) {
const GUILD = "123456789012345678";
const SUBSCRIBER = "234567890123456789";
const SUBSCRIBER_CHANNEL = "345678901234567890";
const OWNER_CHANNEL = "456789012345678901";
const DM_CHANNEL = "567890123456789012";
const PLAYER_TAG = "#2PP";

class MemoryStorage {
  constructor(seed = {}) {
    this.values = new Map(Object.entries(seed));
  }
  async get(key) {
    if (Array.isArray(key)) {
      const result = new Map();
      for (const name of key) if (this.values.has(name)) result.set(name, this.values.get(name));
      return result;
    }
    return this.values.get(key);
  }
  async put(key, value) {
    if (arguments.length === 1 && key && typeof key === "object" && !Array.isArray(key)) {
      for (const [name, item] of Object.entries(key)) this.values.set(name, item);
      return;
    }
    this.values.set(key, value);
  }
  async delete(keys) {
    if (Array.isArray(keys)) {
      let deleted = false;
      for (const key of keys) deleted = this.values.delete(key) || deleted;
      return deleted;
    }
    return this.values.delete(keys);
  }
  async list(options = {}) {
    const prefix = String(options.prefix || "");
    const startAfter = String(options.startAfter || "");
    const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : Number.MAX_SAFE_INTEGER;
    const rows = [...this.values.entries()]
      .filter(([key]) => key.startsWith(prefix) && (!startAfter || key > startAfter))
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, limit);
    return new Map(rows);
  }
}

function makeContext(storage) {
  let ready = Promise.resolve();
  const ctx = {
    storage,
    blockConcurrencyWhile(operation) {
      ready = Promise.resolve().then(operation);
      return ready;
    }
  };
  return { ctx, ready: () => ready };
}

async function instantiateGateway(storage, extraEnv = {}) {
  const { ctx, ready } = makeContext(storage);
  const gateway = new DiscordGateway(ctx, { DISCORD_BOT_TOKEN: "LOCAL_TEST_TOKEN_ONLY", ...extraEnv });
  await ready();
  return gateway;
}

function installDiscordMock(fetchPlan = []) {
  const calls = [];
  const plan = [...fetchPlan];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const method = String(init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(String(init.body)) : null;
    if (url.pathname.endsWith("/users/@me/channels") && method === "POST") {
      return Response.json({ id: DM_CHANNEL }, { status: 200 });
    }
    const match = url.pathname.match(/\/channels\/(\d{16,22})\/messages$/);
    if (match && method === "POST") {
      calls.push({ channelId: match[1], body });
      const status = plan.length ? plan.shift() : 200;
      if (status >= 400) return Response.json({ message: "mock Discord failure" }, { status });
      return Response.json({ id: String(900000000000000000 + calls.length) }, { status: 200 });
    }
    throw new Error("Unexpected mocked Discord request: " + method + " " + url.pathname);
  };
  return {
    calls,
    restoreFetch() {
      globalThis.fetch = originalFetch;
    }
  };
}

class FailingAtomicStorage extends MemoryStorage {
  async put(key, value) {
    if (arguments.length === 1 && key && typeof key === "object" && !Array.isArray(key)) {
      const names = Object.keys(key);
      if (names.some((name) => name.startsWith("change_alert_outbox:")) &&
          names.some((name) => name.startsWith("tracked_player_history") || name.startsWith("tracked_clan_history"))) {
        throw new Error("simulated atomic commit failure");
      }
    }
    return super.put(key, value);
  }
}

function installCocCatalogueMock() {
  const requests = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    requests.push({ path: url.pathname, after: url.searchParams.get("after") || "" });
    if (url.pathname === "/v1/leagues") {
      if (!url.searchParams.get("after")) {
        return Response.json({
          items: [{ id: 29000022, name: "Legend League", iconUrls: { small: "https://example.test/legend.png" } }],
          paging: { cursors: { after: "PAGE_TWO_CURSOR" } }
        }, { status: 200 });
      }
      if (url.searchParams.get("after") === "PAGE_TWO_CURSOR") {
        return Response.json({
          items: [{ id: 29000023, name: "Master League", customRuntimeField: false }],
          paging: { cursors: {} }
        }, { status: 200 });
      }
    }
    throw new Error("Unexpected mocked Clash API request: " + url.pathname + "?" + url.search);
  };
  return {
    requests,
    restoreFetch() {
      globalThis.fetch = originalFetch;
    }
  };
}

function installCocRankingMock() {
  const requests = [];
  let version = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    requests.push({ path: url.pathname, query: url.search });
    if (url.pathname === "/v1/locations/global/rankings/players") {
      version += 1;
      const rank = version === 1 ? 5 : 2;
      return Response.json({
        items: [{
          tag: PLAYER_TAG,
          name: "Ranking Player",
          rank,
          previousRank: version === 1 ? 6 : 5,
          expLevel: 120,
          trophies: 5800
        }],
        paging: { cursors: {} }
      }, { status: 200 });
    }
    throw new Error("Unexpected mocked ranking API request: " + url.pathname + "?" + url.search);
  };
  return {
    requests,
    restoreFetch() {
      globalThis.fetch = originalFetch;
    }
  };
}

function installCocStatusMock(status, headers = {}) {
  let calls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    calls += 1;
    return Response.json({ message: "mock API status " + status }, { status, headers });
  };
  return {
    get calls() { return calls; },
    restoreFetch() {
      globalThis.fetch = originalFetch;
    }
  };
}

async function configureOwner(gateway, locale = "en") {
  await gateway.setOwnerAccessGuildId(GUILD);
  await gateway.setOwnerNotificationChannel(OWNER_CHANNEL);
  await gateway.setOwnerNotificationLocale(locale);
}


async function seedActiveTrackingRecord(storage, kind, tag) {
  const now = Date.now();
  const subscriber = {
    userId: SUBSCRIBER,
    displayName: "Notification Test Subscriber",
    channelId: SUBSCRIBER_CHANNEL,
    locale: "vi",
    addedAt: now - 60000,
    notificationBaselinePending: false
  };
  const record = {
    tag,
    name: "Notification Test Entity",
    addedAt: now - 60000,
    lastPollAt: now - 60000,
    snapshot: {},
    notificationBaselinePending: false,
    subscribers: [subscriber]
  };
  if (kind === "clan") {
    const tracked = await storage.get("tracked_clans") || {};
    tracked[GUILD] = { ...(tracked[GUILD] || {}), [tag]: record };
    await storage.put("tracked_clans", tracked);
  } else {
    await storage.put("tracked_player:" + GUILD + ":" + tag, record);
  }
}

function messageText(messageBody) {
  const result = [];
  if (typeof messageBody?.content === "string") result.push(messageBody.content);
  const walk = (component) => {
    if (!component || typeof component !== "object") return;
    if (component.type === 10 && typeof component.content === "string") result.push(component.content);
    for (const child of Array.isArray(component.components) ? component.components : []) walk(child);
  };
  for (const component of Array.isArray(messageBody?.components) ? messageBody.components : []) walk(component);
  for (const embed of Array.isArray(messageBody?.embeds) ? messageBody.embeds : []) {
    if (embed?.author?.name) result.push(embed.author.name);
    if (embed?.title) result.push(embed.title);
    if (embed?.description) result.push(embed.description);
    for (const field of Array.isArray(embed?.fields) ? embed.fields : []) {
      if (field?.name) result.push(field.name);
      if (field?.value) result.push(field.value);
    }
  }
  return result.join("\n");
}

function makeChanges(count, valueSize = 86) {
  const oldValue = "old-" + "x".repeat(valueSize);
  const newValue = "new-" + "y".repeat(valueSize);
  return Array.from({ length: count }, (_, index) => ({
    key: "test.field." + index,
    type: "text",
    labelVi: "Trường kiểm thử " + String(index).padStart(3, "0"),
    labelEn: "Test field " + String(index).padStart(3, "0"),
    before: oldValue + "-" + index,
    after: newValue + "-" + index
  }));
}

function makeSubscriberContent(count) {
  return [
    "🔔 **Báo cáo người đăng ký**",
    ...Array.from({ length: count }, (_, index) =>
      "• DM_FIELD_" + String(index).padStart(3, "0") + ": trước-" + "a".repeat(70) + " → sau-" + "b".repeat(70)
    )
  ].join("\n");
}

async function queuePlayerEvent(gateway, storage, changes, subscriberCount = changes.length) {
  const subscriber = {
    userId: SUBSCRIBER,
    username: "subscriber",
    displayName: "Subscriber",
    channelId: SUBSCRIBER_CHANNEL,
    locale: "vi",
    preferences: {},
    content: makeSubscriberContent(subscriberCount)
  };
  await storage.put("tracked_player:" + GUILD + ":" + PLAYER_TAG, {
    tag: PLAYER_TAG,
    channelId: SUBSCRIBER_CHANNEL,
    locale: "vi",
    subscribers: [{
      userId: SUBSCRIBER,
      username: "subscriber",
      displayName: "Subscriber",
      channelId: SUBSCRIBER_CHANNEL,
      locale: "vi",
      preferences: {},
      addedAt: Date.now()
    }]
  });
  return gateway.queueChangeNotification({
    kind: "player",
    iconUrl: "https://clashofclans.com/assets/test-town-hall.png",
    guildId: GUILD,
    tag: PLAYER_TAG,
    channelId: SUBSCRIBER_CHANNEL,
    entityName: "Test Player",
    subscribers: [subscriber],
    locale: "vi",
    content: subscriber.content,
    changes,
    previousLastPollAt: 1000,
    previousSnapshot: { version: 1 },
    nextSnapshot: { version: 2 },
    batchIndex: 0,
    batchCount: 1
  });
}

async function drainOutbox(storage, gateway, maxRestarts = 20) {
  let current = gateway;
  for (let turn = 0; turn < maxRestarts; turn += 1) {
    await current.flushChangeNotificationOutbox();
    const pending = await storage.list({ prefix: "change_alert_outbox:" });
    if (pending.size === 0) return;
    current = await instantiateGateway(storage);
  }
  assert.fail("Outbox did not drain within the bounded restart test window.");
}

function messagesFor(calls, channelId) {
  return calls.filter((call) => call.channelId === channelId).map((call) => messageText(call.body));
}

test("Worker outbox sends bilingual parts to DM and owner and resumes after restart", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    await queuePlayerEvent(gateway, storage, makeChanges(250, 8), 250);

    const outbox = await storage.list({ prefix: "change_alert_outbox:" });
    assert.equal(outbox.size, 1);
    const item = [...outbox.values()][0];
    const dm = item.targets.find((target) => target.kind === "dm");
    const owner = item.targets.find((target) => target.kind === "owner_channel");
    assert.ok(dm);
    assert.ok(owner);
    assert.match(dm.content, /Mã người chơi \/ Player Tag/);
    assert.match(dm.content, /Changes/);
    assert.ok(dm.content.includes("Trường kiểm thử 000") && dm.content.includes("Test field 000"));
    assert.equal(owner.locale, "vi");
    assert.match(owner.content, /Changes/);
    assert.ok(owner.content.includes("Trường kiểm thử 000") && owner.content.includes("Test field 000"));
    assert.ok(owner.content.includes("→"), "owner notification should render each change as one compact before-to-after line");

    await gateway.flushChangeNotificationOutbox();

    assert.ok(mock.calls.length > 0);
    for (const call of mock.calls) {
      assert.ok(Array.isArray(call.body.components) && call.body.components.length >= 2,
        "tracking alerts should use the v298 header and colored category containers");
      assert.equal(call.body.embeds, undefined, "tracking alerts should use Components V2, not classic embeds");
      assert.equal(call.body.flags & 32768, 32768, "tracking alerts must carry the Components V2 flag");
      const header = call.body.components[0];
      assert.equal(header.type, 17, "the first item should be a Container");
      assert.equal(header.accent_color, 0x00FF00, "the header container should retain the v298 Lime accent");
      const section = header.components.find((child) => child.type === 9);
      assert.ok(section?.accessory?.media?.url, "the entity icon should sit to the left of its heading");
      const icon = new URL(section.accessory.media.url);
      assert.equal(icon.searchParams.get("w"), "160", "the v298 left-side icon should use the compact thumbnail size");
      assert.ok(call.body.components.some((item) => item.type === 17 && item.accent_color !== 0x00FF00),
        "each data category should have its own category color");
      assert.ok(call.body.components.every((item) =>
        item.type !== 12 && !(item.components || []).some((child) => child.type === 12)),
      "tracking alerts must not use a large Media Gallery");
      const visibleText = messageText(call.body);
      assert.ok(visibleText.includes("VILLAGE UPDATE"));
      assert.ok(visibleText.includes("→"), "old and new values should remain visible on one compact line");
    }

    const pendingEntries = await storage.list({ prefix: "change_alert_outbox:" });
    assert.equal(pendingEntries.size, 1, "the dispatcher must checkpoint the large report when its per-pass send budget is reached");
    const [pendingKey, afterFirstPass] = [...pendingEntries.entries()][0];
    assert.ok(afterFirstPass.targets.some((target) => target.partIndex > 0));
    assert.ok(afterFirstPass.targets.some((target) => target.partIndex < target.partCount));
    const restarted = await instantiateGateway(storage);
    await drainOutbox(storage, restarted);

    const dmMessages = messagesFor(mock.calls, DM_CHANNEL);
    const ownerMessages = messagesFor(mock.calls, OWNER_CHANNEL);
    assert.ok(dmMessages.length > 5, "DM report should be split into more than five parts");
    assert.ok(ownerMessages.length > 5, "owner report should be split into more than five parts");
    assert.ok(dmMessages.every((text) => /\(\d+\/\d+\)/.test(text)));
    assert.ok(ownerMessages.every((text) => /\(\d+\/\d+\)/.test(text)));

    const allDmText = dmMessages.join("\n");
    const allOwnerText = ownerMessages.join("\n");
    for (let index = 0; index < 120; index += 1) {
      assert.ok(allDmText.includes("Trường kiểm thử " + String(index).padStart(3, "0")));
      assert.ok(allOwnerText.includes("Test field " + String(index).padStart(3, "0")));
    }
    assert.ok(dmMessages.every((text) => text.includes("VILLAGE UPDATE")));
    assert.ok(ownerMessages.every((text) => text.includes("VILLAGE UPDATE")));
    assert.ok(allDmText.includes("Trường kiểm thử") && allDmText.includes("Test field"));
    assert.ok(allOwnerText.includes("Trường kiểm thử") && allOwnerText.includes("Test field"));
    assert.ok(allDmText.includes("→"));
    assert.ok(allOwnerText.includes("→"));
    assert.equal((await storage.list({ prefix: "change_alert_outbox:" })).size, 0);
  } finally {
    mock.restoreFetch();
  }
});

test("Clan alert renders its badge as a small left author icon, not a large gallery image", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "vi");
    await seedActiveTrackingRecord(storage, "clan", "#2PP");
    await gateway.queueChangeNotification({
      kind: "clan",
      iconUrl: "https://api-assets.clashofclans.com/badges/200/test-clan-badge.png",
      guildId: GUILD,
      tag: "#2PP",
      entityName: "Test Clan",
      channelId: SUBSCRIBER_CHANNEL,
      subscribers: [],
      locale: "vi",
      content: "🔔 Dữ liệu Hội thay đổi: Test Clan (#2PP)\n**Mã hội / Clan Tag:** #2PP\n**Số thay đổi / Changes:** 1\n\n────────────────────────\n🛡️ **HỘI / CLAN**\n• **Cấp Hội / Clan level:** 10 → 11 · ⬆️ Tăng 1 cấp / +1 level",
      changes: [{
        key: "clanLevel",
        type: "number",
        labelVi: "Cấp Hội",
        labelEn: "Clan level",
        before: 10,
        after: 11
      }],
      previousLastPollAt: 7000,
      previousSnapshot: { clanLevel: 10 },
      nextSnapshot: { clanLevel: 11 },
      batchIndex: 0,
      batchCount: 1
    });
    await gateway.flushChangeNotificationOutbox();
    const ownerMessage = mock.calls.find((call) => call.channelId === OWNER_CHANNEL)?.body;
    assert.ok(ownerMessage);
    assert.ok(Array.isArray(ownerMessage.components));
    assert.equal(ownerMessage.embeds, undefined);
    assert.equal(ownerMessage.flags & 32768, 32768);
    const header = ownerMessage.components[0];
    assert.equal(header.type, 17);
    assert.equal(header.accent_color, 0x00FF00);
    const section = header.components.find((child) => child.type === 9);
    assert.ok(section?.accessory?.media?.url);
    const icon = new URL(section.accessory.media.url);
    assert.equal(icon.searchParams.get("w"), "160");
    assert.match(icon.searchParams.get("url") || "", /api-assets\.clashofclans\.com/);
    const visibleText = messageText(ownerMessage);
    assert.match(visibleText, /Test Clan/);
    assert.match(visibleText, /Cấp Hội \/ Clan level/);
    assert.ok(visibleText.includes("10 → 11 · ⬆️ Tăng 1 cấp / +1 level"));
    assert.ok(!visibleText.includes("Difference:"), "numeric delta must not be repeated on a separate line");
  } finally {
    mock.restoreFetch();
  }
});

test("Player alerts render trophy, level, rank, percentage, donation and status changes semantically", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "vi");
    await seedActiveTrackingRecord(storage, "player", PLAYER_TAG);
    await gateway.queueChangeNotification({
      kind: "player",
      guildId: GUILD,
      tag: PLAYER_TAG,
      channelId: SUBSCRIBER_CHANNEL,
      entityName: "Semantic Player",
      subscribers: [],
      locale: "vi",
      content: "🔔 Báo cáo thay đổi dữ liệu",
      changes: [
        { key: "trophies", type: "number", labelVi: "Cúp Làng chính", labelEn: "Home Village trophies", before: 5200, after: 5450 },
        { key: "builderBaseTrophies", type: "number", labelVi: "Cúp Căn cứ thợ xây", labelEn: "Builder Base trophies", before: 5450, after: 5180 },
        { key: "townHallLevel", type: "number", labelVi: "Nhà chính", labelEn: "Town Hall", before: 17, after: 18 },
        { key: "legendCurrentRank", type: "number", labelVi: "Thứ hạng Huyền thoại", labelEn: "Legend rank", before: 125, after: 98 },
        { key: "destructionPercentage", type: "number", labelVi: "Phần trăm phá hủy", labelEn: "Destruction percentage", before: 61, after: 68 },
        { key: "donations", type: "number", labelVi: "Quân đã cho", labelEn: "Troops donated", before: 400, after: 425 },
        { key: "superTroopIsActive", type: "boolean", labelVi: "Trạng thái Siêu quân", labelEn: "Super Troop status", before: false, after: true }
      ],
      previousLastPollAt: 7000,
      previousSnapshot: { trophies: 5200 },
      nextSnapshot: { trophies: 5450 },
      batchIndex: 0,
      batchCount: 1
    });
    await gateway.flushChangeNotificationOutbox();
    const ownerMessage = mock.calls.find((call) => call.channelId === OWNER_CHANNEL)?.body;
    assert.ok(ownerMessage);
    const description = messageText(ownerMessage);
    assert.ok(description.includes("5200 → 5450 · 📈 Tăng 250 cúp (+4.8%) / Gained 250 trophies (+4.8%)"));
    assert.ok(description.includes("5450 → 5180 · 📉 Giảm 270 cúp (−5.0%) / Lost 270 trophies (−5.0%)"));
    assert.ok(description.includes("17 → 18 · ⬆️ Tăng 1 cấp / +1 level"));
    assert.ok(description.includes("#125 → #98 · 🏅 ⬆️ Cải thiện 27 bậc / Improved by 27 places"));
    assert.ok(description.includes("61% → 68% · 📈 +7 điểm phần trăm / +7 percentage points"));
    assert.ok(description.includes("400 → 425 · 📈 +25 quân đã cho / +25 troops donated"));
    assert.ok(description.includes("✅ Đã bật / Enabled"));
  } finally {
    mock.restoreFetch();
  }
});

test("Worker retries the same failed part with the same nonce after restart", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock([500]);
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    await seedActiveTrackingRecord(storage, "player", PLAYER_TAG);
    await gateway.queueChangeNotification({
      kind: "player",
      guildId: GUILD,
      tag: PLAYER_TAG,
      channelId: SUBSCRIBER_CHANNEL,
      entityName: "Retry Player",
      subscribers: [],
      locale: "vi",
      content: "🔔 Báo cáo nền",
      changes: makeChanges(2),
      previousLastPollAt: 2000,
      previousSnapshot: { version: 1 },
      nextSnapshot: { version: 2 },
      batchIndex: 0,
      batchCount: 1
    });

    await gateway.flushChangeNotificationOutbox();
    let entries = await storage.list({ prefix: "change_alert_outbox:" });
    assert.equal(entries.size, 1);
    let [key, item] = [...entries.entries()][0];
    let target = item.targets.find((value) => value.kind === "owner_channel");
    assert.equal(target.partIndex, 0);
    const failedNonce = target.nonce;
    assert.ok(failedNonce);
    target.nextAttemptAt = 0;
    item.nextAttemptAt = 0;
    item.targets = item.targets.map((value) => value.id === target.id ? target : value);
    await storage.put(key, item);

    const restarted = await instantiateGateway(storage);
    await restarted.flushChangeNotificationOutbox();
    assert.equal(mock.calls.length, 2);
    assert.equal(mock.calls[0].body.nonce, failedNonce);
    assert.equal(mock.calls[1].body.nonce, failedNonce);
    assert.equal((await storage.list({ prefix: "change_alert_outbox:" })).size, 0);
  } finally {
    mock.restoreFetch();
  }
});

test("event history and outbox do not partially commit when the atomic write fails", async () => {
  const storage = new FailingAtomicStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    const historyKey = "tracked_player_history:" + GUILD + ":" + PLAYER_TAG;
    await assert.rejects(gateway.queueChangeNotification({
      kind: "player",
      guildId: GUILD,
      tag: PLAYER_TAG,
      channelId: SUBSCRIBER_CHANNEL,
      entityName: "Atomic Player",
      subscribers: [],
      locale: "vi",
      content: "🔔 Atomic test event",
      changes: makeChanges(2),
      previousLastPollAt: 3000,
      previousSnapshot: { version: 1 },
      nextSnapshot: { version: 2 },
      batchIndex: 0,
      batchCount: 1
    }), /simulated atomic commit failure/);
    assert.equal(await storage.get(historyKey), undefined);
    assert.equal((await storage.list({ prefix: "change_alert_outbox:" })).size, 0);
  } finally {
    mock.restoreFetch();
  }
});

test("sharded Player history retains more than the legacy 50-event mirror for 90 days", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    const total = 60;
    for (let index = 0; index < total; index += 1) {
      await gateway.queueChangeNotification({
        kind: "player",
        guildId: GUILD,
        tag: PLAYER_TAG,
        channelId: SUBSCRIBER_CHANNEL,
        entityName: "History Player",
        subscribers: [],
        locale: "vi",
        content: "🔔 History event " + index,
        changes: makeChanges(1).map((change) => ({ ...change, key: change.key + "." + index })),
        previousLastPollAt: 4000 + index,
        previousSnapshot: { revision: index },
        nextSnapshot: { revision: index + 1 },
        batchIndex: 0,
        batchCount: 1
      });
    }
    const legacyKey = "tracked_player_history:" + GUILD + ":" + PLAYER_TAG;
    const legacyMirror = await storage.get(legacyKey);
    assert.equal(legacyMirror.length, 50, "legacy history remains a bounded compatibility mirror");
    const eventRows = await storage.list({
      prefix: "tracked_player_history_event:" + GUILD + ":" + PLAYER_TAG + ":"
    });
    assert.equal(eventRows.size, total);
    const history = await gateway.getTrackedPlayerHistory(GUILD, PLAYER_TAG);
    assert.equal(history.length, total, "new history reader must combine all per-event rows and the legacy mirror");
    assert.deepEqual(history.map((event) => event.detectedAt), [...history.map((event) => event.detectedAt)].sort((a, b) => a - b));
    assert.equal(new Set(history.map((event) => event.eventId)).size, total);
  } finally {
    mock.restoreFetch();
  }
});

test("pending v298 legacy target migrates as one exact part without re-rendering", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "vi");
    await gateway.getTrackingNotificationEpoch();
    await seedActiveTrackingRecord(storage, "player", PLAYER_TAG);
    const eventId = "0123456789abcdef01234567";
    const historyKey = "tracked_player_history:" + GUILD + ":" + PLAYER_TAG;
    const outboxKey = "change_alert_outbox:" + String(Date.now()).padStart(13, "0") + ":" + eventId;
    const legacyContent = "🔔 Legacy v298 content\n• This exact already-rendered line must not be changed.";
    await storage.put(historyKey, [{
      eventId,
      outboxKey,
      detectedAt: Date.now(),
      content: legacyContent,
      changes: [],
      deliveryStatus: "pending"
    }]);
    await storage.put(outboxKey, {
      version: 2,
      eventId,
      kind: "player",
      guildId: GUILD,
      tag: PLAYER_TAG,
      channelId: SUBSCRIBER_CHANNEL,
      content: legacyContent,
      targets: [{
        id: "owner-channel",
        kind: "owner_channel",
        destinationId: OWNER_CHANNEL,
        content: legacyContent,
        state: "pending",
        attempts: 2,
        nextAttemptAt: 0,
        leaseUntil: 0
      }],
      historyKey,
      createdAt: Date.now(),
      attempts: 2,
      state: "pending",
      nextAttemptAt: 0,
      leaseUntil: 0
    });

    await gateway.flushChangeNotificationOutbox();
    assert.equal(mock.calls.length, 1);
    assert.equal(messageText(mock.calls[0].body), legacyContent);
    assert.equal((await storage.list({ prefix: "change_alert_outbox:" })).size, 0);
    const history = await storage.get(historyKey);
    assert.equal(history[0].deliveryStatus, "delivered");
  } finally {
    mock.restoreFetch();
  }
});
test("global catalogue collector resumes a paged scan after restart and publishes only complete snapshots", async () => {
  const storage = new MemoryStorage({
    global_api_catalogue_state: {
      version: 1,
      cursor: 0,
      sequence: 0,
      definitions: [{ key: "leagues", path: "/leagues?limit=50", intervalMs: 7 * 24 * 60 * 60 * 1000, expand: "leagues" }],
      jobs: {}
    }
  });
  const mock = installCocCatalogueMock();
  try {
    const firstGateway = await instantiateGateway(storage, { COC_API_TOKEN: "LOCAL_TEST_COC_TOKEN_ONLY" });
    const first = await firstGateway.pollGlobalApiCatalogueBatch();
    assert.equal(first.state, "partial");
    assert.equal(first.checkedPages, 1);
    assert.equal(mock.requests.length, 1);
    assert.equal(mock.requests[0].after, "");
    assert.equal(await storage.get("coc_api_snapshot:global:leagues:head"), undefined);

    const savedState = await storage.get("global_api_catalogue_state");
    assert.equal(savedState.jobs.leagues.progress.pages.length, 1);
    assert.equal(savedState.jobs.leagues.progress.cursor, "PAGE_TWO_CURSOR");
    assert.ok((await storage.list({ prefix: "global_api_page:leagues:" })).size > 0);

    const restartedGateway = await instantiateGateway(storage, { COC_API_TOKEN: "LOCAL_TEST_COC_TOKEN_ONLY" });
    const second = await restartedGateway.pollGlobalApiCatalogueBatch();
    assert.equal(second.state, "complete");
    assert.equal(second.pageCount, 2);
    assert.equal(mock.requests.length, 2);
    assert.equal(mock.requests[1].after, "PAGE_TWO_CURSOR");

    const head = await storage.get("coc_api_snapshot:global:leagues:head");
    assert.ok(head);
    assert.equal(head.complete, true);
    const keys = Array.from({ length: head.chunkCount }, (_, index) =>
      "coc_api_snapshot:global:leagues:v:" + head.currentVersion + ":" + String(index).padStart(3, "0")
    );
    const chunks = await storage.get(keys);
    const snapshot = JSON.parse(keys.map((key) => chunks.get(key)).join(""));
    assert.equal(snapshot.complete, true);
    assert.equal(snapshot.pageCount, 2);
    assert.deepEqual(snapshot.items.map((item) => item.id), [29000022, 29000023]);
    assert.equal(snapshot.items[1].customRuntimeField, false);
    assert.equal(snapshot.pageMetadata.length, 2);

    const registry = await storage.get("coc_api_snapshot:global:leagues:fields");
    assert.ok(registry.some((row) => row.path === "items[].customRuntimeField" && row.types.includes("boolean")));
    assert.ok((await storage.get("global_api_catalogue_state")).definitions.some((item) => item.key === "league_detail_29000022"));
    assert.ok((await storage.get("global_api_catalogue_state")).definitions.some((item) => item.key === "league_seasons_29000022"));
    assert.equal((await storage.list({ prefix: "global_api_page:leagues:" })).size, 0);
  } finally {
    mock.restoreFetch();
  }
});


test("owner-configured rankings poll only selected routes and emit RANK_CHANGED events", async () => {
  const now = Date.now();
  const storage = new MemoryStorage({
    global_api_catalogue_state: {
      version: 1,
      cursor: 0,
      sequence: 0,
      definitions: [{
        key: "leagues",
        path: "/leagues?limit=50",
        intervalMs: 7 * 24 * 60 * 60 * 1000,
        expand: "leagues"
      }],
      jobs: {
        leagues: { nextPollAt: now + 24 * 60 * 60 * 1000 }
      }
    }
  });
  const mock = installCocRankingMock();
  try {
    const gateway = await instantiateGateway(storage, { COC_API_TOKEN: "LOCAL_TEST_COC_TOKEN_ONLY" });
    const saved = await gateway.setOwnerRankingConfigurations([{
      locationId: "global",
      rankingType: "players",
      intervalHours: 12
    }]);
    assert.deepEqual(saved, [{ locationId: "global", rankingType: "players", intervalHours: 12, enabled: true }]);
    assert.deepEqual(await gateway.getOwnerRankingConfigurations(), saved);
    await assert.rejects(gateway.setOwnerRankingConfigurations([{
      locationId: "global",
      rankingType: "players",
      intervalHours: 2
    }]), /interval/);

    const baseline = await gateway.pollGlobalApiCatalogueBatch();
    assert.equal(baseline.state, "complete");
    assert.equal(baseline.endpoint, "rank_p_global");
    assert.equal(mock.requests.length, 1);
    assert.equal(mock.requests[0].path, "/v1/locations/global/rankings/players");
    const firstState = await storage.get("global_api_catalogue_state");
    assert.ok(firstState.definitions.some((item) => item.key === "rank_p_global"));
    assert.ok(!firstState.definitions.some((item) => item.key === "rank_c_global"));

    firstState.jobs.rank_p_global.nextPollAt = 0;
    await storage.put("global_api_catalogue_state", firstState);
    const changed = await gateway.pollGlobalApiCatalogueBatch();
    assert.equal(changed.state, "complete");
    assert.equal(mock.requests.length, 2);

    const globalHistory = await storage.list({ prefix: "global_api_history_event:" });
    const rankEvent = [...globalHistory.values()]
      .flatMap((event) => Array.isArray(event.changes) ? event.changes : [])
      .find((change) => String(change.key || "").includes("RANK_CHANGED"));
    assert.ok(rankEvent);
    assert.equal(rankEvent.before, "5");
    assert.equal(rankEvent.after, "2");
    assert.match(rankEvent.key, /\.rank\.RANK_CHANGED$/);
    const pending = await storage.get("coc_api_snapshot:global:rank_p_global:pending_schema");
    assert.ok(!Array.isArray(pending) || pending.length === 0);
  } finally {
    mock.restoreFetch();
  }
});

test("Worker delivers an oversized single API field across continuation parts without losing Unicode", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    await seedActiveTrackingRecord(storage, "player", PLAYER_TAG);
    const fullValue = "START-" + "🧙".repeat(1200) + "-END";
    await gateway.queueChangeNotification({
      kind: "player",
      guildId: GUILD,
      tag: PLAYER_TAG,
      channelId: SUBSCRIBER_CHANNEL,
      entityName: "Long Field Player",
      subscribers: [],
      locale: "vi",
      content: "🔔 Placeholder",
      changes: [{
        key: "test.extended_field",
        type: "text",
        labelVi: "Trường dữ liệu dài",
        labelEn: "Long API field",
        before: "old",
        after: fullValue
      }],
      previousLastPollAt: 9000,
      previousSnapshot: { version: 1 },
      nextSnapshot: { version: 2 },
      batchIndex: 0,
      batchCount: 1
    });

    const queued = [...(await storage.list({ prefix: "change_alert_outbox:" })).values()][0];
    assert.ok(queued, "the long-field event must be stored in the outbox");
    const queuedOwner = queued.targets.find((target) => target.kind === "owner_channel");
    const queuedVisibleContent = String(queuedOwner?.content || "").replaceAll("\\-", "-");
    assert.ok(queuedVisibleContent.includes(fullValue), "the complete Unicode value must survive rendering before chunking");
    await gateway.flushChangeNotificationOutbox();
    const ownerMessages = messagesFor(mock.calls, OWNER_CHANNEL);
    assert.ok(ownerMessages.length > 1, "the long value must be split into multiple Discord messages");
    const ownerDescriptions = mock.calls
      .filter((call) => call.channelId === OWNER_CHANNEL)
      .map((call) => messageText(call.body));
    assert.ok(ownerDescriptions.every((description) => description.length <= 2000),
      "each rendered Components V2 notification should remain compact and below Discord's text budget");
    assert.ok(ownerMessages.every((message) => /\(\d+\/\d+\)/.test(message)));

    const ownerBodyLines = ownerMessages.flatMap((message) => message.split("\n").slice(1));
    const firstValueLine = ownerBodyLines.find((line) => line.includes("Trường dữ liệu dài / Long API field"));
    assert.ok(firstValueLine, "the first message must include the bilingual field label and old-to-new value");
    const valueMarker = "**Trường dữ liệu dài / Long API field:** ";
    const markerIndex = firstValueLine.indexOf(valueMarker);
    assert.notEqual(markerIndex, -1, "the compact field label must be present before continuation text");
    const fragments = [
      firstValueLine.slice(markerIndex + valueMarker.length),
      ...ownerBodyLines.filter((line) => line.startsWith("↳ ")).map((line) => line.slice(2))
    ];
    const reconstructed = fragments.join("").replaceAll("\\-", "-");
    assert.ok(reconstructed.includes(fullValue), "all Unicode field characters must survive delivery");
    assert.ok(reconstructed.endsWith("-END"));
    assert.equal((await storage.list({ prefix: "change_alert_outbox:" })).size, 0);
  } finally {
    mock.restoreFetch();
  }
});



test("global collector blocks terminal 403 and respects Retry-After on 429", async () => {
  const makeState = () => new MemoryStorage({
    global_api_catalogue_state: {
      version: 1,
      cursor: 0,
      sequence: 0,
      definitions: [{ key: "leagues", path: "/leagues?limit=50", intervalMs: 7 * 24 * 60 * 60 * 1000, expand: "leagues" }],
      jobs: {}
    }
  });

  const forbiddenStorage = makeState();
  const forbiddenMock = installCocStatusMock(403);
  try {
    const gateway = await instantiateGateway(forbiddenStorage, { COC_API_TOKEN: "LOCAL_TEST_COC_TOKEN_ONLY" });
    const result = await gateway.pollGlobalApiCatalogueBatch();
    assert.equal(result.state, "blocked");
    assert.equal(forbiddenMock.calls, 1);
    const state = await forbiddenStorage.get("global_api_catalogue_state");
    assert.ok(state.jobs.leagues.nextAttemptAt >= Date.now() + 23 * 60 * 60 * 1000);
    assert.equal(await forbiddenStorage.get("coc_api_snapshot:global:leagues:head"), undefined);
  } finally {
    forbiddenMock.restoreFetch();
  }

  const limitedStorage = makeState();
  const limitedMock = installCocStatusMock(429, { "Retry-After": "300" });
  try {
    const gateway = await instantiateGateway(limitedStorage, { COC_API_TOKEN: "LOCAL_TEST_COC_TOKEN_ONLY" });
    const result = await gateway.pollGlobalApiCatalogueBatch();
    assert.equal(result.state, "retry");
    assert.equal(limitedMock.calls, 1);
    const state = await limitedStorage.get("global_api_catalogue_state");
    assert.ok(state.jobs.leagues.nextAttemptAt >= Date.now() + 295000);
    assert.equal(await limitedStorage.get("coc_api_snapshot:global:leagues:head"), undefined);
  } finally {
    limitedMock.restoreFetch();
  }
});

test("API rate-limit cooldown uses bounded jitter and never undercuts Retry-After", async () => {
  const storage = new MemoryStorage();
  const gateway = await instantiateGateway(storage);
  const originalRandom = Math.random;
  Math.random = () => 0.99;
  try {
    await gateway.noteCocTrackingRateLimit(0, "/players/%23ABC");
    let state = await storage.get("coc_tracking_rate_limit");
    assert.equal(state.strikes, 1);
    assert.equal(state.lastDelayMs, 32940, "The first 30-second cooldown should apply the configured +9.8% jitter.");
    assert.equal(state.route, "players");

    await gateway.noteCocTrackingRateLimit(60000, "/clans/%238VV");
    state = await storage.get("coc_tracking_rate_limit");
    assert.equal(state.lastDelayMs, 60000, "A server-provided Retry-After duration must be a lower bound.");
  } finally {
    Math.random = originalRandom;
  }
});

test("global collector parses Retry-After HTTP-date values", async () => {
  const fixedNow = Date.UTC(2026, 11, 1, 12, 0, 0);
  const retryAt = fixedNow + 5 * 60 * 1000;
  const originalNow = Date.now;
  Date.now = () => fixedNow;
  const storage = new MemoryStorage({
    global_api_catalogue_state: {
      version: 1,
      cursor: 0,
      sequence: 0,
      definitions: [{ key: "leagues", path: "/leagues?limit=50", intervalMs: 7 * 24 * 60 * 60 * 1000, expand: "leagues" }],
      jobs: {}
    }
  });
  const mock = installCocStatusMock(429, { "Retry-After": new Date(retryAt).toUTCString() });
  try {
    const gateway = await instantiateGateway(storage, { COC_API_TOKEN: "LOCAL_TEST_COC_TOKEN_ONLY" });
    const result = await gateway.pollGlobalApiCatalogueBatch();
    assert.equal(result.state, "retry");
    assert.equal(mock.calls, 1);
    const state = await storage.get("global_api_catalogue_state");
    assert.ok(state.jobs.leagues.nextAttemptAt >= retryAt - 1000, "The parsed HTTP-date must be retained as a retry floor.");
    assert.equal(await storage.get("coc_api_snapshot:global:leagues:head"), undefined);
  } finally {
    mock.restoreFetch();
    Date.now = originalNow;
  }
});

test("Worker schema snapshots use stable identity for War Tags and typed Player House elements", async () => {
  const storage = new MemoryStorage();
  const gateway = await instantiateGateway(storage);
  const firstWar = { rounds: [{ warTags: ["#2PP", "#8VV"] }] };
  const nextWar = { rounds: [{ warTags: ["#8VV", "#2PP"] }] };
  const firstProfile = {
    playerHouseElements: [
      { type: "roof", id: 7, name: "Decoration", level: 1 },
      { type: "ground", id: 7, name: "Decoration", level: 2 }
    ]
  };
  const nextProfile = {
    playerHouseElements: [
      { type: "ground", id: 7, name: "Decoration", level: 2 },
      { type: "roof", id: 7, name: "Decoration", level: 1 }
    ]
  };

  await gateway.captureApiResponseSnapshot("clan", GUILD, PLAYER_TAG, "cwlgroup", firstWar, true);
  await gateway.captureApiResponseSnapshot("player", GUILD, PLAYER_TAG, "profile", firstProfile, true);
  const warChanges = await gateway.captureApiResponseSnapshot("clan", GUILD, PLAYER_TAG, "cwlgroup", nextWar, true);
  const playerChanges = await gateway.captureApiResponseSnapshot("player", GUILD, PLAYER_TAG, "profile", nextProfile, true);

  assert.equal(warChanges.length, 0, "War Tag ordering is not a data change");
  assert.equal(playerChanges.length, 0, "Player House elements use (type, id), not array position or name alone");
});

test("global API schema removal history distinguishes separate disappearance cycles", async () => {
  const storage = new MemoryStorage();
  const gateway = await instantiateGateway(storage);
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 0, 0, 0);
  Date.now = () => clock++;

  try {
    const initial = await gateway.captureApiResponseSnapshot(
      "global", "", "", "labels_players", { customField: "present" }, true
    );
    assert.equal(initial.length, 0);

    await gateway.captureApiResponseSnapshot("global", "", "", "labels_players", {}, true);
    const firstRemovalBatch = await gateway.captureApiResponseSnapshot(
      "global", "", "", "labels_players", {}, true
    );
    const firstRemoval = firstRemovalBatch.find((change) =>
      String(change.apiSchemaEventKey || "").startsWith("schema-removed|")
    );
    assert.ok(firstRemoval, "the first disappearance must emit a schema-removal event");

    const firstPersist = await gateway.persistGlobalApiChangeEvents(
      "labels_players", [firstRemoval], Date.now()
    );
    assert.equal(firstPersist.persisted, 1);
    await gateway.acknowledgeApiSchemaChanges(
      "global", "", "", "labels_players", [firstRemoval.apiSchemaEventKey]
    );

    await gateway.captureApiResponseSnapshot(
      "global", "", "", "labels_players", { customField: "present" }, true
    );
    await gateway.captureApiResponseSnapshot("global", "", "", "labels_players", {}, true);
    const secondRemovalBatch = await gateway.captureApiResponseSnapshot(
      "global", "", "", "labels_players", {}, true
    );
    const secondRemoval = secondRemovalBatch.find((change) =>
      String(change.apiSchemaEventKey || "").startsWith("schema-removed|")
    );
    assert.ok(secondRemoval, "the second disappearance must emit a schema-removal event");
    assert.notEqual(
      secondRemoval.apiSchemaEventKey,
      firstRemoval.apiSchemaEventKey,
      "a later disappearance cycle must not reuse the earlier event identity"
    );

    const secondPersist = await gateway.persistGlobalApiChangeEvents(
      "labels_players", [secondRemoval], Date.now()
    );
    const secondReplay = await gateway.persistGlobalApiChangeEvents(
      "labels_players", [secondRemoval], Date.now()
    );
    assert.equal(secondPersist.persisted, 1);
    assert.equal(secondReplay.persisted, 0);
    assert.equal(secondReplay.duplicate, 1);

    const history = await storage.list({ prefix: "global_api_history_event:" });
    assert.equal(history.size, 2);
    assert.equal(new Set([...history.values()].map((event) => event.eventId)).size, 2);
  } finally {
    Date.now = originalNow;
  }
});

test("report outbox cleanup expires delivered reports but keeps pending and active reports", async () => {
  const storage = new MemoryStorage();
  const originalNow = Date.now;
  const now = Date.UTC(2026, 11, 1, 12, 0, 0);
  Date.now = () => now;
  const old = now - 100 * 24 * 60 * 60 * 1000;
  const recent = now - 10 * 24 * 60 * 60 * 1000;
  const activeCwlKey = "cwl_season_report_outbox:" + GUILD + ":8VV:ACTIVE";
  try {
    await storage.put("tracking_daily_report_outbox:2026-07-01", {
      status: "delivered", createdAt: old, deliveredAt: old
    });
    await storage.put("tracking_daily_report_outbox:2026-07-02", {
      status: "pending", createdAt: old, nextAttemptAt: now + 1000
    });
    await storage.put("tracking_weekly_entity_report_outbox:2026-11-16", {
      status: "delivered", createdAt: recent, deliveredAt: recent
    });
    await storage.put("cwl_season_report_outbox:" + GUILD + ":8VV:OLD", {
      status: "delivered", createdAt: old, deliveredAt: old
    });
    await storage.put(activeCwlKey, {
      status: "delivered", createdAt: old, deliveredAt: old
    });
    await storage.put("cwl_season_report_active_outbox_key", activeCwlKey);

    const gateway = await instantiateGateway(storage);
    const result = await gateway.cleanupTrackingReportOutboxesBatch();
    assert.equal(result.deleted, 2);
    assert.equal(result.retentionDays, 90);
    assert.equal(await storage.get("tracking_daily_report_outbox:2026-07-01"), undefined);
    assert.ok(await storage.get("tracking_daily_report_outbox:2026-07-02"));
    assert.ok(await storage.get("tracking_weekly_entity_report_outbox:2026-11-16"));
    assert.equal(await storage.get("cwl_season_report_outbox:" + GUILD + ":8VV:OLD"), undefined);
    assert.ok(await storage.get(activeCwlKey));
  } finally {
    Date.now = originalNow;
  }
});

test("report outbox cleanup cursor finishes exact and multi-page batches", async () => {
  const storage = new MemoryStorage();
  const originalNow = Date.now;
  const now = Date.UTC(2026, 11, 1, 12, 0, 0);
  Date.now = () => now;
  const old = now - 100 * 24 * 60 * 60 * 1000;
  try {
    for (let index = 0; index < 51; index++) {
      const suffix = String(index).padStart(3, "0");
      await storage.put("tracking_daily_report_outbox:old-" + suffix, {
        status: "delivered",
        createdAt: old,
        deliveredAt: old
      });
    }
    const gateway = await instantiateGateway(storage);
    const first = await gateway.cleanupTrackingReportOutboxesBatch(50);
    assert.equal(first.deleted, 50);
    assert.equal(await storage.get("tracking_daily_report_cleanup_cursor"), "tracking_daily_report_outbox:old-049");

    const second = await gateway.cleanupTrackingReportOutboxesBatch(50);
    assert.equal(second.deleted, 1);
    assert.equal(await storage.get("tracking_daily_report_cleanup_cursor"), undefined);

    const third = await gateway.cleanupTrackingReportOutboxesBatch(50);
    assert.equal(third.deleted, 0);
    assert.equal(third.scanned, 0);
    assert.equal((await storage.list({ prefix: "tracking_daily_report_outbox:" })).size, 0);
  } finally {
    Date.now = originalNow;
  }
});

test("tracked Player polling fetches current and previous Ranked League Groups from profile identifiers", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  try {
    const gateway = await instantiateGateway(storage);
    const seed = await gateway.trackPlayer(
      GUILD,
      SUBSCRIBER_CHANNEL,
      { tag: PLAYER_TAG, name: "Ranked Player" },
      "en",
      { userId: SUBSCRIBER }
    );
    assert.equal(seed.added, true);

    const requests = [];
    let pollStage = 0;
    gateway.cocTrackingRequest = async (path) => {
      requests.push(path);
      if (path === "/players/" + encodeURIComponent(PLAYER_TAG)) {
        return {
          tag: PLAYER_TAG,
          name: "Ranked Player",
          currentLeagueGroupTag: "#2P2",
          currentLeagueSeasonId: 202612,
          previousLeagueGroupTag: "#8VV",
          previousLeagueSeasonId: 202611,
          trophies: 5800
        };
      }
      if (path.endsWith("/battlelog")) return { items: [] };
      if (path.endsWith("/leaguehistory")) return { items: [] };
      if (path.startsWith("/leaguegroup/")) {
        const current = path.includes("/%232P2/");
        return {
          members: [{
            playerTag: PLAYER_TAG,
            playerName: "Ranked Player",
            clanTag: "#8VV",
            clanName: "LIO Clan",
            leagueTrophies: current ? (pollStage ? 6220 : 6120) : 5980,
            attackWinCount: current ? (pollStage ? 9 : 8) : 7,
            attackLoseCount: 2,
            defenseWinCount: current ? 3 : 2,
            defenseLoseCount: 1
          }],
          attackLogs: [
            {
              opponentPlayerTag: current ? "#P9Q" : "#2PP",
              opponentName: current ? "Opponent Current" : "Opponent Previous",
              stars: 3,
              destructionPercentage: 100,
              trophies: 40,
              creationTime: current ? "2026-12-01T10:00:00.000Z" : "2026-11-01T10:00:00.000Z"
            },
            ...(current && pollStage ? [{
              opponentPlayerTag: "#2PP",
              opponentName: "New Ranked Opponent",
              stars: 2,
              destructionPercentage: 88,
              trophies: 25,
              creationTime: "2026-12-01T16:05:00.000Z"
            }] : [])
          ],
          defenseLogs: []
        };
      }
      throw new Error("Unexpected Clash API request: " + path);
    };

    const result = await gateway.pollTrackedPlayersBatch();
    assert.equal(result.checked, 1);
    const groupPaths = requests.filter((path) => path.startsWith("/leaguegroup/"));
    assert.equal(groupPaths.length, 2);
    assert.ok(groupPaths.includes("/leaguegroup/%232P2/202612?playerTag=%232PP"));
    assert.ok(groupPaths.includes("/leaguegroup/%238VV/202611?playerTag=%232PP"));

    const record = await storage.get("tracked_player:" + GUILD + ":" + PLAYER_TAG);
    assert.equal(record.snapshot.rankedLeagueGroups.length, 2);
    assert.deepEqual(
      record.snapshot.rankedLeagueGroups.map((group) => group.slot).sort(),
      ["current", "previous"]
    );
    assert.ok(record.snapshot.rankedLeagueGroups.some((group) => group.members?.[0]?.leagueTrophies === 6120));
    assert.ok(record.snapshot.rankedLeagueGroups.some((group) => group.members?.[0]?.leagueTrophies === 5980));
    assert.ok(await storage.get("coc_extra_player_poll:" + PLAYER_TAG + ":rankedgroup:2P2:202612"));
    assert.ok(await storage.get("coc_extra_player_poll:" + PLAYER_TAG + ":rankedgroup:8VV:202611"));

    // A later poll should detect changed member stats and a newly recorded attack.
    clock += 6 * 60 * 60 * 1000 + 1000;
    pollStage = 1;
    requests.length = 0;
    const later = await gateway.pollTrackedPlayersBatch();
    assert.equal(later.checked, 1);
    assert.equal(requests.filter((path) => path.startsWith("/leaguegroup/")).length, 2);
    const updated = await storage.get("tracked_player:" + GUILD + ":" + PLAYER_TAG);
    const currentGroup = updated.snapshot.rankedLeagueGroups.find((group) => group.slot === "current");
    assert.equal(currentGroup.members[0].leagueTrophies, 6220);
    assert.equal(updated.snapshot.tag, PLAYER_TAG);
    assert.equal(currentGroup.attackLogs.length, 2);

    const history = await storage.list({
      prefix: "tracked_player_history_event:" + GUILD + ":" + PLAYER_TAG + ":"
    });
    const historyChanges = [...history.values()].flatMap((event) => event.changes || []);
    assert.ok(historyChanges.some((change) => change.key.endsWith(".leagueTrophies")));
    assert.ok(historyChanges.some((change) => change.key.includes(".attackLogs.")));

    // A second pass inside the interval must not request the same groups again.
    requests.length = 0;
    await gateway.pollTrackedPlayersBatch();
    assert.equal(requests.filter((path) => path.startsWith("/leaguegroup/")).length, 0);
  } finally {
    Date.now = originalNow;
    mock.restoreFetch();
  }
});

test("Ranked League Group failures use retry backoff instead of a six-hour success cooldown", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  try {
    const gateway = await instantiateGateway(storage);
    await gateway.trackPlayer(
      GUILD,
      SUBSCRIBER_CHANNEL,
      { tag: PLAYER_TAG, name: "Ranked Retry Player" },
      "en",
      { userId: SUBSCRIBER }
    );

    let failRanked = true;
    let rankedCalls = 0;
    gateway.cocTrackingRequest = async (path) => {
      if (path === "/players/" + encodeURIComponent(PLAYER_TAG)) {
        return {
          tag: PLAYER_TAG,
          name: "Ranked Retry Player",
          currentLeagueGroupTag: "#2P2",
          currentLeagueSeasonId: 202612,
          trophies: 5800
        };
      }
      if (path.endsWith("/battlelog") || path.endsWith("/leaguehistory")) return { items: [] };
      if (path.startsWith("/leaguegroup/")) {
        rankedCalls++;
        if (failRanked) {
          const error = new Error("mock forbidden ranked endpoint");
          error.status = 403;
          error.code = "COC_HTTP_403";
          throw error;
        }
        return { members: [], attackLogs: [], defenseLogs: [] };
      }
      throw new Error("Unexpected Clash API request: " + path);
    };

    const first = await gateway.pollTrackedPlayersBatch();
    assert.equal(first.checked, 1);
    assert.equal(rankedCalls, 1);
    const key = "coc_extra_player_poll:" + PLAYER_TAG + ":rankedgroup:2P2:202612";
    const failedState = await storage.get(key);
    assert.equal(failedState.lastSuccessAt, 0);
    assert.equal(failedState.attempts, 1);
    assert.equal(failedState.lastErrorCode, "COC_HTTP_403");
    assert.equal(failedState.nextAttemptAt, clock + 24 * 60 * 60 * 1000);

    // The six-hour success interval alone must not make a failed route appear successful.
    clock += 6 * 60 * 60 * 1000 + 1000;
    await gateway.pollTrackedPlayersBatch();
    assert.equal(rankedCalls, 1, "terminal 403 should respect the longer retry interval");

    // Retry becomes due at the persisted retryAt even though there is no prior success timestamp.
    clock = failedState.nextAttemptAt;
    failRanked = false;
    await gateway.pollTrackedPlayersBatch();
    assert.equal(rankedCalls, 2);
    const recoveredState = await storage.get(key);
    assert.equal(recoveredState.lastSuccessAt, clock);
    assert.equal(recoveredState.nextAttemptAt, 0);
    assert.equal(recoveredState.attempts, 0);
  } finally {
    Date.now = originalNow;
    mock.restoreFetch();
  }
});

test("weekly entity report groups Player and Clan changes detected after the live epoch", async () => {
  const storage = new MemoryStorage({
    tracking_notifications_live_since: Date.UTC(2026, 10, 29, 16, 59, 59)
  });
  const mock = installDiscordMock();
  const originalNow = Date.now;
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    const reportNow = Date.UTC(2026, 11, 6, 17, 10, 0);
    Date.now = () => reportNow;
    const weekStartAt = Date.UTC(2026, 10, 30, 0, 0, 0) - 7 * 60 * 60 * 1000;
    const weekEvents = [
      {
        key: "tracked_player_history_event:" + GUILD + ":#P2P:0001",
        event: {
          eventId: "111111111111111111111111",
          kind: "player",
          guildId: GUILD,
          tag: "#P2P",
          entityName: "Player Two",
          detectedAt: weekStartAt + 3600000,
          changes: [
            { key: "player.trophies", labelEn: "Trophies", labelVi: "Cúp", before: 5000, after: 5100 },
            { key: "player.townHallLevel", labelEn: "Town Hall", labelVi: "Nhà chính", before: 17, after: 18 }
          ]
        }
      },
      {
        key: "tracked_player_history_event:" + GUILD + ":#P2P:0002",
        event: {
          eventId: "222222222222222222222222",
          kind: "player",
          guildId: GUILD,
          tag: "#P2P",
          entityName: "Player Two",
          detectedAt: weekStartAt + 86400000,
          changes: [{ key: "player.trophies", labelEn: "Trophies", labelVi: "Cúp", before: 5100, after: 5200 }]
        }
      },
      {
        key: "tracked_clan_history_event:" + GUILD + ":#8VV:0001",
        event: {
          eventId: "333333333333333333333333",
          kind: "clan",
          guildId: GUILD,
          tag: "#8VV",
          entityName: "LIO Clan",
          detectedAt: weekStartAt + 2 * 86400000,
          changes: [{ key: "clan.level", labelEn: "Clan level", labelVi: "Cấp Clan", before: 24, after: 25 }]
        }
      }
    ];
    for (const item of weekEvents) await storage.put(item.key, item.event);

    const result = await gateway.runWeeklyEntityTrackingReport();
    assert.equal(result.state, "delivered");
    assert.equal(result.events, 3);
    assert.equal(result.entities, 2);
    assert.equal(mock.calls.length, 1);
    assert.equal(mock.calls[0].channelId, OWNER_CHANNEL);
    const text = mock.calls[0].body.content;
    assert.ok(text.includes("WEEKLY PLAYER / CLAN REPORT"));
    assert.match(text, /2026-11-30/);
    assert.match(text, /2026-12-06/);
    assert.match(text, /PLAYER.*Player Two/s);
    assert.match(text, /CLAN.*LIO Clan/s);
    assert.match(text, /Trophies/);
    assert.match(text, /Clan level/);
    assert.deepEqual(mock.calls[0].body.allowed_mentions, { parse: [] });

    const replay = await gateway.runWeeklyEntityTrackingReport();
    assert.equal(replay.state, "idle");
    assert.equal(mock.calls.length, 1, "the same completed week must not be reported twice");
    assert.equal(await storage.get("tracking_weekly_entity_report_last_week"), "2026-11-30");
  } finally {
    Date.now = originalNow;
    mock.restoreFetch();
  }
});

test("weekly entity report skips fully historical weeks after a long outage", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  const originalNow = Date.now;
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    // Tuesday in Vietnam time: Monday's scheduler window has already been missed.
    Date.now = () => Date.UTC(2026, 11, 8, 2, 0, 0);
    const result = await gateway.runWeeklyEntityTrackingReport();
    assert.equal(result.state, "idle", "the next report week is not complete yet");
    assert.equal(mock.calls.length, 0, "a completed historical week must not be sent as catch-up");
    assert.equal(await storage.get("tracking_weekly_entity_report_last_week"), undefined);
  } finally {
    Date.now = originalNow;
    mock.restoreFetch();
  }
});

test("weekly report created from post-epoch changes retries the same part and nonce after restart", async () => {
  const storage = new MemoryStorage({
    tracking_notifications_live_since: Date.UTC(2026, 10, 30, 8, 59, 59)
  });
  const mock = installDiscordMock([500]);
  const originalNow = Date.now;
  Date.now = () => Date.UTC(2026, 11, 6, 17, 10, 0);
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "vi");
    await storage.put(
      "tracked_player_history_event:" + GUILD + ":" + PLAYER_TAG + ":0001",
      {
        eventId: "444444444444444444444444",
        kind: "player",
        guildId: GUILD,
        tag: PLAYER_TAG,
        entityName: "Retry Weekly Player",
        detectedAt: Date.UTC(2026, 10, 30, 9, 0, 0),
        changes: [{
          key: "townHallLevel",
          labelVi: "Nhà chính",
          labelEn: "Town Hall",
          before: 18,
          after: 19
        }]
      }
    );

    const failed = await gateway.runWeeklyEntityTrackingReport();
    assert.equal(failed.state, "retry");
    assert.equal(mock.calls.length, 1);
    const reportKey = "tracking_weekly_entity_report_outbox:2026-11-30";
    let state = await storage.get(reportKey);
    assert.ok(state);
    assert.equal(state.partIndex, 0);
    assert.equal(state.status, "pending");
    const failedNonce = state.currentNonce;
    assert.ok(failedNonce);

    state.nextAttemptAt = 0;
    state.leaseUntil = 0;
    await storage.put(reportKey, state);
    const restarted = await instantiateGateway(storage);
    const retried = await restarted.runWeeklyEntityTrackingReport();
    assert.equal(retried.state, "delivered");
    assert.equal(mock.calls.length, 2);
    assert.equal(mock.calls[0].body.nonce, failedNonce);
    assert.equal(mock.calls[1].body.nonce, failedNonce);
    state = await storage.get(reportKey);
    assert.equal(state.partIndex, 1);
    assert.equal(state.status, "delivered");
    assert.equal(await storage.get("tracking_weekly_entity_report_last_week"), "2026-11-30");
    assert.equal(await storage.get("tracking_weekly_entity_report_active_week"), undefined);
  } finally {
    Date.now = originalNow;
    mock.restoreFetch();
  }
});

test("completed CWL seasons queue a durable full report and deliver it once", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    const makeWar = (warTag, opponentTag, roundIndex) => ({
      state: "warEnded",
      warTag,
      roundIndexes: [roundIndex],
      result: "win",
      clan: {
        tag: "#8VV",
        name: "LIO Clan",
        stars: 40,
        destructionPercentage: 95,
        attacks: 10,
        members: [{
          tag: "#P2P",
          name: "Player Two",
          mapPosition: 1,
          townhallLevel: 18,
          attacks: [{
            order: 1,
            attackerTag: "#P2P",
            defenderTag: opponentTag,
            stars: 3,
            destructionPercentage: 100,
            duration: 200
          }]
        }]
      },
      opponent: {
        tag: opponentTag,
        name: "Opponent",
        stars: 35,
        destructionPercentage: 90,
        attacks: 10,
        members: []
      }
    });
    const group = {
      state: "ended",
      season: "2026-11",
      clans: [
        {
          tag: "#8VV",
          name: "LIO Clan",
          clanLevel: 25,
          members: [{ tag: "#P2P", name: "Player Two", townHallLevel: 18 }]
        },
        {
          tag: "#2PP",
          name: "Opponent",
          clanLevel: 20,
          members: [{ tag: "#9Q2", name: "Opponent Member", townHallLevel: 18 }]
        }
      ],
      rounds: [
        { warTags: ["#Q2P"] },
        { warTags: ["#P9Q"] }
      ],
      wars: [
        makeWar("#Q2P", "#2PP", 0),
        makeWar("#P9Q", "#2PP", 1)
      ]
    };

    const groupStillRunning = await gateway.maybeQueueCwlSeasonReport({
      guildId: GUILD,
      clanTag: "#8VV",
      clanName: "LIO Clan",
      group: { ...group, state: "inWar" }
    });
    assert.equal(groupStillRunning.state, "incomplete");
    assert.equal((await storage.list({ prefix: "cwl_season_report_outbox:" })).size, 0);

    const incomplete = {
      ...group,
      wars: [{ ...group.wars[0], state: "inWar" }]
    };
    const notReady = await gateway.maybeQueueCwlSeasonReport({
      guildId: GUILD,
      clanTag: "#8VV",
      clanName: "LIO Clan",
      group: incomplete
    });
    assert.equal(notReady.state, "incomplete");
    assert.equal((await storage.list({ prefix: "cwl_season_report_outbox:" })).size, 0);

    const queued = await gateway.maybeQueueCwlSeasonReport({
      guildId: GUILD,
      clanTag: "#8VV",
      clanName: "LIO Clan",
      group
    });
    assert.equal(queued.state, "queued");
    assert.equal(queued.wars, 2);
    const entries = await storage.list({ prefix: "cwl_season_report_outbox:" });
    assert.equal(entries.size, 1);
    const persisted = [...entries.values()][0];
    assert.deepEqual(await storage.get("cwl_season_report_pending_queue"), [queued.reportKey]);
    // Simulate a stale legacy cursor with a later delivered record still after it.
    await storage.put("cwl_season_report_delivery_cursor", "cwl_season_report_outbox:Z");
    await storage.put("cwl_season_report_outbox:ZZ", { status: "delivered" });
    const reportText = persisted.parts.join("\n");
    assert.match(reportText, /CWL SEASON REPORT/);
    assert.match(reportText, /2026-11/);
    assert.match(reportText, /GROUP CLANS AND ROSTERS/);
    assert.match(reportText, /ROUND MATCHES AND RESULTS/);
    assert.match(reportText, /Round 1/);
    assert.match(reportText, /Round 2/);
    assert.match(reportText, /Player Two/);
    assert.match(reportText, /3 sao \/ 3-star:\*\* 2/);
    assert.match(reportText, /#Q2P/);
    assert.match(reportText, /#P9Q/);

    let delivered = await gateway.flushCwlSeasonReportOutbox();
    for (let index = 0; index < persisted.parts.length + 1 && delivered.state !== "delivered"; index += 1) {
      delivered = await gateway.flushCwlSeasonReportOutbox();
    }
    assert.equal(delivered.state, "delivered");
    assert.equal(mock.calls.length, persisted.parts.length);
    assert.ok(mock.calls.every((call) => call.channelId === OWNER_CHANNEL));
    assert.equal(mock.calls.map((call) => call.body.content).join("\n"), persisted.parts.join("\n"));
    assert.ok(mock.calls.every((call) => /CWL SEASON REPORT/.test(call.body.content)));
    assert.deepEqual(mock.calls[0].body.allowed_mentions, { parse: [] });
    assert.deepEqual(await storage.get("cwl_season_report_pending_queue"), []);

    const replay = await gateway.maybeQueueCwlSeasonReport({
      guildId: GUILD,
      clanTag: "#8VV",
      clanName: "LIO Clan",
      group
    });
    assert.equal(replay.state, "already_delivered");
    const finalReports = await storage.list({ prefix: "cwl_season_report_outbox:" });
    assert.equal(finalReports.get(queued.reportKey).status, "delivered");
    assert.equal(mock.calls.length, persisted.parts.length, "a completed season report must not be sent twice");
  } finally {
    mock.restoreFetch();
  }
});

test("CWL season report fails closed on invalid group membership and incomplete match data", async () => {
  const storage = new MemoryStorage();
  const gateway = await instantiateGateway(storage);
  await configureOwner(gateway, "en");
  const makeWar = (overrides = {}) => ({
    state: "warEnded",
    warTag: "#Q2P",
    clan: {
      tag: "#8VV",
      name: "LIO Clan",
      stars: 40,
      destructionPercentage: 95,
      attacks: 10,
      members: [{
        tag: "#P2P",
        name: "Player Two",
        attacks: [{
          order: 1,
          attackerTag: "#P2P",
          defenderTag: "#2PP",
          stars: 3,
          destructionPercentage: 100
        }]
      }]
    },
    opponent: {
      tag: "#2PP",
      name: "Opponent",
      stars: 35,
      destructionPercentage: 90,
      attacks: 10,
      members: []
    },
    ...overrides
  });
  const baseGroup = {
    state: "ended",
    season: "2026-11",
    clans: [
      { tag: "#8VV", name: "LIO Clan", clanLevel: 25, members: [{ tag: "#P2P", name: "Player Two" }] },
      { tag: "#2PP", name: "Opponent", clanLevel: 20, members: [{ tag: "#9Q2", name: "Opponent Member" }] }
    ],
    rounds: [{ warTags: ["#Q2P"] }],
    wars: [makeWar()]
  };
  const queue = (group, clanTag = "#8VV") => gateway.maybeQueueCwlSeasonReport({
    guildId: GUILD,
    clanTag,
    clanName: "LIO Clan",
    group
  });

  const missingRoster = {
    ...baseGroup,
    clans: baseGroup.clans.map((clan) => clan.tag === "#2PP" ? { ...clan, members: [] } : clan)
  };
  const rosterIncomplete = await queue(missingRoster);
  assert.equal(rosterIncomplete.state, "incomplete");
  assert.equal(rosterIncomplete.reason, "group_roster_incomplete");

  const fourClanPartialRound = {
    ...baseGroup,
    clans: [
      ...baseGroup.clans,
      { tag: "#P9Q", name: "Third Clan", clanLevel: 18, members: [{ tag: "#V2P", name: "Third Member" }] },
      { tag: "#Y2P", name: "Fourth Clan", clanLevel: 17, members: [{ tag: "#L2P", name: "Fourth Member" }] }
    ]
  };
  const missingRoundMatchups = await queue(fourClanPartialRound);
  assert.equal(missingRoundMatchups.state, "incomplete");
  assert.equal(missingRoundMatchups.reason, "round_group_coverage_incomplete");
  assert.equal(missingRoundMatchups.coveredClans, 2);
  assert.equal(missingRoundMatchups.expectedClans, 4);

  const notInGroup = await queue(baseGroup, "#P9Q");
  assert.equal(notInGroup.state, "not_ready");
  assert.equal(notInGroup.reason, "tracked_clan_not_in_group");

  const foreignOpponent = {
    ...baseGroup,
    wars: [makeWar({ opponent: { tag: "#P9Q", name: "Outside Group", stars: 30, destructionPercentage: 80, members: [] } })]
  };
  const invalidParticipants = await queue(foreignOpponent);
  assert.equal(invalidParticipants.state, "incomplete");
  assert.equal(invalidParticipants.reason, "war_participants_do_not_match_group");

  const missingScore = {
    ...baseGroup,
    wars: [makeWar({ clan: { ...makeWar().clan, stars: null } })]
  };
  const scoreMissing = await queue(missingScore);
  assert.equal(scoreMissing.state, "incomplete");
  assert.equal(scoreMissing.reason, "final_match_score_missing");

  const missingAttackData = {
    ...baseGroup,
    wars: [makeWar({
      clan: {
        ...makeWar().clan,
        members: [{ tag: "#P2P", name: "Player Two" }]
      }
    })]
  };
  const attacksMissing = await queue(missingAttackData);
  assert.equal(attacksMissing.state, "incomplete");
  assert.equal(attacksMissing.reason, "tracked_clan_member_attack_data_missing");

  assert.equal((await storage.list({ prefix: "cwl_season_report_outbox:" })).size, 0);
});

test("CWL season report retries the same part and nonce after restart", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock([500]);
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    const group = {
      state: "ended",
      season: "2026-11",
      clans: [
        { tag: "#8VV", name: "LIO Clan", clanLevel: 25, members: [{ tag: "#P2P", name: "Player Two", townHallLevel: 18 }] },
        { tag: "#2PP", name: "Opponent", clanLevel: 20, members: [{ tag: "#9Q2", name: "Opponent Member" }] }
      ],
      rounds: [{ warTags: ["#Q2P"] }],
      wars: [{
        warTag: "#Q2P",
        state: "warEnded",
        clan: {
          tag: "#8VV",
          name: "LIO Clan",
          stars: 40,
          destructionPercentage: 95,
          attacks: 10,
          members: [{
            tag: "#P2P",
            name: "Player Two",
            townhallLevel: 18,
            attacks: [{ order: 1, attackerTag: "#P2P", defenderTag: "#2PP", stars: 3, destructionPercentage: 100 }]
          }]
        },
        opponent: {
          tag: "#2PP",
          name: "Opponent",
          stars: 35,
          destructionPercentage: 90,
          attacks: 10,
          members: []
        }
      }]
    };
    const queued = await gateway.maybeQueueCwlSeasonReport({
      guildId: GUILD,
      clanTag: "#8VV",
      clanName: "LIO Clan",
      group
    });
    assert.equal(queued.state, "queued");

    const failed = await gateway.flushCwlSeasonReportOutbox();
    assert.equal(failed.state, "retry");
    assert.equal(mock.calls.length, 1);
    const reportState = await storage.get(queued.reportKey);
    assert.equal(reportState.status, "pending");
    const failedNonce = reportState.currentNonce;
    const failedPart = reportState.parts[reportState.partIndex];
    assert.ok(failedNonce);

    await storage.put(queued.reportKey, {
      ...reportState,
      nextAttemptAt: 0,
      leaseUntil: 0
    });
    const restarted = await instantiateGateway(storage);
    let retried = await restarted.flushCwlSeasonReportOutbox();
    assert.ok(["pending", "delivered"].includes(retried.state));
    assert.ok(mock.calls.length >= 2);
    assert.equal(mock.calls[0].body.nonce, failedNonce);
    assert.equal(mock.calls[1].body.nonce, failedNonce);
    assert.equal(mock.calls[0].body.content, failedPart);
    assert.equal(mock.calls[1].body.content, failedPart);
    assert.equal(mock.calls[1].body.enforce_nonce, true);
    // The expanded bilingual report may span multiple parts. Continue the durable
    // queue just as later Cron ticks do, without changing the failed part's nonce.
    for (let index = 0; index < reportState.parts.length + 2 && retried.state !== "delivered"; index += 1) {
      retried = await restarted.flushCwlSeasonReportOutbox();
    }
    assert.equal(retried.state, "delivered");
    assert.equal(await storage.get(queued.reportKey).then((state) => state.status), "delivered");
    assert.deepEqual(await storage.get("cwl_season_report_pending_queue"), []);
  } finally {
    mock.restoreFetch();
  }
});

test("daily report summarizes Player and Clan changes detected after the live epoch", async () => {
  const storage = new MemoryStorage({
    tracking_notifications_live_since: Date.UTC(2026, 11, 1, 12, 34, 55)
  });
  const mock = installDiscordMock();
  const fixedNow = Date.UTC(2026, 11, 2, 0, 6, 0);
  const originalNow = Date.now;
  Date.now = () => fixedNow;
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    const detectedAt = Date.UTC(2026, 11, 1, 12, 34, 56);
    await storage.put({
      ["tracked_player_history_event:" + GUILD + ":" + PLAYER_TAG + ":0001"]: {
        eventId: "aaaaaaaaaaaaaaaaaaaaaaaa",
        kind: "player",
        guildId: GUILD,
        tag: PLAYER_TAG,
        entityName: "Daily Player",
        detectedAt,
        deliveryStatus: "delivered",
        changes: [{
          key: "api.profile.newField.FIELD_DISCOVERED",
          apiSchemaEndpoint: "profile",
          labelVi: "Trường API mới",
          labelEn: "New API field",
          before: "missing",
          after: "true"
        }]
      },
      ["tracked_clan_history_event:" + GUILD + ":#8VV:0002"]: {
        eventId: "bbbbbbbbbbbbbbbbbbbbbbbb",
        kind: "clan",
        guildId: GUILD,
        tag: "#8VV",
        entityName: "Daily Clan",
        detectedAt: detectedAt + 1000,
        deliveryStatus: "delivered",
        changes: [{
          key: "api.rank_p_global.rank.RANK_CHANGED",
          apiSchemaEndpoint: "rank_p_global",
          labelVi: "Thứ hạng thay đổi",
          labelEn: "Ranking changed",
          before: "5",
          after: "2"
        }]
      },
      ["api_metrics_daily:2026-12-01"]: {
        day: "2026-12-01",
        services: {
          coc: {
            requests: 10,
            successes: 8,
            clientErrors: 1,
            serverErrors: 1,
            transportErrors: 1,
            invalidPayloads: 0,
            rateLimited: 2,
            timeouts: 1,
            retries: 3,
            endpointMetrics: {
              "/players/{playerTag}": {
                requests: 5,
                successes: 3,
                clientErrors: 2,
                serverErrors: 0,
                rateLimited: 2,
                transportErrors: 0,
                timeouts: 0,
                invalidPayloads: 0,
                latencyTotalMs: 100,
                latencyMaxMs: 50,
                statusCodes: { "200": 3, "429": 2 }
              }
            }
          }
        }
      }
    });

    const result = await gateway.runDailyTrackingReport();
    assert.equal(result.state, "delivered");
    assert.equal(result.reportDay, "2026-12-01");
    assert.equal(result.events, 2);
    assert.equal(result.parts, 1);
    assert.equal(mock.calls.length, 1);
    const sent = mock.calls[0].body;
    assert.equal(mock.calls[0].channelId, OWNER_CHANNEL);
    assert.equal(sent.enforce_nonce, true);
    assert.deepEqual(sent.allowed_mentions, { parse: [] });
    assert.match(sent.content, /DAILY TRACKING REPORT/);
    assert.match(sent.content, /Events: 2/);
    assert.match(sent.content, /Players: 1/);
    assert.match(sent.content, /Clans: 1/);
    assert.match(sent.content, /Global API: 0/);
    assert.match(sent.content, /Total changes: 2/);
    assert.match(sent.content, /Schema changes: 1/);
    assert.match(sent.content, /Ranking changes: 1/);
    assert.match(sent.content, /Requests: 10/);
    assert.match(sent.content, /Success: 8/);
    assert.match(sent.content, /Errors: 3/);
    assert.match(sent.content, /HTTP 429: 2/);
    assert.match(sent.content, /Timeouts: 1/);
    assert.match(sent.content, /Retries: 3/);
    assert.match(sent.content, /Top Clash API endpoints/);
    assert.match(sent.content, /Player profile|Hồ sơ người chơi/);
    assert.match(sent.content, /Average latency: 20 ms/);
    assert.match(sent.content, /HTTP: 200=3, 429=2/);
    assert.match(sent.content, /Daily Player/);
    assert.match(sent.content, /Daily Clan/);
    assert.match(sent.content, /New API field/);
    assert.match(sent.content, /Before: missing/);
    assert.match(sent.content, /After: true/);
    assert.match(sent.content, /Thứ hạng thay đổi \/ Ranking changed/);
    assert.match(sent.content, /API SCHEMA/);
    assert.doesNotMatch(sent.content, /api\\.(?:profile|rank_p_global)/);
    assert.match(sent.content, /Schema changes: 1/);
    assert.match(sent.content, /Before: 5/);
    assert.match(sent.content, /After: 2/);
    assert.equal(await storage.get("tracking_daily_report_last_day"), "2026-12-01");

    const again = await gateway.runDailyTrackingReport();
    assert.equal(again.state, "idle");
    assert.equal(mock.calls.length, 1, "a completed day must not be sent twice");
  } finally {
    Date.now = originalNow;
    mock.restoreFetch();
  }
});

test("daily report created from post-epoch changes retries the same part and nonce after restart", async () => {
  const storage = new MemoryStorage({
    tracking_notifications_live_since: Date.UTC(2026, 11, 1, 8, 59, 59)
  });
  const mock = installDiscordMock([500]);
  const fixedNow = Date.UTC(2026, 11, 2, 0, 6, 0);
  const originalNow = Date.now;
  Date.now = () => fixedNow;
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "vi");
    await storage.put("tracked_player_history_event:" + GUILD + ":" + PLAYER_TAG + ":0001", {
      eventId: "cccccccccccccccccccccccc",
      kind: "player",
      guildId: GUILD,
      tag: PLAYER_TAG,
      entityName: "Retry Daily Player",
      detectedAt: Date.UTC(2026, 11, 1, 9, 0, 0),
      changes: [{
        key: "townHallLevel",
        labelVi: "Nhà chính",
        labelEn: "Town Hall",
        before: "18",
        after: "19"
      }]
    });

    const failed = await gateway.runDailyTrackingReport();
    assert.equal(failed.state, "retry");
    assert.equal(mock.calls.length, 1);
    const reportKey = "tracking_daily_report_outbox:2026-12-01";
    let state = await storage.get(reportKey);
    assert.equal(state.partIndex, 0);
    assert.equal(state.status, "pending");
    const failedNonce = state.currentNonce;
    assert.ok(failedNonce);

    state.nextAttemptAt = 0;
    state.leaseUntil = 0;
    await storage.put(reportKey, state);
    const restarted = await instantiateGateway(storage);
    const retried = await restarted.runDailyTrackingReport();
    assert.equal(retried.state, "delivered");
    assert.equal(mock.calls.length, 2);
    assert.equal(mock.calls[0].body.nonce, failedNonce);
    assert.equal(mock.calls[1].body.nonce, failedNonce);
    state = await storage.get(reportKey);
    assert.equal(state.partIndex, 1);
    assert.equal(state.status, "delivered");
    assert.equal(await storage.get("tracking_daily_report_last_day"), "2026-12-01");
  } finally {
    Date.now = originalNow;
    mock.restoreFetch();
  }
});

test("Clash API metrics aggregate normalized endpoint and preserve HTTP status breakdown", async () => {
  const storage = new MemoryStorage();
  const fixedNow = Date.UTC(2026, 11, 2, 10, 0, 0);
  const originalNow = Date.now;
  Date.now = () => fixedNow;
  try {
    const gateway = await instantiateGateway(storage);
    await gateway.recordApiMetric({
      service: "coc",
      endpoint: "/players/%232PP/battlelog?limit=10",
      statusCode: 200,
      latencyMs: 100,
      attempt: 1
    });
    await gateway.recordApiMetric({
      service: "coc",
      endpoint: "/players/%23ABC/battlelog?limit=10",
      statusCode: 403,
      latencyMs: 200,
      attempt: 1
    });
    await gateway.recordApiMetric({
      service: "coc",
      endpoint: "/players/%23XYZ/battlelog?limit=10",
      statusCode: 429,
      latencyMs: 300,
      retryAfterMs: 5000,
      attempt: 2
    });

    const flush = await gateway.flushApiMetricsBatch();
    assert.equal(flush.state, "ok");
    assert.equal(flush.flushed, 3);
    const stored = await storage.get("api_metrics_daily:2026-12-02");
    const endpoint = stored.services.coc.endpointMetrics["/players/{playerTag}/battlelog"];
    assert.ok(endpoint);
    assert.equal(endpoint.requests, 3);
    assert.equal(endpoint.successes, 1);
    assert.equal(endpoint.clientErrors, 2);
    assert.equal(endpoint.rateLimited, 1);
    assert.equal(endpoint.retries, 1);
    assert.deepEqual(endpoint.statusCodes, { "200": 1, "403": 1, "429": 1 });
    assert.equal(JSON.stringify(endpoint).includes("2PP"), false);
    assert.equal(JSON.stringify(endpoint).includes("ABC"), false);

    const summary = await gateway.getApiMetricsSummary(1);
    const summarized = summary.daily[0].endpointMetrics["/players/{playerTag}/battlelog"];
    assert.equal(summarized.requests, 3);
    assert.equal(summarized.failedRequests, 2);
    assert.equal(summarized.errorRatePercent, 66.67);
  } finally {
    Date.now = originalNow;
  }
});



test("global API changes are persisted once and included in the owner daily digest", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    const localToday = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const reportDay = new Date(Date.parse(localToday + "T00:00:00.000Z") - 86400000)
      .toISOString().slice(0, 10);
    const reportStart = Date.parse(reportDay + "T00:00:00.000Z") - 7 * 60 * 60 * 1000;
    const detectedAt = reportStart + 12 * 60 * 60 * 1000;
    await storage.put("tracking_notifications_live_since", detectedAt - 1000);
    const change = {
      key: "api.labels_players.items[#123].name.UPDATED",
      type: "text",
      labelVi: "Tên nhãn người chơi thay đổi",
      labelEn: "Player label name changed",
      before: "Old Label",
      after: "New Label",
      apiSchemaEventKey: "diff|0123456789abcdef01234567|abcdef0123456789abcdef01|items.name|UPDATED|"
    };

    const first = await gateway.persistGlobalApiChangeEvents("labels_players", [change], detectedAt);
    const replay = await gateway.persistGlobalApiChangeEvents("labels_players", [change], detectedAt);
    assert.equal(first.persisted, 1);
    assert.equal(replay.persisted, 0);
    assert.equal(replay.duplicate, 1);

    const history = await storage.list({ prefix: "global_api_history_event:" });
    assert.equal(history.size, 1);
    const event = [...history.values()][0];
    assert.equal(event.kind, "global");
    assert.equal(event.endpoint, "labels_players");
    assert.equal(event.detectedAt, detectedAt);
    assert.equal(event.changes[0].before, "Old Label");
    assert.equal(event.changes[0].after, "New Label");

    const report = await gateway.runDailyTrackingReport();
    assert.ok(["pending", "delivered"].includes(report.state));
    const ownerMessages = mock.calls.filter((call) => call.channelId === OWNER_CHANNEL);
    assert.ok(ownerMessages.length >= 1);
    const allText = ownerMessages.map((call) => String(call.body?.content || messageText(call.body))).join("\n");
    assert.match(allText, /Global API: 1/);
    assert.match(allText, /Player labels|Nhãn người chơi/);
    assert.match(allText, /Old Label/);
    assert.match(allText, /New Label/);
  } finally {
    mock.restoreFetch();
  }
});


test("Player Battle Log and League History retry transient API failures and preserve legacy poll timestamps", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  try {
    const gateway = await instantiateGateway(storage);
    await gateway.trackPlayer(
      GUILD,
      SUBSCRIBER_CHANNEL,
      { tag: PLAYER_TAG, name: "Retry Player", trophies: 5800 },
      "en",
      { userId: SUBSCRIBER }
    );

    const battleLogKey = "coc_extra_player_poll:" + PLAYER_TAG + ":battlelog";
    const leagueHistoryKey = "coc_extra_player_poll:" + PLAYER_TAG + ":leaguehistory";
    const legacyBattleLogPollAt = clock - 60 * 1000;
    const legacyLeagueHistoryPollAt = clock - 60 * 60 * 1000;
    await storage.put(battleLogKey, legacyBattleLogPollAt);
    await storage.put(leagueHistoryKey, legacyLeagueHistoryPollAt);

    const requests = [];
    let failExtraRoutes = false;
    gateway.cocTrackingRequest = async (path) => {
      requests.push(path);
      if (path === "/players/" + encodeURIComponent(PLAYER_TAG)) {
        return { tag: PLAYER_TAG, name: "Retry Player", trophies: 5800 };
      }
      if (path.endsWith("/battlelog") || path.endsWith("/leaguehistory")) {
        if (failExtraRoutes) {
          const error = new Error("temporary Clash API failure");
          error.code = "COC_API_ERROR";
          if (path.endsWith("/battlelog")) {
            error.status = 403;
          } else {
            error.status = 503;
            error.retryAfterMs = 120000;
          }
          throw error;
        }
        return { items: [] };
      }
      throw new Error("Unexpected Clash API request: " + path);
    };

    // Legacy numeric timestamps keep their existing polling intervals after an upgrade.
    await gateway.pollTrackedPlayersBatch();
    assert.equal(requests.filter((path) => path.endsWith("/battlelog") || path.endsWith("/leaguehistory")).length, 0);

    clock += 7 * 60 * 60 * 1000;
    failExtraRoutes = true;
    requests.length = 0;
    const failedPoll = await gateway.pollTrackedPlayersBatch();
    assert.equal(failedPoll.checked, 1);
    assert.equal(requests.filter((path) => path.endsWith("/battlelog") || path.endsWith("/leaguehistory")).length, 2);

    const battleLogFailure = await storage.get(battleLogKey);
    const leagueHistoryFailure = await storage.get(leagueHistoryKey);
    assert.equal(battleLogFailure.attempts, 1);
    assert.equal(battleLogFailure.lastSuccessAt, legacyBattleLogPollAt);
    assert.equal(battleLogFailure.lastErrorCode, "COC_API_ERROR");
    assert.equal(battleLogFailure.nextAttemptAt - clock, 24 * 60 * 60 * 1000);

    assert.equal(leagueHistoryFailure.attempts, 1);
    assert.equal(leagueHistoryFailure.lastSuccessAt, legacyLeagueHistoryPollAt);
    assert.equal(leagueHistoryFailure.lastErrorCode, "COC_API_ERROR");
    assert.equal(leagueHistoryFailure.nextAttemptAt - clock, 120000);

    // Neither endpoint retries before its durable nextAttemptAt.
    clock += 10000;
    requests.length = 0;
    await gateway.pollTrackedPlayersBatch();
    assert.equal(requests.filter((path) => path.endsWith("/battlelog") || path.endsWith("/leaguehistory")).length, 0);

    // Retry-After is honored independently; the terminal 403 stays paused for 24 hours.
    clock = leagueHistoryFailure.nextAttemptAt + 1;
    failExtraRoutes = false;
    requests.length = 0;
    await gateway.pollTrackedPlayersBatch();
    const earlyRetryRoutes = requests.filter((path) => path.endsWith("/battlelog") || path.endsWith("/leaguehistory"));
    assert.deepEqual(earlyRetryRoutes, ["/players/" + encodeURIComponent(PLAYER_TAG) + "/leaguehistory"]);
    assert.equal((await storage.get(battleLogKey)).attempts, 1);
    assert.equal(await storage.get(leagueHistoryKey), clock);

    // Once the terminal cooldown expires, both endpoints recover and return to legacy-compatible timestamps.
    clock = battleLogFailure.nextAttemptAt + 1;
    requests.length = 0;
    await gateway.pollTrackedPlayersBatch();
    assert.equal(requests.filter((path) => path.endsWith("/battlelog") || path.endsWith("/leaguehistory")).length, 2);
    assert.equal(await storage.get(battleLogKey), clock);
    assert.equal(await storage.get(leagueHistoryKey), clock);
  } finally {
    Date.now = originalNow;
    mock.restoreFetch();
  }
});


test("unchanged API snapshots avoid repeated Durable Object SQLite writes", async () => {
  const storage = new MemoryStorage();
  let rowsWritten = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    rowsWritten += arguments.length === 1 && key && typeof key === "object" && !Array.isArray(key)
      ? Object.keys(key).length
      : 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  const gateway = await instantiateGateway(storage);
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;

  try {
    const payload = {
      items: [{ id: "stable-1", name: "Legend League", enabled: true }],
      metadata: { count: 1, page: "first" }
    };
    await gateway.captureApiResponseSnapshot("global", "", "", "labels_players", payload, true);
    const firstWriteCount = rowsWritten;
    const headKey = "coc_api_snapshot:global:labels_players:head";
    const firstHead = await storage.get(headKey);
    assert.ok(firstWriteCount > 0);
    assert.ok(firstHead?.currentVersion);

    clock += 60 * 1000;
    const repeated = await gateway.captureApiResponseSnapshot("global", "", "", "labels_players", payload, true);
    assert.equal(repeated.length, 0);
    assert.equal(rowsWritten, firstWriteCount, "An unchanged response inside the heartbeat window must not write SQLite rows.");

    clock += 5 * 60 * 1000;
    await gateway.captureApiResponseSnapshot("global", "", "", "labels_players", payload, true);
    const heartbeatHead = await storage.get(headKey);
    assert.ok(rowsWritten > firstWriteCount, "The bounded five-minute heartbeat must still refresh discovery metadata.");
    assert.ok(heartbeatHead.observedAt > firstHead.observedAt);

    const afterHeartbeat = rowsWritten;
    clock += 60 * 1000;
    const changed = await gateway.captureApiResponseSnapshot(
      "global", "", "", "labels_players",
      { ...payload, metadata: { ...payload.metadata, count: 2 } },
      true
    );
    assert.ok(changed.some((item) => item.key.includes("metadata.count")));
    assert.ok(rowsWritten > afterHeartbeat, "A real API data change must still persist.");
  } finally {
    Date.now = originalNow;
  }
});

test("removed API schema fields stop producing repeated registry writes after confirmation", async () => {
  const storage = new MemoryStorage();
  let rowsWritten = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    rowsWritten += arguments.length === 1 && key && typeof key === "object" && !Array.isArray(key)
      ? Object.keys(key).length
      : 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  const gateway = await instantiateGateway(storage);
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;

  try {
    await gateway.captureApiResponseSnapshot(
      "global", "", "", "labels_players",
      { stable: "kept", legacyField: "will disappear" },
      true
    );
    clock += 1000;
    await gateway.captureApiResponseSnapshot(
      "global", "", "", "labels_players",
      { stable: "kept" },
      true
    );
    clock += 1000;
    await gateway.captureApiResponseSnapshot(
      "global", "", "", "labels_players",
      { stable: "kept" },
      true
    );
    const afterRemovalConfirmation = rowsWritten;
    const registry = await storage.get("coc_api_snapshot:global:labels_players:fields");
    const removed = registry.find((row) => row.path === "legacyField");
    assert.ok(removed?.removedAt > 0);
    assert.ok(removed.missingCount >= 2);

    clock += 1000;
    await gateway.captureApiResponseSnapshot(
      "global", "", "", "labels_players",
      { stable: "kept" },
      true
    );
    assert.equal(
      rowsWritten,
      afterRemovalConfirmation,
      "A confirmed removed field must not rewrite its registry row on every identical poll."
    );
  } finally {
    Date.now = originalNow;
  }
});


test("tracking cursors coalesce durable checkpoints while preserving in-memory progress", async () => {
  const storage = new MemoryStorage();
  const gateway = await instantiateGateway(storage);
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  try {
    assert.equal(await gateway.readTrackingCursor("tracked_players_cursor"), 0);
    assert.equal(await gateway.writeTrackingCursor("tracked_players_cursor", 1), false);
    clock += 15 * 1000;
    assert.equal(await gateway.writeTrackingCursor("tracked_players_cursor", 2), false);
    assert.equal(await gateway.readTrackingCursor("tracked_players_cursor"), 2);
    assert.equal(await storage.get("tracked_players_cursor"), undefined);
    clock += 45 * 1000;
    assert.equal(await gateway.writeTrackingCursor("tracked_players_cursor", 3), true);
    assert.equal(await storage.get("tracked_players_cursor"), 3);
    clock += 15 * 1000;
    assert.equal(await gateway.writeTrackingCursor("tracked_players_cursor", 4), false);
    assert.equal(await gateway.readTrackingCursor("tracked_players_cursor"), 4);
    assert.equal(await storage.get("tracked_players_cursor"), 3);
  } finally {
    Date.now = originalNow;
  }
});

test("alarm diagnostics checkpoint is limited to once per minute", async () => {
  const storage = new MemoryStorage();
  let statusWrites = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    if (key === "tracking_alarm_status") statusWrites += 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  storage.setAlarm = async () => {};
  const gateway = await instantiateGateway(storage);
  gateway.ensure = async () => ({ ready: true });
  gateway.pollTrackedPlayers = async () => ({ checked: 0, notified: 0, total: 0 });
  gateway.pollTracked = async () => ({ checked: 0, notified: 0, total: 0 });
  gateway.flushChangeNotificationOutbox = async () => ({ checked: 0, delivered: 0 });
  gateway.pollGlobalApiCatalogueBatch = async () => ({ state: "idle" });
  gateway.runDailyTrackingReport = async () => ({ state: "idle" });
  gateway.runWeeklyEntityTrackingReport = async () => ({ state: "idle" });
  gateway.flushCwlSeasonReportOutbox = async () => ({ state: "idle" });
  gateway.cleanupTrackingReportOutboxesBatch = async () => ({ scanned: 0, deleted: 0 });
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  try {
    await gateway.alarm();
    assert.equal(statusWrites, 1);
    clock += 15 * 1000;
    await gateway.alarm();
    assert.equal(statusWrites, 1);
    clock += 45 * 1000;
    await gateway.alarm();
    assert.equal(statusWrites, 2);
  } finally {
    Date.now = originalNow;
  }
});

test("Discord Gateway heartbeat ACKs persist status at a bounded cadence", async () => {
  const storage = new MemoryStorage();
  let statusWrites = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    if (key === "status") statusWrites += 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  const gateway = await instantiateGateway(storage);
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  try {
    await gateway.onMessage(JSON.stringify({ op: 11 }));
    assert.equal(statusWrites, 1);
    for (let index = 0; index < 4; index += 1) {
      clock += 45 * 1000;
      await gateway.onMessage(JSON.stringify({ op: 11 }));
    }
    assert.equal(statusWrites, 1);
    assert.equal(gateway.status.lastAckAt, clock);
    clock += 2 * 60 * 1000;
    await gateway.onMessage(JSON.stringify({ op: 11 }));
    assert.equal(statusWrites, 2);
  } finally {
    Date.now = originalNow;
  }
});

test("Discord Gateway sequence checkpoints are throttled while memory stays current", async () => {
  const storage = new MemoryStorage({
    session: { id: "LOCAL_SESSION", resume_url: "wss://gateway.example.test", seq: 0 }
  });
  let sessionWrites = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    if (key === "session" || (key && typeof key === "object" && Object.hasOwn(key, "session"))) sessionWrites += 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  const gateway = await instantiateGateway(storage);
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  try {
    await gateway.onMessage(JSON.stringify({ op: 0, s: 1, t: "GUILD_UPDATE", d: {} }));
    assert.equal(sessionWrites, 1);
    clock += 15 * 1000;
    await gateway.onMessage(JSON.stringify({ op: 0, s: 2, t: "GUILD_UPDATE", d: {} }));
    assert.equal(sessionWrites, 1);
    clock += 45 * 1000;
    await gateway.onMessage(JSON.stringify({ op: 0, s: 3, t: "GUILD_UPDATE", d: {} }));
    assert.equal(sessionWrites, 2);
    assert.equal((await storage.get("session")).seq, 3);
  } finally {
    Date.now = originalNow;
  }
});

test("global catalogue idle checks do not rewrite an unchanged job state", async () => {
  const originalNow = Date.now;
  const clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  const initial = {
    version: 1,
    cursor: 0,
    sequence: 0,
    definitions: [{
      key: "leagues",
      path: "/leagues?limit=50",
      intervalMs: 7 * 24 * 60 * 60 * 1000,
      expand: "leagues"
    }],
    jobs: { leagues: { nextPollAt: clock + 24 * 60 * 60 * 1000 } }
  };
  const storage = new MemoryStorage({ global_api_catalogue_state: initial });
  let stateWrites = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    if (key === "global_api_catalogue_state") stateWrites += 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  try {
    const gateway = await instantiateGateway(storage, { COC_API_TOKEN: "LOCAL_TEST_COC_TOKEN_ONLY" });
    const result = await gateway.pollGlobalApiCatalogueBatch();
    assert.equal(result.state, "idle");
    assert.equal(stateWrites, 0);
    assert.deepEqual(await storage.get("global_api_catalogue_state"), initial);
  } finally {
    Date.now = originalNow;
  }
});


test("alarm diagnostics checkpoint window survives Durable Object restart", async () => {
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  const storage = new MemoryStorage({
    tracking_alarm_status: {
      at: clock - 30 * 1000,
      players: { state: "ok", result: {} },
      clans: { state: "ok", result: {} }
    }
  });
  let statusWrites = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    if (key === "tracking_alarm_status") statusWrites += 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  storage.setAlarm = async () => {};
  const prepare = async () => {
    const gateway = await instantiateGateway(storage);
    gateway.ensure = async () => ({ ready: true });
    gateway.pollTrackedPlayers = async () => ({ checked: 0, notified: 0, total: 0 });
    gateway.pollTracked = async () => ({ checked: 0, notified: 0, total: 0 });
    gateway.flushChangeNotificationOutbox = async () => ({ checked: 0, delivered: 0 });
    gateway.pollGlobalApiCatalogueBatch = async () => ({ state: "idle" });
    gateway.runDailyTrackingReport = async () => ({ state: "idle" });
    gateway.runWeeklyEntityTrackingReport = async () => ({ state: "idle" });
    gateway.flushCwlSeasonReportOutbox = async () => ({ state: "idle" });
    gateway.cleanupTrackingReportOutboxesBatch = async () => ({ scanned: 0, deleted: 0 });
    return gateway;
  };
  try {
    const first = await prepare();
    assert.equal(first.lastAlarmStatusPersistAt, clock - 30 * 1000);
    await first.alarm();
    assert.equal(statusWrites, 0, "Restart must not reset the persisted 60-second checkpoint window.");

    clock += 31 * 1000;
    const restarted = await prepare();
    assert.equal(restarted.lastAlarmStatusPersistAt, clock - 61 * 1000);
    await restarted.alarm();
    assert.equal(statusWrites, 1, "A restarted DO should write once the persisted checkpoint window expires.");
  } finally {
    Date.now = originalNow;
  }
});

test("Gateway ACK checkpoint cadence survives Durable Object restart", async () => {
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  const storage = new MemoryStorage({
    status: { state: "online", lastAckAt: clock - 60 * 1000 },
    session: { id: "LOCAL_SESSION", resume_url: "wss://gateway.example.test", seq: 1, checkpointAt: clock - 60 * 1000 }
  });
  let statusWrites = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    if (key === "status") statusWrites += 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  try {
    const gateway = await instantiateGateway(storage);
    assert.equal(gateway.lastGatewayAckPersistAt, clock - 60 * 1000);
    await gateway.onMessage(JSON.stringify({ op: 11 }));
    assert.equal(statusWrites, 0, "A restart must not force an immediate ACK status write.");

    clock += 4 * 60 * 1000;
    await gateway.onMessage(JSON.stringify({ op: 11 }));
    assert.equal(statusWrites, 1, "The ACK status should persist when the five-minute window expires.");
  } finally {
    Date.now = originalNow;
  }
});

test("Gateway session sequence checkpoint cadence survives Durable Object restart", async () => {
  const originalNow = Date.now;
  let clock = Date.UTC(2026, 11, 1, 10, 0, 0);
  Date.now = () => clock;
  const storage = new MemoryStorage({
    session: { id: "LOCAL_SESSION", resume_url: "wss://gateway.example.test", seq: 1, checkpointAt: clock - 30 * 1000 }
  });
  let sessionWrites = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    if (key === "session" || (key && typeof key === "object" && Object.hasOwn(key, "session"))) sessionWrites += 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  try {
    const gateway = await instantiateGateway(storage);
    assert.equal(gateway.lastGatewaySessionPersistAt, clock - 30 * 1000);
    await gateway.onMessage(JSON.stringify({ op: 0, s: 2, t: "GUILD_UPDATE", d: {} }));
    assert.equal(sessionWrites, 0, "Restart must preserve the one-minute sequence checkpoint window.");

    clock += 31 * 1000;
    await gateway.onMessage(JSON.stringify({ op: 0, s: 3, t: "GUILD_UPDATE", d: {} }));
    assert.equal(sessionWrites, 1);
    assert.equal((await storage.get("session")).seq, 3);
    assert.equal((await storage.get("session")).checkpointAt, clock);
  } finally {
    Date.now = originalNow;
  }
});


test("API metrics buffer many request events into one durable SQLite write", async () => {
  const storage = new MemoryStorage();
  let metricRowWrites = 0;
  const originalPut = storage.put.bind(storage);
  storage.put = async function (key, value) {
    const keys = arguments.length === 1 && key && typeof key === "object" && !Array.isArray(key)
      ? Object.keys(key)
      : [String(key)];
    if (keys.some((item) => item.startsWith("api_metrics_daily:"))) metricRowWrites += 1;
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  const gateway = await instantiateGateway(storage);
  const metricDay = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  for (let index = 0; index < 120; index += 1) {
    await gateway.recordApiMetric({
      service: "coc",
      endpoint: "/players/%23" + (index % 2 === 0 ? "2PP" : "ABC") + "/battlelog?limit=10",
      statusCode: index % 10 === 0 ? 429 : 200,
      latencyMs: 25 + index,
      retryAfterMs: index % 10 === 0 ? 3000 : 0,
      attempt: index % 10 === 0 ? 2 : 1
    });
  }
  assert.equal(metricRowWrites, 0, "recordApiMetric should only enqueue request telemetry.");
  assert.equal(await storage.get(`api_metrics_daily:${metricDay}`), undefined);

  const flushed = await gateway.flushApiMetricsBatch();
  assert.equal(flushed.state, "ok");
  assert.equal(flushed.flushed, 120);
  assert.equal(flushed.days, 1);
  assert.equal(metricRowWrites, 1, "A batch of 120 request metrics should create one SQLite row write.");

  const stored = await storage.get(`api_metrics_daily:${metricDay}`);
  const coc = stored.services.coc;
  assert.equal(coc.requests, 120);
  assert.equal(coc.successes, 108);
  assert.equal(coc.rateLimited, 12);
  assert.equal(coc.retries, 12);
  assert.equal(coc.endpointMetrics["/players/{playerTag}/battlelog"].requests, 120);
  assert.equal(coc.endpointMetrics["/players/{playerTag}/battlelog"].statusCodes["200"], 108);
  assert.equal(coc.endpointMetrics["/players/{playerTag}/battlelog"].statusCodes["429"], 12);
  assert.equal((await gateway.flushApiMetricsBatch()).state, "idle");
  assert.equal(metricRowWrites, 1);
});

test("API metrics batch is requeued after a storage failure and retried without loss", async () => {
  const storage = new MemoryStorage();
  const originalPut = storage.put.bind(storage);
  let failMetricsWrite = true;
  storage.put = async function (key, value) {
    const keys = arguments.length === 1 && key && typeof key === "object" && !Array.isArray(key)
      ? Object.keys(key)
      : [String(key)];
    if (failMetricsWrite && keys.some((item) => item.startsWith("api_metrics_daily:"))) {
      throw new Error("simulated SQLite quota failure");
    }
    return arguments.length === 1 ? originalPut(key) : originalPut(key, value);
  };
  const gateway = await instantiateGateway(storage);
  const metricDay = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  for (let index = 0; index < 5; index += 1) {
    await gateway.recordApiMetric({
      service: "coc",
      endpoint: "/players/%232PP",
      statusCode: 200,
      latencyMs: 10 + index
    });
  }
  const deferred = await gateway.flushApiMetricsBatch();
  assert.equal(deferred.state, "deferred");
  assert.equal(deferred.pending, 5);
  assert.equal(await storage.get(`api_metrics_daily:${metricDay}`), undefined);

  failMetricsWrite = false;
  const retried = await gateway.flushApiMetricsBatch();
  assert.equal(retried.state, "ok");
  assert.equal(retried.flushed, 5);
  assert.equal((await storage.get(`api_metrics_daily:${metricDay}`)).services.coc.requests, 5);
  assert.equal((await gateway.flushApiMetricsBatch()).state, "idle");
});

test("API metrics buffer is bounded and reports dropped diagnostic samples", async () => {
  const storage = new MemoryStorage();
  const gateway = await instantiateGateway(storage);
  const metricDay = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  for (let index = 0; index < 5003; index += 1) {
    await gateway.recordApiMetric({
      service: "coc",
      endpoint: "/players/%232PP",
      statusCode: 200,
      latencyMs: 1
    });
  }
  assert.equal(gateway.pendingApiMetrics.length, 5000);
  assert.equal(gateway.apiMetricsDropped, 3);
  const result = await gateway.flushApiMetricsBatch();
  assert.equal(result.state, "ok");
  assert.equal(result.flushed, 5000);
  assert.equal(result.dropped, 3);
  assert.equal((await storage.get(`api_metrics_daily:${metricDay}`)).services.coc.requests, 5000);
  assert.equal(gateway.apiMetricsDropped, 0);
});

test("alarm flushes buffered API metrics and records the flush outcome", async () => {
  const storage = new MemoryStorage();
  storage.setAlarm = async () => {};
  const gateway = await instantiateGateway(storage);
  gateway.ensure = async () => ({ ready: true });
  gateway.pollTrackedPlayers = async () => ({ checked: 0, notified: 0, total: 0 });
  gateway.pollTracked = async () => ({ checked: 0, notified: 0, total: 0 });
  gateway.flushChangeNotificationOutbox = async () => ({ checked: 0, delivered: 0 });
  gateway.pollGlobalApiCatalogueBatch = async () => ({ state: "idle" });
  gateway.runDailyTrackingReport = async () => ({ state: "idle" });
  gateway.runWeeklyEntityTrackingReport = async () => ({ state: "idle" });
  gateway.flushCwlSeasonReportOutbox = async () => ({ state: "idle" });
  gateway.cleanupTrackingReportOutboxesBatch = async () => ({ scanned: 0, deleted: 0 });
  await gateway.recordApiMetric({
    service: "coc",
    endpoint: "/players/%232PP",
    statusCode: 200,
    latencyMs: 20
  });
  await gateway.alarm();
  const day = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  assert.equal((await storage.get("api_metrics_daily:" + day)).services.coc.requests, 1);
  const alarmStatus = await storage.get("tracking_alarm_status");
  assert.equal(alarmStatus.apiMetrics.state, "ok");
  assert.equal(alarmStatus.apiMetrics.result.flushed, 1);
});


test("new Player and Clan tracking records establish a silent first-poll baseline", async () => {
  const storage = new MemoryStorage();
  const gateway = await instantiateGateway(storage);
  await gateway.trackPlayer(GUILD, SUBSCRIBER_CHANNEL, { tag: PLAYER_TAG, name: "Baseline Player", townHallLevel: 19, trophies: 5400 }, "vi", { userId: SUBSCRIBER, displayName: "Baseline User" });
  const player = await storage.get("tracked_player:" + GUILD + ":" + PLAYER_TAG);
  assert.equal(player.notificationBaselinePending, true);
  assert.equal(player.subscribers[0].notificationBaselinePending, true);

  const clanTag = "#8VV";
  await gateway.trackClan(GUILD, SUBSCRIBER_CHANNEL, { tag: clanTag, name: "Baseline Clan", clanLevel: 10, members: 10, __currentWar: null }, "vi", { userId: SUBSCRIBER, displayName: "Baseline User" });
  const trackedClans = await storage.get("tracked_clans");
  assert.equal(trackedClans[GUILD][clanTag].notificationBaselinePending, true);
  assert.equal(trackedClans[GUILD][clanTag].subscribers[0].notificationBaselinePending, true);
});

test("DM delivery preserves the already-filtered per-subscriber notification body", async () => {
  const storage = new MemoryStorage();
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    await storage.put("tracked_player:" + GUILD + ":" + PLAYER_TAG, {
      tag: PLAYER_TAG, name: "Filtered Player", addedAt: Date.now() - 60000,
      subscribers: [{ userId: SUBSCRIBER, displayName: "Subscriber", channelId: SUBSCRIBER_CHANNEL, locale: "vi", addedAt: Date.now() - 60000 }]
    });
    await gateway.queueChangeNotification({
      kind: "player", guildId: GUILD, tag: PLAYER_TAG, channelId: SUBSCRIBER_CHANNEL,
      entityName: "Filtered Player",
      subscribers: [{ userId: SUBSCRIBER, displayName: "Subscriber", channelId: SUBSCRIBER_CHANNEL, locale: "vi", content: "ONLY_ALLOWED_CHANGE", preRendered: true }],
      locale: "vi", content: "FULL_EVENT_BODY", changes: makeChanges(2),
      previousSnapshot: { version: 1 }, nextSnapshot: { version: 2 }, batchIndex: 0, batchCount: 1
    });
    await gateway.flushChangeNotificationOutbox();
    const dmCall = mock.calls.find((call) => call.channelId === DM_CHANNEL);
    assert.ok(dmCall, "a DM should be delivered to the subscribed user");
    const dmText = messageText(dmCall.body);
    assert.ok(dmText.includes("ONLY_ALLOWED_CHANGE"));
    assert.ok(!dmText.includes("Trường kiểm thử"));
    assert.ok(!dmText.includes("FULL_EVENT_BODY"));
  } finally {
    mock.restoreFetch();
  }
});

test("a pending DM from before a user's re-subscription is cancelled, not replayed", async () => {
  const now = Date.now();
  const storage = new MemoryStorage({
    tracking_notifications_live_since: now - 20000
  });
  const gateway = await instantiateGateway(storage);
  assert.equal(await gateway.getTrackingNotificationEpoch(), now - 20000);
  await storage.put("tracked_player:" + GUILD + ":" + PLAYER_TAG, {
    tag: PLAYER_TAG, name: "Re-subscribed Player", addedAt: now - 60000, lastPollAt: now - 5000,
    subscribers: [{ userId: SUBSCRIBER, displayName: "Subscriber", channelId: SUBSCRIBER_CHANNEL, locale: "vi", addedAt: now - 1000 }],
    snapshot: { trophies: 5400 }
  });
  const eventId = "0123456789abcdef01234567";
  const outboxKey = "change_alert_outbox:" + String(now - 5000).padStart(13, "0") + ":" + eventId;
  await storage.put(outboxKey, {
    version: 3, eventId, kind: "player", guildId: GUILD, tag: PLAYER_TAG,
    channelId: SUBSCRIBER_CHANNEL, createdAt: now - 5000, state: "pending", nextAttemptAt: 0, leaseUntil: 0,
    targets: [{ id: "dm:" + SUBSCRIBER, kind: "dm", destinationId: SUBSCRIBER, content: "OLD_SUBSCRIPTION_NOTIFICATION", state: "pending", attempts: 0, nextAttemptAt: 0, leaseUntil: 0 }]
  });

  const mock = installDiscordMock();
  try {
    await configureOwner(gateway, "en");
    await gateway.flushChangeNotificationOutbox();
    assert.equal(mock.calls.length, 0, "the stale event must not be sent to the re-subscribed user");
    assert.equal((await storage.list({ prefix: "change_alert_outbox:" })).size, 0);
  } finally {
    mock.restoreFetch();
  }
});

test("a new subscriber gets an independent silent baseline on an already-tracked Player", async () => {
  const storage = new MemoryStorage();
  const gateway = await instantiateGateway(storage);
  await gateway.trackPlayer(
    GUILD, SUBSCRIBER_CHANNEL,
    { tag: PLAYER_TAG, name: "Shared Player", townHallLevel: 19, trophies: 5400 },
    "vi",
    { userId: SUBSCRIBER, displayName: "Existing Subscriber" }
  );
  const key = "tracked_player:" + GUILD + ":" + PLAYER_TAG;
  const existing = await storage.get(key);
  existing.notificationBaselinePending = false;
  existing.subscribers = existing.subscribers.map((subscriber) => ({
    ...subscriber,
    notificationBaselinePending: false
  }));
  await storage.put(key, existing);

  const secondSubscriber = "345678901234567891";
  await gateway.trackPlayer(
    GUILD, SUBSCRIBER_CHANNEL,
    { tag: PLAYER_TAG, name: "Shared Player", townHallLevel: 19, trophies: 5400 },
    "en",
    { userId: secondSubscriber, displayName: "New Subscriber" }
  );
  const updated = await storage.get(key);
  assert.equal(updated.notificationBaselinePending, false, "the entity baseline must remain active for existing subscribers");
  assert.equal(updated.subscribers.find((item) => item.userId === SUBSCRIBER).notificationBaselinePending, false);
  assert.equal(updated.subscribers.find((item) => item.userId === secondSubscriber).notificationBaselinePending, true);
});


test("an old queued notification is cancelled when the tracked entity no longer exists", async () => {
  const now = Date.now();
  const storage = new MemoryStorage({
    tracking_notifications_live_since: now - 20000
  });
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    assert.equal(await gateway.getTrackingNotificationEpoch(), now - 20000);
    const eventId = "abcdef0123456789abcdef01";
    const outboxKey = "change_alert_outbox:" + String(now - 10000).padStart(13, "0") + ":" + eventId;
    await storage.put(outboxKey, {
      version: 3,
      eventId,
      kind: "player",
      guildId: GUILD,
      tag: PLAYER_TAG,
      channelId: SUBSCRIBER_CHANNEL,
      content: "OLD_TRACKING_EVENT",
      ownerContent: "OLD_TRACKING_EVENT",
      createdAt: now - 10000,
      state: "pending",
      nextAttemptAt: 0,
      leaseUntil: 0,
      targets: [{
        id: "owner-channel",
        kind: "owner_channel",
        destinationId: OWNER_CHANNEL,
        content: "OLD_TRACKING_EVENT",
        state: "pending",
        attempts: 0,
        nextAttemptAt: 0,
        leaseUntil: 0
      }]
    });
    await gateway.flushChangeNotificationOutbox();
    assert.equal(mock.calls.length, 0, "an outbox item must not be replayed after its tracking record was removed");
    assert.equal((await storage.list({ prefix: "change_alert_outbox:" })).size, 0);
  } finally {
    mock.restoreFetch();
  }
});

test("legacy empty Player and Clan snapshots are upgraded through a silent baseline", async () => {
  const storage = new MemoryStorage({
    ["tracked_player:" + GUILD + ":" + PLAYER_TAG]: {
      tag: PLAYER_TAG,
      name: "Legacy Player",
      addedAt: Date.now() - 60000,
      lastPollAt: Date.now() - 5000,
      snapshot: {},
      subscribers: [{
        userId: SUBSCRIBER,
        displayName: "Legacy Subscriber",
        channelId: SUBSCRIBER_CHANNEL,
        locale: "vi",
        addedAt: Date.now() - 60000
      }]
    },
    tracked_clans: {
      [GUILD]: {
        "#8VV": {
          tag: "#8VV",
          name: "Legacy Clan",
          addedAt: Date.now() - 60000,
          lastPollAt: Date.now() - 5000,
          snapshot: {},
          subscribers: [{
            userId: SUBSCRIBER,
            displayName: "Legacy Subscriber",
            channelId: SUBSCRIBER_CHANNEL,
            locale: "vi",
            addedAt: Date.now() - 60000
          }]
        }
      }
    }
  });
  const gateway = await instantiateGateway(storage);
  await gateway.trackPlayer(
    GUILD, SUBSCRIBER_CHANNEL,
    { tag: PLAYER_TAG, name: "Legacy Player", townHallLevel: 19, trophies: 5400 },
    "vi", { userId: SUBSCRIBER, displayName: "Legacy Subscriber" }
  );
  const player = await storage.get("tracked_player:" + GUILD + ":" + PLAYER_TAG);
  assert.equal(player.notificationBaselinePending, true);

  await gateway.trackClan(
    GUILD, SUBSCRIBER_CHANNEL,
    { tag: "#8VV", name: "Legacy Clan", clanLevel: 10, members: 10 },
    "vi", { userId: SUBSCRIBER, displayName: "Legacy Subscriber" }
  );
  const clans = await storage.get("tracked_clans");
  assert.equal(clans[GUILD]["#8VV"].notificationBaselinePending, true);
});


test("the live-notification epoch persists across Durable Object restarts", async () => {
  const storage = new MemoryStorage();
  const first = await instantiateGateway(storage);
  const firstEpoch = await first.getTrackingNotificationEpoch();
  assert.ok(Number.isSafeInteger(firstEpoch) && firstEpoch > 0);
  assert.equal(await storage.get("tracking_notifications_live_since"), firstEpoch);

  const restarted = await instantiateGateway(storage);
  const secondEpoch = await restarted.getTrackingNotificationEpoch();
  assert.equal(secondEpoch, firstEpoch, "restarts must not move the live boundary forward and discard new alerts");
});


test("pre-epoch outbox notifications are cancelled while history remains available", async () => {
  const now = Date.now();
  const epoch = now - 10000;
  const eventId = "fedcba9876543210fedcba98";
  const historyKey = "tracked_player_history:" + GUILD + ":" + PLAYER_TAG;
  const storage = new MemoryStorage({
    tracking_notifications_live_since: epoch,
    ["tracked_player:" + GUILD + ":" + PLAYER_TAG]: {
      tag: PLAYER_TAG,
      name: "Existing Player",
      addedAt: epoch - 60000,
      lastPollAt: epoch - 1000,
      snapshot: { trophies: 5400 },
      subscribers: [{
        userId: SUBSCRIBER,
        displayName: "Subscriber",
        channelId: SUBSCRIBER_CHANNEL,
        locale: "vi",
        addedAt: epoch - 60000,
        notificationBaselinePending: false
      }]
    },
    [historyKey]: [{
      eventId,
      detectedAt: epoch - 1000,
      deliveryStatus: "pending",
      changes: [{ key: "trophies", before: 5300, after: 5400 }]
    }]
  });
  const mock = installDiscordMock();
  try {
    const gateway = await instantiateGateway(storage);
    await configureOwner(gateway, "en");
    const outboxKey = "change_alert_outbox:" + String(epoch - 1000).padStart(13, "0") + ":" + eventId;
    await storage.put(outboxKey, {
      version: 3,
      eventId,
      kind: "player",
      guildId: GUILD,
      tag: PLAYER_TAG,
      channelId: SUBSCRIBER_CHANNEL,
      historyKey,
      createdAt: epoch - 1000,
      content: "PRE_EPOCH_CHANGE",
      ownerContent: "PRE_EPOCH_CHANGE",
      state: "pending",
      nextAttemptAt: 0,
      leaseUntil: 0,
      targets: [{
        id: "owner-channel",
        kind: "owner_channel",
        destinationId: OWNER_CHANNEL,
        content: "PRE_EPOCH_CHANGE",
        state: "pending",
        attempts: 0,
        nextAttemptAt: 0,
        leaseUntil: 0
      }]
    });

    await gateway.flushChangeNotificationOutbox();
    assert.equal(mock.calls.length, 0, "pre-epoch updates must not be replayed");
    assert.equal((await storage.list({ prefix: "change_alert_outbox:" })).size, 0);
    const history = await storage.get(historyKey);
    assert.equal(history[0].deliveryStatus, "cancelled", "history remains stored for lookup");
    assert.equal(history[0].eventId, eventId);
  } finally {
    mock.restoreFetch();
  }
});

}
