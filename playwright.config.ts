import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  webServer: {
    // Port 3100, not 3000: sibling products' dev servers also use 3000
    // on this shared VM, and reuseExistingServer would silently test
    // the wrong app (seen Dec 3: the suite ran against FusionAI).
    command: "npm run start -- -p 3100",
    port: 3100,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  use: {
    baseURL: "http://localhost:3100",
    launchOptions: {
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    },
  },
});
