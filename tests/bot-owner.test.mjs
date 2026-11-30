import test from "node:test";
import assert from "node:assert/strict";
import { createBotOwnerAuthorizer } from "../src/security/bot_owner.js";

const OWNER_ID = "123456789012345678";
const TEAM_OWNER_ID = "223456789012345678";
const OTHER_USER_ID = "323456789012345678";
const TOKEN_ENV = { DISCORD_BOT_TOKEN: "mock-discord-bot-token" };

function userInteraction(userId = OWNER_ID) {
  return { user: { id: userId } };
}

test("owner authorizer requires a Discord API request function", () => {
  assert.throws(() => createBotOwnerAuthorizer(), TypeError);
});

test("rejects missing, malformed users and missing bot token without a network request", async () => {
  let requests = 0;
  const authorizer = createBotOwnerAuthorizer({
    discordRequest: async () => {
      requests++;
      return { owner: { id: OWNER_ID } };
    }
  });

  assert.equal(await authorizer.isOwner({}, TOKEN_ENV), false);
  assert.equal(await authorizer.isOwner(userInteraction("bad-id"), TOKEN_ENV), false);
  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), {}), false);
  assert.equal(requests, 0);
});

test("recognizes the application owner from the OAuth2 endpoint and caches it", async () => {
  let calls = [];
  let clock = 1000;
  const authorizer = createBotOwnerAuthorizer({
    now: () => clock,
    discordRequest: async (_env, path) => {
      calls.push(path);
      return { owner: { id: OWNER_ID } };
    }
  });

  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), true);
  assert.deepEqual(calls, ["/oauth2/applications/@me"]);
  assert.equal(authorizer.isCachedOwner(OWNER_ID), true);
  assert.equal(authorizer.isCachedOwner(OTHER_USER_ID), false);

  clock += 9 * 60 * 1000;
  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), true);
  assert.equal(calls.length, 1, "positive cache should avoid another Discord request");
});

test("recognizes a team application owner", async () => {
  const authorizer = createBotOwnerAuthorizer({
    discordRequest: async () => ({ team: { owner_user_id: TEAM_OWNER_ID } })
  });

  assert.equal(await authorizer.isOwner(userInteraction(TEAM_OWNER_ID), TOKEN_ENV), true);
  assert.equal(authorizer.isCachedOwner(TEAM_OWNER_ID), true);
});

test("falls back to the canonical Application Resource endpoint when owner is absent", async () => {
  const calls = [];
  const authorizer = createBotOwnerAuthorizer({
    discordRequest: async (_env, path) => {
      calls.push(path);
      return path === "/oauth2/applications/@me"
        ? { id: "application-without-owner" }
        : { owner: { id: OWNER_ID } };
    }
  });

  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), true);
  assert.deepEqual(calls, [
    "/oauth2/applications/@me",
    "/applications/@me"
  ]);
});

test("falls back to the canonical endpoint when the OAuth2 endpoint fails", async () => {
  const calls = [];
  const authorizer = createBotOwnerAuthorizer({
    discordRequest: async (_env, path) => {
      calls.push(path);
      if (path === "/oauth2/applications/@me") throw new Error("route unavailable");
      return { owner: { id: OWNER_ID } };
    }
  });

  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), true);
  assert.deepEqual(calls, [
    "/oauth2/applications/@me",
    "/applications/@me"
  ]);
});

test("negative cache lasts 30 seconds and then retries owner lookup", async () => {
  let clock = 10_000;
  let calls = 0;
  let hasOwner = false;
  const authorizer = createBotOwnerAuthorizer({
    now: () => clock,
    discordRequest: async () => {
      calls++;
      return hasOwner ? { owner: { id: OWNER_ID } } : {};
    }
  });

  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), false);
  assert.equal(calls, 2, "both endpoints should be queried if no owner is returned");

  hasOwner = true;
  clock += 29_999;
  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), false);
  assert.equal(calls, 2, "negative cache is still active");

  clock += 2;
  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), true);
  assert.equal(calls, 3, "positive owner returned from first endpoint after negative cache expires");
});

test("only valid Discord snowflake owner IDs are cached", async () => {
  const errors = [];
  const authorizer = createBotOwnerAuthorizer({
    onError: (message) => errors.push(message),
    discordRequest: async (_env, path) => path === "/oauth2/applications/@me"
      ? { owner: { id: "not-a-snowflake" } }
      : { team: { owner_user_id: "12345" } }
  });

  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), false);
  assert.equal(authorizer.isCachedOwner(OWNER_ID), false);
  assert.equal(errors.length, 0);
});

test("fails closed and negative-caches when both owner endpoints fail", async () => {
  let calls = 0;
  let clock = 50_000;
  const errors = [];
  const authorizer = createBotOwnerAuthorizer({
    now: () => clock,
    onError: (message) => errors.push(message),
    discordRequest: async () => {
      calls++;
      throw new Error("Discord unavailable");
    }
  });

  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), false);
  assert.equal(calls, 2);
  assert.equal(errors.length, 1);
  assert.equal(authorizer.isCachedOwner(OWNER_ID), false);

  clock += 10_000;
  assert.equal(await authorizer.isOwner(userInteraction(OWNER_ID), TOKEN_ENV), false);
  assert.equal(calls, 2, "negative cache should temporarily suppress repeated API calls");
});
