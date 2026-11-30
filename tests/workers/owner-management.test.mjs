import { describe, it, expect } from "vitest";
import { env } from "cloudflare:workers";
import { http, HttpResponse } from "msw";
import worker from "../../worker/index.js";
import { network } from "./network.js";

const OWNER_ID = "123456789012345678";
const REGULAR_USER_ID = "323456789012345678";
const APPLICATION_ID = "423456789012345678";
const BOT_TOKEN = "mock-owner-gate-bot-token";

let signingKeyPair;
let publicKeyHex;

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), (value) => value.toString(16).padStart(2, "0")).join("");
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

async function signedInteractionRequest(interaction) {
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

function makeInteraction(userId, customId = "coc_owner_users_open", values = []) {
  return {
    type: 3,
    application_id: APPLICATION_ID,
    token: "mock-interaction-token-" + userId,
    version: 1,
    locale: "en-US",
    guild_id: "523456789012345678",
    channel_id: "623456789012345678",
    user: {
      id: userId,
      username: userId === OWNER_ID ? "bot-owner" : "regular-user",
      global_name: userId === OWNER_ID ? "Bot Owner" : "Regular User"
    },
    message: {
      flags: 0,
      components: []
    },
    data: {
      component_type: values.length ? 3 : 2,
      custom_id: customId,
      ...(values.length ? { values } : {})
    }
  };
}

function makeRuntimeEnv() {
  return Object.assign(Object.create(env), {
    DISCORD_BOT_TOKEN: BOT_TOKEN,
    DISCORD_PUBLIC_KEY: publicKeyHex,
    DISCORD_APPLICATION_ID: APPLICATION_ID
  });
}

async function callInteraction(userId, customId = "coc_owner_users_open", values = []) {
  const request = await signedInteractionRequest(makeInteraction(userId, customId, values));
  const pending = [];
  const executionContext = {
    waitUntil(promise) {
      pending.push(Promise.resolve(promise));
    }
  };

  const response = await worker.fetch(request, makeRuntimeEnv(), executionContext);
  const immediatePayload = await response.json();
  await Promise.all(pending);

  return { response, immediatePayload };
}

function messageText(payload) {
  const parts = [];
  if (typeof payload?.content === "string") parts.push(payload.content);

  for (const embed of Array.isArray(payload?.embeds) ? payload.embeds : []) {
    if (embed?.title) parts.push(String(embed.title));
    if (embed?.description) parts.push(String(embed.description));
    for (const field of Array.isArray(embed?.fields) ? embed.fields : []) {
      if (field?.name) parts.push(String(field.name));
      if (field?.value) parts.push(String(field.value));
    }
  }

  return parts.join("\n");
}

describe("BOT-COC-LIO owner controls through the Worker Interaction handler", () => {
  it("rejects a regular Discord user at the owner-only handler", async () => {
    const patches = [];
    const ownerLookups = [];

    network.use(
      http.get("https://discord.com/api/v10/oauth2/applications/@me", () => {
        ownerLookups.push("/oauth2/applications/@me");
        return HttpResponse.json({ owner: { id: OWNER_ID } });
      }),
      http.patch(
        "https://discord.com/api/v10/webhooks/:applicationId/:token/messages/@original",
        async ({ request }) => {
          patches.push(await request.json());
          return HttpResponse.json({ id: "723456789012345678" });
        }
      )
    );

    const { response, immediatePayload } = await callInteraction(REGULAR_USER_ID);
    const patchedText = messageText(patches[0]);

    expect(response.status).toBe(200);
    expect(immediatePayload.type).toBe(5);
    expect(immediatePayload.data.flags).toBe(64);
    expect(ownerLookups).toEqual(["/oauth2/applications/@me"]);
    expect(patches).toHaveLength(1);
    expect(patchedText).toContain("This section is available to the bot owner only.");
    expect(patchedText).not.toContain("USER ACTIVITY");
    expect(patches[0].allowed_mentions).toEqual({ parse: [] });
  });

  it("allows the verified application owner to open the user activity page", async () => {
    const patches = [];
    const ownerLookups = [];

    network.use(
      http.get("https://discord.com/api/v10/oauth2/applications/@me", () => {
        ownerLookups.push("/oauth2/applications/@me");
        return HttpResponse.json({ owner: { id: OWNER_ID } });
      }),
      http.patch(
        "https://discord.com/api/v10/webhooks/:applicationId/:token/messages/@original",
        async ({ request }) => {
          patches.push(await request.json());
          return HttpResponse.json({ id: "823456789012345678" });
        }
      )
    );

    const { response, immediatePayload } = await callInteraction(OWNER_ID);
    const patchedText = messageText(patches[0]);

    expect(response.status).toBe(200);
    expect(immediatePayload.type).toBe(5);
    expect(immediatePayload.data.flags).toBe(64);
    expect(ownerLookups.length).toBeLessThanOrEqual(1); // Positive owner cache may avoid a second lookup.

    expect(patches).toHaveLength(1);
    expect(patchedText).toContain("USER ACTIVITY");
    expect(patchedText).toContain("Recorded users");
    expect(patchedText).not.toContain("This section is available to the bot owner only.");
    expect(patches[0].allowed_mentions).toEqual({ parse: [] });
  });

  it("rejects a tampered interaction body before checking owner identity", async () => {
    await ensureSigningKey();
    const interaction = makeInteraction(REGULAR_USER_ID);
    const request = await signedInteractionRequest(interaction);
    const tamperedBody = JSON.stringify({ ...interaction, user: { id: OWNER_ID } });
    const tamperedRequest = new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body: tamperedBody
    });

    const response = await worker.fetch(tamperedRequest, makeRuntimeEnv(), {
      waitUntil() {}
    });

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("Invalid signature");
  });

  it("prevents a regular user from clearing the global alert channel", async () => {
    const gateway = env.BOT_GATEWAY.getByName("primary");
    await gateway.setOwnerNotificationChannel("523456789012345678");
    const patches = [];

    network.use(
      http.get("https://discord.com/api/v10/oauth2/applications/@me", () =>
        HttpResponse.json({ owner: { id: OWNER_ID } })
      ),
      http.patch(
        "https://discord.com/api/v10/webhooks/:applicationId/:token/messages/@original",
        async ({ request }) => {
          patches.push(await request.json());
          return HttpResponse.json({ id: "923456789012345678" });
        }
      )
    );

    await callInteraction(REGULAR_USER_ID, "coc_owner_alert_channel_clear");

    expect(await gateway.getOwnerNotificationChannel()).toBe("523456789012345678");
    expect(patches).toHaveLength(1);
    expect(messageText(patches[0])).toContain("Only the bot owner can change the global alert channel.");
  });

  it("prevents a regular user from replacing the global alert channel", async () => {
    const gateway = env.BOT_GATEWAY.getByName("primary");
    await gateway.setOwnerNotificationChannel("523456789012345678");
    const patches = [];
    let selectedChannelLookups = 0;

    network.use(
      http.get("https://discord.com/api/v10/oauth2/applications/@me", () =>
        HttpResponse.json({ owner: { id: OWNER_ID } })
      ),
      http.get("https://discord.com/api/v10/channels/:channelId", () => {
        selectedChannelLookups++;
        return HttpResponse.json({
          id: "723456789012345678",
          guild_id: "523456789012345678",
          type: 0
        });
      }),
      http.patch(
        "https://discord.com/api/v10/webhooks/:applicationId/:token/messages/@original",
        async ({ request }) => {
          patches.push(await request.json());
          return HttpResponse.json({ id: "923456789012345678" });
        }
      )
    );

    await callInteraction(
      REGULAR_USER_ID,
      "coc_owner_alert_channel_select",
      ["723456789012345678"]
    );

    expect(selectedChannelLookups).toBe(0);
    expect(await gateway.getOwnerNotificationChannel()).toBe("523456789012345678");
    expect(patches).toHaveLength(1);
    expect(messageText(patches[0])).toContain("Only the bot owner can change the global alert channel.");
  });

  it("prevents a regular user from opening the all-system tracking view", async () => {
    const patches = [];

    network.use(
      http.get("https://discord.com/api/v10/oauth2/applications/@me", () =>
        HttpResponse.json({ owner: { id: OWNER_ID } })
      ),
      http.patch(
        "https://discord.com/api/v10/webhooks/:applicationId/:token/messages/@original",
        async ({ request }) => {
          patches.push(await request.json());
          return HttpResponse.json({ id: "923456789012345678" });
        }
      )
    );

    await callInteraction(REGULAR_USER_ID, "coc_owner_tracking_open:players");

    expect(patches).toHaveLength(1);
    expect(messageText(patches[0])).toContain("This tracking view is available to the bot owner only.");
    expect(messageText(patches[0])).not.toContain("Villages currently tracked by the bot");
  });

  it("allows the verified owner to set a validated global alert channel", async () => {
    const gateway = env.BOT_GATEWAY.getByName("primary");
    const selectedChannel = "723456789012345678";
    const channelLookups = [];
    const patches = [];

    await gateway.setOwnerNotificationChannel("");

    network.use(
      http.get("https://discord.com/api/v10/oauth2/applications/@me", () =>
        HttpResponse.json({ owner: { id: OWNER_ID } })
      ),
      http.get("https://discord.com/api/v10/channels/:channelId", ({ params }) => {
        channelLookups.push(String(params.channelId));
        return HttpResponse.json({
          id: String(params.channelId),
          guild_id: "523456789012345678",
          type: 0,
          name: "coc-alerts"
        });
      }),
      http.patch(
        "https://discord.com/api/v10/webhooks/:applicationId/:token/messages/@original",
        async ({ request }) => {
          patches.push(await request.json());
          return HttpResponse.json({ id: "923456789012345678" });
        }
      )
    );

    await callInteraction(OWNER_ID, "coc_owner_alert_channel_select", [selectedChannel]);

    expect(await gateway.getOwnerNotificationChannel()).toBe(selectedChannel);
    expect(channelLookups).toContain(selectedChannel);
    expect(patches).toHaveLength(1);
    expect(messageText(patches[0])).toContain("coc-alerts");
    expect(messageText(patches[0])).not.toContain("Only the bot owner can change the global alert channel.");
  });

});
