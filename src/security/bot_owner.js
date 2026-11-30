const DISCORD_ID_PATTERN = /^[0-9]{16,22}$/;
const OWNER_LOOKUP_ENDPOINTS = [
  "/oauth2/applications/@me",
  "/applications/@me"
];
const POSITIVE_CACHE_TTL_MS = 10 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 30 * 1000;

/**
 * Create an application-owner authorizer with an isolate-local cache.
 *
 * The caller supplies the authenticated Discord API request function so this
 * module can be tested without a live bot token or Discord network access.
 */
export function createBotOwnerAuthorizer({
  discordRequest,
  now = Date.now,
  onError = (message) => console.error(message)
} = {}) {
  if (typeof discordRequest !== "function") {
    throw new TypeError("A Discord request function is required.");
  }
  if (typeof now !== "function") {
    throw new TypeError("A clock function is required.");
  }

  let cache = { ids: [], expiresAt: 0 };

  function isCachedOwner(userId, referenceTime = now()) {
    const id = String(userId || "");
    const time = Number(referenceTime);
    return Number.isFinite(time) &&
      cache.expiresAt > time &&
      cache.ids.includes(id);
  }

  async function isOwner(interaction, env) {
    const userId = String(interaction?.user?.id || interaction?.member?.user?.id || "");
    if (!DISCORD_ID_PATTERN.test(userId) || !env?.DISCORD_BOT_TOKEN) return false;

    const checkedAt = Number(now());
    if (!Number.isFinite(checkedAt) || checkedAt < 0) return false;
    if (cache.expiresAt > checkedAt) return cache.ids.includes(userId);

    try {
      let application = null;
      let lastError = null;

      // Preserve the existing lookup order and fallback behavior.
      for (const endpoint of OWNER_LOOKUP_ENDPOINTS) {
        try {
          application = await discordRequest(env, endpoint);
          if (application?.owner?.id || application?.team?.owner_user_id) break;
        } catch (error) {
          lastError = error;
        }
      }

      const ids = [
        application?.owner?.id,
        application?.team?.owner_user_id
      ]
        .filter(Boolean)
        .map(String)
        .filter((id) => DISCORD_ID_PATTERN.test(id));

      cache = {
        ids: [...new Set(ids)],
        expiresAt: checkedAt + (ids.length ? POSITIVE_CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS)
      };

      if (!ids.length && lastError) {
        onError(
          "BOT-COC-LIO owner verification could not read application owner: " +
          String(lastError?.message || lastError).slice(0, 160)
        );
      }

      return cache.ids.includes(userId);
    } catch (error) {
      cache = { ids: [], expiresAt: checkedAt + NEGATIVE_CACHE_TTL_MS };
      onError(
        "BOT-COC-LIO owner verification failed: " +
        String(error?.message || error).slice(0, 160)
      );
      return false;
    }
  }

  return Object.freeze({
    isOwner,
    isCachedOwner
  });
}
