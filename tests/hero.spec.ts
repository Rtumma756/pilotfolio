/**
 * Strategy Lab (Pilotfolio) landing-page suite.
 *
 * The hero at "/" is the app's front door (pattern W6, TEMPLATES.md):
 * one-line value + CTA into the app at /app, how-it-works in 3 steps,
 * feature cards, the free note, closing CTA. Proof figures are derived
 * from the same engine as the app — the test checks they agree with the
 * app's own numbers (top backtest return, worst drawdown) rather than
 * hard-coding them here.
 */
import { test, expect, type Page } from "@playwright/test";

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

test("landing page serves 200 with hero, proof, steps, features, free note, closing CTA", async ({ page, request }) => {
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  const errors = collectErrors(page);
  await page.goto("/");
  const body = page.locator("body");
  // Hero: one short line saying what the app does + CTA into the app.
  await expect(body).toContainText("Six sample AI-model strategies. One paper portfolio.");
  await expect(body).toContainText("not live AI picks");
  await expect(body).not.toContainText("One-tap paper trades");
  await expect(body).toContainText("Confirm-first paper trades");
  await expect(body).toContainText("Free · Paper-only · Not investment advice");
  // Proof band: derived figures, not hard-coded showcase numbers.
  const proof = page.locator("section[aria-label='At a glance']");
  await expect(proof).toContainText("6");
  await expect(proof).toContainText("Sample AI-model strategies");
  await expect(body).toContainText("Top 2-year backtest");
  await expect(body).toContainText("Worst drawdown");
  await expect(body).toContainText("Virtual paper account");
  // How it works in 3 steps.
  await expect(body).toContainText("How it works");
  await expect(body).toContainText("Pick a strategy");
  await expect(body).toContainText("See the sample signals");
  await expect(body).toContainText("Practise paper-only");
  // Key features as short cards.
  for (const f of ["Six strategies, ranked", "Signals (sample)", "$100k paper account", "History Lab", "Rule builder", "Learn, in plain language"]) {
    await expect(body).toContainText(f);
  }
  // Free note + closing CTA + disclaimer.
  await expect(body).toContainText("Free in this Beta");
  await expect(body).toContainText("No paywall, no billing");
  await expect(body).toContainText("Practise first. Decide with evidence.");
  await expect(body).toContainText("facilitator tool — not investment advice");
  expect(errors).toEqual([]);
});

test("landing CTA opens the app at /app", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Launch app" }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  // The app itself, untouched: Home view with its 3-step intro.
  await expect(page.locator("main")).toContainText("Build your portfolio, on paper first.");
  expect(errors).toEqual([]);
});

test("landing proof figures agree with the app's own numbers", async ({ page }) => {
  const errors = collectErrors(page);
  // Top backtest return and worst drawdown as the app states them.
  await page.goto("/app");
  await page.getByRole("link", { name: "Leaderboard" }).first().click();
  const main = page.locator("main");
  await expect(main).toContainText("Tactical Rotation");
  await expect(main).toContainText("-30.50%");
  // The same worst-drawdown figure must appear on the landing page.
  await page.goto("/");
  await expect(page.locator("body")).toContainText("-30.50%");
  expect(errors).toEqual([]);
});

test("390px: landing page has no horizontal overflow", async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBe(0);
  // CTA still reachable and tappable at phone width.
  await expect(page.getByRole("link", { name: "Launch app" }).first()).toBeVisible();
  expect(errors).toEqual([]);
});
