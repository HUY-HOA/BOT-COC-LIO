import test from "node:test";
import assert from "node:assert/strict";
import { verifyDiscordInteractionRequest } from "../src/security/discord_interaction.js";

async function createSignedRequest(bodyText, timestampSeconds = Math.floor(Date.now() / 1000)) {
  const keyPair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const publicBytes = new Uint8Array(await crypto.subtle.exportKey("raw", keyPair.publicKey));
  const publicKeyHex = Array.from(publicBytes, (value) => value.toString(16).padStart(2, "0")).join("");
  const body = new TextEncoder().encode(bodyText);
  const timestamp = String(timestampSeconds);
  const timestampBytes = new TextEncoder().encode(timestamp);
  const message = new Uint8Array(timestampBytes.length + body.length);
  message.set(timestampBytes);
  message.set(body, timestampBytes.length);
  const signatureBytes = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, keyPair.privateKey, message));
  const signature = Array.from(signatureBytes, (value) => value.toString(16).padStart(2, "0")).join("");
  const request = new Request("https://bot.example/discord/interactions", {
    method: "POST",
    headers: {
      "X-Signature-Ed25519": signature,
      "X-Signature-Timestamp": timestamp
    }
  });
  return { request, body, publicKeyHex, signature, timestamp };
}

test("accepts a correctly signed Discord interaction request", async () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const signed = await createSignedRequest('{"type":1}', Math.floor(now / 1000));
  assert.equal(await verifyDiscordInteractionRequest(signed.request, signed.body, signed.publicKeyHex, now), true);
});

test("rejects a modified body", async () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const signed = await createSignedRequest('{"type":1}', Math.floor(now / 1000));
  const modified = new TextEncoder().encode('{"type":2}');
  assert.equal(await verifyDiscordInteractionRequest(signed.request, modified, signed.publicKeyHex, now), false);
});

test("rejects a tampered Ed25519 signature", async () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const signed = await createSignedRequest('{"type":1}', Math.floor(now / 1000));
  const changedSignature = signed.signature.slice(0, -2) + (signed.signature.endsWith("00") ? "01" : "00");
  const request = new Request("https://bot.example/discord/interactions", {
    method: "POST",
    headers: {
      "X-Signature-Ed25519": changedSignature,
      "X-Signature-Timestamp": signed.timestamp
    }
  });
  assert.equal(await verifyDiscordInteractionRequest(request, signed.body, signed.publicKeyHex, now), false);
});

test("rejects requests outside the default five-minute timestamp window", async () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const signed = await createSignedRequest('{"type":1}', timestamp);
  assert.equal(await verifyDiscordInteractionRequest(
    signed.request,
    signed.body,
    signed.publicKeyHex,
    timestamp * 1000 + 300_001
  ), false);
});

test("accepts a request exactly on a caller-specified skew boundary", async () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const signed = await createSignedRequest('{"type":1}', timestamp);
  assert.equal(await verifyDiscordInteractionRequest(
    signed.request,
    signed.body,
    signed.publicKeyHex,
    timestamp * 1000 + 1000,
    1000
  ), true);
});

test("rejects malformed public keys, signatures, and timestamps", async () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const signed = await createSignedRequest('{"type":1}', timestamp);
  assert.equal(await verifyDiscordInteractionRequest(signed.request, signed.body, "not-a-key", timestamp * 1000), false);

  const badSignature = new Request("https://bot.example/discord/interactions", {
    headers: {
      "X-Signature-Ed25519": "abcd",
      "X-Signature-Timestamp": signed.timestamp
    }
  });
  assert.equal(await verifyDiscordInteractionRequest(badSignature, signed.body, signed.publicKeyHex, timestamp * 1000), false);

  const badTimestamp = new Request("https://bot.example/discord/interactions", {
    headers: {
      "X-Signature-Ed25519": signed.signature,
      "X-Signature-Timestamp": "not-a-timestamp"
    }
  });
  assert.equal(await verifyDiscordInteractionRequest(badTimestamp, signed.body, signed.publicKeyHex, timestamp * 1000), false);
});

test("rejects missing headers and non-Uint8Array request bodies", async () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const signed = await createSignedRequest('{"type":1}', timestamp);
  const missingHeaders = new Request("https://bot.example/discord/interactions");
  assert.equal(await verifyDiscordInteractionRequest(missingHeaders, signed.body, signed.publicKeyHex, timestamp * 1000), false);
  assert.equal(await verifyDiscordInteractionRequest(signed.request, signed.body.buffer, signed.publicKeyHex, timestamp * 1000), false);
});

test("rejects negative or non-finite clock parameters", async () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const signed = await createSignedRequest('{"type":1}', timestamp);
  assert.equal(await verifyDiscordInteractionRequest(signed.request, signed.body, signed.publicKeyHex, -1), false);
  assert.equal(await verifyDiscordInteractionRequest(signed.request, signed.body, signed.publicKeyHex, timestamp * 1000, -1), false);
  assert.equal(await verifyDiscordInteractionRequest(signed.request, signed.body, signed.publicKeyHex, Number.NaN, 1000), false);
});
