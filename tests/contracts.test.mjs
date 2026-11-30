import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workerUrl = new URL("../worker/index.js", import.meta.url);
const source = await readFile(workerUrl, "utf8");

function capture(pattern, label) {
  const match = source.match(pattern);
  assert.ok(match, label);
  return match[1];
}

test("worker bundle exists and is not empty", () => {
  assert.ok(source.length > 100_000, "worker/index.js must contain the deployed bundle");
});

test("Discord command registry exposes only /coc", () => {
  const body = capture(/var COMMANDS\s*=\s*\[([\s\S]*?)\n\];/, "COMMANDS array not found");
  const names = [...body.matchAll(/\bname:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(names, ["coc"]);
});

test("Durable Object class and binding contract remain present", () => {
  assert.match(source, /class\s+DiscordGateway\s+extends\s+DurableObject/);
  assert.match(source, /env\.BOT_GATEWAY\.getByName\("primary"\)/);
});

test("DM preference contract contains exactly the ten supported categories", () => {
  const body = capture(/var TRACKING_PREFERENCE_KEYS\s*=\s*\[([^\]]+)\]/, "DM preference keys not found");
  const keys = [...body.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(keys, [
    "war", "capital", "heroes", "magic", "army",
    "resources", "trophies", "village", "achievements", "clan"
  ]);
  assert.match(source, /typeof source\[key\]\s*===\s*"boolean"\s*\?\s*source\[key\]\s*:\s*true/);
});

test("tracking storage keys retain guild and tag identity", () => {
  assert.match(source, /"tracked_player:"\s*\+\s*guild\s*\+\s*":"\s*\+\s*tag/);
  assert.match(source, /"tracked_player_tags:"\s*\+\s*guild/);
  assert.match(source, /"tracked_clans"/);
});

test("Player and Clan limits and bounded history remain present", () => {
  assert.match(source, /tags\.length\s*>=\s*100/);
  assert.match(source, /MAX_TRACKED_CLANS_PER_GUILD\s*=\s*50/);
  assert.match(source, /MAX_TRACKED_PLAYER_HISTORY_ITEMS\s*=\s*50/);
  assert.match(source, /MAX_TRACKED_CLAN_HISTORY_ITEMS\s*=\s*50/);
  assert.match(source, /TRACKED_PLAYER_HISTORY_RETENTION_MS\s*=\s*90\s*\*\s*24\s*\*\s*60\s*\*\s*60\s*\*\s*1e3/);
  assert.match(source, /TRACKED_CLAN_HISTORY_RETENTION_MS\s*=\s*90\s*\*\s*24\s*\*\s*60\s*\*\s*60\s*\*\s*1e3/);
});

test("unfollow removes only the requesting subscriber", () => {
  assert.match(source, /const result\s*=\s*removeTrackingSubscriber\(record,\s*userId\)/);
  assert.match(source, /const removal\s*=\s*removeTrackingSubscriber\(record,\s*userId\)/);
  assert.match(source, /if\s*\(result\.subscribers\.length\)\s*\{/);
  assert.match(source, /if\s*\(removal\.subscribers\.length\)\s*\{/);
});

test("notification outbox and owner destination remain separate from subscriber preferences", () => {
  assert.match(source, /change_alert_outbox:/);
  assert.match(source, /async getOwnerNotificationChannel\(\)/);
  assert.match(source, /async setOwnerNotificationChannel\(channelId\)/);
  assert.match(source, /buildTrackingDeliveryTargets\(\{[\s\S]{0,700}ownerChannelId/);
  assert.match(source, /filterTrackingChangesForSubscriber/);
});

test("tracking poll batch ceilings remain bounded", () => {
  assert.match(source, /Math\.min\(12,\s*entries\.length/);
  assert.match(source, /Math\.min\(6,\s*entries\.length/);
});

test("Components V2 deferred-update regression guard remains in the bundle", () => {
  assert.match(source, /sourceMessageUsesComponentsV2/);
  assert.match(source, /mustUseComponentsV2/);
  assert.match(source, /MESSAGE_CANNOT_USE_LEGACY_FIELDS_WITH_COMPONENTS_V2/);
});
