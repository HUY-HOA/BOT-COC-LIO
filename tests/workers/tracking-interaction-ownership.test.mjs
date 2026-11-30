import { describe, it, expect } from "vitest";
import { env } from "cloudflare:workers";
import { http, HttpResponse } from "msw";
import worker from "../../worker/index.js";
import { network } from "./network.js";

const GUILD_ID = "923456789012345678";
const CHANNEL_ONE = "223456789012345678";
const CHANNEL_TWO = "423456789012345678";
const USER_ONE = "123456789012345678";
const USER_TWO = "323456789012345678";
const APPLICATION_ID = "523456789012345678";
const BOT_TOKEN = "mock-tracking-ownership-bot-token";
const PLAYER_TAG = "#2P0";
const CLAN_TAG = "#2P0";

let signingKeyPair;
let publicKeyHex;

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, "0")).join("");
}

async function ensureSigningKey() {
  if (signingKeyPair) return;
  signingKeyPair = await crypto.subtle.generateKey(
    { name: "Ed25519" },
    true,
    ["sign", "verify"]
  );
  publicKeyHex = toHex(await crypto.subtle.exportKey("raw", signingKeyPair.publicKey));
}

function makeInteraction(userId, customId, values = []) {
  return {
    type: 3,
    application_id: APPLICATION_ID,
    token: "mock-tracking-interaction-" + String(userId || "missing"),
    version: 1,
    locale: "en-US",
    guild_id: GUILD_ID,
    channel_id: CHANNEL_ONE,
    ...(userId ? {
      user: {
        id: userId,
        username: userId === USER_ONE ? "subscriber-one" : "subscriber-two",
        global_name: userId === USER_ONE ? "Subscriber One" : "Subscriber Two"
      }
    } : {}),
    message: { flags: 0, components: [] },
    data: {
      component_type: values.length ? 3 : 2,
      custom_id: customId,
      ...(values.length ? { values } : {})
    }
  };
}

async function signedRequest(interaction) {
  await ensureSigningKey();
  const bodyText = JSON.stringify(interaction);
  const bodyBytes = new TextEncoder().encode(bodyText);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const timestampBytes = new TextEncoder().encode(timestamp);
  const message = new Uint8Array(timestampBytes.length + bodyBytes.length);
  message.set(timestampBytes);
  message.set(bodyBytes, timestampBytes.length);
  const signature = await crypto.subtle.sign(
    { name: "Ed25519" },
    signingKeyPair.privateKey,
    message
  );
  return new Request("https://bot.example/discord/interactions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-Signature-Ed25519": toHex(signature),
      "X-Signature-Timestamp": timestamp
    },
    body: bodyText
  });
}

function makeRuntimeEnv() {
  return Object.assign(Object.create(env), {
    DISCORD_BOT_TOKEN: BOT_TOKEN,
    DISCORD_PUBLIC_KEY: publicKeyHex,
    DISCORD_APPLICATION_ID: APPLICATION_ID
  });
}

async function callInteraction(userId, customId, values = []) {
  const request = await signedRequest(makeInteraction(userId, customId, values));
  const pending = [];
  const response = await worker.fetch(request, makeRuntimeEnv(), {
    waitUntil(promise) { pending.push(Promise.resolve(promise)); }
  });
  const immediatePayload = await response.json();
  await Promise.all(pending);
  return { response, immediatePayload };
}

function installDiscordPresentationHandlers(patches) {
  network.use(
    http.get("https://discord.com/api/v10/channels/:channelId", ({ params }) => {
      const channelId = String(params.channelId);
      const name = channelId === CHANNEL_ONE ? "private-channel-one" : "private-channel-two";
      return HttpResponse.json({ id: channelId, name, type: 0, guild_id: GUILD_ID });
    }),
    http.patch(
      "https://discord.com/api/v10/webhooks/:applicationId/:token/messages/@original",
      async ({ request }) => {
        patches.push(await request.json());
        return HttpResponse.json({ id: "723456789012345678" });
      }
    )
  );
}

async function seedSharedTracking() {
  const gateway = env.BOT_GATEWAY.getByName("primary");
  const player = {
    tag: PLAYER_TAG,
    name: "Shared Player",
    townHallLevel: 17,
    expLevel: 100,
    trophies: 5000,
    warStars: 10
  };
  const clan = {
    tag: CLAN_TAG,
    name: "Shared Clan",
    clanLevel: 5,
    members: 30,
    clanPoints: 12000,
    warWins: 10
  };

  await gateway.trackPlayer(GUILD_ID, CHANNEL_ONE, player, "vi", {
    userId: USER_ONE, username: "subscriber-one", displayName: "Subscriber One"
  });
  await gateway.trackPlayer(GUILD_ID, CHANNEL_TWO, player, "en", {
    userId: USER_TWO, username: "subscriber-two", displayName: "Subscriber Two"
  });
  await gateway.trackClan(GUILD_ID, CHANNEL_ONE, clan, "vi", {
    userId: USER_ONE, username: "subscriber-one", displayName: "Subscriber One"
  });
  await gateway.trackClan(GUILD_ID, CHANNEL_TWO, clan, "en", {
    userId: USER_TWO, username: "subscriber-two", displayName: "Subscriber Two"
  });
  return gateway;
}

function payloadText(payload) {
  const values = [];
  if (typeof payload?.content === "string") values.push(payload.content);
  for (const embed of Array.isArray(payload?.embeds) ? payload.embeds : []) {
    if (embed?.title) values.push(String(embed.title));
    if (embed?.description) values.push(String(embed.description));
    for (const field of Array.isArray(embed?.fields) ? embed.fields : []) {
      if (field?.name) values.push(String(field.name));
      if (field?.value) values.push(String(field.value));
    }
  }
  const walk = item => {
    if (!item || typeof item !== "object") return;
    if (typeof item.content === "string") values.push(item.content);
    if (Array.isArray(item.components)) item.components.forEach(walk);
    if (item.accessory) walk(item.accessory);
  };
  walk(payload);
  return values.join("\n");
}

describe("BOT-COC-LIO Discord tracking interaction ownership", () => {
  it("renders only the requesting user's Player subscription", async () => {
    await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    const first = await callInteraction(USER_ONE, "coc_tracked_players_open");
    const second = await callInteraction(USER_TWO, "coc_tracked_players_open");
    const firstText = payloadText(patches[0]);
    const secondText = payloadText(patches[1]);

    expect(first.response.status).toBe(200);
    expect(second.response.status).toBe(200);
    expect(patches).toHaveLength(2);
    expect(firstText).toContain("Shared Player");
    expect(firstText).toContain("private-channel-one");
    expect(firstText).not.toContain("private-channel-two");
    expect(secondText).toContain("Shared Player");
    expect(secondText).toContain("private-channel-two");
    expect(secondText).not.toContain("private-channel-one");
  });

  it("renders only the requesting user's Clan subscription", async () => {
    await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    const first = await callInteraction(USER_ONE, "coc_tracked_clans_open");
    const second = await callInteraction(USER_TWO, "coc_tracked_clans_open");
    const firstText = payloadText(patches[0]);
    const secondText = payloadText(patches[1]);

    expect(first.response.status).toBe(200);
    expect(second.response.status).toBe(200);
    expect(patches).toHaveLength(2);
    expect(firstText).toContain("Shared Clan");
    expect(firstText).toContain("private-channel-one");
    expect(firstText).not.toContain("private-channel-two");
    expect(secondText).toContain("Shared Clan");
    expect(secondText).toContain("private-channel-two");
    expect(secondText).not.toContain("private-channel-one");
  });

  it("fails closed when a Player list interaction has no Discord user ID", async () => {
    await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    const result = await callInteraction(null, "coc_tracked_players_open");
    const text = payloadText(patches[0]);

    expect(result.response.status).toBe(200);
    expect(patches).toHaveLength(1);
    expect(text).toContain("Could not identify the Discord account");
    expect(text).not.toContain("Shared Player");
    expect(text).not.toContain("private-channel-one");
    expect(text).not.toContain("private-channel-two");
  });

  it("fails closed when a Clan list interaction has no Discord user ID", async () => {
    await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    const result = await callInteraction(null, "coc_tracked_clans_open");
    const text = payloadText(patches[0]);

    expect(result.response.status).toBe(200);
    expect(patches).toHaveLength(1);
    expect(text).toContain("Could not identify the Discord account");
    expect(text).not.toContain("Shared Clan");
    expect(text).not.toContain("private-channel-one");
    expect(text).not.toContain("private-channel-two");
  });

  it("a Player unfollow interaction removes only the requesting user's subscription", async () => {
    const gateway = await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    await callInteraction(USER_ONE, "coc_tracked_players_remove:0", [PLAYER_TAG]);
    const confirmation = await callInteraction(USER_ONE, "coc_tracked_players_remove_confirm:0:" + PLAYER_TAG);
    const firstUser = await gateway.getTrackedPlayers(GUILD_ID, USER_ONE);
    const secondUser = await gateway.getTrackedPlayers(GUILD_ID, USER_TWO);

    expect(confirmation.response.status).toBe(200);
    expect(firstUser).toHaveLength(0);
    expect(secondUser).toHaveLength(1);
    expect(secondUser[0].channelId).toBe(CHANNEL_TWO);
  });

  it("a Clan unfollow interaction removes only the requesting user's subscription", async () => {
    const gateway = await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    await callInteraction(USER_ONE, "coc_tracked_remove:0", [CLAN_TAG]);
    const confirmation = await callInteraction(USER_ONE, "coc_tracked_remove_confirm:0:" + CLAN_TAG);
    const firstUser = await gateway.getTrackedClans(GUILD_ID, USER_ONE);
    const secondUser = await gateway.getTrackedClans(GUILD_ID, USER_TWO);

    expect(confirmation.response.status).toBe(200);
    expect(firstUser).toHaveLength(0);
    expect(secondUser).toHaveLength(1);
    expect(secondUser[0].channelId).toBe(CHANNEL_TWO);
  });

  it("forces the Player tracking menu to remain ephemeral from a public message", async () => {
    await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    const result = await callInteraction(USER_ONE, "coc_menu:lookup", ["player_tracking_list"]);

    expect(result.response.status).toBe(200);
    expect(result.immediatePayload.type).toBe(5);
    expect(result.immediatePayload.data.flags).toBe(64);
    expect(patches).toHaveLength(1);
    expect(payloadText(patches[0])).toContain("Shared Player");
  });

  it("forces the Clan tracking menu to remain ephemeral from a public message", async () => {
    await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    const result = await callInteraction(USER_ONE, "coc_menu:clans", ["clan_tracking_list"]);

    expect(result.response.status).toBe(200);
    expect(result.immediatePayload.type).toBe(5);
    expect(result.immediatePayload.data.flags).toBe(64);
    expect(patches).toHaveLength(1);
    expect(payloadText(patches[0])).toContain("Shared Clan");
  });

  it("forces every tracked-list page interaction to remain ephemeral from a public message", async () => {
    await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    const result = await callInteraction(USER_ONE, "coc_tracked_players_page:0");

    expect(result.response.status).toBe(200);
    expect(result.immediatePayload.type).toBe(5);
    expect(result.immediatePayload.data.flags).toBe(64);
    expect(patches).toHaveLength(1);
    expect(payloadText(patches[0])).toContain("Shared Player");
  });

  it("forces Player change history from a public message into an ephemeral reply", async () => {
    await seedSharedTracking();
    const patches = [];
    installDiscordPresentationHandlers(patches);

    const result = await callInteraction(USER_ONE, "coc_player_tracking_history:" + PLAYER_TAG);

    expect(result.response.status).toBe(200);
    expect(result.immediatePayload.type).toBe(5);
    expect(result.immediatePayload.data.flags).toBe(64);
    expect(patches).toHaveLength(1);
  });

  it("forces the dashboard home button from a public message into an ephemeral reply", async () => {
    const patches = [];
    installDiscordPresentationHandlers(patches);

    const result = await callInteraction(USER_ONE, "coc_home");

    expect(result.response.status).toBe(200);
    expect(result.immediatePayload.type).toBe(5);
    expect(result.immediatePayload.data.flags).toBe(64);
    expect(patches).toHaveLength(1);
  });

  it("fails closed before personal read-before-write actions when the Discord user ID is missing or invalid", async () => {
    await seedSharedTracking();
    const scenarios = [
      ["coc_tracked_players_remove:0", [PLAYER_TAG]],
      ["coc_tracked_players_remove_confirm:0:" + PLAYER_TAG, []],
      ["coc_tracked_history:0", [CLAN_TAG]],
      ["coc_tracked_remove:0", [CLAN_TAG]],
      ["coc_tracked_remove_confirm:0:" + CLAN_TAG, []],
      ["coc_npref_toggle:player:" + PLAYER_TAG + ":heroes", []],
      ["coc_npref_all:player:" + PLAYER_TAG + ":0", []]
    ];

    for (const invalidUserId of ["", "not-a-discord-snowflake"]) {
      for (const [customId, values] of scenarios) {
        const patches = [];
        installDiscordPresentationHandlers(patches);
        const result = await callInteraction(invalidUserId, customId, values);
        expect(result.response.status).toBe(200);
        expect(result.immediatePayload.type).toBe(5);
        expect(result.immediatePayload.data.flags).toBe(64);
        expect(patches).toHaveLength(1);
        const visible = payloadText(patches[0]);
        expect(visible).toContain("Could not identify your Discord account");
        expect(visible).not.toContain("Shared Player");
        expect(visible).not.toContain("Shared Clan");
        expect(visible).not.toContain("private-channel-one");
        expect(visible).not.toContain("private-channel-two");
      }
    }

    const gateway = env.BOT_GATEWAY.getByName("primary");
    const players = await gateway.getTrackedPlayers(GUILD_ID);
    const clans = await gateway.getTrackedClans(GUILD_ID);
    expect(players).toHaveLength(2);
    expect(clans).toHaveLength(2);
    expect(players.every(item => item.subscriber.userId === USER_ONE || item.subscriber.userId === USER_TWO)).toBe(true);
    expect(clans.every(item => item.subscriber.userId === USER_ONE || item.subscriber.userId === USER_TWO)).toBe(true);
  });

});
