import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../worker/index.js', import.meta.url), 'utf8');

function functionBody(sourceText, startMarker, endMarker) {
  const start = sourceText.indexOf(startMarker);
  assert.notEqual(start, -1, 'Missing source start marker: ' + startMarker);
  const end = sourceText.indexOf(endMarker, start + startMarker.length);
  assert.notEqual(end, -1, 'Missing source end marker: ' + endMarker);
  return sourceText.slice(start, end);
}

test('tracking diff generation has no 499-change cap or Battle Log skip', () => {
  assert.ok(source.includes('function addChange(changes, change) {'));
  assert.ok(!source.includes('changes.length >= 499'));
  assert.ok(!source.includes('previousBattleKeys.has(battle.key) || changes.length >='));
  const clanDiff = functionBody(
    source,
    'function diffTrackedClanSnapshots(previous, current) {',
    '__name(diffTrackedClanSnapshots, "diffTrackedClanSnapshots");',
  );
  assert.ok(!clanDiff.includes('changes.length >= 499'));
  assert.ok(!clanDiff.includes('changes.length < 499'));
});

test('Capital Raid log diff does not stop at 80 changes', () => {
  const body = functionBody(
    source,
    'function appendCapitalRaidLogChanges(changes, beforeLog, afterLog, kind) {',
    '__name(appendCapitalRaidLogChanges, "appendCapitalRaidLogChanges");',
  );
  assert.ok(!body.includes('changes.length >= 80'));
  assert.ok(!body.includes('changes.length < 80'));
});

test('Player and Clan pollers persist deterministic change batches', () => {
  assert.ok(source.includes('function splitTrackingChangesIntoBatches(changes, batchSize = 100)'));
  for (const [start, end] of [
    ['async pollTrackedPlayersBatch(batchSize = 12) {', '  async trackClan('],
    ['async pollTrackedBatch(batchSize = 6) {', '  async getCocApiCheck()'],
  ]) {
    const body = functionBody(source, start, end);
    assert.ok(body.includes('splitTrackingChangesIntoBatches(changes, 100)'));
    assert.ok(body.includes('batchIndex,'));
    assert.ok(body.includes('batchCount: changeBatches.length'));
  }
  assert.ok(source.includes('batchIndex: Number.isInteger(Number(input.batchIndex))'));
});

test('Tracking alerts use a compact left-side icon and readable embed text', () => {
  const body = functionBody(
    source,
    'function buildTrackingChangeMessage({ kind = "player", tag = "", content = "", iconUrl = "" } = {}) {',
    '__name(buildTrackingChangeMessage, "buildTrackingChangeMessage");',
  );
  assert.ok(body.includes('squareImageUrl(safeTrackingIconUrl(iconUrl), 96)'));
  assert.ok(body.includes('author:'));
  assert.ok(body.includes('icon_url: icon'));
  assert.ok(body.includes('description,'));
  assert.ok(body.includes('Notification part is empty'));
  assert.ok(!body.includes('MEDIA_GALLERY'));
  assert.ok(!source.includes('function buildTrackingChangeComponents('));
  const sender = functionBody(
    source,
    'function buildTrackingChangeMessage(',
    'async function discord(env, path',
  );
  assert.ok(sender.includes('authorName'));
  assert.ok(source.includes('target.legacySinglePart === true'));
});

test('tracked text values are escaped without length truncation', () => {
  const helper = functionBody(
    source,
    'function escapeTrackingFieldText(value) {',
    '__name(escapeTrackingFieldText, "escapeTrackingFieldText");',
  );
  assert.ok(!helper.includes('.slice('));
  assert.ok(source.includes('return escapeTrackingFieldText(raw)'));
  const clanRenderer = functionBody(
    source,
    'function buildTrackedClanNotificationContent(',
    '__name(buildTrackedClanNotificationContent,"buildTrackedClanNotificationContent");',
  );
  assert.ok(source.includes('function buildStructuredTrackingNotification('));
  assert.ok(source.includes('getBilingualNotificationLabel(change)'));
  const trackingRenderer = functionBody(
    source,
    'function buildStructuredTrackingNotification(',
    '__name(buildStructuredTrackingNotification,"buildStructuredTrackingNotification");',
  );
  assert.ok(trackingRenderer.includes('→'));
  assert.ok(trackingRenderer.includes('**Số thay đổi / Changes:**'));
  assert.ok(!trackingRenderer.includes('Cũ / Before'));
  assert.ok(!trackingRenderer.includes('Mới / After'));
});

test('Player Battle Log retains Available Loot in normalized events', () => {
  const normalizer = functionBody(
    source,
    'function normalizeTrackedPlayerBattleLog(response) {',
    '__name(normalizeTrackedPlayerBattleLog, "normalizeTrackedPlayerBattleLog");',
  );
  assert.ok(normalizer.includes('availableLoot: normalizeResources(entry?.availableLoot)'));
  const diff = functionBody(
    source,
    'function diffTrackedPlayerSnapshots(previous, current) {',
    '__name(diffTrackedPlayerSnapshots, "diffTrackedPlayerSnapshots");',
  );
  assert.ok(diff.includes('battle.availableLoot'));
});

test('War snapshots retain Clan Level, Exp Earned and opponent defense details', () => {
  const side = functionBody(
    source,
    'function normalizeTrackedWarSide(side) {',
    '__name(normalizeTrackedWarSide, "normalizeTrackedWarSide");',
  );
  for (const field of ['clanLevel', 'expEarned', 'opponentAttacks', 'bestOpponentAttack']) {
    assert.ok(side.includes(field));
  }
});

test('Clan member collector fails closed when the roster response is incomplete', () => {
  assert.ok(source.includes('/members?limit=50'));
  assert.ok(source.includes('memberItems.length === Number(profileResult.value?.members)'));
  assert.ok(source.includes('memberList: memberListComplete ? memberItems : null'));
});

test('recursive API snapshot capture stores raw versions and fail-closes on budget errors', () => {
  const body = functionBody(
    source,
    'async captureApiResponseSnapshot(kind, guildId, tag, endpoint, payload, complete = true) {',
    'async acknowledgeApiSchemaChanges(',
  );
  for (const field of ['crypto.subtle.digest("SHA-256"', 'currentVersion', 'FIELD_DISCOVERED', 'FIELD_REMOVED', 'FIELD_TYPE_CHANGED', 'if (!complete) return', '512 KiB per-response safety budget', 'pending-event queue exceeds its safe budget']) {
    assert.ok(body.includes(field), 'Missing snapshot invariant: ' + field);
  }
  assert.ok(!body.includes('nextPending = [...pendingById.values()].slice('));
});

test('CWL collector enumerates all rounds and persists per-WarTag queue state', () => {
  assert.ok(source.includes('for (let roundIndex = 0; roundIndex < cached.cwlGroup.rounds.length; roundIndex++)'));
  assert.ok(source.includes('coc_extra_cwl_war:'));
  assert.ok(source.includes('const warBudget = 2'));
  assert.ok(source.includes('roundIndexes'));
  assert.ok(source.includes('status: notFound ? "unavailable" : "retry"'));
  const snapshot = functionBody(
    source,
    'function buildTrackedClanCwlGroupSnapshot(response, warEntries = [], clanTag = "") {',
    '__name(buildTrackedClanCwlGroupSnapshot, "buildTrackedClanCwlGroupSnapshot");',
  );
  assert.ok(!snapshot.includes('warTags : []).slice(0, 8)'));
  assert.ok(!snapshot.includes('warEntries : []).slice(0, 8)'));
});

test('owner channel language and content are stored independently of DM language', () => {
  for (const field of [
    'async getOwnerNotificationLocale()',
    'async setOwnerNotificationLocale(locale)',
    'ownerContent',
    'ownerLocale',
    'coc_owner_alert_channel_locale_vi',
    'coc_owner_alert_channel_locale_en'
  ]) assert.ok(source.includes(field));
});

test('War Log and Capital Raid collectors persist and advance separate pagination cursors', () => {
  const poller = functionBody(
    source,
    'async pollTrackedBatch(batchSize = 6) {',
    'async getCocApiCheck()',
  );
  for (const token of [
    'coc_extra_clan_warlog_paging:',
    'coc_extra_clan_raid_paging:',
    'response?.paging?.cursors?.after',
    'encodeURIComponent(warLogAfter)',
    'encodeURIComponent(raidAfter)',
    'coc_extra_clan_warlog_page:',
    'coc_extra_clan_raid_page:',
    'warlog_page_',
    'capitalraid_page_',
    'complete: true'
  ]) assert.ok(poller.includes(token), 'Missing pagination invariant: ' + token);
  assert.ok(poller.includes('retryAt: now + delayMs'));
  assert.ok(poller.includes('retryAfterMs'));
  assert.ok(poller.includes('did not advance; refusing an infinite page loop'));
});

test('War Log and Capital Raid page snapshots are marked rolling/incomplete for deletion semantics', () => {
  const capture = functionBody(
    source,
    'const captureClanEndpoint = async',
    'const discoveredSchemaChanges = [];',
  );
  assert.ok(capture.includes('this.captureApiResponseSnapshot("clan"'));
  const poller = functionBody(
    source,
    'async pollTrackedBatch(batchSize = 6) {',
    'async getCocApiCheck()',
  );
  assert.ok(poller.includes('captureClanEndpoint(cachedClan.warLogPage.endpoint, cachedClan.warLogPage.response, false)'));
  assert.ok(poller.includes('captureClanEndpoint(cachedClan.capitalRaidPage.endpoint, cachedClan.capitalRaidPage.response, false)'));
});

test('recursive schema diff uses endpoint-aware stable identities for API arrays', () => {
  const body = functionBody(
    source,
    'async captureApiResponseSnapshot(',
    'async acknowledgeApiSchemaChanges(',
  );
  for (const token of [
    'const identityValue = (item, field) => {',
    'const value = field === "$value" ? item : getPath(item, field);',
    'if (field === "warTags" && Array.isArray(value) && value.every((entry) => typeof entry === "string")) return [...value].sort();',
    'arrayIdentityFields = (items, path = "")',
    'playerhouseelements',
    'wartags|war_tags',
    'members',
    'battlelog',
    'capitalraid',
    'ranking',
    'if (fields) {'
  ]) assert.ok(body.includes(token), 'Missing stable identity rule: ' + token);
});

 
test('new tracking uses a silent baseline and suppresses changes observed before subscription', () => {
  const body = functionBody(
    source,
    'function filterTrackingChangesAfter(changes, since = 0) {',
    '__name(filterTrackingChangesAfter, "filterTrackingChangesAfter");',
  );
  const filter = new Function(body + '; return filterTrackingChangesAfter;')();
  const filtered = filter([
    { key: 'old.schema.change', detectedAt: 999 },
    { key: 'new.schema.change', detectedAt: 1001 },
    { key: 'live.snapshot.delta', before: 1, after: 2 },
  ], 1000);
  assert.deepEqual(filtered.map((item) => item.key), [
    'new.schema.change',
    'live.snapshot.delta',
  ]);

  const playerPoll = functionBody(
    source,
    'async pollTrackedPlayersBatch(batchSize = 12) {',
    '  async trackClan(',
  );
  const clanPoll = functionBody(
    source,
    'async pollTrackedBatch(batchSize = 6) {',
    '  async getCocApiCheck()',
  );
  for (const poller of [playerPoll, clanPoll]) {
    assert.ok(poller.includes('notificationBaselinePending === true'));
    assert.ok(poller.includes('? []'));
    assert.ok(poller.includes('baselineCompleted: baselineOnly'));
    assert.ok(poller.includes('subscriberBaselineKeys: subscribers'));
    assert.ok(poller.includes('notificationBaselinePending = false'));
    assert.ok(poller.includes('filterTrackingChangesAfter'));
    assert.ok(poller.includes('subscriberBaselineChanges'));
  }
  assert.ok(source.includes('const localizedContent = person.preRendered === true'));
  assert.ok(source.includes('!Array.isArray(target.parts) && !String(target.content || "").trim()'));
  assert.ok(source.includes('itemCreatedAt >= Number(subscriber.addedAt || 0)'));
  assert.ok(source.includes('if (!activeSubscription || !activeSubscribers.length ||'));
  assert.ok(source.includes('tracking_notifications_live_since'));
  assert.ok(source.includes('outboxCreatedAt < notificationEpoch'));
  assert.ok(source.includes('Number(entry.record.lastPollAt || 0) < notificationEpoch'));
  assert.ok(source.includes('Number(record.lastPollAt || 0) < notificationEpoch'));
});

test('normal tracking Alarm interval is reduced while Gateway recovery remains fast', () => {
  assert.ok(source.includes('const intervalMs = status.online ? 60e3 : 15e3;'));
  assert.ok(source.includes('const intervalMs = latestStatus.online ? 60e3 : 15e3;'));
});


test('slower historical API endpoints establish their own silent baseline after the live epoch', () => {
  const playerPoller = functionBody(
    source,
    'async pollTrackedPlayersBatch(batchSize = 12) {',
    '  async trackClan(',
  );
  for (const token of [
    'battleLogBaselineOnly',
    'leagueHistoryBaselineOnly',
    'rankedBaselineKeys',
    'diffPrevious.battleLog = snapshot.battleLog',
    'diffPrevious.leagueHistory = snapshot.leagueHistory',
    'diffPrevious.rankedLeagueGroups'
  ]) assert.ok(playerPoller.includes(token), 'Missing Player endpoint baseline rule: ' + token);

  const clanPoller = functionBody(
    source,
    'async pollTrackedBatch(batchSize = 6) {',
    '  async getCocApiCheck()',
  );
  for (const token of [
    'warLogBaselinePending',
    'raidBaselinePending',
    'cwlBaselinePending',
    'notificationBaselinePending: pageIndex === 0 ? false',
    'pageIndex === 0) cached.warLog = response',
    'pageIndex === 0) cached.capitalRaidSeason = response',
    'diffPrevious.warLog = snapshot.warLog',
    'diffPrevious.capitalRaidSeason = snapshot.capitalRaidSeason',
    'diffPrevious.cwlGroup = snapshot.cwlGroup',
    'cwlWarBaselineTags'
  ]) assert.ok(clanPoller.includes(token), 'Missing Clan endpoint baseline rule: ' + token);

  assert.ok(clanPoller.includes('const previousCwlGroupState = String(previous.cwlGroup?.state || "")'));
  assert.ok(clanPoller.includes('const cwlGroupJustEnded = previousCwlGroupState !== "ended" && currentCwlGroupState === "ended"'));
  assert.ok(clanPoller.includes('if (fresh.cwlGroup && cwlGroupJustEnded && record.notificationBaselinePending !== true &&'));
  assert.ok(clanPoller.includes('Number(record.lastPollAt || 0) >= notificationEpoch'));
});


test('global API catalogue first complete scan after the live epoch is a silent baseline', () => {
  const poller = functionBody(
    source,
    'async pollGlobalApiCatalogueBatch() {',
    'async getTrackingNotificationEpoch()',
  );
  assert.ok(poller.includes('const notificationBaselineOnly = Boolean(progress?.notificationBaselineOnly)'));
  assert.ok(poller.includes('Number(job.lastSuccessAt || 0) < notificationEpoch'));
  assert.ok(poller.includes('notificationBaselineOnly'));
  assert.ok(poller.includes('if (!notificationBaselineOnly)'));
  assert.ok(poller.includes('notificationBaselineOnly\n        };'));
});

test('daily and weekly digests never replay pre-epoch or empty history', () => {
  const daily = functionBody(
    source,
    'async runDailyTrackingReport() {',
    'async maybeQueueCwlSeasonReport(input) {',
  );
  for (const token of [
    'report_day_before_live_epoch',
    'state.liveEpoch',
    'Math.max(dayStartAt, notificationEpoch)',
    'event.changes.length > 0',
    'reason: "no_live_changes"',
    'liveEpoch: notificationEpoch'
  ]) assert.ok(daily.includes(token), 'Missing daily report baseline rule: ' + token);

  const weekly = functionBody(
    source,
    'async runWeeklyEntityTrackingReport() {',
    'async scheduled(',
  );
  for (const token of [
    'report_week_before_live_epoch',
    'state.liveEpoch',
    'Math.max(weekStartAt, notificationEpoch)',
    'reason: "no_live_changes"',
    'liveEpoch: notificationEpoch'
  ]) assert.ok(weekly.includes(token), 'Missing weekly report baseline rule: ' + token);
});

test('CWL season report outbox cancels queued reports from before the live epoch', () => {
  const queue = functionBody(
    source,
    'async flushCwlSeasonReportOutbox() {',
    'async runWeeklyEntityTrackingReport() {',
  );
  assert.ok(queue.includes('const notificationEpoch = await this.getTrackingNotificationEpoch()'));
  assert.ok(queue.includes('isStaleCwlReport'));
  assert.ok(queue.includes('status: "cancelled"'));
  assert.ok(queue.includes('candidate.status === "cancelled"'));
  assert.ok(queue.includes('state.liveEpoch !== notificationEpoch'));
});
