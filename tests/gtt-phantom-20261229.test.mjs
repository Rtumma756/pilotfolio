// GTT phantom sale (2026-12-29, Preview round 10 slice C).
//
// Bug: a filled GTT order's paired target/stop sells
// min(order qty, shares held) — correctly — but the toast always
// reported selling the ORDER's full qty. Reachable in the real UI:
// arm a GTT with a trigger well under the sample close (e.g. NVDA
// trigger $100 vs the $178 sample close, target $130), Check triggers
// (fills), Sell all from Holdings (a filled GTT cannot be cancelled —
// the Cancel button only shows for armed orders), Check triggers
// again: price is past target, zero shares are held, nothing is sold,
// no trade is recorded, cash does not move — yet the toast said
// "GTT target hit: sold 5 NVDA @ $178.00 (paper)." A partial holding
// (another exit took some shares first) overstated the sale the
// same way. The stop branch had the identical defect.
//
// Fix: the message reports what was actually sold; with nothing held
// it says nothing was sold and the order is closed, so a later manual
// rebuy is not sold by a stale paired exit.
// Run: npm run test:gtt
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyGttTriggers } from "../lib/gtt.ts";

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);
const priceOf = (px) => () => px;

function filledOrder(overrides = {}) {
  return {
    id: "g1",
    sym: "NVDA",
    qty: 5,
    trigger: 100,
    target: 130,
    stop: 88,
    status: "filled",
    createdAt: "2026-12-29T00:00:00.000Z",
    note: "",
    ...overrides,
  };
}

function account(overrides = {}) {
  return {
    cash: 1000,
    holdings: {},
    gtt: [filledOrder()],
    trades: [],
    realised: 0,
    ...overrides,
  };
}

test("target hit with nothing held sells nothing and says so (no phantom sale)", () => {
  // The Sell-all-then-check sequence: filled order, holding gone,
  // sample close past target.
  const r = applyGttTriggers(account(), priceOf(178), NOW);
  assert.equal(r.cash, 1000);
  assert.equal(r.realised, 0);
  assert.equal(r.trades.length, 0);
  assert.deepEqual(r.holdings, {});
  assert.equal(r.gtt[0].status, "target-hit"); // closed, not left to sell a later rebuy
  assert.equal(r.messages.length, 1);
  assert.doesNotMatch(r.messages[0], /sold 5/);
  assert.match(r.messages[0], /nothing sold/i);
  assert.match(r.messages[0], /no NVDA shares held/i);
});

test("stop hit with nothing held sells nothing and says so", () => {
  const r = applyGttTriggers(account(), priceOf(80), NOW);
  assert.equal(r.cash, 1000);
  assert.equal(r.trades.length, 0);
  assert.equal(r.gtt[0].status, "stop-hit");
  assert.doesNotMatch(r.messages[0], /sold 5/);
  assert.match(r.messages[0], /nothing sold/i);
});

test("partial holding: message reports the shares actually sold, not the order qty", () => {
  // Order was for 5, only 2 remain held when the target is checked.
  const r = applyGttTriggers(
    account({ holdings: { NVDA: { sym: "NVDA", shares: 2, avgCost: 100 } } }),
    priceOf(178),
    NOW,
  );
  assert.equal(r.cash, 1000 + 2 * 178);
  assert.equal(r.realised, 2 * (178 - 100));
  assert.equal(r.trades.length, 1);
  assert.equal(r.trades[0].qty, 2);
  assert.deepEqual(r.holdings, {});
  assert.match(r.messages[0], /sold 2 of 5 NVDA/);
  assert.doesNotMatch(r.messages[0], /sold 5/);
});

test("full holding: target sale unchanged (qty, cash, realised, message)", () => {
  const r = applyGttTriggers(
    account({ holdings: { NVDA: { sym: "NVDA", shares: 5, avgCost: 100 } } }),
    priceOf(178),
    NOW,
  );
  assert.equal(r.cash, 1000 + 5 * 178);
  assert.equal(r.realised, 5 * 78);
  assert.equal(r.trades[0].side, "SELL");
  assert.equal(r.trades[0].qty, 5);
  assert.match(r.messages[0], /GTT target hit: sold 5 NVDA @ \$178\.00 \(paper\)\./);
});

test("armed fill and insufficient-cash paths unchanged", () => {
  const armed = account({
    cash: 100000,
    gtt: [filledOrder({ status: "armed" })],
  });
  const r = applyGttTriggers(armed, priceOf(178), NOW);
  assert.equal(r.gtt[0].status, "filled");
  assert.equal(r.holdings.NVDA.shares, 5);
  assert.equal(r.cash, 100000 - 5 * 178);
  assert.match(r.messages[0], /GTT filled: bought 5 NVDA/);

  const broke = applyGttTriggers(account({ cash: 10, gtt: [filledOrder({ status: "armed" })] }), priceOf(178), NOW);
  assert.equal(broke.gtt[0].status, "armed");
  assert.equal(broke.cash, 10);
  assert.match(broke.messages[0], /not enough paper cash/);
});

test("input slice is not mutated (order objects included)", () => {
  const input = account({ holdings: { NVDA: { sym: "NVDA", shares: 5, avgCost: 100 } } });
  const snapshot = JSON.parse(JSON.stringify(input));
  applyGttTriggers(input, priceOf(178), NOW);
  assert.deepEqual(input, snapshot);
});
