import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  TRACKING_PREFERENCE_KEYS,
  normalizeTrackingPreferences,
  normalizeTrackingSubscribers,
  upsertTrackingSubscriber,
  removeTrackingSubscriber
} from "../src/tracking/subscribers.js";

const workerUrl = new URL("../worker/index.js", import.meta.url);
const workerSource = await readFile(workerUrl, "utf8");

function capture(pattern, label) {
  const match = workerSource.match(pattern);
  assert.ok(match, label);
  return match[1];
}

test("Worker entrypoint remains non-empty and imports the extracted subscriber module", () => {
  assert.ok(workerSource.length > 100_000);
  assert.match(workerSource, /from ["']\.\.\/src\/tracking\/subscribers\.js["']/);
  assert.doesNotMatch(workerSource, /function normalizeTrackingSubscribers\s*\(/);
});

test("Discord command registry exposes only /coc", () => {
  const body = capture(/var COMMANDS\s*=\s*\[([\s\S]*?)\n\];/, "COMMANDS array not found");
  const names = [...body.matchAll(/\bname:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(names, ["coc"]);
});

test("Durable Object class and binding contract remain present", () => {
  assert.match(workerSource, /var\s+DiscordGateway\s*=\s*class\s+extends\s+DurableObject/);
  assert.match(workerSource, /env\.BOT_GATEWAY\.getByName\("primary"\)/);
});

test("DM preference module defines the ten supported categories", () => {
  assert.deepEqual(TRACKING_PREFERENCE_KEYS, [
    "war", "capital", "heroes", "magic", "army",
    "resources", "trophies", "village", "achievements", "clan"
  ]);
});

test("DM preferences default to enabled, preserve explicit booleans, and ignore unknown keys", () => {
  const preferences = normalizeTrackingPreferences({
    war: false,
    heroes: true,
    not_a_category: false
  });

  assert.equal(preferences.war, false);
  assert.equal(preferences.heroes, true);
  assert.equal(preferences.clan, true);
  assert.equal(Object.keys(preferences).length, 10);
  assert.equal(Object.hasOwn(preferences, "not_a_category"), false);
});

test("subscriber normalization validates IDs, sanitizes text, and removes duplicates", () => {
  const subscribers = normalizeTrackingSubscribers({
    subscribers: [
      {
        userId: "123456789012345678",
        channelId: "223456789012345678",
        username: "  user\none  ",
        displayName: "User\u0000 One",
        locale: "en-US",
        addedAt: 1000,
        preferences: { war: false }
      },
      {
        userId: "123456789012345678",
        channelId: "323456789012345678",
        username: "duplicate"
      },
      {
        userId: "bad-id",
        channelId: "not-a-channel"
      },
      null
    ]
  });

  assert.equal(subscribers.length, 1);
  assert.equal(subscribers[0].userId, "123456789012345678");
  assert.equal(subscribers[0].channelId, "223456789012345678");
  assert.equal(subscribers[0].username, "user one");
  assert.equal(subscribers[0].displayName, "User One");
  assert.equal(subscribers[0].locale, "en");
  assert.equal(subscribers[0].preferences.war, false);
  assert.equal(subscribers[0].addedAt, 1000);
});

test("legacy channel-only records remain readable", () => {
  const subscribers = normalizeTrackingSubscribers({
    channelId: "223456789012345678",
    locale: "en",
    addedAt: 5000
  });

  assert.equal(subscribers.length, 1);
  assert.equal(subscribers[0].userId, "");
  assert.equal(subscribers[0].channelId, "223456789012345678");
  assert.equal(subscribers[0].locale, "en");
  assert.equal(subscribers[0].addedAt, 5000);
});

test("upserting the same user updates the channel but preserves preferences and original date", () => {
  const existing = {
    subscribers: [{
      userId: "123456789012345678",
      channelId: "223456789012345678",
      locale: "vi",
      addedAt: 1000,
      preferences: { war: false, clan: false }
    }]
  };

  const result = upsertTrackingSubscriber(existing, {
    userId: "123456789012345678",
    channelId: "323456789012345678",
    username: "Test User",
    locale: "en"
  }, 9000);

  assert.equal(result.added, false);
  assert.equal(result.subscribers.length, 1);
  assert.equal(result.subscriber.channelId, "323456789012345678");
  assert.equal(result.subscriber.locale, "en");
  assert.equal(result.subscriber.addedAt, 1000);
  assert.equal(result.subscriber.preferences.war, false);
  assert.equal(result.subscriber.preferences.clan, false);
});

test("different subscribers keep independent DM preferences", () => {
  const first = upsertTrackingSubscriber(null, {
    userId: "123456789012345678",
    channelId: "223456789012345678"
  }, 1000);
  const second = upsertTrackingSubscriber(
    { subscribers: first.subscribers },
    {
      userId: "323456789012345678",
      channelId: "423456789012345678"
    },
    2000
  );

  const firstEdited = {
    ...second.subscribers[0],
    preferences: { ...second.subscribers[0].preferences, war: false }
  };
  const record = { subscribers: [firstEdited, second.subscribers[1]] };

  assert.equal(record.subscribers[0].preferences.war, false);
  assert.equal(record.subscribers[1].preferences.war, true);
});

test("unfollowing removes only the requested subscriber", () => {
  const record = {
    subscribers: [
      { userId: "123456789012345678", channelId: "223456789012345678" },
      { userId: "323456789012345678", channelId: "423456789012345678" }
    ]
  };

  const result = removeTrackingSubscriber(record, "123456789012345678");

  assert.equal(result.removed, true);
  assert.equal(result.subscribers.length, 1);
  assert.equal(result.subscribers[0].userId, "323456789012345678");
});

test("empty subscriber ID fails closed and preserves every subscriber", () => {
  const source = {
    subscribers: [{ userId: "123456789012345678", channelId: "223456789012345678" }]
  };
  const result = removeTrackingSubscriber(source);

  assert.equal(result.removed, false);
  assert.deepEqual(
    result.subscribers.map(item => ({ userId: item.userId, channelId: item.channelId })),
    source.subscribers.map(item => ({ userId: item.userId, channelId: item.channelId }))
  );
});

test("tracking storage keys remain guild-scoped and unchanged", () => {
  assert.match(workerSource, /"tracked_player:"\s*\+\s*guild\s*\+\s*":"\s*\+\s*tag/);
  assert.match(workerSource, /"tracked_player_tags:"\s*\+\s*guild/);
  assert.match(workerSource, /"tracked_clans"/);
});

test("Player and Clan limits and bounded history remain present", () => {
  assert.match(workerSource, /tags\.length\s*>=\s*100/);
  assert.match(workerSource, /MAX_TRACKED_CLANS_PER_GUILD\s*=\s*50/);
  assert.match(workerSource, /MAX_TRACKED_PLAYER_HISTORY_ITEMS\s*=\s*50/);
  assert.match(workerSource, /MAX_TRACKED_CLAN_HISTORY_ITEMS\s*=\s*50/);
  assert.match(workerSource, /TRACKED_PLAYER_HISTORY_RETENTION_MS\s*=\s*90\s*\*\s*24\s*\*\s*60\s*\*\s*60\s*\*\s*1e3/);
  assert.match(workerSource, /TRACKED_CLAN_HISTORY_RETENTION_MS\s*=\s*90\s*\*\s*24\s*\*\s*60\s*\*\s*60\s*\*\s*1e3/);
});

test("tracking outbox and owner-channel notification route remain present", () => {
  assert.match(workerSource, /change_alert_outbox:/);
  assert.match(workerSource, /async getOwnerNotificationChannel\(\)/);
  assert.match(workerSource, /async setOwnerNotificationChannel\(channelId\)/);
  assert.match(workerSource, /buildTrackingDeliveryTargets\(\{[\s\S]{0,700}ownerChannelId/);
  assert.match(workerSource, /filterTrackingChangesForSubscriber/);
});


test("Player tracking UI states the implemented per-guild limit", () => {
  assert.match(workerSource, /Up to 100 players per server/);
  assert.match(workerSource, /tags\.length\s*>=\s*100/);
});

test("tracking poll batch ceilings remain bounded", () => {
  assert.match(workerSource, /Math\.min\(12,\s*entries\.length/);
  assert.match(workerSource, /Math\.min\(6,\s*entries\.length/);
});

test("Components V2 deferred-update regression guards remain in the bundle", () => {
  assert.match(workerSource, /sourceMessageUsesComponentsV2/);
  assert.match(workerSource, /mustUseComponentsV2/);
});

test("Wrangler production config preserves the current Worker and Durable Object contract", async () => {
  const configUrl = new URL("../wrangler.jsonc", import.meta.url);
  const config = JSON.parse(await readFile(configUrl, "utf8"));

  assert.equal(config.name, "bot-coc-lio");
  assert.equal(config.main, "./worker/index.js");
  assert.equal(config.account_id, "fda6e40282fa15f49f9aa321ffbb2f57");
  assert.equal(config.compatibility_date, "2026-11-24");
  assert.equal(config.workers_dev, true);
  assert.equal(config.preview_urls, true);
  assert.equal(config.keep_vars, true);
  assert.equal("usage_model" in config, false, "usage_model is runtime metadata, not a top-level Wrangler config field");

  assert.deepEqual(config.durable_objects.bindings, [
    { name: "BOT_GATEWAY", class_name: "DiscordGateway" }
  ]);
  assert.deepEqual(config.migrations, [
    { tag: "v1", new_sqlite_classes: ["DiscordGateway"] }
  ]);
  assert.deepEqual(config.triggers.crons, ["*/1 * * * *"]);

  assert.equal(config.observability.enabled, true);
  assert.equal(config.observability.head_sampling_rate, 0.25);
  assert.equal(config.observability.redact_query_string, true);
  assert.equal(config.observability.logs.enabled, true);
  assert.equal(config.observability.logs.head_sampling_rate, 0.25);
  assert.equal(config.observability.logs.persist, true);
  assert.equal(config.observability.logs.invocation_logs, true);
  assert.equal(config.observability.traces.enabled, true);
  assert.equal(config.observability.traces.persist, true);
  assert.equal(config.observability.traces.head_sampling_rate, 0.05);

  assert.equal("vars" in config, false, "dashboard vars must be preserved, not copied into Git");
  assert.equal("secrets" in config, false, "secret values/names must not be declared in source config");
  assert.equal("exports" in config, false, "retain the existing v1 migration flow in this first Wrangler config");
});

test("Worker imports delivery target builder with the original icon sanitizer", () => {
  assert.match(workerSource, /from ["']\.\.\/src\/notifications\/delivery_targets\.js["']/);
  assert.match(workerSource, /sanitizeIconUrl:\s*safeTrackingIconUrl/);
  assert.doesNotMatch(workerSource, /function buildTrackingDeliveryTargets\s*\(/);
  assert.doesNotMatch(workerSource, /function normalizePeople\s*\(/);
});

test("Worker does not retain helper references removed from subscriber module", () => {
  for (const name of ["USER_ID_PATTERN", "CHANNEL_ID_PATTERN", "safeText6", "localeValue"]) {
    assert.doesNotMatch(workerSource, new RegExp("\\b" + name + "\\b"));
  }
});

test("Worker imports delivery policy helpers and no longer keeps duplicate implementations", () => {
  assert.match(workerSource, /from ["']\.\.\/src\/notifications\/delivery_policy\.js["']/);
  assert.match(workerSource, /getDeliveryFailurePolicy\(error,\s*attempts,\s*Date\.now\(\)\)/);
  assert.match(workerSource, /summarizeDeliveryTargets\(targets\)/);
  assert.match(workerSource, /buildTrackingDeliveryNonce\(item\.eventId,\s*target\.id\)/);
  assert.doesNotMatch(workerSource, /async function buildTrackingDeliveryNonce\s*\(/);
});

test("Worker delegates event identity hashing to the shared delivery policy module", () => {
  assert.match(workerSource, /buildChangeNotificationEventId,/);
  assert.match(workerSource, /return buildChangeNotificationEventId\(input\)/);
  assert.doesNotMatch(workerSource, /async changeNotificationEventId\(input\)\s*\{\s*const payload\s*=/);
});

test("Worker verifies Discord Ed25519 signatures through the dedicated module", () => {
  assert.match(workerSource, /from ["']\.\.\/src\/security\/discord_interaction\.js["']/);
  assert.match(workerSource, /verifyDiscordInteractionRequest\(req,\s*body,\s*env\.DISCORD_PUBLIC_KEY\s*\|\|\s*""\)/);
  assert.doesNotMatch(workerSource, /async function verifyDiscordInteractionRequest\s*\(/);
});

test("Worker imports the Discord interaction signature verifier", () => {
  assert.match(workerSource, /from ["']\.\.\/src\/security\/discord_interaction\.js["']/);
  assert.match(workerSource, /verifyDiscordInteractionRequest/);
});

test("Worker imports the Components V2 layout module and preserves sanitizer dependencies", () => {
  assert.match(workerSource, /from ["']\.\.\/src\/ui\/components_v2\.js["']/);
  assert.match(workerSource, /buildCocV2EmbedComponents\(embed,\s*squareImageUrl\)/);
  assert.match(workerSource, /buildCocIconSection\(\{[\s\S]{0,180}squareImageUrl\)/);
  assert.doesNotMatch(workerSource, /function paginateCocComponents\s*\(/);
  assert.doesNotMatch(workerSource, /function buildCocV2MessagePayload\s*\(/);
});

test("Worker delegates owner verification to the dedicated authorizer module", () => {
  assert.match(workerSource, /from ["']\.\.\/src\/security\/bot_owner\.js["']/);
  assert.match(workerSource, /createBotOwnerAuthorizer/);
  assert.match(workerSource, /const isBotOwner = ownerAuthorization\.isOwner/);
  assert.match(workerSource, /const isCachedBotOwner = ownerAuthorization\.isCachedOwner/);
  assert.doesNotMatch(workerSource, /BOT_OWNER_IDS_CACHE/);
});

