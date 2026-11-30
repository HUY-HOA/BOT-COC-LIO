import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NOTIFICATION_PART_LIMIT,
  MAX_NOTIFICATION_PARTS,
  notificationPartIdentity,
  splitNotificationContent,
} from '../reference/notification-chunking.mjs';

function reconstructBody(parts) {
  return parts.flatMap((part) => part.bodyLines).join('\n');
}

test('keeps a short notification in one part and numbers it', () => {
  const content = '🔔 Player changed: Alpha (#ABC)\n• Trophies: 100 → 120';
  const parts = splitNotificationContent(content);
  assert.equal(parts.length, 1);
  assert.equal(parts[0].content, '🔔 Player changed: Alpha (#ABC) (1/1)\n• Trophies: 100 → 120');
  assert.ok(parts[0].content.length <= DEFAULT_NOTIFICATION_PART_LIMIT);
});

test('splits at complete change-line boundaries and preserves every line', () => {
  const changes = Array.from({ length: 120 }, (_, i) => `• Field ${i + 1}: old-${i + 1} → new-${i + 1}`);
  const sourceBody = changes.join('\n');
  const parts = splitNotificationContent(`🔔 Player data changed\n${sourceBody}`);
  assert.ok(parts.length > 1);
  assert.equal(reconstructBody(parts), sourceBody);
  assert.deepEqual(parts.map((part) => part.index), parts.map((_, i) => i + 1));
  for (const part of parts) {
    assert.equal(part.total, parts.length);
    assert.ok(part.content.includes(`(${part.index}/${parts.length})`));
    assert.ok(part.content.length <= DEFAULT_NOTIFICATION_PART_LIMIT);
  }
});

test('preserves blank lines across chunk boundaries', () => {
  const body = 'first change\n\nsecond change\n\nthird change';
  const parts = splitNotificationContent(`🔔 Event\n${body}`, { maxChars: 256 });
  assert.equal(reconstructBody(parts), body);
});

test('normalizes CRLF without dropping lines', () => {
  const parts = splitNotificationContent('🔔 Event\r\nfirst\r\nsecond');
  assert.equal(reconstructBody(parts), 'first\nsecond');
});

test('fails explicitly on a single line that cannot fit', () => {
  const tooLong = `🔔 Event\n${'x'.repeat(500)}`;
  assert.throws(() => splitNotificationContent(tooLong, { maxChars: 256 }), /single notification line/);
});

test('fails instead of silently dropping parts above the configured cap', () => {
  const body = Array.from({ length: 20 }, (_, i) => `line-${i}-${'x'.repeat(30)}`).join('\n');
  assert.throws(() => splitNotificationContent(`🔔 Event\n${body}`, { maxChars: 256, maxParts: 2 }), /Nothing was truncated/);
});

test('part identity is deterministic and unique per target and part', () => {
  const first = notificationPartIdentity('event123', 'dm:user1', 1);
  assert.equal(first, notificationPartIdentity('event123', 'dm:user1', 1));
  assert.notEqual(first, notificationPartIdentity('event123', 'dm:user1', 2));
  assert.notEqual(first, notificationPartIdentity('event123', 'dm:user2', 1));
  assert.throws(() => notificationPartIdentity('', 'dm:user1', 1), /eventId/);
  assert.throws(() => notificationPartIdentity('event123', 'dm:user1', MAX_NOTIFICATION_PARTS + 1), /partIndex/);
});
