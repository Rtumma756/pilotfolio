/**
 * Re-UAT fix round 3 (2026-12-22): topN clamp + Genie listening transient.
 *
 * 1. topN clamp — a holdings count outside 1..universe (0, negative,
 *    > universe, NaN, fractional, ±Infinity) must clamp in the engine
 *    (backtest / timeMachine / todaysSignals / walkForward / selfTune)
 *    and in the Builder UI (slider cap + badge/help show the effective
 *    count actually held, never an impossible top-N).
 * 2. Listening transient — "Listening…" shows ONLY while the mic is
 *    actually live: not on panel open (consent first), not while Live
 *    is connecting / before setupComplete, not in browser-recognition
 *    start/retry gaps, and not stuck after End/error. Talk-only and
 *    the consent gate are preserved.
 */
import { test, expect, type Page } from "@playwright/test";
import {
  backtest,
  clampTopN,
  selfTune,
  timeMachine,
  todaysSignals,
  walkForward,
} from "../lib/engine";

const UNIVERSE = ["NVDA", "MSFT", "AMD"];
const rule = (topN: number, universe = UNIVERSE) => ({
  universe,
  topN,
  lookback: 3,
  stopPct: 0.12,
});

// --- 1a. clampTopN bounds ----------------------------------------------------

test("clampTopN: edge inputs clamp to 1..universeSize", () => {
  const cases: Array<[number, number, number]> = [
    // [topN, universeSize, expected]
    [3, 12, 3],
    [1, 12, 1],
    [5, 5, 5],
    [0, 12, 1],
    [-1, 3, 1], // slice(0,-1) would hold all-but-one
    [-100, 12, 1],
    [99, 3, 3], // > universe
    [6, 5, 5],
    [2.7, 12, 2], // fractional floors
    [0.5, 12, 1],
    [NaN, 12, 1],
    [Infinity, 4, 4],
    [-Infinity, 4, 1],
    [3, 0, 0], // empty universe holds nothing
    [0, 0, 0],
    [NaN, 0, 0],
  ];
  for (const [topN, size, expected] of cases) {
    expect(clampTopN(topN, size), `clampTopN(${topN}, ${size})`).toBe(expected);
  }
});

// --- 1b. Engine entry points honour the clamp --------------------------------

test("engine: backtest/timeMachine/signals hold the clamped count", () => {
  // Holdings per month (after the lookback warm-up) equal the clamp.
  for (const [topN, held] of [
    [0, 1],
    [-1, 1],
    [NaN, 1],
    [2.7, 2],
    [99, 3],
    [Infinity, 3],
  ] as Array<[number, number]>) {
    const bt = backtest(rule(topN));
    expect(bt.holdingsByMonth[10], `backtest topN=${topN}`).toHaveLength(held);
    expect(Number.isFinite(bt.total)).toBe(true);
    // Identical to running the clamped rule directly.
    expect(bt.total).toBe(backtest(rule(held)).total);

    const tm = timeMachine(rule(topN), 18);
    expect(tm.picks, `timeMachine topN=${topN}`).toHaveLength(held);
    for (const o of tm.outcomes) expect(Number.isFinite(o.ret)).toBe(true);

    const sigs = todaysSignals("growth-momentum", rule(topN));
    expect(sigs, `signals topN=${topN}`).toHaveLength(held);
    for (const s of sigs) {
      expect(s.targetWeight).toBeCloseTo(1 / held);
      expect(Number.isFinite(s.targetWeight)).toBe(true);
    }
  }
  // Empty universe: no crash, no holdings, no signals.
  expect(backtest(rule(3, [])).holdingsByMonth[10]).toEqual([]);
  expect(todaysSignals("growth-momentum", rule(3, []))).toEqual([]);
});

test("engine: walkForward/selfTune never display an impossible top-N", () => {
  // 1-stock universe: grid candidates 2/3/5 all clamp to top 1.
  const one = rule(5, ["NVDA"]);
  expect(walkForward(one).tuned.topN).toBe(1);
  for (const step of selfTune(one).steps) expect(step.params.topN).toBe(1);
  // 2-stock universe with an out-of-range base rule.
  const two = rule(99, ["NVDA", "MSFT"]);
  expect(walkForward(two).tuned.topN).toBeLessThanOrEqual(2);
  for (const step of selfTune(two).steps) {
    expect(step.params.topN).toBeGreaterThanOrEqual(1);
    expect(step.params.topN).toBeLessThanOrEqual(2);
  }
});

// --- 1c. Builder UI clamp ------------------------------------------------------

test("Builder: slider/badge/help clamp to the selected universe", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("link", { name: "Rule builder" }).first().click();
  const slider = page.getByTestId("builder-topn");
  const badge = page.getByTestId("builder-topn-badge");
  const main = page.locator("main");
  // Default universe 12: slider range is the Builder's 1-5, default 3.
  await expect(slider).toHaveAttribute("max", "5");
  await expect(badge).toHaveText("3");
  // Push the slider to 5, then shrink the universe to 2 stocks: the
  // effective count caps at 2 everywhere it is shown.
  await slider.fill("5");
  await expect(badge).toHaveText("5");
  for (const sym of ["AMZN", "MSFT", "GOOGL", "META", "AMD", "AVGO", "AAPL", "NEE", "XOM", "DIS"]) {
    await page.getByRole("button", { name: sym, exact: true }).click();
  }
  await expect(main).toContainText("2 selected.");
  await expect(slider).toHaveAttribute("max", "2");
  await expect(badge).toHaveText("2");
  await expect(main).toContainText("Top 2 by momentum, equal weight. Capped at your 2 selected stocks.");
  await expect(main).not.toContainText("Top 5 by momentum");
  // Walk-forward tuned top-N is also within the universe.
  await expect(main).not.toContainText("top 5 — year 1");
  // Empty universe: slider disabled, badge 0, plain guidance.
  for (const sym of ["NVDA", "CVX"]) {
    await page.getByRole("button", { name: sym, exact: true }).click();
  }
  await expect(slider).toBeDisabled();
  await expect(badge).toHaveText("0");
  await expect(main).toContainText("Pick at least one stock");
});

// --- 2. Genie listening state machine ------------------------------------------

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    if (msg.text().startsWith("Failed to load resource")) return;
    errors.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

async function stubToken(page: Page, configured: boolean) {
  await page.route("/api/genie-live-token", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ status: 200, json: { configured } });
    } else if (configured) {
      await route.fulfill({ status: 200, json: { token: "test-token" } });
    } else {
      await route.fulfill({ status: 503, json: { error: "not_configured", reason: "voice_key_missing" } });
    }
  });
}

/** Live mock whose setupComplete is withheld until the test releases it. */
const LIVE_SLOW_SETUP_INIT = `
window.__GENIE_LIVE_TEST__ = {
  connect: async ({callbacks}) => {
    window.__GENIE_MOCK__ = {
      callbacks,
      completeSetup() { callbacks.onmessage({ setupComplete: true }); },
      emitTurn(user, model) {
        callbacks.onmessage({ serverContent: { inputTranscription: { text: user, finished: true } } });
        callbacks.onmessage({ serverContent: { outputTranscription: { text: model, finished: true } } });
        callbacks.onmessage({ serverContent: { turnComplete: true } });
      },
    };
    setTimeout(() => callbacks.onopen(), 20); // socket open, NO setupComplete yet
    return {
      sendRealtimeInput() {}, sendClientContent() {}, sendToolResponse() {},
      sendContextUpdate() {}, close() {},
    };
  },
};
`;

test("Genie: no Listening on open/connecting; Listening only after setup; clears on End", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(LIVE_SLOW_SETUP_INIT);
  await stubToken(page, true);
  await page.goto("/app");
  await page.getByTestId("genie-fab").click();
  // Panel open = consent only: no status line, no Listening anywhere.
  await expect(page.getByTestId("genie-consent")).toBeVisible();
  await expect(page.getByTestId("genie-talk-status")).toHaveCount(0);
  await expect(page.getByTestId("genie-panel")).not.toContainText("Listening…");
  // Agree: connecting (socket open, setup withheld) is NOT listening.
  await page.getByTestId("genie-start-talk").click();
  await page.waitForFunction(() => (window as unknown as { __GENIE_MOCK__?: unknown }).__GENIE_MOCK__);
  await page.waitForTimeout(150); // let onopen fire
  const status = page.getByTestId("genie-talk-status");
  await expect(status).toContainText("Starting voice…");
  await expect(status).not.toContainText("Listening…");
  await expect(page.getByTestId("genie-listen-circle")).not.toHaveClass(/genie-listening-on/);
  // Setup completes: now — and only now — Listening.
  await page.evaluate(() =>
    (window as unknown as { __GENIE_MOCK__: { completeSetup: () => void } }).__GENIE_MOCK__.completeSetup(),
  );
  await expect(status).toContainText("Listening…");
  await expect(page.getByTestId("genie-listen-circle")).toHaveClass(/genie-listening-on/);
  // A spoken turn flips to Speaking, then back to Listening.
  await page.evaluate(() =>
    (window as unknown as { __GENIE_MOCK__: { emitTurn: (u: string, m: string) => void } }).__GENIE_MOCK__.emitTurn(
      "hello",
      "hi there",
    ),
  );
  await expect(status).toContainText("Listening…");
  // End: back to consent, no stuck Listening.
  await page.getByTestId("genie-end").click();
  await expect(page.getByTestId("genie-consent")).toBeVisible();
  await expect(page.getByTestId("genie-panel")).not.toContainText("Listening…");
  expect(errors).toEqual([]);
});

/** Browser recognition stub: onstart withheld, then error on demand. */
const RECOGNITION_CONTROLLED_INIT = `
window.__REC__ = { instances: [] };
window.SpeechRecognition = class {
  constructor() { window.__REC__.instances.push(this); }
  start() { this.started = true; }
  stop() {}
  abort() { if (this.onend) this.onend(); }
};
`;

test("Genie browser voice: Listening only from onstart; error/end clear it", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(RECOGNITION_CONTROLLED_INIT);
  await stubToken(page, false); // Live not set up -> browser voice fallback
  await page.goto("/app");
  await page.getByTestId("genie-fab").click();
  await expect(page.getByTestId("genie-panel")).not.toContainText("Listening…");
  await page.getByTestId("genie-start-talk").click();
  const status = page.getByTestId("genie-talk-status");
  // Recognition start() called but onstart not fired: not listening yet.
  await page.waitForFunction(
    () => (window as unknown as { __REC__: { instances: unknown[] } }).__REC__.instances.length > 0,
  );
  await expect(status).toContainText("Starting voice…");
  await expect(status).not.toContainText("Listening…");
  // onstart: mic actually live.
  await page.evaluate(() => {
    const rec = (window as unknown as { __REC__: { instances: Array<{ onstart: () => void }> } }).__REC__
      .instances.at(-1)!;
    rec.onstart();
  });
  await expect(status).toContainText("Listening…");
  // Error (mic denied): Listening clears, plain denied status.
  await page.evaluate(() => {
    const rec = (window as unknown as { __REC__: { instances: Array<{ onerror: (e: { error: string }) => void }> } })
      .__REC__.instances.at(-1)!;
    rec.onerror({ error: "not-allowed" });
  });
  await expect(status).toContainText("Mic denied — not listening");
  await expect(status).not.toContainText("Listening…");
  // End + reopen: consent again, no transient Listening on open.
  await page.getByTestId("genie-end").click();
  await expect(page.getByTestId("genie-consent")).toBeVisible();
  await expect(page.getByTestId("genie-panel")).not.toContainText("Listening…");
  await page.getByTestId("genie-close").click();
  await page.getByTestId("genie-fab").click();
  await expect(page.getByTestId("genie-consent")).toBeVisible();
  await expect(page.getByTestId("genie-panel")).not.toContainText("Listening…");
  expect(errors).toEqual([]);
});
