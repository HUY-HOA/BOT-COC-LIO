import { describe, it, expect } from "vitest";
import { env } from "cloudflare:workers";

const GUILD_ID = "123456789012345678";
const CHANNEL_ONE = "223456789012345678";
const CHANNEL_TWO = "423456789012345678";
const USER_ONE = "123456789012345678";
const USER_TWO = "323456789012345678";
const PLAYER_TAG = "#2P0";
const CLAN_TAG = "#2P0";

async function createGateway(label) {
  return env.BOT_GATEWAY.getByName(label + "-" + crypto.randomUUID());
}

function playerProfile() {
  return {
    tag: PLAYER_TAG,
    name: "Shared Player",
    townHallLevel: 17,
    expLevel: 100,
    trophies: 5000,
    warStars: 10
  };
}

function clanProfile() {
  return {
    tag: CLAN_TAG,
    name: "Shared Clan",
    clanLevel: 5,
    members: 30,
    clanPoints: 12_000,
    warWins: 10
  };
}

function actor(userId, username, displayName) {
  return { userId, username, displayName };
}

describe("BOT-COC-LIO Durable Object per-user tracking ownership", () => {
  it("returns only each user's Player subscriptions and preserves the other subscriber when one unfollows", async () => {
    const stub = await createGateway("tracking-player-user-isolation");

    const first = await stub.trackPlayer(
      GUILD_ID,
      CHANNEL_ONE,
      playerProfile(),
      "vi",
      actor(USER_ONE, "player-one", "Player One")
    );
    const second = await stub.trackPlayer(
      GUILD_ID,
      CHANNEL_TWO,
      playerProfile(),
      "en",
      actor(USER_TWO, "player-two", "Player Two")
    );

    expect(first.added).toBe(true);
    expect(second.added).toBe(true);
    expect(second.count).toBe(1);
    expect(second.subscriberCount).toBe(2);

    const allBefore = await stub.getTrackedPlayers(GUILD_ID);
    const userOneBefore = await stub.getTrackedPlayers(GUILD_ID, USER_ONE);
    const userTwoBefore = await stub.getTrackedPlayers(GUILD_ID, USER_TWO);
    const unrelatedUser = await stub.getTrackedPlayers(GUILD_ID, "523456789012345678");

    expect(allBefore).toHaveLength(2);
    expect(new Set(allBefore.map(item => item.tag))).toEqual(new Set([PLAYER_TAG]));
    expect(userOneBefore).toHaveLength(1);
    expect(userOneBefore[0].subscriber.userId).toBe(USER_ONE);
    expect(userOneBefore[0].channelId).toBe(CHANNEL_ONE);
    expect(userTwoBefore).toHaveLength(1);
    expect(userTwoBefore[0].subscriber.userId).toBe(USER_TWO);
    expect(userTwoBefore[0].channelId).toBe(CHANNEL_TWO);
    expect(unrelatedUser).toHaveLength(0);

    expect(await stub.untrackPlayer(GUILD_ID, PLAYER_TAG, USER_ONE)).toBe(true);

    const remainingPlayers = await stub.getTrackedPlayers(GUILD_ID);
    const remainingUserOne = await stub.getTrackedPlayers(GUILD_ID, USER_ONE);
    const remainingUserTwo = await stub.getTrackedPlayers(GUILD_ID, USER_TWO);

    expect(remainingPlayers).toHaveLength(1);
    expect(remainingPlayers[0].subscriber.userId).toBe(USER_TWO);
    expect(remainingUserOne).toHaveLength(0);
    expect(remainingUserTwo).toHaveLength(1);
    expect(remainingUserTwo[0].channelId).toBe(CHANNEL_TWO);

    expect(await stub.untrackPlayer(GUILD_ID, PLAYER_TAG, USER_TWO)).toBe(true);
    expect(await stub.getTrackedPlayers(GUILD_ID)).toHaveLength(0);
  });

  it("returns only each user's Clan subscriptions and preserves the other subscriber when one unfollows", async () => {
    const stub = await createGateway("tracking-clan-user-isolation");

    const first = await stub.trackClan(
      GUILD_ID,
      CHANNEL_ONE,
      clanProfile(),
      "vi",
      actor(USER_ONE, "clan-one", "Clan One")
    );
    const second = await stub.trackClan(
      GUILD_ID,
      CHANNEL_TWO,
      clanProfile(),
      "en",
      actor(USER_TWO, "clan-two", "Clan Two")
    );

    expect(first.added).toBe(true);
    expect(second.added).toBe(true);
    expect(second.count).toBe(1);
    expect(second.subscriberCount).toBe(2);

    const allBefore = await stub.getTrackedClans(GUILD_ID);
    const userOneBefore = await stub.getTrackedClans(GUILD_ID, USER_ONE);
    const userTwoBefore = await stub.getTrackedClans(GUILD_ID, USER_TWO);
    const unrelatedUser = await stub.getTrackedClans(GUILD_ID, "523456789012345678");

    expect(allBefore).toHaveLength(2);
    expect(new Set(allBefore.map(item => item.tag))).toEqual(new Set([CLAN_TAG]));
    expect(userOneBefore).toHaveLength(1);
    expect(userOneBefore[0].subscriber.userId).toBe(USER_ONE);
    expect(userOneBefore[0].channelId).toBe(CHANNEL_ONE);
    expect(userTwoBefore).toHaveLength(1);
    expect(userTwoBefore[0].subscriber.userId).toBe(USER_TWO);
    expect(userTwoBefore[0].channelId).toBe(CHANNEL_TWO);
    expect(unrelatedUser).toHaveLength(0);

    expect(await stub.untrackClan(GUILD_ID, encodeURIComponent(CLAN_TAG), USER_ONE)).toBe(true);

    const remainingClans = await stub.getTrackedClans(GUILD_ID);
    const remainingUserOne = await stub.getTrackedClans(GUILD_ID, USER_ONE);
    const remainingUserTwo = await stub.getTrackedClans(GUILD_ID, USER_TWO);

    expect(remainingClans).toHaveLength(1);
    expect(remainingClans[0].subscriber.userId).toBe(USER_TWO);
    expect(remainingUserOne).toHaveLength(0);
    expect(remainingUserTwo).toHaveLength(1);
    expect(remainingUserTwo[0].channelId).toBe(CHANNEL_TWO);

    expect(await stub.untrackClan(GUILD_ID, encodeURIComponent(CLAN_TAG), USER_TWO)).toBe(true);
    expect(await stub.getTrackedClans(GUILD_ID)).toHaveLength(0);
  });

  it("does not let one user's invalid unsubscribe remove another user's Player subscription", async () => {
    const stub = await createGateway("tracking-player-invalid-unsubscribe");

    await stub.trackPlayer(
      GUILD_ID,
      CHANNEL_ONE,
      playerProfile(),
      "vi",
      actor(USER_ONE, "player-one", "Player One")
    );

    expect(await stub.untrackPlayer(GUILD_ID, PLAYER_TAG, USER_TWO)).toBe(false);

    const items = await stub.getTrackedPlayers(GUILD_ID);
    expect(items).toHaveLength(1);
    expect(items[0].subscriber.userId).toBe(USER_ONE);
  });

  it("does not let one user's invalid unsubscribe remove another user's Clan subscription", async () => {
    const stub = await createGateway("tracking-clan-invalid-unsubscribe");

    await stub.trackClan(
      GUILD_ID,
      CHANNEL_ONE,
      clanProfile(),
      "vi",
      actor(USER_ONE, "clan-one", "Clan One")
    );

    expect(await stub.untrackClan(GUILD_ID, encodeURIComponent(CLAN_TAG), USER_TWO)).toBe(false);

    const items = await stub.getTrackedClans(GUILD_ID);
    expect(items).toHaveLength(1);
    expect(items[0].subscriber.userId).toBe(USER_ONE);
  });

  it("fails closed when Player untrack has no valid Discord user ID", async () => {
    const stub = await createGateway("tracking-player-missing-actor");
    await stub.trackPlayer(GUILD_ID, CHANNEL_ONE, playerProfile(), "vi", actor(USER_ONE, "one", "One"));
    await stub.trackPlayer(GUILD_ID, CHANNEL_TWO, playerProfile(), "en", actor(USER_TWO, "two", "Two"));

    expect(await stub.untrackPlayer(GUILD_ID, PLAYER_TAG)).toBe(false);
    const remaining = await stub.getTrackedPlayers(GUILD_ID);
    expect(remaining).toHaveLength(2);
    expect(new Set(remaining.map(item => item.subscriber.userId))).toEqual(new Set([USER_ONE, USER_TWO]));
  });

  it("fails closed when Clan untrack has no valid Discord user ID", async () => {
    const stub = await createGateway("tracking-clan-missing-actor");
    await stub.trackClan(GUILD_ID, CHANNEL_ONE, clanProfile(), "vi", actor(USER_ONE, "one", "One"));
    await stub.trackClan(GUILD_ID, CHANNEL_TWO, clanProfile(), "en", actor(USER_TWO, "two", "Two"));

    expect(await stub.untrackClan(GUILD_ID, encodeURIComponent(CLAN_TAG))).toBe(false);
    const remaining = await stub.getTrackedClans(GUILD_ID);
    expect(remaining).toHaveLength(2);
    expect(new Set(remaining.map(item => item.subscriber.userId))).toEqual(new Set([USER_ONE, USER_TWO]));
  });

  it("keeps explicit shared-secret control-plane removal available", async () => {
    const stub = await createGateway("tracking-explicit-control-removal");
    await stub.trackPlayer(GUILD_ID, CHANNEL_ONE, playerProfile(), "vi", actor(USER_ONE, "one", "One"));
    await stub.trackPlayer(GUILD_ID, CHANNEL_TWO, playerProfile(), "en", actor(USER_TWO, "two", "Two"));

    expect(await stub.untrackPlayer(GUILD_ID, PLAYER_TAG, "", { allowAll: true })).toBe(true);
    expect(await stub.getTrackedPlayers(GUILD_ID)).toHaveLength(0);
  });
});
