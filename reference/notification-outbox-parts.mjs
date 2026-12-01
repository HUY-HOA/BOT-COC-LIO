/**
 * Pure durable-outbox target state transitions for multi-part notifications.
 * This module is not wired into Worker v298; it is a testable integration aid.
 */
import {
  notificationPartIdentity,
  splitNotificationContent,
} from './notification-chunking.mjs';

function assertTarget(target) {
  if (!target || typeof target !== 'object' || Array.isArray(target)) {
    throw new TypeError('target must be an object.');
  }
}

function assertPersistedParts(target) {
  if (!Array.isArray(target.parts) || target.parts.length === 0) {
    throw new TypeError('target must have persisted non-empty parts.');
  }
  if (target.parts.some((part) => typeof part !== 'string' || part.length === 0)) {
    throw new TypeError('every persisted notification part must be a non-empty string.');
  }
  if (Number(target.partCount) !== target.parts.length) {
    throw new Error('Persisted partCount does not match parts.length.');
  }
  const index = Number(target.partIndex);
  if (!Number.isInteger(index) || index < 0 || index > target.parts.length) {
    throw new RangeError('target.partIndex is invalid.');
  }
}

/**
 * Convert one already-rendered v298 pending target into a one-part record.
 * The legacy content is kept byte-for-byte as one part: migration must not
 * re-render it, split it, or try to restore text that v298 previously clipped.
 * Callers must invoke this only for an undelivered legacy target.
 */
export function migrateLegacyNotificationTarget(target, legacyContent) {
  assertTarget(target);
  if (typeof legacyContent !== 'string' || legacyContent.length === 0) {
    throw new TypeError('legacyContent must be a non-empty string.');
  }
  if (Array.isArray(target.parts)) {
    assertPersistedParts(target);
    if (target.sourceContent !== legacyContent) {
      throw new Error('Legacy target already has different persisted part content.');
    }
    return target;
  }
  if (target.partIndex != null && Number(target.partIndex) !== 0) {
    throw new Error('Legacy target has a non-zero cursor without persisted parts.');
  }
  return {
    ...target,
    sourceContent: legacyContent,
    parts: [legacyContent],
    partIndex: 0,
    partCount: 1,
    legacySinglePart: true,
  };
}

export function initializeNotificationTargetParts(target, fullContent, options = {}) {
  assertTarget(target);
  if (typeof fullContent !== 'string' || !fullContent) {
    throw new TypeError('fullContent must be a non-empty string.');
  }

  if (Array.isArray(target.parts)) {
    assertPersistedParts(target);
    if (target.sourceContent !== fullContent) {
      throw new Error('Notification content changed after part delivery was initialized. Create a new event revision.');
    }
    return target;
  }
  if (target.partIndex != null && Number(target.partIndex) !== 0) {
    throw new Error('Target has a part cursor but no persisted parts; refusing to skip content.');
  }

  const parts = splitNotificationContent(fullContent, options).map((part) => part.content);
  return {
    ...target,
    sourceContent: fullContent,
    parts,
    partIndex: 0,
    partCount: parts.length,
    state: 'pending',
    nextAttemptAt: Number(target.nextAttemptAt || 0),
    lastError: '',
  };
}

export function getCurrentNotificationPart(target, eventId) {
  assertTarget(target);
  assertPersistedParts(target);
  if (typeof eventId !== 'string' || !eventId) throw new TypeError('eventId is required.');
  if (typeof target.id !== 'string' || !target.id) throw new TypeError('target.id is required.');
  const index = Number(target.partIndex);
  if (index === target.parts.length) return null;
  return {
    index: index + 1,
    total: target.parts.length,
    content: target.parts[index],
    nonceInput: notificationPartIdentity(eventId, target.id, index + 1),
  };
}

export function acknowledgeNotificationPart(target, expectedIndex, deliveredAt = Date.now()) {
  assertTarget(target);
  assertPersistedParts(target);
  const currentIndex = Number(target.partIndex);
  if (currentIndex !== expectedIndex) {
    throw new Error(`Stale part acknowledgement: expected ${currentIndex}, received ${expectedIndex}.`);
  }
  if (currentIndex < 0 || currentIndex >= target.parts.length) {
    throw new RangeError('No pending notification part to acknowledge.');
  }
  const timestamp = Number(deliveredAt);
  if (!Number.isFinite(timestamp) || timestamp < 0) {
    throw new RangeError('deliveredAt must be a non-negative timestamp.');
  }
  const nextIndex = currentIndex + 1;
  const completed = nextIndex === target.parts.length;
  return {
    ...target,
    partIndex: nextIndex,
    lastPartDeliveredAt: timestamp,
    state: completed ? 'delivered' : 'pending',
    nextAttemptAt: 0,
    leaseUntil: 0,
    lastError: '',
  };
}

export function retryNotificationPart(target, nextAttemptAt, errorMessage = '') {
  assertTarget(target);
  assertPersistedParts(target);
  const currentIndex = Number(target.partIndex);
  if (!Number.isInteger(currentIndex) || currentIndex < 0 || currentIndex >= target.parts.length) {
    throw new RangeError('No pending notification part to retry.');
  }
  const retryAt = Number(nextAttemptAt);
  if (!Number.isFinite(retryAt) || retryAt < 0) throw new RangeError('nextAttemptAt must be a non-negative timestamp.');
  return {
    ...target,
    state: 'pending',
    nextAttemptAt: retryAt,
    leaseUntil: 0,
    lastError: String(errorMessage || '').slice(0, 180),
  };
}
