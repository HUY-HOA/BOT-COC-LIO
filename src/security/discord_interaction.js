const SIGNATURE_PATTERN = /^[0-9a-f]{128}$/i;
const PUBLIC_KEY_PATTERN = /^[0-9a-f]{64}$/i;
const TIMESTAMP_PATTERN = /^\d{10,13}$/;
const DEFAULT_MAX_SKEW_MS = 5 * 60 * 1e3;
export async function verifyDiscordInteractionRequest(request, body, publicKeyHex, now = Date.now(), maxSkewMs = DEFAULT_MAX_SKEW_MS) {
  try {
    const publicKey = String(publicKeyHex || "");
    if (!PUBLIC_KEY_PATTERN.test(publicKey)) return false;
    if (!(body instanceof Uint8Array)) return false;
    const signature = request?.headers?.get?.("X-Signature-Ed25519") || "";
    const timestamp = request?.headers?.get?.("X-Signature-Timestamp") || "";
    if (!SIGNATURE_PATTERN.test(signature) || !TIMESTAMP_PATTERN.test(timestamp)) return false;
    const timestampSeconds = Number(timestamp);
    const referenceTime = Number(now);
    const allowedSkew = Number(maxSkewMs);
    if (!Number.isSafeInteger(timestampSeconds) || !Number.isFinite(referenceTime) || referenceTime < 0 || !Number.isFinite(allowedSkew) || allowedSkew < 0 || Math.abs(referenceTime - timestampSeconds * 1e3) > allowedSkew) {
      return false;
    }
    const keyBytes = Uint8Array.from(publicKey.match(/../g), (value) => parseInt(value, 16));
    const signatureBytes = Uint8Array.from(signature.match(/../g), (value) => parseInt(value, 16));
    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "Ed25519" },
      false,
      ["verify"]
    );
    const timestampBytes = new TextEncoder().encode(timestamp);
    const message = new Uint8Array(timestampBytes.length + body.length);
    message.set(timestampBytes);
    message.set(body, timestampBytes.length);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, signatureBytes, message);
  } catch {
    return false;
  }
}
