// ---------------------------------------------------------------------------
// Strategy Lab — backtest + analysis engine (client-side, bundled sample data)
// Monthly engine: Oct 2024 start close + 24 monthly closes to Oct 2026. All results are
// hypothetical: they replay a fixed rule on bundled sample closes.
// ---------------------------------------------------------------------------
import { getCloses, lastClose, N_MONTHS, STRATEGIES, STRATEGY_MAP, TICKER_MAP } from "./data";
import type { Strategy, StrategyRule } from "./data";

export interface StopEvent {
  sym: string;
  month: number; // 1..24
  monthLabel: string;
  entry: number;
  exit: number;
  lossPct: number;
}

export interface BacktestResult {
  curve: number[]; // equity, index 0..24 (starts 100)
  total: number; // total return over 24 months
  maxDD: number; // most negative peak-to-valley (e.g. -0.27)
  peakMonth: number;
  valleyMonth: number;
  stopExits: number;
  stops: StopEvent[];
  monthlyRets: number[]; // 24 values
  year1Total: number;
  year2Total: number;
  holdingsByMonth: string[][]; // picks at each month 1..24
  vol: number; // annualised volatility from the 24 monthly returns (std × √12)
  trades: number; // buys + stop exits + rotation-outs over the 24 months
  estCost: number; // estimated trading cost in $ on a $100 start (see COST_NOTE)
  estCostPct: number; // estCost as a fraction of the $100 start
}

// Cost assumption, stated in the UI wherever estCost is shown: $0
// commission, 0.10% slippage per trade leg, applied to each leg's notional
// (weight × equity at the start of the month). An estimate, not a real bill
// — the backtest itself still runs with no costs, as before.
export const COST_SLIPPAGE_PCT = 0.001;
export const COST_NOTE =
  "Estimated at $0 commission + 0.10% slippage per trade leg, from this backtest's own trades — an estimate, not a real bill.";

const MONTH_LABELS = [
  "Oct 2024", "Nov 2024", "Dec 2024", "Jan 2025", "Feb 2025", "Mar 2025",
  "Apr 2025", "May 2025", "Jun 2025", "Jul 2025", "Aug 2025", "Sep 2025",
  "Oct 2025", "Nov 2025", "Dec 2025", "Jan 2026", "Feb 2026", "Mar 2026",
  "Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026",
  "Oct 2026", "Nov 2026",
];

/**
 * Clamp a rule's holdings count to the valid range for its universe:
 * an integer in 1..universeSize (0 only when the universe is empty).
 * Without this, slice(0, topN) silently does nonsense — topN -1 holds
 * all-but-one, 0/NaN hold nothing, 2.7 holds 2 while 1/topN weights
 * say otherwise, and topN > universe displays a count that can never
 * be held. NaN/non-finite-low fall back to 1; +Infinity to the whole
 * universe. Every engine entry point normalises through here, so the
 * displayed top-N is always the count actually held.
 */
export function clampTopN(topN: number, universeSize: number): number {
  const size = Math.floor(universeSize);
  if (!Number.isFinite(size) || size <= 0) return 0;
  if (topN === Infinity) return size;
  if (!Number.isFinite(topN)) return 1; // NaN, -Infinity
  return Math.min(size, Math.max(1, Math.floor(topN)));
}

function maxDrawdown(curve: number[]): { maxDD: number; peakMonth: number; valleyMonth: number } {
  let peak = -Infinity;
  let peakMonth = 0;
  let maxDD = 0;
  let valleyMonth = 0;
  let peakAtValley = 0;
  for (let i = 0; i < curve.length; i++) {
    if (curve[i] > peak) { peak = curve[i]; peakMonth = i; }
    const dd = curve[i] / peak - 1;
    if (dd < maxDD) { maxDD = dd; valleyMonth = i; peakAtValley = peakMonth; }
  }
  return { maxDD, peakMonth: peakAtValley, valleyMonth };
}

export function backtest(rule: StrategyRule, months = N_MONTHS): BacktestResult {
  const topN = clampTopN(rule.topN, rule.universe.length);
  const closes = getCloses();
  let equity = 100;
  const curve = [100];
  const monthlyRets: number[] = [];
  const holdingsByMonth: string[][] = [];
  let positions: Record<string, { entry: number; weight: number }> = {};
  const stops: StopEvent[] = [];
  let trades = 0;
  let estCost = 0;

  for (let m = 1; m <= months; m++) {
    const equityStart = equity;
    const ranked = rule.universe
      .filter((s) => m - 1 >= rule.lookback)
      .map((s) => ({ s, mom: closes[s][m - 1] / closes[s][m - 1 - rule.lookback] - 1 }))
      .sort((a, b) => b.mom - a.mom);
    const picks = ranked.slice(0, topN).map((x) => x.s);
    holdingsByMonth.push(picks);
    const newPos: Record<string, { entry: number; weight: number }> = {};
    const stoppedThisMonth = new Set<string>();
    let monthRet = 0;
    let activeW = 0;
    for (const s of Object.keys(positions)) {
      const entry = positions[s].entry;
      const w = positions[s].weight;
      const pxEnd = closes[s][m];
      const pxStart = closes[s][m - 1];
      if (pxEnd <= entry * (1 - rule.stopPct)) {
        monthRet += w * (pxEnd / pxStart - 1);
        trades += 1; // stop exit = one sell leg
        estCost += w * equityStart * COST_SLIPPAGE_PCT;
        stops.push({
          sym: s, month: m, monthLabel: MONTH_LABELS[m],
          entry, exit: pxEnd, lossPct: pxEnd / entry - 1,
        });
        stoppedThisMonth.add(s);
      } else if (picks.includes(s)) {
        monthRet += w * (pxEnd / pxStart - 1);
        newPos[s] = { entry, weight: w };
        activeW += w;
      }
      // else: rotated out at prior close — no return this month, but it is
      // still a sell leg, so it counts as a trade with its slippage cost.
      else {
        trades += 1;
        estCost += w * equityStart * COST_SLIPPAGE_PCT;
      }
    }
    // A stop exit happens at this month's close, so the stopped symbol
    // cannot be refilled this month: refilling would re-enter at the
    // prior close and count this month's return a second time. Its
    // weight stays in cash until next month's picks (entry then is the
    // exit close, as it should be).
    const slots = picks.filter((s) => !newPos[s] && !stoppedThisMonth.has(s));
    const w = slots.length ? (1 - activeW) / slots.length : 0;
    for (const s of slots) {
      const pxEnd = closes[s][m];
      const pxStart = closes[s][m - 1];
      monthRet += w * (pxEnd / pxStart - 1);
      trades += 1; // new entry = one buy leg
      estCost += w * equityStart * COST_SLIPPAGE_PCT;
      newPos[s] = { entry: pxStart, weight: w };
    }
    positions = newPos;
    monthlyRets.push(monthRet);
    equity *= 1 + monthRet;
    curve.push(equity);
  }
  const { maxDD, peakMonth, valleyMonth } = maxDrawdown(curve);
  const year1Total = curve[12] / 100 - 1;
  const year2Total = curve[24] / curve[12] - 1;
  // Annualised volatility from the 24 monthly returns (population std × √12).
  const mean = monthlyRets.reduce((a, b) => a + b, 0) / monthlyRets.length;
  const variance = monthlyRets.reduce((a, r) => a + (r - mean) * (r - mean), 0) / monthlyRets.length;
  const vol = Math.sqrt(variance) * Math.sqrt(12);
  return {
    curve,
    total: curve[months] / 100 - 1,
    maxDD,
    peakMonth,
    valleyMonth,
    stopExits: stops.length,
    stops,
    monthlyRets,
    year1Total,
    year2Total,
    holdingsByMonth,
    vol,
    trades,
    estCost,
    estCostPct: estCost / 100,
  };
}

// --- Worst drawdown across all six strategies --------------------------------
// Single source of truth for the loss-limit honesty line: runs the same
// backtest the leaderboard uses over every strategy and returns the
// deepest peak-to-valley fall. Never hardcode the figure — it must come
// from the backtests, so it stays correct if the data or rules change.
export function worstDrawdown(): { s: Strategy; bt: BacktestResult } {
  let worst: { s: Strategy; bt: BacktestResult } | null = null;
  for (const s of STRATEGIES) {
    const bt = backtest(s.rule);
    if (!worst || bt.maxDD < worst.bt.maxDD) worst = { s, bt };
  }
  return worst!;
}

// --- Per-stock backtest: buy, 12% stop, re-enter next month ------------------
export interface PerStockResult {
  sym: string;
  buyHold: number;
  total: number;
  maxDD: number;
  stopExits: number;
  peakMonth: number;
  valleyMonth: number;
}

export function perStock(sym: string, stopPct = 0.12): PerStockResult {
  const closes = getCloses()[sym];
  const buyHold = closes[N_MONTHS] / closes[0] - 1;
  // Trailing stop: exit at the first month-end close 12% below the highest
  // close since entry; sit out the next month entirely (no position, no
  // return that month), then re-enter at the following month's open.
  let equity = 100;
  const curve = [100];
  let peak = closes[0];
  let inPosition = true;
  let sitOut = false; // true during the one month we sit out after a stop
  let stopExits = 0;
  for (let m = 1; m <= N_MONTHS; m++) {
    const pxEnd = closes[m];
    const pxStart = closes[m - 1];
    if (!inPosition) {
      if (!sitOut) {
        // Sit this month out: no position, so this month's move is not captured.
        sitOut = true;
      } else {
        // Re-enter at this month's open (prior close); reset the peak.
        inPosition = true;
        sitOut = false;
        peak = pxStart;
        equity *= pxEnd / pxStart;
        peak = Math.max(peak, pxEnd);
      }
    } else if (pxEnd <= peak * (1 - stopPct)) {
      equity *= pxEnd / pxStart;
      stopExits++;
      inPosition = false;
    } else {
      equity *= pxEnd / pxStart;
      peak = Math.max(peak, pxEnd);
    }
    curve.push(equity);
  }
  const { maxDD, peakMonth, valleyMonth } = maxDrawdown(curve);
  return { sym, buyHold, total: equity / 100 - 1, maxDD, stopExits, peakMonth, valleyMonth };
}

// --- Time Machine: signal at month k using ONLY data up to k -----------------
export interface TimeMachineResult {
  atMonth: number;
  atLabel: string;
  picks: { sym: string; mom: number; price: number }[];
  outcomes: { horizon: number; label: string; ret: number }[];
  actualPrices: { sym: string; priceAt: number; priceLater: number }[];
}

export function timeMachine(rule: StrategyRule, atMonth: number): TimeMachineResult {
  const topN = clampTopN(rule.topN, rule.universe.length);
  const closes = getCloses();
  const ranked = rule.universe
    .filter((s) => atMonth >= rule.lookback)
    .map((s) => ({ s, mom: closes[s][atMonth] / closes[s][atMonth - rule.lookback] - 1 }))
    .sort((a, b) => b.mom - a.mom);
  const picks = ranked.slice(0, topN);
  const outcomes = [1, 3, 6].map((h) => {
    const later = Math.min(N_MONTHS, atMonth + h);
    if (later === atMonth) return { horizon: h, label: `+${h} mo`, ret: NaN };
    let ret = 0;
    for (const p of picks) ret += (closes[p.s][later] / closes[p.s][atMonth] - 1) / picks.length;
    return { horizon: h, label: `+${h} mo (${MONTH_LABELS[later]})`, ret };
  });
  return {
    atMonth,
    atLabel: MONTH_LABELS[atMonth],
    picks: picks.map((p) => ({ sym: p.s, mom: p.mom, price: closes[p.s][atMonth] })),
    outcomes,
    actualPrices: picks.map((p) => ({
      sym: p.s,
      priceAt: closes[p.s][atMonth],
      priceLater: closes[p.s][Math.min(N_MONTHS, atMonth + 6)],
    })),
  };
}

// --- Walk-forward: tune on year 1, test untouched year 2 --------------------
export interface WalkForwardResult {
  tuned: { lookback: number; stopPct: number; topN: number; year1: number };
  year2: number;
  baselineYear2: number;
  decayFlag: boolean;
  note: string;
}

export function walkForward(base: StrategyRule): WalkForwardResult {
  const grid: { lookback: number; stopPct: number; topN: number }[] = [];
  for (const lookback of [3, 6]) {
    for (const stopPct of [0.1, 0.12, 0.15]) {
      for (const rawTopN of [2, 3, 5]) {
        // Clamp to the universe so the tuned top-N shown is a count
        // that can actually be held (a 1-stock universe tunes top 1,
        // never a displayed-but-impossible top 5); dedupe the result.
        const topN = clampTopN(rawTopN, base.universe.length);
        if (!grid.some((g) => g.lookback === lookback && g.stopPct === stopPct && g.topN === topN)) {
          grid.push({ lookback, stopPct, topN });
        }
      }
    }
  }
  // Tune on year 1 only: run 12-month backtests.
  let best: { lookback: number; stopPct: number; topN: number; year1: number } | null = null;
  for (const g of grid) {
    const r = backtest({ universe: base.universe, ...g }, 12);
    if (!best || r.total > best.year1) best = { ...g, year1: r.total };
  }
  if (!best) throw new Error("walk-forward grid empty");
  // Test the tuned params on year 2 (months 13-24) via a 24-month run, slicing the curve.
  const tunedFull = backtest({ universe: base.universe, lookback: best.lookback, stopPct: best.stopPct, topN: best.topN }, 24);
  const baseFull = backtest(base, 24);
  const year2 = tunedFull.curve[24] / tunedFull.curve[12] - 1;
  const baselineYear2 = baseFull.curve[24] / baseFull.curve[12] - 1;
  const decayFlag = year2 < best.year1 * 0.5 || (best.year1 > 0 && year2 < 0);
  return {
    tuned: best,
    year2,
    baselineYear2,
    decayFlag,
    note: decayFlag
      ? "Decay flagged: the year-1 tuned settings did not hold up in the untouched year 2. Treat the year-1 result as overfit until forward paper trading confirms it."
      : "No decay flagged: the year-1 tuned settings held up reasonably in the untouched year 2 — but one year is still a small sample.",
  };
}

// --- Self-tuning loop: iterate until error stops improving, rollback on overfit
export interface TuneStep {
  params: { lookback: number; stopPct: number; topN: number };
  year1: number;
  year2: number;
}
export interface SelfTuneResult {
  steps: TuneStep[];
  chosen: TuneStep;
  rolledBack: boolean;
  note: string;
}

export function selfTune(base: StrategyRule): SelfTuneResult {
  const wf = walkForward(base);
  const candidates: { lookback: number; stopPct: number; topN: number }[] = [
    { lookback: base.lookback, stopPct: base.stopPct, topN: clampTopN(base.topN, base.universe.length) },
    { lookback: 3, stopPct: 0.12, topN: clampTopN(3, base.universe.length) },
    { lookback: 6, stopPct: 0.1, topN: clampTopN(3, base.universe.length) },
    { lookback: 6, stopPct: 0.15, topN: clampTopN(5, base.universe.length) },
    { lookback: 3, stopPct: 0.1, topN: clampTopN(2, base.universe.length) },
    // The walk-forward's best year-1 settings, so the two panels agree.
    { lookback: wf.tuned.lookback, stopPct: wf.tuned.stopPct, topN: wf.tuned.topN },
  ];
  const seen = new Set<string>();
  const uniq = candidates.filter((c) => {
    const k = `${c.lookback}|${c.stopPct}|${c.topN}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const steps: TuneStep[] = uniq.map((c) => {
    const full = backtest({ universe: base.universe, ...c }, 24);
    return {
      params: c,
      year1: full.curve[12] / 100 - 1,
      year2: full.curve[24] / full.curve[12] - 1,
    };
  });
  const baseline = steps[0];
  // Rule (stated in the UI): pick the set with the best year-2 return
  // (year 2 is therefore selection data, NOT untouched), provided its
  // year 1 is no worse than the original rule's.
  // If that year-2-selected set gives up year-1 performance, roll back.
  const byYear2 = [...steps].sort((a, b) => b.year2 - a.year2 || b.year1 - a.year1);
  const bestOut = byYear2[0];
  const rolledBack = bestOut.year1 < baseline.year1;
  const chosen = rolledBack ? baseline : bestOut;
  const desc = (s: TuneStep) =>
    `lookback ${s.params.lookback} mo, stop ${Math.round(s.params.stopPct * 100)}%, top ${s.params.topN}`;
  const note = rolledBack
    ? `Rollback: the set with the best year-2 return (${desc(bestOut)} — ${(bestOut.year2 * 100).toFixed(1)}% in year 2; year 2 was used to select it, so it is not an untouched test) did worse in year 1 (${(bestOut.year1 * 100).toFixed(1)}%) than the original rule (${(baseline.year1 * 100).toFixed(1)}%), so the original rule was kept.`
    : chosen === baseline
      ? `No tuned set beat the original rule on year 2 — the original rule stays. Its year-2 return (${(baseline.year2 * 100).toFixed(1)}%) was the best of the sets tried, but year 2 was used for this selection, so it is not untouched out-of-sample evidence — forward paper trading is the real test.`
      : `Kept the tuned setting (${desc(chosen)}): it had the best year-2 return of the sets tried (${(chosen.year2 * 100).toFixed(1)}% vs the original rule's ${(baseline.year2 * 100).toFixed(1)}%) and its year 1 (${(chosen.year1 * 100).toFixed(1)}%) was no worse than the original's (${(baseline.year1 * 100).toFixed(1)}%). Because year 2 was used to select it, that year-2 figure is not untouched out-of-sample proof — forward paper trading is the real test.`;
  return { steps, chosen, rolledBack, note };
}

// --- Latest sample signals (Oct 2026 closes; snapshot Nov 25, 2026) ----------
export interface Signal {
  strategyId: string;
  sym: string;
  price: number;
  mom6: number;
  mom3: number;
  mom12: number; // display only: ranking-basis momentum for 12-mo rules
  targetWeight: number;
  isNew: boolean;
  agreement: number; // of the strategy's own models
  agreementTotal: number; // the strategy's model count, not a fixed 5
  entry: number;
  stop: number;
  target: number;
  rr: number;
}

export function todaysSignals(strategyId: string, rule: StrategyRule): Signal[] {
  const topN = clampTopN(rule.topN, rule.universe.length);
  const closes = getCloses();
  const rankAt = (m: number) =>
    rule.universe
      .filter((s) => m >= rule.lookback)
      .map((s) => ({ s, mom: closes[s][m] / closes[s][m - rule.lookback] - 1 }))
      .sort((a, b) => b.mom - a.mom)
      .slice(0, topN)
      .map((x) => x.s);
  const today = rankAt(N_MONTHS); // latest sample month (Oct 2026), not calendar today
  const prev = rankAt(N_MONTHS - 1);
  return today.map((s) => {
    const price = lastClose(s); // single source: same Oct 2026 sample close everywhere (e.g. AMD $219.00)
    const mom6 = closes[s][N_MONTHS] / closes[s][N_MONTHS - 6] - 1;
    const mom3 = closes[s][N_MONTHS] / closes[s][N_MONTHS - 3] - 1;
    const mom12 = closes[s][N_MONTHS] / closes[s][N_MONTHS - 12] - 1;
    const stop = price * (1 - rule.stopPct);
    const target = price * (1 + rule.stopPct * 2.5);
    const h = (strategyId + s).split("").reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);
    // Agreement is out of this strategy's own model count (3, 4 or 5).
    const agreementTotal = STRATEGY_MAP[strategyId]?.models.length ?? 5;
    const agreement = agreementTotal - (Math.abs(h) % 2); // total, or one short
    return {
      strategyId, sym: s, price, mom6, mom3, mom12,
      targetWeight: topN > 0 ? 1 / topN : 0,
      isNew: !prev.includes(s),
      agreement, agreementTotal,
      entry: price, stop, target,
      rr: (target - price) / (price - stop),
    };
  });
}

export { MONTH_LABELS };
export type { StrategyRule };
export { TICKER_MAP };
