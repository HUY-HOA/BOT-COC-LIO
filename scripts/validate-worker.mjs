import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync("worker/index.js", "utf8");

function extractFunction(name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Missing function: ${name}`);
  const functionStart = source.slice(0, start).endsWith("async ") ? start - 6 : start;
  const parameterOpen = source.indexOf("(", start + marker.length - 1);
  let parameterDepth = 0;
  let parameterClose = -1;
  let parameterQuote = null;
  let parameterEscaped = false;
  for (let i = parameterOpen; i < source.length; i++) {
    const ch = source[i];
    if (parameterQuote) {
      if (parameterEscaped) { parameterEscaped = false; continue; }
      if (ch === "\\") { parameterEscaped = true; continue; }
      if (ch === parameterQuote) parameterQuote = null;
      continue;
    }
    if (ch === "\"" || ch === "'") { parameterQuote = ch; continue; }
    if (ch === "(") parameterDepth++;
    if (ch === ")" && --parameterDepth === 0) { parameterClose = i; break; }
  }
  assert.notEqual(parameterClose, -1, "Unclosed parameter list: " + name);
  const brace = source.indexOf("{", parameterClose + 1);
  assert.notEqual(brace, -1, "Missing function body: " + name);
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = brace; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (lineComment) { if (ch === "\n") lineComment = false; continue; }
    if (blockComment) { if (ch === "*" && next === "/") { blockComment = false; i++; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === "\\") { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "/") { lineComment = true; i++; continue; }
    if (ch === "/" && next === "*") { blockComment = true; i++; continue; }
    if (ch === "\"" || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    if (ch === "}" && --depth === 0) return source.slice(functionStart, i + 1);
  }
  throw new Error(`Unterminated function: ${name}`);
}

function loadFunctions(names, extra = {}) {
  const code = names.map(extractFunction).join("\n") + "\n" +
    "globalThis.__testExports = {" + names.join(",") + "};";
  const context = { ...extra, Set, Map, Object, Array, String, Number, Math, Date, Promise };
  vm.createContext(context);
  vm.runInContext(code, context, { timeout: 1000 });
  return context.__testExports;
}

// API field inventory: unknown nested fields are found; curated fields and secret-like keys are ignored.
{
  const {
    buildUnknownApiFieldInventory, diffUnknownApiFieldInventory,
    hasFiniteApiNumber, isCompleteTrackedPlayerApiResponse, isCompleteTrackedClanApiResponse,
    mergeUnknownApiFieldInventory, diffCompleteUnknownApiFieldInventory
  } = loadFunctions([
    "buildUnknownApiFieldInventory", "diffUnknownApiFieldInventory",
    "hasFiniteApiNumber", "isCompleteTrackedPlayerApiResponse", "isCompleteTrackedClanApiResponse",
    "mergeUnknownApiFieldInventory", "diffCompleteUnknownApiFieldInventory"
  ]);
  assert.equal(hasFiniteApiNumber(null), false);
  assert.equal(hasFiniteApiNumber(""), false);
  assert.equal(isCompleteTrackedPlayerApiResponse({tag:"#ABC123",name:"LIO",townHallLevel:17,expLevel:240}), true);
  assert.equal(isCompleteTrackedPlayerApiResponse({tag:"#ABC123",name:"LIO"}), false);
  assert.equal(isCompleteTrackedClanApiResponse({tag:"#XYZ123",name:"Clan",clanLevel:20,members:45,memberList:[]}), true);
  assert.equal(isCompleteTrackedClanApiResponse({tag:"#XYZ123",name:"Clan",clanLevel:20,members:45}), false);

  const handled = new Set(["name", "league.name"]);
  const first = buildUnknownApiFieldInventory({
    name: "Player", league: { name: "Gold" },
    newMetric: 12,
    profile: {
      futureFlag: true, credential: "must-not-leak",
      apiToken: "secret-token", clientSecret: "secret-client",
      api_key: "secret-key", authorization: "secret-auth",
      privateKey: "secret-private", email: "private@example.invalid"
    },
    troops: [{ id: 1, name: "Barbarian", nextField: "new" }]
  }, handled);
  assert.ok(Object.keys(first).some((key) => key === "newMetric"));
  assert.ok(Object.keys(first).some((key) => key.includes("futureFlag")));
  assert.ok(Object.keys(first).some((key) => key.includes("nextField")));
  for (const sensitive of ["credential","apiToken","clientSecret","api_key","authorization","privateKey","email"]) {
    assert.ok(!Object.keys(first).some((key) => key.toLowerCase().includes(sensitive.toLowerCase())), `Sensitive field leaked into inventory: ${sensitive}`);
  }
  assert.ok(!Object.keys(first).some((key) => key === "name" || key === "league.name"));

  const changes = [];
  diffUnknownApiFieldInventory({}, first, changes, "player");
  assert.ok(changes.some((item) => item.key.includes("newMetric.added")));
  assert.ok(changes.every((item) => item.labelVi && item.labelEn && item.beforeVi !== undefined && item.beforeEn !== undefined));

  const next = { ...first, newMetric: { ...first.newMetric, value: "13" } };
  const diff = [];
  diffUnknownApiFieldInventory(first, next, diff, "player");
  assert.ok(diff.some((item) => item.key.includes("newMetric.changed")));

  const removed = [];
  diffUnknownApiFieldInventory(first, {}, removed, "clan");
  assert.ok(removed.some((item) => item.key.includes("newMetric.removed")));

  const fullCurrent = {apiFieldInventory:first, apiFieldInventoryComplete:true};
  const baseline = mergeUnknownApiFieldInventory({}, fullCurrent);
  const initialDiff = [];
  diffCompleteUnknownApiFieldInventory({}, fullCurrent, initialDiff, "player");
  assert.equal(initialDiff.length, 0, "The first complete inventory is a baseline, not a change event.");

  const partialCurrent = {apiFieldInventory:{}, apiFieldInventoryComplete:false};
  const preserved = mergeUnknownApiFieldInventory(baseline, partialCurrent);
  assert.equal(preserved.apiFieldInventoryComplete, false);
  assert.equal(preserved.apiFieldInventoryBaselineComplete, true);
  assert.equal(JSON.stringify(preserved.apiFieldInventory), JSON.stringify(baseline.apiFieldInventory));
  const partialDiff = [];
  diffCompleteUnknownApiFieldInventory(baseline, partialCurrent, partialDiff, "player");
  assert.equal(partialDiff.length, 0, "A partial profile response must not create field-removal events.");

  const completeWithoutNewMetric = {};
  for (const [key, value] of Object.entries(first)) {
    if (key !== "newMetric") completeWithoutNewMetric[key] = value;
  }
  const laterDiff = [];
  diffCompleteUnknownApiFieldInventory(preserved, {
    apiFieldInventory:completeWithoutNewMetric,
    apiFieldInventoryComplete:true
  }, laterDiff, "player");
  assert.ok(laterDiff.some((item) => item.key.includes("newMetric.removed")), "A removal is detected after a later complete response.");

  const bounded = buildUnknownApiFieldInventory(
    Object.fromEntries(Array.from({ length: 300 }, (_, i) => ["field" + i, i])),
    new Set(), 20
  );
  assert.ok(Object.keys(bounded).length <= 21);
}


function componentTreeCount(component) {
  return 1 + (Array.isArray(component.components) ? component.components.reduce((sum, child) => sum + componentTreeCount(child), 0) : 0);
}
function componentTextCount(component) {
  return (typeof component.content === "string" ? component.content.length : 0) +
    (Array.isArray(component.components) ? component.components.reduce((sum, child) => sum + componentTextCount(child), 0) : 0);
}
const notificationTestDependencies = {
  COC_COMPONENT_TYPES: { MEDIA_GALLERY: 12 },
  MAX_THUMBNAIL_DESCRIPTION: 100,
  TRACKING_CHANGE_CATEGORIES: {
    village: { vi: "LÀNG", en: "VILLAGE", emoji: "🏠", color: 123 }
  },
  safeTrackingIconUrl: (url) => String(url || ""),
  buildCocContainer: (components) => ({ type: 17, components }),
  buildCocTextDisplay: (content) => ({ type: 10, content: String(content) }),
  classifyTrackingChange: () => "village",
  boundedInteger: (value, fallback, min, max) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.max(min, Math.min(max, Math.floor(parsed))) : fallback;
  },
  COC_MAX_COMPONENTS: 40,
  COC_MAX_TEXT_CHARACTERS: 4000,
  isComponent: (value) => Boolean(value && typeof value === "object" && Number.isInteger(value.type)),
  countCocComponents: componentTreeCount,
  countCocTextCharacters: componentTextCount
};

// Notification acceptance: full locale separation, readable line breaks, image below text, and lossless pagination.
{
  const { buildTrackingChangeComponents, paginateCocComponents } = loadFunctions([
    "buildTrackingChangeComponents", "paginateCocComponents"
  ], notificationTestDependencies);
  const vi = buildTrackingChangeComponents({
    kind: "player",
    tag: "#ABC123",
    locale: "vi",
    iconUrl: "https://icons.example.test/player.svg",
    content: "🔔 **Dữ liệu người chơi thay đổi: LIO (#ABC123)**\n• Nhà chính: 16 → 17 | Chênh lệch: +1\n• Cúp: 5000 → 5100 | Chênh lệch: +100"
  });
  const en = buildTrackingChangeComponents({
    kind: "player",
    tag: "#ABC123",
    locale: "en",
    iconUrl: "https://icons.example.test/player.svg",
    content: "🔔 **Player data changed: LIO (#ABC123)**\n• Town Hall: 16 → 17 | Delta: +1\n• Trophies: 5000 → 5100 | Delta: +100"
  });
  const textOf = (components) => components.flatMap((component) => component.components || [])
    .filter((component) => component.type === 10).map((component) => component.content).join("\n");
  const viText = textOf(vi), enText = textOf(en);
  assert.ok(viText.includes("Trước:") && viText.includes("Sau:") && viText.includes("Chênh lệch:"));
  assert.ok(!/\b(Before|After|Delta):/.test(viText), "Vietnamese notification must not contain English field labels.");
  assert.ok(enText.includes("Before:") && enText.includes("After:") && enText.includes("Delta:"));
  assert.ok(!/\b(Trước|Sau|Chênh lệch):/.test(enText), "English notification must not contain Vietnamese field labels.");
  for (const components of [vi, en]) {
    const imageIndex = components.findIndex((component) =>
      (component.components || []).some((child) => child.type === 12)
    );
    assert.equal(imageIndex, components.length - 1, "Image must be in a separate container after all text.");
    assert.ok(imageIndex > 0);
  }
  const paginated = paginateCocComponents(vi, { maxComponents: 4, maxTextCharacters: 4000 });
  assert.equal(paginated.overflow.length, 0, "Pagination must not drop valid notification components.");
  assert.ok(paginated.pages.length > 1, "Test notification should span multiple pages.");
  assert.equal(paginated.pages.flat().length, vi.length, "Every notification component must be present across pages.");
  assert.ok((paginated.pages.at(-1) || []).some((component) =>
    (component.components || []).some((child) => child.type === 12)
  ), "Image should remain after the text, on the final page.");
}

// Retry helpers: failure schedules a bounded retry; success clears retry state.
{
  const { extraPollIsDue, markExtraPollSuccess, markExtraPollFailure } = loadFunctions([
    "extraPollIsDue", "markExtraPollSuccess", "markExtraPollFailure"
  ]);
  const store = new Map();
  const fakeStorage = {
    async get(key) { return store.get(key); },
    async put(key, value) { store.set(key, value); },
    async delete(key) { store.delete(key); }
  };
  const now = 1_800_000_000_000;
  assert.equal(extraPollIsDue(now, 0, null, 60_000), true);
  await markExtraPollFailure(fakeStorage, "warlog", { code: "COC_RATE_LIMITED", retryAfterMs: 120_000 }, now);
  const retry = await fakeStorage.get("warlog:retry");
  assert.equal(retry.attempts, 1);
  assert.ok(retry.nextAttemptAt >= now + 120_000);
  assert.equal(extraPollIsDue(now + 60_000, 0, retry, 60_000), false);
  assert.equal(extraPollIsDue(retry.nextAttemptAt, 0, retry, 60_000), true);
  await markExtraPollSuccess(fakeStorage, "warlog", now + 300_000);
  assert.equal(await fakeStorage.get("warlog"), now + 300_000);
  assert.equal(await fakeStorage.get("warlog:retry"), undefined);
}

for (const marker of [
  "owner_notification_locale",
  "ownerContent",
  "buildTrackingChangeComponents",
  "buildUnknownApiFieldInventory",
  "markExtraPollFailure"
]) assert.ok(source.includes(marker), `Missing required implementation marker: ${marker}`);
assert.ok(source.includes("clipped(ownerTarget.content || item.ownerContent || item.content ||"), "Owner outbox refresh must preserve owner-specific language.");
assert.ok(source.includes("ownerContent: String(input.ownerContent || input.content ||"), "Owner-specific body must be persisted in the outbox.");

console.log("BOT-COC-LIO feature validation: PASS");
