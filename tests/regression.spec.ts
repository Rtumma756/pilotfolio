/**
 * Strategy Lab (Pilotfolio) quality-bar regression suite.
 *
 * Maps 1:1 to QUALITY-BAR.md — every proven-good item and standing
 * rule that can be checked in a browser is asserted here. Genie has
 * its own suite (tests/genie.spec.ts, 9 tests).
 *
 * Coverage:
 *  - homepage serves 200, Strategy Lab heading, paper-only /
 *    not-advice disclaimers (rules 1–2);
 *  - all seven views reachable from the nav;
 *  - leaderboard: all six strategies, drawdown / volatility / costs,
 *    Growth Momentum worst drawdown −27.84% (proven-good 1–2; Dec 28 stop-refill fix);
 *  - Signals (sample) honesty box: per-trade stop wording AND the
 *    worst-drawdown figure from worstDrawdown() (rule 3,
 *    proven-good 3 — the Dec 2 UAT partial fail must never recur);
 *  - paper account: virtual $100,000, GTT orders with paired
 *    target + stop (proven-good 8);
 *  - Personal mode is the default and still paper-only, still not
 *    advice (rule 4);
 *  - History Lab present with hypothetical labelling (rule 6–7);
 *  - 390px: no horizontal overflow on Home / Leaderboard /
 *    Signals (sample), no console errors (proven-good 6).
 *
 * Phone-test items in QUALITY-BAR.md (his-phone leaderboard eyeball,
 * Genie real voice) CANNOT be checked here and are not claimed.
 */
import { test, expect, type Page } from "@playwright/test";

const STRATEGIES = [
  "Balanced Ensemble",
  "Growth Momentum",
  "Dividend Compounders",
  "Flagship Consensus",
  "AI Infrastructure Leaders",
  "Tactical Rotation",
];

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

async function goView(page: Page, name: string) {
  await page.getByRole("link", { name }).first().click();
}

test("homepage serves 200 with Strategy Lab heading and disclaimers", async ({ page, request }) => {
  // The app now lives at /app behind the landing page at "/": both serve 200.
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  const appRes = await request.get("/app");
  expect(appRes.status()).toBe(200);
  const errors = collectErrors(page);
  await page.goto("/app");
  // The "Strategy Lab" heading, refresh stamp and paper-only line live
  // in the topbar, and the full disclosure in the footer (both outside
  // <main>); the 3-step intro is what <main> holds on Home.
  const body = page.locator("body");
  await expect(body).toContainText("Strategy Lab");
  await expect(body).toContainText("Paper-only. No live orders, no broker connected. Not investment advice.");
  await expect(body).toContainText("stale, not live, no daily refresh");
  await expect(body).toContainText("facilitator tool — not investment advice");
  await expect(page.locator("main")).toContainText("Build your portfolio, on paper first.");
  expect(errors).toEqual([]);
});

test("all seven views are reachable from the nav", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "Leaderboard");
  await expect(page.locator("main")).toContainText("Strategy leaderboard");
  await goView(page, "Signals (sample)");
  await expect(page.locator("main")).toContainText("Signals (sample)");
  await goView(page, "Paper account");
  await expect(page.locator("main")).toContainText("Paper account — virtual $100,000");
  await goView(page, "History Lab");
  await expect(page.locator("main")).toContainText("History Lab — 2-year testing");
  await goView(page, "Rule builder");
  await expect(page.locator("main")).toContainText("Rule builder — no code needed");
  await goView(page, "Learn & brokers");
  await expect(page.locator("main")).toContainText("Learn — in plain language");
  await goView(page, "Home");
  await expect(page.locator("main")).toContainText("Build your portfolio, on paper first.");
  expect(errors).toEqual([]);
});

test("leaderboard shows all six strategies with drawdown, volatility, costs", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "Leaderboard");
  const main = page.locator("main");
  for (const name of STRATEGIES) {
    await expect(main).toContainText(name);
  }
  await expect(main).toContainText("Max drawdown");
  await expect(main).toContainText("Volatility (ann.)");
  await expect(main).toContainText("Est. costs");
  // Worst drawdown across the six backtests (Dec 28 stop-refill fix: Growth Momentum).
  await expect(main).toContainText("Tactical Rotation");
  await expect(main).toContainText("-27.84%");
  await expect(main).toContainText("hypothetical");
  expect(errors).toEqual([]);
});

test("signals honesty box shows the worst-drawdown figure, not just the line", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "Signals (sample)");
  const main = page.locator("main");
  await expect(main).toContainText("Loss-limit honesty");
  await expect(main).toContainText("per trade");
  // The Dec 2 UAT partial fail was exactly this: the line with NO
  // figure. The figure must be present and must match the leaderboard.
  await expect(main).toContainText("peak-to-valley");
  await expect(main).toContainText("-27.84%");
  await expect(main).toContainText("times");
  // All six strategies have sample signals.
  for (const name of STRATEGIES) {
    await expect(main).toContainText(name);
  }
  expect(errors).toEqual([]);
});

test("paper account is virtual $100k with GTT orders and no live-order path", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "Paper account");
  const main = page.locator("main");
  await expect(main).toContainText("Paper account — virtual $100,000");
  await expect(main).toContainText("GTT orders");
  await expect(main).toContainText("paired target + stop");
  // The reset control is a "Reset account" button; the "Reset to
  // $100,000" confirm lives in its modal. Open it, check it, cancel.
  await page.getByRole("button", { name: "Reset account" }).click();
  await expect(page.locator("body")).toContainText("Reset to $100,000");
  await page.getByRole("button", { name: "Keep my account" }).click();
  await expect(main).toContainText("Paper account — virtual $100,000");
  // No broker / live-order language anywhere on the paper view.
  await expect(main).not.toContainText("Connect broker");
  await expect(main).not.toContainText("Place live order");
  expect(errors).toEqual([]);
});

test("Personal mode is the default and still paper-only, still not advice", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  // The Personal/Shared toggle lives in the topbar; the ModeNote
  // sentence renders inside the views (Leaderboard, Signals, Paper),
  // not on Home — so check both where they actually appear.
  const personalBtn = page.getByRole("button", { name: "Personal mode" });
  await expect(personalBtn).toBeVisible();
  await expect(personalBtn).toHaveClass(/btn-primary/);
  await goView(page, "Leaderboard");
  await expect(page.locator("main")).toContainText(
    "Personal mode (default): signals may be flagged against your own holdings and watchlist. This is for your own use; it is still paper-only and still not advice.",
  );
  expect(errors).toEqual([]);
});

test("History Lab labels backtests hypothetical and keeps the stress view", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "History Lab");
  const main = page.locator("main");
  await expect(main).toContainText("hypothetical backtest");
  await expect(main).toContainText("Nothing here is a promise");
  expect(errors).toEqual([]);
});

test("390px: no horizontal overflow on Home, Leaderboard, Signals (sample)", async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBe(0);
  await goView(page, "Leaderboard");
  expect(await overflow()).toBe(0);
  await goView(page, "Signals (sample)");
  expect(await overflow()).toBe(0);
  expect(errors).toEqual([]);
});

// --- Matter-dashboard benchmark (QUALITY-BAR.md rule 8, Dec 5, 2026) ------
// Every chart label legible at 390px, every bar/segment value visible,
// every figure derived from the engine (never a hard-coded showcase
// number), smooth transitions. The Dec 5 audit found three fails; these
// tests hold the fixes.

async function svgTextProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    for (const svg of document.querySelectorAll("svg")) {
      const sr = svg.getBoundingClientRect();
      if (sr.width === 0) continue;
      const texts = [...svg.querySelectorAll("text")]
        .map((t) => {
          const r = t.getBoundingClientRect();
          return { t: (t.textContent ?? "").trim(), x0: r.x, x1: r.x + r.width, y0: r.y, y1: r.y + r.height };
        })
        .filter((x) => x.t);
      for (const a of texts) {
        if (a.x0 < sr.x - 1 || a.x1 > sr.x + sr.width + 1 || a.y0 < sr.y - 1 || a.y1 > sr.y + sr.height + 1) {
          problems.push(`"${a.t}" outside its chart (${svg.getAttribute("aria-label") ?? "svg"})`);
        }
      }
      for (let i = 0; i < texts.length; i++) {
        for (let j = i + 1; j < texts.length; j++) {
          const a = texts[i];
          const b = texts[j];
          if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 2) {
            problems.push(`"${a.t}" overlaps "${b.t}" (${svg.getAttribute("aria-label") ?? "svg"})`);
          }
        }
      }
    }
    return problems;
  });
}

test("benchmark: equity-chart axis labels stay inside the chart at 390px", async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");
  // History Lab equity curve: all three month labels present and inside.
  await goView(page, "History Lab");
  const main = page.locator("main");
  for (const label of ["Oct 2024", "Oct 2025", "Oct 2026"]) {
    await expect(main.locator("svg", { hasText: label }).first()).toBeVisible();
  }
  expect(await svgTextProblems(page)).toEqual([]);
  // Paper replay curve and Rule builder curve: same bar.
  await goView(page, "Paper account");
  expect(await svgTextProblems(page)).toEqual([]);
  await goView(page, "Rule builder");
  expect(await svgTextProblems(page)).toEqual([]);
  // Leaderboard strategy drawer: equity curve, same bar.
  await goView(page, "Leaderboard");
  await page.getByRole("button", { name: "Details" }).first().click();
  expect(await svgTextProblems(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("benchmark: bar-chart values never collide with category labels at 390px", async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");
  await goView(page, "History Lab");
  const main = page.locator("main");
  // Walk-forward bars: negative year-2 values sit clear of their labels.
  await expect(main).toContainText("Year 2 (baseline rule)");
  await expect(main).toContainText("-23.4%");
  // Time Machine bars: same check on the predicted-vs-actual chart.
  await expect(main).toContainText("Predicted vs actual");
  expect(await svgTextProblems(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("benchmark: Stress view names the selected strategy, not a hard-coded one", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "History Lab");
  const main = page.locator("main");
  // Default is Growth Momentum — the sentence must name it.
  await expect(main).toContainText("Growth Momentum lost");
  // Switch strategy: the sentence must follow the selection.
  await page.locator("main select").first().selectOption("tactical-rotation");
  await expect(main).toContainText("Tactical Rotation lost");
  await expect(main).not.toContainText("Growth Momentum lost");
  expect(errors).toEqual([]);
});

test("benchmark: backtest window matches the data (ends Oct 2026, not Nov 2026)", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "Leaderboard");
  const main = page.locator("main");
  await expect(main).toContainText("Oct 2024 – Oct 2026");
  await expect(main).not.toContainText("Nov 2024 – Nov 2026");
  // The replay slider's last month is Oct 2026 — the copy must agree.
  await goView(page, "Paper account");
  await expect(main).toContainText("Month: Oct 2026");
  await expect(main).toContainText("Drag the slider from the Oct 2024 start through Oct 2026");
  await expect(main).not.toContainText("Nov 2024 – Nov 2026");
  expect(errors).toEqual([]);
});

test("390px: no horizontal overflow on Paper, History Lab, Rule builder, Learn", async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await goView(page, "Paper account");
  expect(await overflow()).toBe(0);
  await goView(page, "History Lab");
  expect(await overflow()).toBe(0);
  await goView(page, "Rule builder");
  expect(await overflow()).toBe(0);
  await goView(page, "Learn & brokers");
  expect(await overflow()).toBe(0);
  expect(errors).toEqual([]);
});

// --- Reconcile re-UAT fix round 2 (2026-12-22): parent UAT contradictions ---

test("re-UAT2: Stress view is sign-aware for positive strategies", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "History Lab");
  const main = page.locator("main");
  await page.locator("main select").first().selectOption("dividend-compounders");
  await expect(main).toContainText("Dividend Compounders ended +2.47%");
  await expect(main).not.toContainText("Dividend Compounders lost");
  await page.locator("main select").first().selectOption("balanced-ensemble");
  await expect(main).toContainText("Balanced Ensemble ended +0.82%");
  await expect(main).not.toContainText("Balanced Ensemble lost");
  // Self-tuning honesty: year 2 is selection data, not untouched.
  await expect(main).toContainText("year 2 is used for selection here");
  await expect(main).not.toContainText("best untouched year-2");
  expect(errors).toEqual([]);
});

test("re-UAT2: Builder walk-forward check + defaults/reset match Growth Momentum", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "Rule builder");
  const main = page.locator("main");
  // Defaults are exactly Growth Momentum's rule: same figures as Leaderboard/Lab.
  await expect(main).toContainText("-20.85%");
  await expect(main).toContainText("-27.84%");
  await expect(main).toContainText("Walk-forward check — tune year 1, test untouched year 2");
  await expect(main).toContainText("Year 2 (your rule)");
  // Change the universe, then Reset restores the Growth Momentum figures.
  await page.getByRole("button", { name: "NVDA", exact: true }).click();
  await page.getByRole("button", { name: "Reset to Growth Momentum" }).click();
  await expect(main).toContainText("-20.85%");
  await expect(main).toContainText("-27.84%");
  expect(errors).toEqual([]);
});

test("re-UAT2: landing stop framing + narrowed no-look-ahead", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toContainText("Stops are checked at the month-end close, so a loss can exceed the stop %");
  await expect(body).toContainText("self-tuning picks on year 2, so year 2 is not untouched");
  await expect(body).not.toContainText("self-tuning — no look-ahead");
  expect(errors).toEqual([]);
});

test("re-UAT2: broker examples scrubbed, Canada caveat, not tax advice", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/app");
  await goView(page, "Learn & brokers");
  const main = page.locator("main");
  await expect(main).toContainText("Broker examples — general information only");
  await expect(main).toContainText("not a recommendation");
  await expect(main).toContainText("Canada: verify");
  await expect(main).toContainText("not tax advice");
  for (const banned of ["Motley Fool", "0.35%", "Best for", "execution layer", "50% inclusion"]) {
    await expect(main).not.toContainText(banned);
  }
  expect(errors).toEqual([]);
});
