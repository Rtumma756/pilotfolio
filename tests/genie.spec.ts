/**
 * Genie (Talk-only) Playwright suite — runs against the production build
 * with a stubbed/fake Live transport. No real GEMINI_API_KEY exists in
 * this environment, so the Live token route is intercepted; real voice
 * (mic capture, naturalness, latency) can only be confirmed on the
 * user's phone.
 *
 * Covered:
 *  - the panel is Talk-only: no text input, no chips, no Type mode;
 *  - token routes without a key: GET {configured:false}, POST 503;
 *  - Live Talk starts on the mocked transport, voice path reads
 *    "Live voice (Gemini)", free-tier note + Learn more show;
 *  - honest fallback to the browser voice when Live is not set up;
 *  - plain notice naming the reason when no voice path works;
 *  - browser-voice Talk turns answer from the app's real data
 *    (strategy backtest figures, GTT state) with correct numbers;
 *  - ephemeral Talk: scripted turn, End, reload — no Talk transcript
 *    text in any storage (Genie writes no storage at all);
 *  - 390px: no horizontal overflow, no console errors.
 */
import { test, expect, type Page } from "@playwright/test";

/** Mock Gemini Live transport: the engine's __GENIE_LIVE_TEST__ hook. */
const LIVE_MOCK_INIT = `
window.__GENIE_LIVE_TEST__ = {
  connect: async ({callbacks}) => {
    window.__GENIE_MOCK__ = {
      callbacks,
      closed: false,
      emitTurn(user, model) {
        const c = callbacks;
        c.onmessage({ serverContent: { inputTranscription: { text: user, finished: true } } });
        c.onmessage({ serverContent: { outputTranscription: { text: model, finished: true } } });
        c.onmessage({ serverContent: { turnComplete: true } });
      },
    };
    setTimeout(() => {
      callbacks.onopen();
      callbacks.onmessage({ setupComplete: true });
    }, 50);
    return {
      sendRealtimeInput() {},
      sendClientContent() {},
      sendToolResponse() {},
      sendContextUpdate() {},
      close() { window.__GENIE_MOCK__.closed = true; },
    };
  },
};
`;

/** Stub SpeechRecognition: fires one final result with the given
 * question, then never again (the Talk loop would otherwise repeat it). */
function recognitionStubInit(question: string): string {
  return `
window.__GENIE_TALK_Q__ = ${JSON.stringify(question)};
window.__GENIE_TALK_FIRED__ = false;
window.SpeechRecognition = class {
  start() {
    if (window.__GENIE_TALK_FIRED__) return;
    window.__GENIE_TALK_FIRED__ = true;
    setTimeout(() => {
      if (this.onresult) {
        this.onresult({ resultIndex: 0, results: [[{ transcript: window.__GENIE_TALK_Q__, isFinal: true }]] });
      }
    }, 300);
  }
  stop() {}
  abort() {}
};
`;
}

/** Intercept the token route: GET reports configured, POST mints a fake token. */
async function stubTokenConfigured(page: Page) {
  await page.route("/api/genie-live-token", async (route) => {
    const req = route.request();
    if (req.method() === "GET") {
      await route.fulfill({ status: 200, json: { configured: true } });
    } else {
      await route.fulfill({ status: 200, json: { token: "test-token" } });
    }
  });
}

/** Intercept the token route as "not set up" (what the real route does with no key). */
async function stubTokenNotConfigured(page: Page) {
  await page.route("/api/genie-live-token", async (route) => {
    const req = route.request();
    if (req.method() === "GET") {
      await route.fulfill({ status: 200, json: { configured: false } });
    } else {
      await route.fulfill({ status: 503, json: { error: "not_configured", reason: "voice_key_missing" } });
    }
  });
}

async function openGenie(page: Page) {
  await page.goto("/app");
  await page.getByTestId("genie-fab").click();
  await expect(page.getByTestId("genie-panel")).toBeVisible();
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    // Chrome logs a failed fetch as a console error. The token/TTS
    // routes return a designed 503 with no key — that is the app
    // behaving correctly, not a JS error — so resource-load noise
    // from those endpoints is filtered out here.
    if (msg.text().startsWith("Failed to load resource")) return;
    errors.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

/** Remove the browser's SpeechRecognition so the "no voice path
 * works" branch is deterministic (this Chromium exposes one).
 * Assignment (not delete) so it also shadows a prototype property. */
const NO_RECOGNITION_INIT = `
window.SpeechRecognition = undefined;
window.webkitSpeechRecognition = undefined;
`;

test("token routes without a key: GET configured:false, POST 503", async ({ request }) => {
  const get = await request.get("/api/genie-live-token");
  expect(get.status()).toBe(200);
  expect(await get.json()).toEqual({ configured: false });
  const post = await request.post("/api/genie-live-token");
  expect(post.status()).toBe(503);
  expect(await post.json()).toEqual({ error: "not_configured", reason: "voice_key_missing" });
  const tts = await request.post("/api/genie-tts", { data: { text: "hello", lang: "en" } });
  expect(tts.status()).toBe(503);
});

test("panel is Talk-only: no text input, no chips, no Type mode", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(NO_RECOGNITION_INIT);
  await stubTokenNotConfigured(page);
  await openGenie(page);
  const panel = page.getByTestId("genie-panel");
  // No text input anywhere in the panel, no suggestion chips, no
  // Type/Talk mode switch — the panel is a Talk session UI only.
  await expect(panel.locator("input[type='text'], input:not([type]), textarea")).toHaveCount(0);
  await expect(page.getByTestId("genie-chip")).toHaveCount(0);
  await expect(page.getByTestId("genie-mode-type")).toHaveCount(0);
  await expect(page.getByTestId("genie-mode-talk")).toHaveCount(0);
  await expect(page.getByTestId("genie-input")).toHaveCount(0);
  await expect(page.getByTestId("genie-send")).toHaveCount(0);
  // No voice path works here (no key + no SpeechRecognition), so the
  // panel shows a plain notice naming the reason.
  await expect(page.getByTestId("genie-talk-note")).toContainText("Talk can't listen in this browser");
  expect(errors).toEqual([]);
});

test("Live Talk starts on the mocked transport with free-tier note", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(LIVE_MOCK_INIT);
  await stubTokenConfigured(page);
  await openGenie(page);
  await expect(page.getByTestId("genie-voice-path")).toHaveText("Live voice (Gemini)");
  await expect(page.getByTestId("genie-live-free-note")).toContainText(
    "Live voice runs on Gemini's free tier",
  );
  await page.getByTestId("genie-live-free-more").click();
  await expect(page.getByTestId("genie-live-free-note")).toContainText("about $0.84 a month");
  await expect(page.getByTestId("genie-listen-circle")).toBeVisible();
  await expect(page.getByTestId("genie-end")).toBeVisible();
  expect(errors).toEqual([]);
});

test("honest fallback to browser voice when Live is not set up", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(recognitionStubInit("Which strategy is best?"));
  await stubTokenNotConfigured(page);
  await openGenie(page);
  await expect(page.getByTestId("genie-voice-path")).toHaveText("Browser voice");
  await expect(page.getByTestId("genie-talk-note")).toContainText(
    "Live voice isn't set up yet, so Talk is using your browser's voice instead.",
  );
  expect(errors).toEqual([]);
});

test("browser-voice Talk answers the leaderboard from real backtest data", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(recognitionStubInit("Which strategy is best?"));
  await stubTokenNotConfigured(page);
  await openGenie(page);
  // The rule-based reply lands in the in-memory transcript.
  const messages = page.getByTestId("genie-messages");
  await expect(messages).toContainText("AI Infrastructure Leaders", { timeout: 20_000 });
  await expect(messages).toContainText("+34.6%");
  await expect(messages).toContainText("Signals only — not investment advice");
  // The Leaderboard shows the same figure as the Genie answer.
  await page.getByTestId("genie-end").click();
  await page.getByTestId("genie-close").click();
  await page.getByRole("button", { name: "Leaderboard" }).first().click();
  await expect(page.locator("main")).toContainText("34.60%");
  expect(errors).toEqual([]);
});

test("browser-voice Talk answers Growth Momentum with the honest stop caveat", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(recognitionStubInit("Why is Growth Momentum down?"));
  await stubTokenNotConfigured(page);
  await openGenie(page);
  const messages = page.getByTestId("genie-messages");
  await expect(messages).toContainText("Growth Momentum", { timeout: 20_000 });
  await expect(messages).toContainText("-23.6%");
  await expect(messages).toContainText("-27.0%");
  await expect(messages).toContainText("caps each trade, NOT the portfolio");
  expect(errors).toEqual([]);
});

test("browser-voice Talk answers GTT state from the paper account", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(`
    localStorage.setItem("pilotfolio-paper-v1", JSON.stringify({
      cash: 98500,
      holdings: { NVDA: { sym: "NVDA", shares: 10, avgCost: 150 } },
      gtt: [{ id: "g1", sym: "NVDA", qty: 5, trigger: 190, target: 247, stop: 167.2, status: "armed", createdAt: "2026-11-29T00:00:00.000Z", note: "Manual GTT" }],
      trades: [],
      watchlist: ["NVDA", "MSFT"],
      mode: "personal",
      realised: 0,
    }));
  `);
  await page.addInitScript(recognitionStubInit("What GTT orders do I have?"));
  await stubTokenNotConfigured(page);
  await openGenie(page);
  const messages = page.getByTestId("genie-messages");
  await expect(messages).toContainText("armed", { timeout: 20_000 });
  await expect(messages).toContainText("$190.00");
  await expect(messages).toContainText("$247.00");
  expect(errors).toEqual([]);
});

test("ephemeral Talk: scripted turn, End, reload — no transcript in any storage", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(LIVE_MOCK_INIT);
  await stubTokenConfigured(page);
  await openGenie(page);
  await expect(page.getByTestId("genie-voice-path")).toHaveText("Live voice (Gemini)");
  // Wait until the mocked Live session is actually connected before
  // driving a turn through it (token fetch + mic setup are async).
  await page.waitForFunction(() => (window as unknown as { __GENIE_MOCK__?: unknown }).__GENIE_MOCK__);
  // Drive one scripted Live turn with a distinctive marker.
  await page.evaluate(() => {
    (window as unknown as { __GENIE_MOCK__: { emitTurn: (u: string, m: string) => void } }).__GENIE_MOCK__.emitTurn(
      "TALKSECRET zulu nine",
      "TALKSECRET reply zulu nine",
    );
  });
  const messages = page.getByTestId("genie-messages");
  await expect(messages).toContainText("TALKSECRET zulu nine");
  await expect(messages).toContainText("TALKSECRET reply zulu nine");
  // End the session: the in-memory transcript is wiped at once.
  await page.getByTestId("genie-end").click();
  await expect(page.getByTestId("genie-idle")).toBeVisible();
  await expect(messages).not.toBeVisible();
  // Nothing was ever persisted: no Genie storage key exists at all,
  // and no storage value anywhere contains the Talk text.
  const stored = await page.evaluate(() => {
    const dump: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      dump[k] = localStorage.getItem(k) ?? "";
    }
    const sessionDump: Record<string, string> = {};
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i)!;
      sessionDump[k] = sessionStorage.getItem(k) ?? "";
    }
    return { local: dump, session: sessionDump };
  });
  expect(stored.local["pilotfolio-genie-chat-v1"]).toBeUndefined();
  expect(JSON.stringify(stored)).not.toContain("TALKSECRET");
  expect(JSON.stringify(stored)).not.toContain("zulu");
  // Reload: still nothing — a fresh panel shows the idle intro only.
  await page.reload();
  const storedAfter = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(storedAfter).not.toContain("TALKSECRET");
  await page.getByTestId("genie-fab").click();
  await expect(page.getByTestId("genie-panel")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("TALKSECRET");
  expect(errors).toEqual([]);
});

test("390px: no horizontal overflow, no console errors", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(NO_RECOGNITION_INIT);
  await page.setViewportSize({ width: 390, height: 844 });
  await stubTokenNotConfigured(page);
  await openGenie(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
  await expect(page.getByTestId("genie-panel")).toBeVisible();
  expect(errors).toEqual([]);
});

test("gemini-4-live primary falls back seamlessly to gemini-3.8-live; token model allowlist", async ({ page, request }) => {
  // Server lock: a non-allowlisted model is refused before any key use;
  // the primary passes the allowlist (503 here = no key in this env).
  const bad = await request.post("/api/genie-live-token", { data: { model: "gemini-9-paid" } });
  expect(bad.status()).toBe(400);
  const good = await request.post("/api/genie-live-token", { data: { model: "gemini-4-live" } });
  expect([200, 429, 502, 503]).toContain(good.status());

  const tokenModels: string[] = [];
  await page.route("/api/genie-live-token", async (route) => {
    const req = route.request();
    if (req.method() === "GET") {
      await route.fulfill({ status: 200, json: { configured: true } });
    } else {
      tokenModels.push((req.postDataJSON() as { model?: string }).model ?? "");
      await route.fulfill({ status: 200, json: { token: "test-token" } });
    }
  });
  await page.addInitScript(`
    window.__GENIE_MODELS__ = [];
    window.__GENIE_CONFIGS__ = [];
    window.__GENIE_LIVE_TEST__ = {
      connect: async ({ model, config, callbacks }) => {
        window.__GENIE_MODELS__.push(model);
        window.__GENIE_CONFIGS__.push(JSON.parse(JSON.stringify(config, (k, v) => k === "tools" || k === "systemInstruction" ? undefined : v)));
        const first = window.__GENIE_MODELS__.length === 1;
        setTimeout(() => {
          if (first) { callbacks.onclose(); } // primary dies before setup
          else { callbacks.onopen(); callbacks.onmessage({ setupComplete: true }); }
        }, 50);
        return { sendRealtimeInput() {}, sendClientContent() {}, sendToolResponse() {}, sendContextUpdate() {}, close() {} };
      },
    };
  `);
  await openGenie(page);
  await page.waitForFunction(
    () => (window as unknown as { __GENIE_MODELS__: string[] }).__GENIE_MODELS__.length === 2,
  );
  const seen = await page.evaluate(() => ({
    models: (window as unknown as { __GENIE_MODELS__: string[] }).__GENIE_MODELS__,
    configs: (window as unknown as { __GENIE_CONFIGS__: Array<Record<string, unknown>> }).__GENIE_CONFIGS__,
  }));
  expect(seen.models).toEqual(["gemini-4-live", "gemini-3.8-live"]);
  expect(tokenModels).toEqual(["gemini-4-live", "gemini-3.8-live"]);
  expect(seen.configs[0].thinkingConfig).toEqual({ thinkingLevel: "MINIMAL" });
  expect(seen.configs[1].thinkingConfig).toBeUndefined();
  for (const c of seen.configs) {
    expect(c.speechConfig).toEqual({
      voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
    });
  }
  await expect(page.getByTestId("genie-voice-path")).toHaveText("Live voice (Gemini)");
});
