import test from "node:test";
import assert from "node:assert/strict";
import {
  TRACKING_CHANGE_CATEGORIES,
  classifyTrackingChange,
  trackingChangeCategory,
  filterTrackingChangesForSubscriber
} from "../src/notifications/tracking_filters.js";

test("notification category catalogue defines ten independent groups", () => {
  assert.deepEqual(Object.keys(TRACKING_CHANGE_CATEGORIES).sort(), [
    "achievements", "army", "capital", "clan", "heroes",
    "magic", "resources", "trophies", "village", "war"
  ]);
});

test("label fallback maps Vietnamese and English change labels", () => {
  assert.equal(classifyTrackingChange("War stars increased", false), "war");
  assert.equal(classifyTrackingChange("Đóng góp Thủ đô Hội", false), "capital");
  assert.equal(classifyTrackingChange("Anh hùng", false), "heroes");
  assert.equal(classifyTrackingChange("Thần chú", false), "magic");
  assert.equal(classifyTrackingChange("Quân đã cho", false), "resources");
  assert.equal(classifyTrackingChange("Troop level", false), "army");
  assert.equal(classifyTrackingChange("Cúp Làng chính", false), "trophies");
  assert.equal(classifyTrackingChange("Nhà chính", false), "village");
  assert.equal(classifyTrackingChange("Thành viên gia nhập Hội", false), "clan");
  assert.equal(classifyTrackingChange("Thành tựu", false), "achievements");
  assert.equal(classifyTrackingChange("Unknown field", true), "clan");
  assert.equal(classifyTrackingChange("Unknown field", false), "village");
});

test("Player changes are classified by stable field keys", () => {
  const cases = [
    ["warStars", "war"],
    ["heroes.King", "heroes"],
    ["spells.Lightning", "magic"],
    ["troops.Barbarian", "army"],
    ["donations", "resources"],
    ["league", "trophies"],
    ["achievements.0", "achievements"],
    ["clanName", "clan"],
    ["townHallLevel", "village"],
    ["clanCapitalContributions", "capital"]
  ];

  for (const [key, expected] of cases) {
    assert.equal(trackingChangeCategory({ key }, false), expected, key);
  }
});

test("Clan changes are classified by stable field keys", () => {
  const cases = [
    ["currentWar.state", "war"],
    ["capitalPoints", "capital"],
    ["clan.member.#ABC.trophies", "trophies"],
    ["clan.member.#ABC.donations", "resources"],
    ["clanLevel", "clan"]
  ];

  for (const [key, expected] of cases) {
    assert.equal(trackingChangeCategory({ key }, true), expected, key);
  }
});

test("DM filters suppress only disabled categories for one subscriber", () => {
  const changes = [
    { key: "warStars", labelVi: "Sao chiến tranh" },
    { key: "heroes.King", labelVi: "Anh hùng" },
    { key: "clanName", labelVi: "Tên Hội" }
  ];

  const filtered = filterTrackingChangesForSubscriber(
    changes,
    { preferences: { war: false, heroes: false } },
    false
  );

  assert.deepEqual(filtered.map((item) => item.key), ["clanName"]);
  assert.equal(filterTrackingChangesForSubscriber(changes, {}, false).length, 3);
  assert.equal(changes.length, 3, "filtering must not mutate the input array");
});

test("Clan filter interprets War and Capital preferences separately", () => {
  const changes = [
    { key: "currentWar.state" },
    { key: "capitalPoints" },
    { key: "clanLevel" }
  ];

  const filtered = filterTrackingChangesForSubscriber(
    changes,
    { preferences: { war: false, capital: true, clan: false } },
    true
  );

  assert.deepEqual(filtered.map((item) => item.key), ["capitalPoints"]);
});
