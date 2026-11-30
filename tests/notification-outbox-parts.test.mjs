import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acknowledgeNotificationPart,
  getCurrentNotificationPart,
  initializeNotificationTargetParts,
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
