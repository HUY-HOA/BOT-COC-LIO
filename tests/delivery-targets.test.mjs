import test from "node:test";
import assert from "node:assert/strict";
import { buildTrackingDeliveryTargets } from "../src/notifications/delivery_targets.js";

test("owner channel receives one complete event while each DM receives its own filtered body", () => {
  const subscribers = [
    {
      userId: "123456789012345678",
      channelId: "223456789012345678",
      locale: "vi",
      content: "DM A: chỉ còn thông tin Anh hùng."
    },
    {
      userId: "323456789012345678",
      channelId: "423456789012345678",
      locale: "en",
      content: "DM B: only the War update remains."
    }
  ];
  const fullEvent = "FULL EVENT: War changed; Hero level changed; Clan details changed.";

  const targets = buildTrackingDeliveryTargets({
    subscribers,
    ownerChannelId: "523456789012345678",
    content: fullEvent,
    sanitizeIconUrl: () => "https://bot.example/icons/war.svg"
  });

  const dmTargets = targets.filter((target) => target.kind === "dm");
  const ownerTargets = targets.filter((target) => target.kind === "owner_channel");

  assert.equal(dmTargets.length, 2);
  assert.equal(ownerTargets.length, 1);
  assert.equal(dmTargets[0].destinationId, "123456789012345678");
  assert.match(dmTargets[0].content, /chỉ còn thông tin Anh hùng/);
  assert.doesNotMatch(dmTargets[0].content, /War changed/);
  assert.equal(dmTargets[1].destinationId, "323456789012345678");
  assert.match(dmTargets[1].content, /only the War update remains/);
  assert.doesNotMatch(dmTargets[1].content, /Hero level changed/);
  assert.equal(ownerTargets[0].destinationId, "523456789012345678");
  assert.equal(ownerTargets[0].content, fullEvent);
  assert.equal(ownerTargets[0].iconUrl, "https://bot.example/icons/war.svg");
});

test("owner channel still receives the event when there are no DM subscribers", () => {
  const targets = buildTrackingDeliveryTargets({
    subscribers: [],
    ownerChannelId: "523456789012345678",
    content: "Global event."
  });

  assert.deepEqual(targets.map((target) => ({
    kind: target.kind,
    destinationId: target.destinationId,
    content: target.content
  })), [{
    kind: "owner_channel",
    destinationId: "523456789012345678",
    content: "Global event."
  }]);
});

test("invalid or disabled owner channel does not suppress valid DMs", () => {
  const targets = buildTrackingDeliveryTargets({
    subscribers: [{
      userId: "123456789012345678",
      channelId: "223456789012345678",
      content: "Personal alert."
    }],
    ownerChannelId: "not-a-discord-channel",
    content: "Global alert."
  });

  assert.equal(targets.length, 1);
  assert.equal(targets[0].kind, "dm");
  assert.equal(targets[0].content.startsWith("Personal alert."), true);
});

test("duplicate subscriber IDs produce one DM target and do not duplicate owner target", () => {
  const targets = buildTrackingDeliveryTargets({
    subscribers: [
      { userId: "123456789012345678", channelId: "223456789012345678", content: "First DM." },
      { userId: "123456789012345678", channelId: "323456789012345678", content: "Duplicate DM." },
      { userId: "423456789012345678", channelId: "523456789012345678", content: "Second DM." }
    ],
    ownerChannelId: "623456789012345678",
    content: "One global event."
  });

  assert.equal(targets.filter((target) => target.kind === "dm").length, 2);
  assert.equal(targets.filter((target) => target.kind === "owner_channel").length, 1);
  assert.equal(targets.find((target) => target.id === "dm:123456789012345678").content.startsWith("First DM."), true);
});

test("legacy channel-only subscribers do not receive DMs but do not block owner alerts", () => {
  const targets = buildTrackingDeliveryTargets({
    subscribers: [{
      userId: "",
      channelId: "223456789012345678",
      content: "Legacy subscriber content."
    }],
    ownerChannelId: "523456789012345678",
    content: "Global event."
  });

  assert.deepEqual(targets.map((target) => target.kind), ["owner_channel"]);
});

test("delivery target content is bounded to Discord-safe lengths", () => {
  const targets = buildTrackingDeliveryTargets({
    subscribers: [{
      userId: "123456789012345678",
      channelId: "223456789012345678",
      content: "D".repeat(3000)
    }],
    ownerChannelId: "523456789012345678",
    content: "O".repeat(3000)
  });

  const dm = targets.find((target) => target.kind === "dm");
  const owner = targets.find((target) => target.kind === "owner_channel");
  assert.ok(dm.content.length <= 1950);
  assert.ok(owner.content.length <= 1950);
});

test("icon URL sanitizer is injected and applied once per event", () => {
  let calls = 0;
  const targets = buildTrackingDeliveryTargets({
    subscribers: [{
      userId: "123456789012345678",
      channelId: "223456789012345678",
      content: "Alert."
    }],
    ownerChannelId: "523456789012345678",
    content: "Global event.",
    iconUrl: "candidate-icon",
    sanitizeIconUrl(value) {
      calls++;
      return value === "candidate-icon" ? "https://safe.example/icon.svg" : "";
    }
  });

  assert.equal(calls, 1);
  assert.ok(targets.every((target) => target.iconUrl === "https://safe.example/icon.svg"));
});
