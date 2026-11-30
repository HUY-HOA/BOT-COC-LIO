/**
 * Pure durable-outbox target state transitions for multi-part notifications.
 * This module is not wired into Worker v298; it is a testable integration aid.
 */
import {
  notificationPartIdentity,
  splitNotificationContent,
} from './notification-chunking.mjs';

export function initializeNotificationTargetParts(target, fullContent, options = {}) {
  if (!target || typeof target !== 'object' || Array.isArray(target)) {
    throw new TypeError('target must be an object.');
  }
  if (typeof fullContent !== 'string' || !fullContent) {
    throw new TypeError('fullContent must be a non-empty string.');
  }

  if (Array.isArray(target.parts)) {
    if (target.sourceContent !== fullContent) {
      throw new Error('Notification content changed after part delivery was initialized. Create a new event revision.');
    }
    return target;
  }
  if (Number(target.partIndex || 0) !== 0) {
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
  if (!target || !Array.isArray(target.parts) || target.parts.length === 0) {
    throw new TypeError('target must have persisted non-empty parts.');
  }
  const index = Number(target.partIndex);
  if (!Number.isInteger(index) || index < 0 || index > target.parts.length) {
    throw new RangeError('target.partIndex is invalid.');
  }
  if (index === target.parts.length) return null;
  return {
    index: index + 1,
    total: target.parts.length,
    content: target.parts[index],
    nonceInput: notificationPartIdentity(String(eventId), String(target.id), index + 1),
  };
}

export function acknowledgeNotificationPart(target, expectedIndex, deliveredAt = Date.now()) {
  if (!target || !Array.isArray(target.parts)) throw new TypeError('target must have persisted parts.');
  const currentIndex = Number(target.partIndex);
  if (currentIndex !== expectedIndex) {
    throw new Error(`Stale part acknowledgement: expected ${currentIndex}, received ${expectedIndex}.`);
  }
  if (currentIndex < 0 || currentIndex >= target.parts.length) {
    throw new RangeError('No pending notification part to acknowledge.');
  }
  const nextIndex = currentIndex + 1;
  const completed = nextIndex === target.parts.length;
  return {
    ...target,
    partIndex: nextIndex,
    lastPartDeliveredAt: Number(deliveredAt),
    state: completed ? 'delivered' : 'pending',
    nextAttemptAt: 0,
    leaseUntil: 0,
    lastError: '',
  };
}

export function retryNotificationPart(target, nextAttemptAt, errorMessage = '') {
  if (!target || !Array.isArray(target.parts)) throw new TypeError('target must have persisted parts.');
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
