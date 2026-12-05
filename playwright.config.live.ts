import { defineConfig } from "@playwright/test";

// Live-smoke config: same tests, against the production deployment.
// Read-only checks plus the suite's own cancel-safe modal opens; the
// paper account lives in the test browser's localStorage only, so the
// live demo is untouched.
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "https://pilotfolio.vercel.app",
    // The VM reaches the internet through the egress proxy. The proxy
    // allows unauthenticated CONNECT to this host (verified), so the
    // config passes the server only — embedding credentials in the
    // server URL breaks Chromium's tunnel (ERR_TUNNEL_CONNECTION_FAILED),
    // as do separate username/password fields.
    proxy: (() => {
      if (!process.env.HTTPS_PROXY) return undefined;
      const u = new URL(process.env.HTTPS_PROXY);
      return { server: `${u.protocol}//${u.host}` };
    })(),
    launchOptions: {
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    },
  },
});
