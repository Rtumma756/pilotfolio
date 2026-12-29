// Stop-exit same-month refill (2026-12-28): a position stopped out at a
// month-end close must not be refilled in that same month. Before the fix,
// the stopped symbol was still in that month's picks, so the refill loop
// re-entered it at the PRIOR close and counted the same month's return a
// second time (plus an extra buy leg/cost, and a reset stop base).
// Invariant: weights held during a month sum to <= 1 (rest is cash), so a
// month's portfolio return can never lie outside the universe's own
// min/max stock return that month. Pure engine, bundled sample only.
// Run: npm run test:stop-refill
import { register } from "node:module";
register("./alias-loader.mjs", import.meta.url);
import { test } from "node:test";
import assert from "node:assert/strict";
const { backtest } = await import("../lib/engine.ts");
const { STRATEGIES, getCloses } = await import("../lib/data.ts");

test("monthly return stays within the universe's min/max stock return", () => {
  const closes = getCloses();
  for (const s of STRATEGIES) {
    const bt = backtest(s.rule);
    bt.monthlyRets.forEach((r, i) => {
      const m = i + 1;
      const rets = s.rule.universe.map((sym) => closes[sym][m] / closes[sym][m - 1] - 1);
      assert.ok(
        r >= Math.min(0, ...rets) - 1e-12 && r <= Math.max(0, ...rets) + 1e-12,
        `${s.id} month ${m}: portfolio ${(r * 100).toFixed(2)}% outside universe ` +
          `[${(Math.min(...rets) * 100).toFixed(2)}%, ${(Math.max(...rets) * 100).toFixed(2)}%]`
      );
    });
  }
});

test("single-stock rule never counts a month twice", () => {
  const closes = getCloses();
  const bt = backtest({ universe: ["MSFT"], topN: 1, lookback: 3, stopPct: 0.12 });
  assert.ok(bt.stopExits > 0, "fixture must actually stop out");
  bt.monthlyRets.forEach((r, i) => {
    const m = i + 1;
    const stockRet = closes.MSFT[m] / closes.MSFT[m - 1] - 1;
    assert.ok(
      Math.abs(r) < 1e-12 || Math.abs(r - stockRet) < 1e-12,
      `month ${m}: portfolio ${(r * 100).toFixed(2)}% vs MSFT ${(stockRet * 100).toFixed(2)}%`
    );
  });
});
