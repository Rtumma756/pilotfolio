// GTT checkTriggers atomicity + nothing-sold toast (2026-12-30,
// Preview round 11 slice C; round-10 tester residual).
//
// Audit: checkTriggers computed from the render-state closure and
// overwrote cash/holdings/gtt/trades/realised inside the setState
// updater with those closure-computed values. Its sole caller is the
// "Check triggers" button (components/Paper.tsx) — a discrete click,
// and React flushes discrete events and re-renders between clicks
// (incl. double-click / key-repeat), so no UI-reachable stale path
// was found; every other money mutator (buy/sell/buyBasket/addGtt)
// is likewise single-call per discrete handler. But the overwrite
// shape means any future/second caller in the same tick (or a queued
// intervening update) would silently clobber that intervening money
// change: e.g. a manual Sell-all queued first, then a check prepared
// from the pre-sell state would resurrect the holding and revert
// cash. Hardening: prepare the transition from the basis state, and
// apply it inside the updater ONLY if the current state is still
// that exact basis object; otherwise leave current state untouched
// (no-op). In every reachable path current === basis, so behaviour
// (state + messages) is identical; in the stale path money state is
// never clobbered and no fill-then-sell double action can occur.
//
// Toast: Paper.tsx classified any message starting Bought/Sold/
// Basket/GTT as "success", so "…nothing sold, order closed" rendered
// green. Nothing-sold is now "info"; every other classification is
// byte-identical to the old regex.
// Run: npm run test:gtt-atomic
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyGttTriggers, prepareGttCheck, paperResultToastKind } from "../lib/gtt.ts";

const NOW = Date.UTC(2026, 11, 30, 12, 0, 0);
const priceOf = (px) => () => px;

function order(overrides = {}) {
  return {
    id: "g1", sym: "NVDA", qty: 5, trigger: 100, target: 130, stop: 88,
    status: "filled", createdAt: "2026-12-30T00:00:00.000Z", note: "",
    ...overrides,
  };
}
function account(overrides = {}) {
  return { cash: 1000, holdings: {}, gtt: [order()], trades: [], realised: 0, ...overrides };
}

test("current === basis: transition is exactly applyGttTriggers (state + messages)", () => {
  const basis = account({ holdings: { NVDA: { sym: "NVDA", shares: 5, avgCost: 100 } } });
  const direct = applyGttTriggers(basis, priceOf(178), NOW);
  const prepared = prepareGttCheck(basis, priceOf(178), NOW);
  assert.deepEqual(prepared.messages, direct.messages);
  const next = prepared.apply(basis);
  assert.equal(next.cash, direct.cash);
  assert.deepEqual(next.holdings, direct.holdings);
  assert.deepEqual(next.gtt, direct.gtt);
  assert.deepEqual(next.trades, direct.trades);
  assert.equal(next.realised, direct.realised);
});

test("stale basis: intervening manual sell is never clobbered", () => {
  // Basis still holds 5 NVDA; a Sell-all lands first (holding gone,
  // cash up, trade recorded). Applying the stale-prepared check must
  // leave that newer state object untouched — no resurrected holding,
  // no reverted cash, no phantom second sale.
  const basis = account({ holdings: { NVDA: { sym: "NVDA", shares: 5, avgCost: 100 } } });
  const prepared = prepareGttCheck(basis, priceOf(178), NOW);
  const afterSell = {
    cash: 1000 + 5 * 178, holdings: {}, gtt: basis.gtt,
    trades: [{ id: "t-sell", sym: "NVDA", side: "SELL", qty: 5, price: 178, at: "2026-12-30T12:00:00.000Z", reason: "Manual sell" }],
    realised: 5 * 78,
  };
  assert.equal(prepared.apply(afterSell), afterSell); // identical reference: no-op
});

test("double prepare from same basis: second apply is a no-op (no fill-then-sell, no double sale)", () => {
  // Armed order, price past both trigger and target. Two checks
  // prepared from the same render state (same-tick double call):
  // first fills; second must not also sell in the same tick.
  const basis = account({ cash: 100000, gtt: [order({ status: "armed" })] });
  const first = prepareGttCheck(basis, priceOf(178), NOW);
  const second = prepareGttCheck(basis, priceOf(178), NOW);
  const afterFirst = first.apply(basis);
  assert.equal(afterFirst.gtt[0].status, "filled");
  assert.equal(afterFirst.holdings.NVDA.shares, 5);
  assert.equal(second.apply(afterFirst), afterFirst);
  // A fresh check prepared from the new state still exits normally.
  const fresh = prepareGttCheck(afterFirst, priceOf(178), NOW);
  const afterFresh = fresh.apply(afterFirst);
  assert.equal(afterFresh.gtt[0].status, "target-hit");
  assert.deepEqual(afterFresh.holdings, {});
  assert.equal(afterFresh.cash, 100000);
});

test("nothing-sold toast is not success; all other classifications unchanged", () => {
  const nothingTarget = applyGttTriggers(account(), priceOf(178), NOW).messages[0];
  const nothingStop = applyGttTriggers(account(), priceOf(80), NOW).messages[0];
  assert.match(nothingTarget, /nothing sold/i);
  assert.equal(paperResultToastKind(nothingTarget), "info");
  assert.equal(paperResultToastKind(nothingStop), "info");
  // Joined multi-message toast containing a nothing-sold must not be green either.
  assert.equal(paperResultToastKind(`${nothingTarget} GTT filled: bought 5 MSFT @ $10.00 (paper).`), "info");
  // Unchanged from the old /^(Bought|Sold|Basket|GTT)/ regex:
  assert.equal(paperResultToastKind("Bought 5 NVDA @ $178.00 (paper)."), "success");
  assert.equal(paperResultToastKind("Sold 5 NVDA @ $178.00 (paper). Realised +$390.00 on this sale."), "success");
  assert.equal(paperResultToastKind("GTT filled: bought 5 NVDA @ $178.00 (paper)."), "success");
  assert.equal(paperResultToastKind("GTT target hit: sold 5 NVDA @ $178.00 (paper)."), "success");
  assert.equal(paperResultToastKind("GTT armed for NVDA: buy 5 at $100.00."), "success");
  assert.equal(paperResultToastKind("GTT for NVDA hit its trigger but there is not enough paper cash to fill it."), "success"); // pre-existing, preserved
  assert.equal(paperResultToastKind("No GTT triggers hit at the bundled sample closes."), "danger"); // pre-existing, preserved
  assert.equal(paperResultToastKind("Not enough paper cash: need $890.00, have $10.00."), "danger");
  assert.equal(paperResultToastKind("You hold 0 NVDA — cannot sell 5."), "danger");
});
