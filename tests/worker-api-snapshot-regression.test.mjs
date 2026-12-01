import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { describe, it } from "node:test";

const source = fs.readFileSync("worker/index.js", "utf8");

function extractFunction(name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Missing Worker function: ${name}`);
  const openParen = source.indexOf("(", start + marker.length - 1);
  let parenDepth = 0;
  let parenQuote = "";
  let parenEscaped = false;
  let closeParen = -1;

  for (let i = openParen; i < source.length; i++) {
    const ch = source[i];
    if (parenQuote) {
      if (parenEscaped) { parenEscaped = false; continue; }
      if (ch === "\\") { parenEscaped = true; continue; }
      if (ch === parenQuote) parenQuote = "";
      continue;
    }
    if (ch === "'" || ch === '"') { parenQuote = ch; continue; }
    if (ch === "(") parenDepth++;
    if (ch === ")" && --parenDepth === 0) { closeParen = i; break; }
  }
  assert.notEqual(closeParen, -1, `Unclosed parameters: ${name}`);
  const bodyStart = source.indexOf("{", closeParen + 1);
  assert.notEqual(bodyStart, -1, `Missing body: ${name}`);

  let depth = 0, quote = "", escaped = false, lineComment = false, blockComment = false;
  for (let i = bodyStart; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (lineComment) { if (ch === "\n") lineComment = false; continue; }
    if (blockComment) { if (ch === "*" && next === "/") { blockComment = false; i++; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === "\\") { escaped = true; continue; }
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === "/" && next === "/") { lineComment = true; i++; continue; }
    if (ch === "/" && next === "*") { blockComment = true; i++; continue; }
    if (ch === "'" || ch === '"' || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    if (ch === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`Unterminated Worker function: ${name}`);
}

function loadFunction(name, dependencies = {}) {
  const context = {
    ...dependencies,
    Map, Set, Object, Array, String, Number, Math, JSON, Date,
    TypeError, RangeError
  };
  vm.createContext(context);
  vm.runInContext(extractFunction(name) + `\nglobalThis.__fn = ${name};`, context, { timeout: 1000 });
  return context.__fn;
}

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
const numberOrNull = (value) => value === undefined || value === null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
const booleanOrNull = (value) => typeof value === "boolean" ? value : null;
const textOrNull = (value, maximum = 100) => typeof value === "string" && value.trim() ? value.replace(/\\s+/g, " ").trim().slice(0, maximum) : null;
const itemKey = (item) => String(item?.id || item?.key || item?.name || "").toLowerCase() + "|" + String(item?.village || "home");

describe("Worker API snapshot regression", () => {
  it("treats a present empty Player collection as authoritative removal", () => {
    const merge = loadFunction("mergeTrackedPlayerSnapshot", {
      isRecord12: isRecord,
      numberOrNull6: numberOrNull,
      booleanOrNull,
      textOrNull,
      itemKey,
      SCALAR_FIELDS: [],
      COLLECTIONS: [{ key: "troops" }]
    });

    const previous = {
      troops: [
        { id: 1, name: "Barbarian", village: "home", level: 8 },
        { id: 2, name: "Archer", village: "home", level: 7 }
      ]
    };
    const removed = merge(previous, { troops: [] });
    assert.deepEqual(Array.from(removed.troops), []);

    const partial = merge(previous, {});
    assert.equal(partial.troops.length, 2, "An omitted collection must preserve the last known complete collection.");

    const changed = merge(previous, {
      troops: [{ id: 1, name: "Barbarian", village: "home", level: 9 }]
    });
    assert.equal(changed.troops.length, 1, "A fresh collection must not silently retain items missing from the response.");
    assert.equal(changed.troops[0].level, 9);
  });

  it("retains Battle Log entries without timestamps and keeps available loot", () => {
    const normalize = loadFunction("normalizeTrackedPlayerBattleLog", {
      textOrNull,
      numberOrNull6: numberOrNull,
      booleanOrNull
    });
    const payload = {
      items: [{
        battleType: "ranked",
        attack: true,
        opponentPlayerTag: "#2P0",
        opponentName: "Opponent",
        stars: 3,
        destructionPercentage: 100,
        duration: 180,
        lootedResources: [{ name: "Gold", amount: 1000 }],
        availableLoot: [{ name: "Elixir", amount: 2500 }]
      }]
    };
    const result = normalize(payload);
    assert.equal(result.length, 1, "A missing timestamp must not drop an otherwise useful battle.");
    assert.equal(result[0].battleTimestamp, null);
    assert.equal(result[0].availableLoot[0].amount, 2500);
    assert.match(result[0].key, /untimed/);
  });

  it("preserves the legacy identity for timestamped Battle Log records", () => {
    const normalize = loadFunction("normalizeTrackedPlayerBattleLog", {
      textOrNull,
      numberOrNull6: numberOrNull,
      booleanOrNull
    });
    const result = normalize([{
      battleTimestamp: "2026-12-01T00:00:00.000Z",
      attack: false,
      opponentPlayerTag: "#2P0",
      battleType: "ranked",
      stars: 1
    }]);
    assert.equal(result.length, 1);
    assert.equal(result[0].key, "2026-12-01T00:00:00.000Z|D|#2P0|ranked");
  });

  it("does not impose the old fixed change-count cap", () => {
    const addChange = loadFunction("addChange");
    const changes = [];
    for (let index = 0; index < 250; index++) addChange(changes, { key: String(index) });
    assert.equal(changes.length, 250);
  });

  it("treats an omitted Clan field as an authoritative leave and detects a transfer", () => {
    const clanFields = [
      { key: "clanName", type: "text", vi: "Hội", en: "Clan" },
      { key: "clanTag", type: "text", vi: "Mã Hội", en: "Clan tag" },
      { key: "clanRole", type: "text", vi: "Vai trò", en: "Clan role" }
    ];
    const build = loadFunction("buildTrackedPlayerSnapshot", {
      isRecord12: isRecord,
      numberOrNull6: numberOrNull,
      booleanOrNull,
      textOrNull,
      localizedName3: (value) => typeof value === "string" ? textOrNull(value) : null,
      SCALAR_FIELDS: clanFields,
      COLLECTIONS: [],
      __name: (fn) => fn
    });
    const merge = loadFunction("mergeTrackedPlayerSnapshot", {
      isRecord12: isRecord,
      numberOrNull6: numberOrNull,
      booleanOrNull,
      textOrNull,
      itemKey,
      SCALAR_FIELDS: clanFields,
      COLLECTIONS: []
    });
    const diff = loadFunction("diffTrackedPlayerSnapshots", {
      mergeTrackedPlayerSnapshot: merge,
      SCALAR_FIELDS: clanFields,
      COLLECTIONS: [],
      addChange: (changes, change) => changes.push(change),
      itemKey,
      isRecord12: isRecord
    });

    const clanA = build({
      tag: "#2PP",
      clan: { tag: "#8VV", name: "Clan A", role: "member" }
    });
    const noClan = build({ tag: "#2PP" });
    assert.equal(noClan.clanName, "Không thuộc Hội");
    assert.equal(noClan.clanTag, "—");
    const leaveChanges = diff(clanA, noClan);
    assert.deepEqual(
      Array.from(leaveChanges, (change) => [change.key, change.before, change.after]),
      [
        ["clanName", "Clan A", "Không thuộc Hội"],
        ["clanTag", "#8VV", "—"],
        ["clanRole", "member", "—"]
      ]
    );

    const clanB = build({
      tag: "#2PP",
      clan: { tag: "#2VV", name: "Clan B", role: "leader" }
    });
    const transferChanges = diff(clanA, clanB);
    assert.deepEqual(
      Array.from(transferChanges, (change) => [change.key, change.before, change.after]),
      [
        ["clanName", "Clan A", "Clan B"],
        ["clanTag", "#8VV", "#2VV"],
        ["clanRole", "member", "leader"]
      ]
    );
  });

});
