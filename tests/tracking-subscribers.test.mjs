import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTrackingSubscribers, removeTrackingSubscriber } from "../src/tracking/subscribers.js";

const ONE = "123456789012345678";
const TWO = "223456789012345678";
const CHANNEL_ONE = "323456789012345678";
const CHANNEL_TWO = "423456789012345678";

function record() {
  return {
    subscribers: [
      { userId: ONE, channelId: CHANNEL_ONE, username: "one", locale: "vi" },
      { userId: TWO, channelId: CHANNEL_TWO, username: "two", locale: "en" }
    ]
  };
}

test("missing or invalid user identity cannot remove any subscriber", () => {
  for (const userId of ["", undefined, null, "not-a-discord-id"]) {
    const source = record();
    const before = normalizeTrackingSubscribers(source);
    const result = removeTrackingSubscriber(source, userId);
    assert.equal(result.removed, false);
    assert.deepEqual(
      result.subscribers.map(item => ({ userId: item.userId, channelId: item.channelId })),
      before.map(item => ({ userId: item.userId, channelId: item.channelId }))
    );
  }
});

test("a valid user can remove only their own subscription", () => {
  const result = removeTrackingSubscriber(record(), ONE);
  assert.equal(result.removed, true);
  assert.deepEqual(result.subscribers.map(item => item.userId), [TWO]);
});