const USER_ID_PATTERN = /^\d{16,22}$/;
const PAGE_SIZE = 500;
const LEGACY_KEY = "user_activity_ids";
const META_KEY = "user_activity_index_meta";
const PAGE_PREFIX = "user_activity_ids_page:";
function pageKey(pageId) {
  return PAGE_PREFIX + String(Math.max(0, Math.floor(Number(pageId) || 0))).padStart(10, "0");
}
function normalizeIds(source) {
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  for (const value of Array.isArray(source) ? source : []) {
    const id = String(value || "");
    if (!USER_ID_PATTERN3.test(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}
function isValidMeta(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && value.version === 1 && Number.isSafeInteger(value.totalUsers) && value.totalUsers >= 0 && Number.isSafeInteger(value.pageCount) && value.pageCount >= 0 && Number.isSafeInteger(value.nextPageId) && value.nextPageId >= value.pageCount);
}
export async function ensureUserActivityIndex(storage) {
  const existing = await storage.get(META_KEY);
  if (isValidMeta(existing)) {
    if (await storage.get(LEGACY_KEY) !== void 0) {
      try {
        await storage.delete(LEGACY_KEY);
      } catch {
      }
    }
    return existing;
  }
  const legacy = await storage.get(LEGACY_KEY);
  const ids = normalizeIds(legacy);
  const pageCount = Math.ceil(ids.length / PAGE_SIZE);
  for (let pageOffset = 0; pageOffset < pageCount; pageOffset += 32) {
    const writes = {};
    const stop = Math.min(pageCount, pageOffset + 32);
    for (let pageIndex = pageOffset; pageIndex < stop; pageIndex++) {
      const pageId = pageCount - 1 - pageIndex;
      writes[pageKey(pageId)] = ids.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE);
    }
    await storage.put(writes);
  }
  const meta = {
    version: 1,
    totalUsers: ids.length,
    pageCount,
    nextPageId: pageCount
  };
  await storage.put(META_KEY, meta);
  try {
    await storage.delete(LEGACY_KEY);
  } catch {
  }
  return meta;
}
export async function addUserActivityIndex(storage, userId) {
  const id = String(userId || "");
  if (!USER_ID_PATTERN3.test(id)) return null;
  const meta = await ensureUserActivityIndex(storage);
  if (meta.pageCount > 0) {
    const headId = meta.nextPageId - 1;
    const headKey = pageKey(headId);
    const head = await storage.get(headKey);
    const ids = normalizeIds(head);
    if (ids.includes(id)) return meta;
    if (ids.length < PAGE_SIZE) {
      const nextMeta2 = { ...meta, totalUsers: meta.totalUsers + 1 };
      await storage.put({
        [headKey]: [id, ...ids],
        [META_KEY]: nextMeta2
      });
      return nextMeta2;
    }
  }
  const newPageId = meta.nextPageId;
  const nextMeta = {
    version: 1,
    totalUsers: meta.totalUsers + 1,
    pageCount: meta.pageCount + 1,
    nextPageId: newPageId + 1
  };
  await storage.put({
    [pageKey(newPageId)]: [id],
    [META_KEY]: nextMeta
  });
  return nextMeta;
}
export async function readUserActivityIndexPage(storage, pageIndex, metaInput = null) {
  const meta = isValidMeta(metaInput) ? metaInput : await ensureUserActivityIndex(storage);
  const page = Math.max(0, Math.floor(Number(pageIndex) || 0));
  if (page >= meta.pageCount) return [];
  const id = meta.nextPageId - 1 - page;
  return normalizeIds(await storage.get(pageKey(id)));
}
export async function readAllUserActivityIndexIds(storage, metaInput = null) {
  const meta = isValidMeta(metaInput) ? metaInput : await ensureUserActivityIndex(storage);
  const ids = [];
  for (let page = 0; page < meta.pageCount; page++) {
    ids.push(...await readUserActivityIndexPage(storage, page, meta));
  }
  return ids;
}
export async function restoreLegacyUserActivityIndex(storage) {
  const meta = await ensureUserActivityIndex(storage);
  const ids = await readAllUserActivityIndexIds(storage, meta);
  await storage.put(LEGACY_KEY, ids);
  return { restored: true, totalUsers: ids.length, pageCount: meta.pageCount };
}

export async function runUserActivityRetentionBatch(storage, { now = Date.now(), retentionDays = 90 } = {}) {
  const timestamp = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const day = new Date(timestamp).toISOString().slice(0, 10);
  const retention = Math.max(1, Math.min(3650, Math.floor(Number(retentionDays) || 90)));
  const cutoff = timestamp - retention * 86400000;
  const meta = await ensureUserActivityIndex(storage);
  const lowerPageId = Math.max(0, meta.nextPageId - meta.pageCount);
  let state = await storage.get("user_activity_retention_cleanup_state");
  if (!state || state.day !== day || !Number.isSafeInteger(state.nextPageId) || !Number.isSafeInteger(state.lowerPageId)) {
    state = { version: 1, day, nextPageId: meta.nextPageId - 1, lowerPageId, deletedProfiles: 0, scannedProfiles: 0 };
  }
  if (state.nextPageId < state.lowerPageId) {
    const done = { ...state, complete: true, completedAt: timestamp };
    await storage.put("user_activity_retention_cleanup_state", done);
    return { status: "ok", complete: true, retentionDays: retention, deletedProfiles: Number(state.deletedProfiles) || 0, scannedProfiles: Number(state.scannedProfiles) || 0 };
  }
  const currentPageId = state.nextPageId;
  const indexKey = pageKey(currentPageId);
  const ids = normalizeIds(await storage.get(indexKey));
  const expired = [];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batchIds = ids.slice(offset, offset + 100);
    const keys = batchIds.map((id) => "user_activity:" + id);
    const profiles = keys.length ? await storage.get(keys) : new Map();
    for (const id of batchIds) {
      const profile = profiles.get("user_activity:" + id);
      const lastSeenAt = Number(profile?.lastSeenAt);
      if (Number.isFinite(lastSeenAt) && lastSeenAt > 0 && lastSeenAt < cutoff) expired.push(id);
    }
  }
  if (expired.length) {
    for (let offset = 0; offset < expired.length; offset += 100) {
      await storage.delete(expired.slice(offset, offset + 100).map((id) => "user_activity:" + id));
    }
    const expiredSet = new Set(expired);
    await storage.put({ [indexKey]: ids.filter((id) => !expiredSet.has(id)), [META_KEY]: { ...meta, totalUsers: Math.max(0, meta.totalUsers - expired.length) } });
  }
  const nextState = { ...state, nextPageId: currentPageId - 1, deletedProfiles: (Number(state.deletedProfiles) || 0) + expired.length, scannedProfiles: (Number(state.scannedProfiles) || 0) + ids.length, lastRunAt: timestamp };
  const complete = nextState.nextPageId < nextState.lowerPageId;
  if (complete) { nextState.complete = true; nextState.completedAt = timestamp; }
  await storage.put("user_activity_retention_cleanup_state", nextState);
  return { status: "ok", complete, retentionDays: retention, pageScanned: currentPageId, scannedProfiles: ids.length, deletedProfiles: expired.length, totalDeletedProfiles: nextState.deletedProfiles };
}
__name(runUserActivityRetentionBatch, "runUserActivityRetentionBatch");
