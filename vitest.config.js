import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: {
        configPath: "./wrangler.jsonc"
      }
    })
  ],
  test: {
    include: ["tests/workers/**/*.test.mjs"],
    setupFiles: ["./tests/workers/setup.js"],
    testTimeout: 15_000,
    hookTimeout: 15_000
  }
});
