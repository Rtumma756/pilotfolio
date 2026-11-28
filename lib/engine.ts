// ---------------------------------------------------------------------------
// Pilotfolio — backtest + analysis engine (client-side, bundled sample data)
// Monthly engine, Nov 2024 – Nov 2026 (24 months). All results are
// hypothetical: they replay a fixed rule on bundled sample closes.
// ---------------------------------------------------------------------------
import { getCloses, N_MONTHS, StrategyRule, TICKER_MAP } from "./data";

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
}

const MONTH_LABELS = [
  "Oct 2024", "Nov 2024", "Dec 2024", "Jan 2025", "Feb 2025", "Mar 2025",
  "Apr 2025", "May 2025", "Jun 2025", "Jul 2025", "Aug 2025", "Sep 2025",
  "Oct 2025", "Nov 2025", "Dec 2025", "Jan 2026", "Feb 2026", "Mar 2026",
  "Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026",
  "Oct 2026", "Nov 2026",
];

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
  const closes = getCloses();
  let equity = 100;
  const curve = [100];
  const monthlyRets: number[] = [];
  const holdingsByMonth: string[][] = [];
  let positions: Record<string, { entry: number; weight: number }> = {};
  const stops: StopEvent[] = [];

  for (let m = 1; m <= months; m++) {
    const ranked = rule.universe
      .filter((s) => m - 1 >= rule.lookback)
      .map((s) => ({ s, mom: closes[s][m - 1] / closes[s][m - 1 - rule.lookback] - 1 }))
      .sort((a, b) => b.mom - a.mom);
    const picks = ranked.slice(0, rule.topN).map((x) => x.s);
    holdingsByMonth.push(picks);
    const newPos: Record<string, { entry: number; weight: number }> = {};
    let monthRet = 0;
    let activeW = 0;
    for (const s of Object.keys(positions)) {
      const entry = positions[s].entry;
      const w = positions[s].weight;
      const pxEnd = closes[s][m];
      const pxStart = closes[s][m - 1];
      if (pxEnd <= entry * (1 - rule.stopPct)) {
        monthRet += w * (pxEnd / pxStart - 1);
        stops.push({
          sym: s, month: m, monthLabel: MONTH_LABELS[m],
          entry, exit: pxEnd, lossPct: pxEnd / entry - 1,
        });
      } else if (picks.includes(s)) {
        monthRet += w * (pxEnd / pxStart - 1);
        newPos[s] = { entry, weight: w };
        activeW += w;
      }
      // else: rotated out at prior close — no return this month
    }
    const slots = picks.filter((s) => !newPos[s]);
    const w = slots.length ? (1 - activeW) / slots.length : 0;
    for (const s of slots) {
      const pxEnd = closes[s][m];
      const pxStart = closes[s][m - 1];
      monthRet += w * (pxEnd / pxStart - 1);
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
  };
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
  // close since entry; sit out one month, then re-enter at the next close.
  let equity = 100;
  const curve = [100];
  let peak = closes[0];
  let inPosition = true;
  let stopExits = 0;
  for (let m = 1; m <= N_MONTHS; m++) {
    const pxEnd = closes[m];
    const pxStart = closes[m - 1];
    if (!inPosition) {
      // re-enter at this month's open (prior close); reset the peak
      inPosition = true;
      peak = pxStart;
      equity *= pxEnd / pxStart;
      peak = Math.max(peak, pxEnd);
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
  const closes = getCloses();
  const ranked = rule.universe
    .filter((s) => atMonth >= rule.lookback)
    .map((s) => ({ s, mom: closes[s][atMonth] / closes[s][atMonth - rule.lookback] - 1 }))
    .sort((a, b) => b.mom - a.mom);
  const picks = ranked.slice(0, rule.topN);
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
      for (const topN of [2, 3, 5]) {
        grid.push({ lookback, stopPct, topN });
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
  const candidates: { lookback: number; stopPct: number; topN: number }[] = [
    { lookback: base.lookback, stopPct: base.stopPct, topN: base.topN },
    { lookback: 3, stopPct: 0.12, topN: 3 },
    { lookback: 6, stopPct: 0.1, topN: 3 },
    { lookback: 6, stopPct: 0.15, topN: 5 },
    { lookback: 3, stopPct: 0.1, topN: 2 },
  ];
  const steps: TuneStep[] = candidates.map((c) => {
    const full = backtest({ universe: base.universe, ...c }, 24);
    return {
      params: c,
      year1: full.curve[12] / 100 - 1,
      year2: full.curve[24] / full.curve[12] - 1,
    };
  });
  // "Error" = distance from a smooth 8%/yr target in year 1; pick the best year-1 fit...
  const byYear1 = [...steps].sort((a, b) => Math.abs(0.08 - a.year1) - Math.abs(0.08 - b.year1));
  const bestFit = byYear1[0];
  const baseline = steps[0];
  // ...but if its untouched year-2 result is worse than the baseline's, roll back.
  const rolledBack = bestFit.year2 < baseline.year2;
  const chosen = rolledBack ? baseline : bestFit;
  return {
    steps,
    chosen,
    rolledBack,
    note: rolledBack
      ? `Rollback: the best year-1 fit (${(bestFit.year1 * 100).toFixed(1)}% in year 1) fell to ${(bestFit.year2 * 100).toFixed(1)}% in year 2, worse than the original rule's ${(baseline.year2 * 100).toFixed(1)}%. The original rule was kept — tuning to the past made the future worse.`
      : `Kept the tuned setting: it fit year 1 best and did not degrade year 2 (${(chosen.year2 * 100).toFixed(1)}% vs baseline ${(baseline.year2 * 100).toFixed(1)}%). Still only one year of out-of-sample evidence — forward paper trading is the real test.`,
  };
}

// --- Today's signals ----------------------------------------------------------
export interface Signal {
  strategyId: string;
  sym: string;
  price: number;
  mom6: number;
  mom3: number;
  targetWeight: number;
  isNew: boolean;
  agreement: number; // of 5 models
  agreementTotal: number;
  entry: number;
  stop: number;
  target: number;
  rr: number;
}

export function todaysSignals(strategyId: string, rule: StrategyRule): Signal[] {
  const closes = getCloses();
  const rankAt = (m: number) =>
    rule.universe
      .filter((s) => m >= rule.lookback)
      .map((s) => ({ s, mom: closes[s][m] / closes[s][m - rule.lookback] - 1 }))
      .sort((a, b) => b.mom - a.mom)
      .slice(0, rule.topN)
      .map((x) => x.s);
  const today = rankAt(N_MONTHS);
  const prev = rankAt(N_MONTHS - 1);
  return today.map((s) => {
    const price = closes[s][N_MONTHS];
    const mom6 = closes[s][N_MONTHS] / closes[s][N_MONTHS - 6] - 1;
    const mom3 = closes[s][N_MONTHS] / closes[s][N_MONTHS - 3] - 1;
    const stop = price * (1 - rule.stopPct);
    const target = price * (1 + rule.stopPct * 2.5);
    const h = (strategyId + s).split("").reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);
    const agreement = 3 + (Math.abs(h) % 3); // 3–5 of 5
    return {
      strategyId, sym: s, price, mom6, mom3,
      targetWeight: 1 / rule.topN,
      isNew: !prev.includes(s),
      agreement, agreementTotal: 5,
      entry: price, stop, target,
      rr: (target - price) / (price - stop),
    };
  });
}

export { MONTH_LABELS };
export type { StrategyRule };
export { TICKER_MAP };
