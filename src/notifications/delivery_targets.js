const USER_ID_PATTERN = /^\d{16,22}$/;
const CHANNEL_ID_PATTERN = /^\d{16,22}$/;

function safeText(value, max = 80) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)
    : "";
}

function localeValue(value) {
  return String(value || "vi").toLowerCase().startsWith("en") ? "en" : "vi";
}

function clipped(value, max) {
  const text = String(value || "");
  return text.length <= max ? text : text.slice(0, Math.max(0, max - 1)) + "…";
}

function normalizePeople(source) {
  const people = [];
  const seen = new Set();

  for (const item of Array.isArray(source) ? source : []) {
    const userId = USER_ID_PATTERN.test(String(item?.userId || "")) ? String(item.userId) : "";
    const channelId = CHANNEL_ID_PATTERN.test(String(item?.channelId || "")) ? String(item.channelId) : "";
    if (!channelId && !userId) continue;

    const key = userId || "legacy:" + channelId;
    if (seen.has(key)) continue;
    seen.add(key);

    people.push({
      userId,
      username: safeText(item?.username, 80),
      displayName: safeText(
        item?.displayName || item?.username || (userId ? "Discord user" : "Người đăng ký cũ"),
        80
      ),
      channelId,
      locale: localeValue(item?.locale),
      content: clipped(item?.content || "", 1800)
    });
  }

  return people;
}

/**
 * Create independent delivery targets.
 *
 * DM content must already be filtered for the respective subscriber.
 * Owner-channel content is supplied separately and is never passed through
 * any subscriber preference filter.
 */
export function buildTrackingDeliveryTargets({
  subscribers = [],
  ownerChannelId = "",
  content = "",
  guildId = "",
  kind = "player",
  tag = "",
  iconUrl = "",
  sanitizeIconUrl = () => ""
} = {}) {
  // Keep these parameters in the public contract for call-site compatibility.
  void guildId;
  void kind;
  void tag;

  const people = normalizePeople(subscribers);
  const safeIconUrl = sanitizeIconUrl(iconUrl);
  const selectedChannelId = String(ownerChannelId || "");
  const ownerChannelEnabled = /^\d{16,22}$/.test(selectedChannelId);
  const targets = [];

  for (const person of people) {
    if (!person.userId || !person.content) continue;

    const dmTargetId = "dm:" + person.userId;
    const dmContent = clipped(
      person.content + (
        person.locale === "en"
          ? "\n\nYou receive this private alert because you subscribed to this village or clan."
          : "\n\nBạn nhận thông báo riêng này vì đã đăng ký theo dõi Làng hoặc Hội."
      ),
      1950
    );

    targets.push({
      id: dmTargetId,
      kind: "dm",
      destinationId: person.userId,
      content: dmContent,
      iconUrl: safeIconUrl,
      state: "pending",
      attempts: 0,
      nextAttemptAt: 0,
      leaseUntil: 0
    });
  }

  if (ownerChannelEnabled && clipped(content, 1950)) {
    targets.push({
      id: "owner-channel",
      kind: "owner_channel",
      destinationId: selectedChannelId,
      content: clipped(content, 1950),
      iconUrl: safeIconUrl,
      state: "pending",
      attempts: 0,
      nextAttemptAt: 0,
      leaseUntil: 0
    });
  }

  return targets;
}
