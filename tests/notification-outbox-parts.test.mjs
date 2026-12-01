import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acknowledgeNotificationPart,
  getCurrentNotificationPart,
  initializeNotificationTargetParts,
  migrateLegacyNotificationTarget,
  retryNotificationPart,
} from '../reference/notification-outbox-parts.mjs';

const source = '🔔 Clan data changed\n' + Array.from({ length: 5 }, (_, i) => `• Field ${i + 1}: ${'old-value-'.repeat(8)} → ${'new-value-'.repeat(8)}`).join('\n');

function makeTarget() {
  return { id: 'dm:123456789012345678', kind: 'dm', destinationId: '123456789012345678', attempts: 0 };
}

test('persists immutable parts and resumes at the next part after restart', () => {
  let target = initializeNotificationTargetParts(makeTarget(), source, { maxChars: 256 });
  assert.ok(target.parts.length > 1);
  let current = getCurrentNotificationPart(target, 'event-123');
  assert.equal(current.index, 1);
  target = acknowledgeNotificationPart(target, 0, 1000);

  // Simulate Durable Object serialization/restart between individual sends.
  target = JSON.parse(JSON.stringify(target));
  current = getCurrentNotificationPart(target, 'event-123');
  assert.equal(current.index, 2);
  assert.equal(current.total, target.parts.length);
});

test('failed part retries the same index and deterministic nonce identity', () => {
  let target = initializeNotificationTargetParts(makeTarget(), source, { maxChars: 256 });
  const before = getCurrentNotificationPart(target, 'event-123');
  target = retryNotificationPart(target, 5000, 'temporary Discord 429');
  const after = getCurrentNotificationPart(target, 'event-123');
  assert.equal(after.index, before.index);
  assert.equal(after.content, before.content);
  assert.equal(after.nonceInput, before.nonceInput);
  assert.equal(target.nextAttemptAt, 5000);
});

test('each delivered part advances exactly one position', () => {
  let target = initializeNotificationTargetParts(makeTarget(), source, { maxChars: 256 });
  const total = target.parts.length;
  for (let i = 0; i < total; i += 1) {
    const part = getCurrentNotificationPart(target, 'event-123');
    assert.equal(part.index, i + 1);
    target = acknowledgeNotificationPart(target, i, 1000 + i);
  }
  assert.equal(target.state, 'delivered');
  assert.equal(getCurrentNotificationPart(target, 'event-123'), null);
});

test('stale acknowledgements cannot skip a part', () => {
  let target = initializeNotificationTargetParts(makeTarget(), source, { maxChars: 256 });
  target = acknowledgeNotificationPart(target, 0, 1000);
  assert.throws(() => acknowledgeNotificationPart(target, 0, 2000), /Stale part acknowledgement/);
  assert.equal(target.partIndex, 1);
});

test('a pending target cannot be silently rebuilt with different content', () => {
  const target = initializeNotificationTargetParts(makeTarget(), source, { maxChars: 256 });
  assert.throws(
    () => initializeNotificationTargetParts(target, source + '\n• New field: a → b', { maxChars: 256 }),
    /content changed/,
  );
});

test('a part cursor without persisted parts fails closed', () => {
  assert.throws(
    () => initializeNotificationTargetParts({ ...makeTarget(), partIndex: 1 }, source),
    /cursor but no persisted parts/,
  );
});

test('legacy v298 pending content migrates as one exact part without re-rendering', () => {
  const legacyContent = '🔔 Existing v298 alert\n• Current text is preserved exactly';
  const legacy = { ...makeTarget(), state: 'pending', attempts: 2, nextAttemptAt: 1234 };
  const migrated = (migrateLegacyNotificationTarget(legacy, legacyContent));
  assert.deepEqual(migrated.parts, [legacyContent]);
  assert.equal(migrated.sourceContent, legacyContent);
  assert.equal(migrated.partIndex, 0);
  assert.equal(migrated.partCount, 1);
  assert.equal(migrated.legacySinglePart, true);
  assert.equal(migrated.state, 'pending');
  assert.equal(migrated.attempts, 2);
  assert.equal(migrated.nextAttemptAt, 1234);
});

test('legacy migration is idempotent and rejects a changed persisted body', () => {
  const legacyContent = '🔔 Existing alert';
  const first = migrateLegacyNotificationTarget(makeTarget(), legacyContent);
  const second = migrateLegacyNotificationTarget(first, legacyContent);
  assert.equal(second, first);
  assert.throws(() => migrateLegacyNotificationTarget(first, legacyContent + ' changed'), /different persisted part content/);
});

test('legacy migration refuses a cursor that could skip undelivered content', () => {
  assert.throws(
    () => migrateLegacyNotificationTarget({ ...makeTarget(), partIndex: 1 }, 'legacy body'),
    /non-zero cursor/,
  );
});

test('persisted part metadata and recipient identity are validated before delivery', () => {
  const target = initializeNotificationTargetParts(makeTarget(), source, { maxChars: 256 });
  assert.throws(() => getCurrentNotificationPart({ ...target, partCount: 999 }, 'event-123'), /partCount/);
  assert.throws(() => getCurrentNotificationPart(target, ''), /eventId/);
  assert.throws(() => getCurrentNotificationPart({ ...target, id: '' }, 'event-123'), /target.id/);
  assert.throws(() => acknowledgeNotificationPart(target, 0, Number.NaN), /deliveredAt/);
});
