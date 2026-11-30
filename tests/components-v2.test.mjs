import test from "node:test";
import assert from "node:assert/strict";
import {
  COC_COMPONENT_TYPES,
  COC_COMPONENTS_V2_FLAG,
  COC_MAX_COMPONENTS,
  COC_MAX_TEXT_CHARACTERS,
  getCocDeferredEditFlags,
  countCocComponents,
  countCocTextCharacters,
  buildCocTextDisplay,
  buildCocIconSection,
  buildCocV2EmbedComponents,
  buildCocContainer,
  paginateCocComponents,
  buildCocV2MessagePayload
} from "../src/ui/components_v2.js";

const safeImage = (value, size) => value === "https://images.example/icon.png"
  ? "https://images.example/square-" + size + ".png"
  : null;

test("Components V2 constants preserve Discord values and limits", () => {
  assert.equal(COC_COMPONENTS_V2_FLAG, 1 << 15);
  assert.equal(COC_MAX_COMPONENTS, 40);
  assert.equal(COC_MAX_TEXT_CHARACTERS, 4000);
  assert.equal(COC_COMPONENT_TYPES.TEXT_DISPLAY, 10);
  assert.equal(COC_COMPONENT_TYPES.CONTAINER, 17);
});

test("deferred flag helper preserves Components V2 and rejects invalid flags", () => {
  assert.equal(getCocDeferredEditFlags(1 << 15), 1 << 15);
  assert.equal(getCocDeferredEditFlags((1 << 15) | (1 << 6)), 1 << 15);
  assert.equal(getCocDeferredEditFlags(0), null);
  assert.equal(getCocDeferredEditFlags("invalid"), null);
  assert.equal(getCocDeferredEditFlags(Number.MAX_SAFE_INTEGER + 1), null);
});

test("Text Display trims input and enforces the 4000-character limit", () => {
  assert.deepEqual(buildCocTextDisplay("  hello  "), { type: 10, content: "hello" });
  assert.equal(buildCocTextDisplay("   "), null);
  assert.throws(() => buildCocTextDisplay("x".repeat(4001)), RangeError);
});

test("component and Text Display counts include nested children and accessories", () => {
  const tree = {
    type: 17,
    components: [
      { type: 10, content: "hello" },
      { type: 9, components: [{ type: 10, content: "world" }] }
    ],
    accessory: { type: 11, media: { url: "https://images.example/a.png" } }
  };
  assert.equal(countCocComponents(tree), 6);
  assert.equal(countCocTextCharacters(tree), 10);
  assert.equal(countCocComponents({ type: "bad" }), 0);
});

test("container only retains allowed child component types", () => {
  const container = buildCocContainer([
    { type: 10, content: "hello" },
    { type: 2, style: 1, custom_id: "button" },
    { type: 14, divider: true },
    null
  ], { accentColor: 0x00ff00, spoiler: true });

  assert.equal(container.type, 17);
  assert.deepEqual(container.components.map((item) => item.type), [10, 14]);
  assert.equal(container.accent_color, 0x00ff00);
  assert.equal(container.spoiler, true);
  assert.equal(buildCocContainer([{ type: 2, style: 1 }]), null);
});

test("icon section uses the injected image sanitizer without bypassing text", () => {
  let calls = 0;
  const section = buildCocIconSection({
    content: "Player profile",
    iconUrl: "https://images.example/icon.png",
    altText: "Profile"
  }, (url, size) => {
    calls++;
    return safeImage(url, size);
  });

  assert.equal(calls, 1);
  assert.equal(section.type, 9);
  assert.equal(section.components[0].content, "Player profile");
  assert.equal(section.accessory.type, 11);
  assert.equal(section.accessory.media.url, "https://images.example/square-160.png");
  assert.equal(section.accessory.description, "Profile");

  const noImage = buildCocIconSection({ content: "Text only", iconUrl: "http://unsafe.example/a.png" }, () => null);
  assert.deepEqual(noImage, { type: 10, content: "Text only" });
});

test("legacy embed conversion retains fields/footer and injects safe thumbnail filtering", () => {
  let calls = 0;
  const components = buildCocV2EmbedComponents({
    author: { name: "BOT" },
    title: "Profile",
    description: "Overview",
    fields: [{ name: "Town Hall", value: "19" }, { name: "Trophies", value: "5000" }],
    footer: { text: "BOT-COC-LIO" },
    thumbnail: { url: "https://images.example/icon.png" }
  }, (url, size) => {
    calls++;
    return safeImage(url, size);
  });

  assert.equal(components.length, 1);
  assert.equal(components[0].type, 9);
  assert.equal(components[0].components[0].content.includes("**BOT**"), true);
  assert.equal(components[0].components[0].content.includes("**Town Hall**"), true);
  assert.equal(components[0].components[0].content.includes("**Trophies**"), true);
  assert.equal(components[0].components[0].content.includes("*BOT-COC-LIO*"), true);
  assert.equal(components[0].accessory.media.url, "https://images.example/square-160.png");
  assert.equal(calls, 1);
});

test("legacy embed conversion chunks long descriptions under the Text Display ceiling", () => {
  const components = buildCocV2EmbedComponents({ description: "x".repeat(4000) });
  assert.equal(components.length, 2);
  assert.ok(components.every(item => item.type === 10));
  assert.ok(components.every(item => item.content.length <= 4000));
  assert.equal(components.reduce((sum, item) => sum + item.content.length, 0), 4000);
  assert.deepEqual(buildCocV2EmbedComponents({}), []);
});

test("pagination splits content by total components and text budget", () => {
  const components = [
    { type: 10, content: "a".repeat(1200) },
    { type: 10, content: "b".repeat(1200) },
    { type: 10, content: "c".repeat(1200) },
    { type: 10, content: "d".repeat(1200) }
  ];
  const result = paginateCocComponents(components, { maxComponents: 3, maxTextCharacters: 2500 });

  assert.equal(result.pages.length, 2);
  assert.deepEqual(result.pages.map(page => page.length), [2, 2]);
  assert.deepEqual(result.overflow, []);
});

test("pagination reports invalid and oversized components instead of emitting them", () => {
  const result = paginateCocComponents([
    null,
    { type: 10, content: "x".repeat(250) },
    { type: 10, content: "valid" }
  ], { maxComponents: 4, maxTextCharacters: 200 });

  assert.equal(result.pages.length, 1);
  assert.deepEqual(result.pages[0].map(item => item.content), ["valid"]);
  assert.deepEqual(result.overflow, [
    { index: 0, reason: "invalid_component" },
    { index: 1, reason: "text_limit" }
  ]);
});

test("V2 message payload sets V2/ephemeral flags and defaults mentions safely", () => {
  const components = [{ type: 10, content: "hello" }];
  const payload = buildCocV2MessagePayload(components);

  assert.equal(payload.flags, COC_COMPONENTS_V2_FLAG | (1 << 6));
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  assert.notEqual(payload.components, components);
  assert.equal(buildCocV2MessagePayload(components, { ephemeral: false }).flags, COC_COMPONENTS_V2_FLAG);
  assert.deepEqual(
    buildCocV2MessagePayload(components, { allowedMentions: { parse: ["users"] } }).allowed_mentions,
    { parse: ["users"] }
  );
});

test("V2 message payload rejects empty, unsupported, and oversized payloads", () => {
  assert.throws(() => buildCocV2MessagePayload([]), TypeError);
  assert.throws(() => buildCocV2MessagePayload([{ type: 2, style: 1 }]), TypeError);
  assert.throws(() => buildCocV2MessagePayload([{ type: 10, content: "x".repeat(4001) }]), RangeError);
  assert.throws(() => buildCocV2MessagePayload(Array.from({ length: 41 }, () => ({ type: 10, content: "x" }))), RangeError);
});
