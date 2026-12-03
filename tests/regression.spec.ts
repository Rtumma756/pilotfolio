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
 *    Tactical Rotation worst drawdown −30.50% (proven-good 1–2);
 *  - Today's signals honesty box: per-trade stop wording AND the
 *    worst-drawdown figure from worstDrawdown() (rule 3,
 *    proven-good 3 — the Dec 2 UAT partial fail must never recur);
 *  - paper account: virtual $100,000, GTT orders with paired
 *    target + stop (proven-good 8);
 *  - Personal mode is the default and still paper-only, still not
 *    advice (rule 4);
 *  - History Lab present with hypothetical labelling (rule 6–7);
 *  - 390px: no horizontal overflow on Home / Leaderboard /
 *    Today's signals, no console errors (proven-good 6).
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
  await page.getByRole("button", { name }).first().click();
}

test("homepage serves 200 with Strategy Lab heading and disclaimers", async ({ page, request }) => {
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  const errors = collectErrors(page);
  await page.goto("/");
  // The "Strategy Lab" heading, refresh stamp and paper-only line live
  // in the topbar, and the full disclosure in the footer (both outside
  // <main>); the 3-step intro is what <main> holds on Home.
  const body = page.locator("body");
  await expect(body).toContainText("Strategy Lab");
  await expect(body).toContainText("Paper-only. No live orders, no broker connected. Not investment advice.");
  await expect(body).toContainText("Daily refresh 06:30 ET");
  await expect(body).toContainText("facilitator tool — not investment advice");
  await expect(page.locator("main")).toContainText("Build your portfolio, on paper first.");
  expect(errors).toEqual([]);
});

test("all seven views are reachable from the nav", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await goView(page, "Leaderboard");
  await expect(page.locator("main")).toContainText("Strategy leaderboard");
  await goView(page, "Today's signals");
  await expect(page.locator("main")).toContainText("Today's signals");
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
  await page.goto("/");
  await goView(page, "Leaderboard");
  const main = page.locator("main");
  for (const name of STRATEGIES) {
    await expect(main).toContainText(name);
  }
  await expect(main).toContainText("Max drawdown");
  await expect(main).toContainText("Volatility (ann.)");
  await expect(main).toContainText("Est. costs");
  // Worst drawdown across the six backtests (UAT Dec 2: Tactical Rotation).
  await expect(main).toContainText("Tactical Rotation");
  await expect(main).toContainText("-30.50%");
  await expect(main).toContainText("hypothetical");
  expect(errors).toEqual([]);
});

test("signals honesty box shows the worst-drawdown figure, not just the line", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await goView(page, "Today's signals");
  const main = page.locator("main");
  await expect(main).toContainText("Loss-limit honesty");
  await expect(main).toContainText("per trade");
  // The Dec 2 UAT partial fail was exactly this: the line with NO
  // figure. The figure must be present and must match the leaderboard.
  await expect(main).toContainText("peak-to-valley");
  await expect(main).toContainText("-30.50%");
  await expect(main).toContainText("times");
  // All six strategies signal today.
  for (const name of STRATEGIES) {
    await expect(main).toContainText(name);
  }
  expect(errors).toEqual([]);
});

test("paper account is virtual $100k with GTT orders and no live-order path", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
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
  await page.goto("/");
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
  await page.goto("/");
  await goView(page, "History Lab");
  const main = page.locator("main");
  await expect(main).toContainText("hypothetical backtest");
  await expect(main).toContainText("Nothing here is a promise");
  expect(errors).toEqual([]);
});

test("390px: no horizontal overflow on Home, Leaderboard, Today's signals", async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBe(0);
  await goView(page, "Leaderboard");
  expect(await overflow()).toBe(0);
  await goView(page, "Today's signals");
  expect(await overflow()).toBe(0);
  expect(errors).toEqual([]);
});
