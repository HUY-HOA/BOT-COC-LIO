import test from "node:test";
import assert from "node:assert/strict";
import {
  buildChangeNotificationEventId,
  buildTrackingDeliveryNonce,
  getDeliveryFailurePolicy,
  summarizeDeliveryTargets
} from "../src/notifications/delivery_policy.js";

test("delivery nonce is stable for the same event and target", async () => {
  const first = await buildTrackingDeliveryNonce("0123456789abcdef01234567", "dm:123456789012345678");
  const second = await buildTrackingDeliveryNonce("0123456789abcdef01234567", "dm:123456789012345678");

  assert.equal(first, second);
  assert.match(first, /^[a-f0-9]{24}$/);
});

test("delivery nonce differs for distinct target IDs", async () => {
  const dm = await buildTrackingDeliveryNonce("0123456789abcdef01234567", "dm:123456789012345678");
  const owner = await buildTrackingDeliveryNonce("0123456789abcdef01234567", "owner-channel");

  assert.notEqual(dm, owner);
});

test("transient server errors use bounded exponential backoff", () => {
  const now = 1_000_000;
  const first = getDeliveryFailurePolicy(new Error("Discord API error (code 500)"), 1, now);
  const second = getDeliveryFailurePolicy(new Error("Discord API error (code 503)"), 2, now);
  const fifth = getDeliveryFailurePolicy(new Error("Discord API error (code 520)"), 5, now);

  assert.equal(first.permanent, false);
  assert.equal(first.statusCode, 500);
  assert.equal(first.retryDelay, 60_000);
  assert.equal(first.nextAttemptAt, now + 60_000);
  assert.equal(second.retryDelay, 120_000);
  assert.equal(fifth.retryDelay, 900_000);
  assert.equal(fifth.nextAttemptAt, now + 900_000);
});

test("429 rate limits remain retryable", () => {
  const result = getDeliveryFailurePolicy(new Error("Discord API error (code 429)"), 7, 5000);

  assert.equal(result.permanent, false);
  assert.equal(result.statusCode, 429);
  assert.equal(result.nextAttemptAt, 905_000);
});


test("429 retry honors Discord Retry-After even when it exceeds exponential backoff", () => {
  const now = 5_000;
  const error = new Error("Discord rate limit");
  error.status = 429;
  error.retryAfterMs = 120_000;
  const result = getDeliveryFailurePolicy(error, 1, now);

  assert.equal(result.permanent, false);
  assert.equal(result.statusCode, 429);
  assert.equal(result.retryDelay, 120_000);
  assert.equal(result.nextAttemptAt, now + 120_000);
});

test("invalid Retry-After values cannot create unbounded retry delays", () => {
  const now = 5_000;
  const error = new Error("Discord rate limit");
  error.status = 429;
  error.retryAfterMs = 9_999_999_999;
  const result = getDeliveryFailurePolicy(error, 1, now);

  assert.equal(result.retryDelay, 24 * 60 * 60 * 1000);
  assert.equal(result.nextAttemptAt, now + 24 * 60 * 60 * 1000);
});

test("permanent client errors fail immediately except 429", () => {
  for (const code of [400, 401, 403, 404, 422]) {
    const result = getDeliveryFailurePolicy(new Error("Discord API error (code " + code + ")"), 1, 5000);
    assert.equal(result.permanent, true, "status " + code);
    assert.equal(result.nextAttemptAt, 0);
  }
});

test("DM blocked and missing permissions fail permanently", () => {
  for (const message of [
    "Cannot send messages to this user (50007)",
    "Discord API error: missing access",
    "Discord API error: missing permissions"
  ]) {
    const result = getDeliveryFailurePolicy(new Error(message), 1, 5000);
    assert.equal(result.permanent, true, message);
    assert.equal(result.nextAttemptAt, 0);
  }
});

test("a target becomes permanently failed after eight attempts", () => {
  const result = getDeliveryFailurePolicy(new Error("Network timeout"), 8, 5000);

  assert.equal(result.permanent, true);
  assert.equal(result.nextAttemptAt, 0);
});

test("delivery result is delivered when every terminal target was delivered", () => {
  assert.equal(summarizeDeliveryTargets([
    { state: "delivered" },
    { state: "delivered" }
  ]), "delivered");
});

test("delivery result is partial when delivery succeeded and another target failed", () => {
  assert.equal(summarizeDeliveryTargets([
    { state: "delivered" },
    { state: "failed" },
    { state: "cancelled" }
  ]), "partial");
});

test("delivery result is failed when every active destination failed", () => {
  assert.equal(summarizeDeliveryTargets([
    { state: "failed" },
    { state: "cancelled" }
  ]), "failed");
});

test("delivery result is cancelled when no destination was delivered or failed", () => {
  assert.equal(summarizeDeliveryTargets([
    { state: "cancelled" },
    { state: "cancelled" }
  ]), "cancelled");
  assert.equal(summarizeDeliveryTargets([]), "cancelled");
});

test("the same snapshot transition produces a stable event ID", async () => {
  const transition = {
    kind: "player",
    guildId: "123456789012345678",
    tag: "#2P0",
    previousLastPollAt: 1000,
    previousSnapshot: { expLevel: 200, trophies: 5000 },
    nextSnapshot: { expLevel: 201, trophies: 5100 }
  };

  const first = await buildChangeNotificationEventId(transition);
  const second = await buildChangeNotificationEventId(transition);

  assert.equal(first, second);
  assert.match(first, /^[a-f0-9]{24}$/);
});

test("different snapshot transitions produce different event IDs", async () => {
  const base = {
    kind: "player",
    guildId: "123456789012345678",
    tag: "#2P0",
    previousLastPollAt: 1000,
    previousSnapshot: { expLevel: 200, trophies: 5000 },
    nextSnapshot: { expLevel: 201, trophies: 5100 }
  };

  const changedSnapshot = await buildChangeNotificationEventId({
    ...base,
    nextSnapshot: { expLevel: 202, trophies: 5100 }
  });
  const changedPollTime = await buildChangeNotificationEventId({
    ...base,
    previousLastPollAt: 2000
  });
  const changedKind = await buildChangeNotificationEventId({
    ...base,
    kind: "clan"
  });

  assert.notEqual(await buildChangeNotificationEventId(base), changedSnapshot);
  assert.notEqual(await buildChangeNotificationEventId(base), changedPollTime);
  assert.notEqual(await buildChangeNotificationEventId(base), changedKind);
});

