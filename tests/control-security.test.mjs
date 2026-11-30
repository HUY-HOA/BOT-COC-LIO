import test from "node:test";
import assert from "node:assert/strict";
import { verifySharedSecret } from "../src/security/control_security.js";

test("shared secret accepts an exact match", async () => {
  assert.equal(await verifySharedSecret("same-secret", "same-secret"), true);
});

test("shared secret rejects a mismatch", async () => {
  assert.equal(await verifySharedSecret("wrong-secret", "expected-secret"), false);
});

test("shared secret rejects empty or missing expected values", async () => {
  assert.equal(await verifySharedSecret("", "expected-secret"), false);
  assert.equal(await verifySharedSecret("provided-secret", ""), false);
  assert.equal(await verifySharedSecret("provided-secret", null), false);
});

test("shared secret rejects inputs larger than the configured bound", async () => {
  assert.equal(await verifySharedSecret("x".repeat(4097), "expected-secret"), false);
  assert.equal(await verifySharedSecret("provided-secret", "x".repeat(4097)), false);
});

test("shared secret compares UTF-8 values consistently", async () => {
  assert.equal(await verifySharedSecret("khóa-bí-mật", "khóa-bí-mật"), true);
  assert.equal(await verifySharedSecret("khóa-bí-mật", "khoa-bi-mat"), false);
});
