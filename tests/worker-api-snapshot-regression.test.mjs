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


  it("normalizes all 35 documented API operations into stable metric endpoint names", () => {
    const normalize = loadFunction("normalizeCocMetricEndpoint");
    const routes = [
      ["/players/%23ABC", "/players/{playerTag}"],
      ["/players/%23ABC/battlelog?limit=10", "/players/{playerTag}/battlelog"],
      ["/players/%23ABC/verifytoken", "/players/{playerTag}/verifytoken"],
      ["/players/%23ABC/leaguehistory", "/players/{playerTag}/leaguehistory"],
      ["/clans?name=LIO&limit=10", "/clans"],
      ["/clans/%238VV", "/clans/{clanTag}"],
      ["/clans/%238VV/members?limit=50", "/clans/{clanTag}/members"],
      ["/clans/%238VV/currentwar", "/clans/{clanTag}/currentwar"],
      ["/clans/%238VV/warlog?limit=10", "/clans/{clanTag}/warlog"],
      ["/clans/%238VV/currentwar/leaguegroup", "/clans/{clanTag}/currentwar/leaguegroup"],
      ["/clans/%238VV/capitalraidseasons?limit=10", "/clans/{clanTag}/capitalraidseasons"],
      ["/clanwarleagues/wars/%232PP", "/clanwarleagues/wars/{warTag}"],
      ["/leagues?limit=50", "/leagues"],
      ["/leagues/29000022", "/leagues/{leagueId}"],
      ["/leagues/29000022/seasons", "/leagues/{leagueId}/seasons"],
      ["/leagues/29000022/seasons/2026-11", "/leagues/{leagueId}/seasons/{seasonId}"],
      ["/leaguetiers?limit=50", "/leaguetiers"],
      ["/leaguetiers/29000022", "/leaguetiers/{leagueTierId}"],
      ["/warleagues?limit=50", "/warleagues"],
      ["/warleagues/48000000", "/warleagues/{leagueId}"],
      ["/builderbaseleagues?limit=50", "/builderbaseleagues"],
      ["/builderbaseleagues/57000000", "/builderbaseleagues/{leagueId}"],
      ["/capitalleagues?limit=50", "/capitalleagues"],
      ["/capitalleagues/70000000", "/capitalleagues/{leagueId}"],
      ["/leaguegroup/%238VV/2026-11?playerTag=%232PP", "/leaguegroup/{leagueGroupTag}/{leagueSeasonId}"],
      ["/locations?limit=50", "/locations"],
      ["/locations/global", "/locations/{locationId}"],
      ["/locations/global/rankings/players?limit=20", "/locations/{locationId}/rankings/{rankingType}"],
      ["/locations/global/rankings/clans?limit=20", "/locations/{locationId}/rankings/{rankingType}"],
      ["/locations/global/rankings/players-builder-base?limit=20", "/locations/{locationId}/rankings/{rankingType}"],
      ["/locations/global/rankings/clans-builder-base?limit=20", "/locations/{locationId}/rankings/{rankingType}"],
      ["/locations/global/rankings/capitals?limit=20", "/locations/{locationId}/rankings/{rankingType}"],
      ["/goldpass/seasons/current", "/goldpass/seasons/current"],
      ["/labels/players?limit=50", "/labels/players"],
      ["/labels/clans?limit=50", "/labels/clans"]
    ];

    assert.equal(routes.length, 35);
    for (const [path, expected] of routes) {
      assert.equal(normalize(path), expected, "Unexpected metric template for " + path);
    }
    assert.equal(normalize("//evil.example/players"), "");
    assert.equal(normalize("players/%23ABC"), "");
  });


  it("builds owner API route coverage from stored metrics without treating unobserved as unsupported", () => {
    const declaration = source.match(/var COC_DOCUMENTED_API_ROUTE_TEMPLATES = Object\\.freeze\\((\\[[\\s\\S]*?\\])\\);/);
    assert.ok(declaration, "Worker must declare its documented API route matrix");
    const routes = vm.runInNewContext(declaration[1]);
    const build = loadFunction("buildCocApiRouteCoverage", {
      COC_DOCUMENTED_API_ROUTE_TEMPLATES: routes
    });
    const summary = {
      status: "ok",
      source: "durable_object_daily_aggregate",
      windowDays: 7,
      fromDay: "2026-11-25",
      toDay: "2026-12-01",
      generatedAt: 10000,
      daily: [
        {
          day: "2026-11-30",
          endpointMetrics: {
            "/players/{playerTag}": {
              requests: 3, successes: 2, clientErrors: 1, serverErrors: 0,
              rateLimited: 0, transportErrors: 0, invalidPayloads: 0,
              retries: 1, cacheHits: 0, latencyTotalMs: 60, latencyMaxMs: 30,
              lastRequestAt: 9000, statusCodes: { "200": 2, "403": 1 }
            },
            "/locations/{locationId}/rankings/{rankingType}": {
              requests: 5, successes: 5, clientErrors: 0, serverErrors: 0,
              rateLimited: 0, transportErrors: 0, invalidPayloads: 0,
              retries: 0, cacheHits: 0, latencyTotalMs: 100, latencyMaxMs: 25,
              lastRequestAt: 8000, statusCodes: { "200": 5 }
            },
            "/unlisted/private-route": {
              requests: 100, successes: 100, lastRequestAt: 9999
            }
          },
        },
        {
          day: "2026-12-01",
          endpointMetrics: {
            "/players/{playerTag}": {
              requests: 2, successes: 2, clientErrors: 0, serverErrors: 0,
              rateLimited: 0, transportErrors: 0, invalidPayloads: 0,
              retries: 0, cacheHits: 0, latencyTotalMs: 40, latencyMaxMs: 20,
              lastRequestAt: 10000, statusCodes: { "200": 2 }
            }
          }
        }
      ]
    };

    const coverage = build(summary);
    assert.equal(coverage.totals.documentedOperations, 35);
    assert.equal(coverage.totals.manualOnlyOperations, 1);
    assert.equal(coverage.totals.automaticMetricTemplates, 30);
    assert.equal(coverage.totals.observedMetricTemplates, 2);
    assert.equal(coverage.totals.unobservedMetricTemplates, 28);
    assert.equal(coverage.totals.requests, 10);
    assert.equal(coverage.routes.length, 35);

    const player = coverage.routes.find((route) => route.route === "/players/{playerTag}");
    assert.equal(player.state, "observed");
    assert.equal(player.requests, 5);
    assert.equal(player.successes, 4);
    assert.equal(player.failures, 1);
    assert.equal(player.retries, 1);
    assert.equal(player.averageLatencyMs, 20);
    assert.deepEqual(JSON.parse(JSON.stringify(player.statusCodes)), { "200": 4, "403": 1 });

    const verification = coverage.routes.find((route) => route.route === "/players/{playerTag}/verifytoken");
    assert.equal(verification.method, "POST");
    assert.equal(verification.state, "manual_only");

    const rankings = coverage.routes.filter((route) => route.route.includes("/rankings/"));
    assert.equal(rankings.length, 5);
    assert.ok(rankings.every((route) => route.metricSharedByOperations === 5 && route.requests === 5));
    const notObserved = coverage.routes.find((route) => route.route === "/clans");
    assert.equal(notObserved.state, "not_observed");
    assert.match(coverage.notes[0], /does not mean the API route is unsupported/);
  });

});
