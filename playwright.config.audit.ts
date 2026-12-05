import { defineConfig } from "@playwright/test";

// Audit-only config: same tests, but against the pilotfolio server we
// started ourselves on port 37931 — ports 3100 and 3199 on this shared VM
// are held by other apps' servers and reuseExistingServer would test the
// wrong app.
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://localhost:37931",
    launchOptions: {
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    },
  },
});
