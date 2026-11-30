export const COC_COMPONENT_TYPES = Object.freeze({
  ACTION_ROW: 1,
  BUTTON: 2,
  SECTION: 9,
  TEXT_DISPLAY: 10,
  THUMBNAIL: 11,
  MEDIA_GALLERY: 12,
  FILE: 13,
  SEPARATOR: 14,
  CONTAINER: 17
});
export const COC_COMPONENTS_V2_FLAG = 1 << 15;
var COC_EPHEMERAL_FLAG = 1 << 6;
export const COC_MAX_COMPONENTS = 40;
export function getCocDeferredEditFlags(flags) {
  const parsed = Number(flags);
  return Number.isSafeInteger(parsed) && (parsed & COC_COMPONENTS_V2_FLAG) !== 0 ? COC_COMPONENTS_V2_FLAG : null;
}
export const COC_MAX_TEXT_CHARACTERS = 4e3;
var MAX_THUMBNAIL_DESCRIPTION = 1024;
var CONTAINER_CHILD_TYPES = /* @__PURE__ */ new Set([
  COC_COMPONENT_TYPES.ACTION_ROW,
  COC_COMPONENT_TYPES.TEXT_DISPLAY,
  COC_COMPONENT_TYPES.SECTION,
  COC_COMPONENT_TYPES.MEDIA_GALLERY,
  COC_COMPONENT_TYPES.FILE,
  COC_COMPONENT_TYPES.SEPARATOR
]);
var TOP_LEVEL_TYPES = /* @__PURE__ */ new Set([
  ...CONTAINER_CHILD_TYPES,
  COC_COMPONENT_TYPES.CONTAINER
]);
function boundedInteger(value, fallback, minimum, maximum) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, Math.floor(parsed)));
}
function clipText(value, maxLength) {
  const text = String(value ?? "").trim();
  if (text.length <= maxLength) return text;
  return text.slice(0, Math.max(0, maxLength - 1)) + "\u2026";
}
function isComponent(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && Number.isInteger(value.type));
}
export function countCocComponents(component) {
  if (!isComponent(component)) return 0;
  let count = 1;
  if (Array.isArray(component.components)) {
    for (const child of component.components) count += countCocComponents(child);
  }
  if (component.accessory) count += countCocComponents(component.accessory);
  return count;
}
export function countCocTextCharacters(component) {
  if (!isComponent(component)) return 0;
  let count = component.type === COC_COMPONENT_TYPES.TEXT_DISPLAY ? String(component.content ?? "").length : 0;
  if (Array.isArray(component.components)) {
    for (const child of component.components) count += countCocTextCharacters(child);
  }
  if (component.accessory) count += countCocTextCharacters(component.accessory);
  return count;
}
export function buildCocTextDisplay(content) {
  const text = String(content ?? "").trim();
  if (!text) return null;
  if (text.length > COC_MAX_TEXT_CHARACTERS) {
    throw new RangeError("A Text Display cannot exceed 4000 characters.");
  }
  return { type: COC_COMPONENT_TYPES.TEXT_DISPLAY, content: text };
}
export function buildCocIconSection({
  content,
  title,
  description,
  iconUrl: iconUrl2,
  altText
} = {}, squareImageUrlFn = () => null) {
  const textContent = typeof content === "string" ? content.trim() : [
    title ? "**" + String(title).trim() + "**" : "",
    description ? String(description).trim() : ""
  ].filter(Boolean).join("\n");
  const text = buildCocTextDisplay(textContent);
  if (!text) return null;
  const safeUrl = squareImageUrlFn(iconUrl2, 160);
  if (!safeUrl) return text;
  const thumbnailDescription = clipText(altText || title || "Clash of Clans", MAX_THUMBNAIL_DESCRIPTION);
  return {
    type: COC_COMPONENT_TYPES.SECTION,
    components: [text],
    accessory: {
      type: COC_COMPONENT_TYPES.THUMBNAIL,
      media: { url: safeUrl },
      ...thumbnailDescription ? { description: thumbnailDescription } : {}
    }
  };
}
export function buildCocV2EmbedComponents(embed, squareImageUrlFn = () => null) {
  if (!embed || typeof embed !== "object" || Array.isArray(embed)) return [];
  const blocks = [];
  const authorName = String(embed.author?.name || "").trim();
  const title = String(embed.title || "").trim();
  const description = String(embed.description || "").trim();
  if (authorName) blocks.push("**" + authorName + "**");
  if (title) blocks.push("**" + title + "**");
  if (description) blocks.push(description);
  for (const field2 of Array.isArray(embed.fields) ? embed.fields : []) {
    const name = String(field2?.name || "").trim();
    const value = String(field2?.value || "").trim();
    if (name || value) blocks.push([name ? "**" + name + "**" : "", value].filter(Boolean).join("\n"));
  }
  const footer = String(embed.footer?.text || "").trim();
  if (footer) blocks.push("*" + footer + "*");
  const content = blocks.filter(Boolean).join("\n\n").trim();
  if (!content) return [];
  const chunkLimit = COC_MAX_TEXT_CHARACTERS - 100;
  const chunks = [];
  let remaining = content;
  while (remaining.length > chunkLimit) {
    const newline = remaining.lastIndexOf("\n", chunkLimit);
    const splitAt = newline >= Math.floor(chunkLimit * 0.6) ? newline : chunkLimit;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  const altText = String(title || authorName || "Clash of Clans").slice(0, MAX_THUMBNAIL_DESCRIPTION);
  const thumbnailUrl = embed.thumbnail?.url || embed.image?.url || "";
  return chunks.map((chunk, index) => buildCocIconSection({
    content: chunk,
    iconUrl: index === 0 ? thumbnailUrl : "",
    altText
  }, squareImageUrlFn)).filter(Boolean);
}
export function buildCocContainer(components, options = {}) {
  const children = (Array.isArray(components) ? components : []).filter(
    (component) => isComponent(component) && CONTAINER_CHILD_TYPES.has(component.type)
  );
  if (!children.length) return null;
  const container = {
    type: COC_COMPONENT_TYPES.CONTAINER,
    components: children.slice()
  };
  const accentColor = Number(options.accentColor);
  if (Number.isInteger(accentColor) && accentColor >= 0 && accentColor <= 16777215) {
    container.accent_color = accentColor;
  }
  if (options.spoiler === true) container.spoiler = true;
  return container;
}
export function paginateCocComponents(components, options = {}) {
  const maxComponents = boundedInteger(
    options.maxComponents,
    COC_MAX_COMPONENTS,
    1,
    COC_MAX_COMPONENTS
  );
  const reservedComponents = boundedInteger(
    options.reservedComponents,
    0,
    0,
    COC_MAX_COMPONENTS
  );
  const maxTextCharacters = boundedInteger(
    options.maxTextCharacters,
    COC_MAX_TEXT_CHARACTERS,
    1,
    COC_MAX_TEXT_CHARACTERS
  );
  const componentBudget = maxComponents - reservedComponents;
  const pages = [];
  const overflow = [];
  let page = [];
  let pageComponents = 0;
  let pageTextCharacters = 0;
  for (const [index, component] of (Array.isArray(components) ? components : []).entries()) {
    if (!isComponent(component)) {
      overflow.push({ index, reason: "invalid_component" });
      continue;
    }
    const componentCount = countCocComponents(component);
    const textCharacters = countCocTextCharacters(component);
    if (componentCount > componentBudget) {
      overflow.push({ index, reason: "component_limit" });
      continue;
    }
    if (textCharacters > maxTextCharacters) {
      overflow.push({ index, reason: "text_limit" });
      continue;
    }
    const exceedsPage = page.length > 0 && (pageComponents + componentCount > componentBudget || pageTextCharacters + textCharacters > maxTextCharacters);
    if (exceedsPage) {
      pages.push(page);
      page = [];
      pageComponents = 0;
      pageTextCharacters = 0;
    }
    page.push(component);
    pageComponents += componentCount;
    pageTextCharacters += textCharacters;
  }
  if (page.length) pages.push(page);
  return { pages, overflow };
}
export function buildCocV2MessagePayload(components, options = {}) {
  if (!Array.isArray(components) || components.length === 0) {
    throw new TypeError("A Components V2 message requires at least one component.");
  }
  if (components.some(
    (component) => !isComponent(component) || !TOP_LEVEL_TYPES.has(component.type)
  )) {
    throw new TypeError("The message contains a component that is not valid at the top level.");
  }
  const componentCount = components.reduce(
    (total, component) => total + countCocComponents(component),
    0
  );
  if (componentCount > COC_MAX_COMPONENTS) {
    throw new RangeError("A Discord message cannot exceed 40 total components.");
  }
  const textCharacters = components.reduce(
    (total, component) => total + countCocTextCharacters(component),
    0
  );
  if (textCharacters > COC_MAX_TEXT_CHARACTERS) {
    throw new RangeError("A Discord message cannot exceed 4000 Text Display characters.");
  }
  const flags = COC_COMPONENTS_V2_FLAG | (options.ephemeral === false ? 0 : COC_EPHEMERAL_FLAG);
  const allowedMentions = options.allowedMentions && typeof options.allowedMentions === "object" && !Array.isArray(options.allowedMentions) ? options.allowedMentions : { parse: [] };
  return {
    flags,
    components: components.slice(),
    allowed_mentions: allowedMentions
  };
}
