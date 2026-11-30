/**
 * Convert a delivery failure into a bounded retry decision.
 * The caller persists the returned state and nextAttemptAt on the target.
 */
export function getDeliveryFailurePolicy(error, attempts, now = Date.now()) {
  const message = String(error?.message || error).slice(0, 180);
  const safeAttempts = Math.max(1, Math.floor(Number(attempts) || 1));
  const statusMatch = message.match(/\((?:mã|code)\s*(\d{3,5})\)/i);
  const explicitStatusCode = Number(error?.status);
  const statusCode = Number.isInteger(explicitStatusCode) && explicitStatusCode >= 100 && explicitStatusCode <= 599
    ? explicitStatusCode
    : statusMatch ? Number(statusMatch[1]) : 0;
  const retryAfterValue = Number(error?.retryAfterMs);
  const retryAfterMs = Number.isFinite(retryAfterValue) && retryAfterValue > 0
    ? Math.min(24 * 60 * 60 * 1000, Math.ceil(retryAfterValue))
    : 0;
  const permanent =
    safeAttempts >= 8 ||
    (statusCode >= 400 && statusCode < 500 && statusCode !== 429) ||
    /cannot send messages to this user|50007|missing access|missing permissions/i.test(message);
  const exponentialBackoff = Math.min(15 * 6e4, 6e4 * 2 ** Math.min(4, safeAttempts - 1));
  const retryDelay = Math.max(exponentialBackoff, statusCode === 429 ? retryAfterMs : 0);

  return {
    message,
    statusCode,
    permanent,
    retryDelay,
    nextAttemptAt: permanent ? 0 : Number(now) + retryDelay
  };
}

/**
 * Summarize terminal notification target states.
 * Cancelled targets do not count as failures; at least one delivery is
 * required for a fully/partially delivered result.
 */
export function summarizeDeliveryTargets(targets) {
  const items = Array.isArray(targets) ? targets : [];
  const delivered = items.filter((target) => target?.state === "delivered").length;
  const failed = items.filter((target) => target?.state === "failed").length;

  return delivered > 0
    ? failed > 0 ? "partial" : "delivered"
    : failed > 0 ? "failed" : "cancelled";
}

/**
 * Stable Discord nonce for a single event/target pair.
 */
export async function buildTrackingDeliveryNonce(eventId, targetId) {
  const source = String(eventId || "").slice(0, 64) + "|" + String(targetId || "").slice(0, 120);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return Array.from(new Uint8Array(digest))
    .slice(0, 12)
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Stable event identity derived only from the monitored snapshot transition.
 * Re-running the same poll result therefore reuses the same outbox event ID.
 */
export async function buildChangeNotificationEventId(input) {
  const payload = JSON.stringify({
    kind: String(input.kind || ""),
    guildId: String(input.guildId || ""),
    tag: String(input.tag || ""),
    previousLastPollAt: Number(input.previousLastPollAt || 0),
    previousSnapshot: input.previousSnapshot || {},
    nextSnapshot: input.nextSnapshot || {}
  });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest))
    .slice(0, 12)
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}
