import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: {
        configPath: "./wrangler.local.jsonc"
      }
    })
  ],
  test: {
    include: ["tests/sqlite/**/*.test.mjs"],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 30000
  }
});
