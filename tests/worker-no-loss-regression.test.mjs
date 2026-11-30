import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../worker/index.js', import.meta.url), 'utf8');

function functionBody(sourceText, startMarker, endMarker) {
  const start = sourceText.indexOf(startMarker);
  assert.notEqual(start, -1, \`Missing source marker: \${startMarker}\`);
  const end = sourceText.indexOf(endMarker, start + startMarker.length);
  assert.notEqual(end, -1, \`Missing end marker: \${endMarker}\`);
  return sourceText.slice(start, end);
}

test('tracking diff generation has no 499-change cap or Battle Log skip', () => {
  assert.match(source, /function addChange\\(changes, change\\)\\s*\\{\\s*if \\(!Array\\.isArray\\(changes\\)\\)/);
  assert.doesNotMatch(source, /changes\\.length\\s*>=\\s*499/);
  assert.doesNotMatch(source, /previousBattleKeys\\.has\\(battle\\.key\\)\\s*\\|\\|\\s*changes\\.length\\s*>=/);
  const clanDiff = functionBody(
    source,
    'function diffTrackedClanSnapshots(previous, current) {',
    '__name(diffTrackedClanSnapshots, "diffTrackedClanSnapshots");',
  );
  assert.doesNotMatch(clanDiff, /changes\\.length\\s*(?:>=|<)\\s*499/);
});

test('Capital Raid log diff does not stop at 80 changes', () => {
  const body = functionBody(
    source,
    'function appendCapitalRaidLogChanges(changes, beforeLog, afterLog, kind) {',
    '__name(appendCapitalRaidLogChanges, "appendCapitalRaidLogChanges");',
  );
  assert.doesNotMatch(body, /changes\\.length\\s*(?:>=|<)\\s*80/);
});

test('Player and Clan pollers persist deterministic change batches', () => {
  assert.match(source, /function splitTrackingChangesIntoBatches\\(changes, batchSize = 100\\)/);
  for (const [start, end] of [
    ['async pollTrackedPlayersBatch(batchSize = 12) {', '  async trackClan('],
    ['async pollTrackedBatch(batchSize = 6) {', '  async getCocApiCheck()'],
  ]) {
    const body = functionBody(source, start, end);
    assert.match(body, /splitTrackingChangesIntoBatches\\(changes, 100\\)/);
    assert.match(body, /batchIndex,/);
    assert.match(body, /batchCount: changeBatches\\.length/);
  }
  assert.match(source, /batchIndex: Number\\.isInteger\\(Number\\(input\\.batchIndex\\)\\)/);
});

test('Components V2 renderer does not slice notification text and puts media after text', () => {
  const body = functionBody(
    source,
    "function buildTrackingChangeComponents({ kind = 'player', tag = '', content = '', iconUrl = '' } = {}) {",
    "__name(buildTrackingChangeComponents, 'buildTrackingChangeComponents');",
  );
  assert.match(body, /buildCocTextDisplay\\(raw\\)/);
  assert.match(body, /children\\.push\\(\\{[\\s\\S]*MEDIA_GALLERY/);
  assert.doesNotMatch(body, /\\.slice\\(0,/);
  assert.match(body, /Notification part is empty/);
});

test('tracked text values are escaped without length truncation', () => {
  const helper = functionBody(
    source,
    'function escapeTrackingFieldText(value) {',
    '__name(escapeTrackingFieldText, "escapeTrackingFieldText");',
  );
  assert.doesNotMatch(helper, /\\.slice\\(/);
  assert.match(source, /return escapeTrackingFieldText\\(raw\\)/);
  const clanRenderer = functionBody(
    source,
    'function buildTrackedClanNotificationContent(',
    '__name(buildTrackedClanNotificationContent, "buildTrackedClanNotificationContent");',
  );
  assert.match(clanRenderer, /escapeTrackingFieldText\\(beforeValue\\)/);
  assert.match(clanRenderer, /escapeTrackingFieldText\\(afterValue\\)/);
});

test('Player Battle Log retains Available Loot in normalized events', () => {
  const normalizer = functionBody(
    source,
    'function normalizeTrackedPlayerBattleLog(response) {',
    '__name(normalizeTrackedPlayerBattleLog, "normalizeTrackedPlayerBattleLog");',
  );
  assert.match(normalizer, /availableLoot:\\s*normalizeResources\\(entry\\?\\.availableLoot\\)/);
  const diff = functionBody(
    source,
    'function diffTrackedPlayerSnapshots(previous, current) {',
    '__name(diffTrackedPlayerSnapshots, "diffTrackedPlayerSnapshots");',
  );
  assert.match(diff, /battle\\.availableLoot/);
});

test('War snapshots retain Clan Level, Exp Earned and opponent defense details', () => {
  const side = functionBody(
    source,
    'function normalizeTrackedWarSide(side) {',
    '__name(normalizeTrackedWarSide, "normalizeTrackedWarSide");',
  );
  for (const field of ['clanLevel', 'expEarned', 'opponentAttacks', 'bestOpponentAttack']) {
    assert.match(side, new RegExp(field));
  }
});

test('Clan member collector fails closed when the roster response is incomplete', () => {
  assert.match(source, /\\/members\\?limit=50/);
  assert.match(source, /memberItems\\.length === Number\\(profileResult\\.value\\?\\.members\\)/);
  assert.match(source, /memberList: memberListComplete \\? memberItems : null/);
});

test('recursive API snapshot capture stores raw versions and fail-closes on budget errors', () => {
  const body = functionBody(
    source,
    'async captureApiResponseSnapshot(kind, guildId, tag, endpoint, payload, complete = true) {',
    'async acknowledgeApiSchemaChanges(',
  );
  assert.match(body, /crypto\\.subtle\\.digest\\("SHA-256"/);
  assert.match(body, /currentVersion/);
  assert.match(body, /FIELD_DISCOVERED/);
  assert.match(body, /FIELD_REMOVED/);
  assert.match(body, /FIELD_TYPE_CHANGED/);
  assert.match(body, /if \\(!complete\\) return/);
  assert.match(body, /512 KiB per-response safety budget/);
  assert.match(body, /pending-event queue exceeds its safe budget/);
  assert.doesNotMatch(body, /nextPending\\s*=\\s*[^;]*\\.slice\\(/);
});

test('CWL collector enumerates all rounds and persists per-WarTag queue state', () => {
  assert.match(source, /for \\(let roundIndex = 0; roundIndex < cached\\.cwlGroup\\.rounds\\.length; roundIndex\\+\\+\\)/);
  assert.match(source, /coc_extra_cwl_war:/);
  assert.match(source, /const warBudget = 2/);
  assert.match(source, /roundIndexes/);
  assert.match(source, /status: notFound \\? "unavailable" : "retry"/);
  const snapshot = functionBody(
    source,
    'function buildTrackedClanCwlGroupSnapshot(response, warEntries = [], clanTag = "") {',
    '__name(buildTrackedClanCwlGroupSnapshot, "buildTrackedClanCwlGroupSnapshot");',
  );
  assert.doesNotMatch(snapshot, /warTags\\)\\s*:\\s*\\[\\]\\)\\.slice\\(0,\\s*8\\)/);
  assert.doesNotMatch(snapshot, /warEntries\\)\\s*:\\s*\\[\\]\\)\\.slice\\(0,\\s*8\\)/);
});

test('owner channel language and content are stored independently of DM language', () => {
  assert.match(source, /async getOwnerNotificationLocale\\(\\)/);
  assert.match(source, /async setOwnerNotificationLocale\\(locale\\)/);
  assert.match(source, /ownerContent/);
  assert.match(source, /ownerLocale/);
  assert.match(source, /coc_owner_alert_channel_locale_vi/);
  assert.match(source, /coc_owner_alert_channel_locale_en/);
});
