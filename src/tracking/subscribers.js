const USER_ID_PATTERN = /^\d{16,22}$/;
const CHANNEL_ID_PATTERN = /^\d{16,22}$/;
function safeText(value, max = 80) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function safeTimestamp(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 864e13 ? Math.floor(parsed) : fallback;
}
function localeValue(value, fallback = "vi") {
  return String(value || fallback).toLowerCase().startsWith("en") ? "en" : "vi";
}
export const TRACKING_PREFERENCE_KEYS = ["war","capital","heroes","magic","army","resources","trophies","village","achievements","clan"];
export function normalizeTrackingPreferences(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return Object.fromEntries(TRACKING_PREFERENCE_KEYS.map((key) => [key, typeof source[key] === "boolean" ? source[key] : true]));
}
export function normalizeTrackingSubscribers(record) {
  const raw = Array.isArray(record?.subscribers) ? record.subscribers : null;
  const source = raw || [{
    userId: "",
    username: "",
    displayName: "",
    channelId: record?.channelId,
    locale: record?.locale,
    addedAt: record?.addedAt,
    legacy: true
  }];
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  for (const entry of source) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const userId = USER_ID_PATTERN.test(String(entry.userId || "")) ? String(entry.userId) : "";
    const channelId = CHANNEL_ID_PATTERN.test(String(entry.channelId || "")) ? String(entry.channelId) : "";
    if (!channelId && !userId) continue;
    const key = userId || "legacy:" + channelId;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      userId,
      username: safeText(entry.username, 80),
      displayName: safeText(entry.displayName || entry.username || (userId ? "Discord user" : "Ng\u01B0\u1EDDi \u0111\u0103ng k\xFD c\u0169"), 80),
      channelId,
      locale: localeValue(entry.locale || record?.locale),
      preferences: normalizeTrackingPreferences(entry.preferences),
      addedAt: safeTimestamp(entry.addedAt, safeTimestamp(record?.addedAt, Date.now()))
    });
  }
  return result;
}
export function upsertTrackingSubscriber(record, input, now = Date.now()) {
  const subscribers = normalizeTrackingSubscribers(record);
  const userId = USER_ID_PATTERN.test(String(input?.userId || "")) ? String(input.userId) : "";
  const channelId = CHANNEL_ID_PATTERN.test(String(input?.channelId || "")) ? String(input.channelId) : "";
  if (!channelId) throw new TypeError("A valid Discord channel is required for a tracking subscription.");
  const key = userId || "legacy:" + channelId;
  const previous = subscribers.find((item) => (item.userId || "legacy:" + item.channelId) === key);
  const username = safeText(input?.username, 80);
  const displayName = safeText(input?.displayName || username || (userId ? "Discord user" : "Ng\u01B0\u1EDDi \u0111\u0103ng k\xFD"), 80);
  const nextSubscriber = {
    userId,
    username,
    displayName,
    channelId,
    locale: localeValue(input?.locale || previous?.locale),
    preferences: normalizeTrackingPreferences(previous?.preferences),
    // A newly identified user starts a fresh subscription; never inherit the
    // timestamp of an unattributed legacy record.
    addedAt: previous ? safeTimestamp(previous.addedAt, safeTimestamp(now, Date.now())) : safeTimestamp(now, Date.now())
  };
  let next;
  if (userId) {
    next = [
      ...subscribers.filter((item) => item.userId && item.userId !== userId),
      nextSubscriber
    ];
  } else {
    next = previous ? subscribers.map((item) => item === previous ? nextSubscriber : item) : [...subscribers, nextSubscriber];
  }
  return { subscribers: next, added: !previous, subscriber: nextSubscriber };
}
export function removeTrackingSubscriber(record, userId = "") {
  const id = USER_ID_PATTERN.test(String(userId || "")) ? String(userId) : "";
  const subscribers = normalizeTrackingSubscribers(record);
  if (!id) return { subscribers: [], removed: subscribers.length > 0 };
  const next = subscribers.filter((item) => item.userId !== id);
  return { subscribers: next, removed: next.length !== subscribers.length };
}
