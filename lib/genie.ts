/**
 * Strategy Lab "Genie" — a floating helper built on the app's own data.
 *
 * Client-side only: keyword/intent matching over the app's live state
 * (six strategies with their verified 2-year backtests, the sample signals (as of Nov 25, 2026 — stale),
 * paper account, GTT orders, watchlist) plus fixed guidance text about
 * how each feature works. No API key, no backend call, no cost, no LLM
 * for Type mode — Genie answers from data already loaded in the app and
 * never invents numbers.
 *
 * English only. Talk (live voice) grounding lives in buildLiveSnapshot /
 * buildLiveSystemInstruction / executeMarketSnapshot below; the Live
 * session itself is lib/genie-live.ts.
 *
 * Compliance: answers that touch signals or money always carry the short
 * disclaimer. Signals are screening results, never recommendations.
 * Paper-only, no broker, no live orders. Backtests are hypothetical
 * replays on bundled sample closes (Oct 2024 – Oct 2026) and are labelled
 * as such. When the app has no data that explains something (e.g. why a
 * stock moved today — there is no news feed and no daily data, only
 * monthly closes), Genie says so plainly instead of inventing a reason.
 */
import {
  ANT_INFO,
  DATA_AS_OF,
  LESSONS,
  MONTH_LABELS,
  STRATEGIES,
  TICKERS,
  fmtMoney,
  fmtPct,
  fmtPrice,
  getCloses,
  lastClose,
  type Strategy,
  type StrategyRule,
} from "./data";
import {
  backtest,
  perStock,
  selfTune,
  timeMachine,
  todaysSignals,
  walkForward,
  type BacktestResult,
  type PerStockResult,
  type SelfTuneResult,
  type Signal,
  type WalkForwardResult,
} from "./engine";
import type { GttOrder, PaperState } from "./store";

export const DISCLAIMER =
  "Signals only — not investment advice. Paper trading only; the app never places a live order.";

export interface StrategyGenieData {
  id: string;
  name: string;
  tagline: string;
  tier: "free" | "premium";
  models: string[];
  modelNote: string;
  mandate: string;
  rebalance: string;
  explains: { does: string; when: string; risks: string };
  stopPct: number;
  topN: number;
  lookback: number;
  rule: StrategyRule;
  backtest: BacktestResult;
  signals: Signal[];
  walkForward: WalkForwardResult;
  selfTune: SelfTuneResult;
}

export interface TickerGenieData {
  sym: string;
  name: string;
  sector: string;
  price: number;
  chg1: number; // last month vs prior month
  chg6: number; // 6-month momentum
  chg2y: number; // 2-year change
  perStock: PerStockResult;
}

export interface HoldingGenieData {
  sym: string;
  shares: number;
  avgCost: number;
  price: number;
  value: number;
  unrealised: number;
}

export interface PaperGenieData {
  cash: number;
  portfolioValue: number;
  invested: number;
  unrealised: number;
  realised: number;
  holdings: HoldingGenieData[];
  gtt: GttOrder[];
  tradeCount: number;
  watchlist: string[];
  mode: "personal" | "shared";
}

export interface GenieContext {
  dataAsOf: string;
  strategies: StrategyGenieData[];
  tickers: TickerGenieData[];
  paper: PaperGenieData;
}

/** Build the full Genie context from the app's own data + paper state.
 * Backtests are computed live from the same engine the Leaderboard and
 * History Lab use, so Genie's figures always match the app's figures. */
export function buildGenieContext(paper: PaperState): GenieContext {
  const strategies: StrategyGenieData[] = STRATEGIES.map((s) => ({
    id: s.id,
    name: s.name,
    tagline: s.tagline,
    tier: s.tier,
    models: s.models,
    modelNote: s.modelNote,
    mandate: s.mandate,
    rebalance: s.rebalance,
    explains: s.explains,
    stopPct: s.rule.stopPct,
    topN: s.rule.topN,
    lookback: s.rule.lookback,
    rule: s.rule,
    backtest: backtest(s.rule),
    signals: todaysSignals(s.id, s.rule),
    walkForward: walkForward(s.rule),
    selfTune: selfTune(s.rule),
  }));
  const tickers: TickerGenieData[] = TICKERS.map((t) => {
    const closes = getCloses()[t.sym];
    return {
      sym: t.sym,
      name: t.name,
      sector: t.sector,
      price: closes[closes.length - 1],
      chg1: closes[24] / closes[23] - 1,
      chg6: closes[24] / closes[18] - 1,
      chg2y: closes[24] / closes[0] - 1,
      perStock: perStock(t.sym),
    };
  });
  const holdings: HoldingGenieData[] = Object.values(paper.holdings).map((h) => {
    const price = lastClose(h.sym);
    return {
      sym: h.sym,
      shares: h.shares,
      avgCost: h.avgCost,
      price,
      value: h.shares * price,
      unrealised: h.shares * (price - h.avgCost),
    };
  });
  let portfolioValue = paper.cash;
  let invested = 0;
  let unrealised = 0;
  for (const h of holdings) {
    portfolioValue += h.value;
    invested += h.shares * h.avgCost;
    unrealised += h.unrealised;
  }
  return {
    dataAsOf: DATA_AS_OF,
    strategies,
    tickers,
    paper: {
      cash: paper.cash,
      portfolioValue,
      invested,
      unrealised,
      realised: paper.realised,
      holdings,
      gtt: paper.gtt,
      tradeCount: paper.trades.length,
      watchlist: paper.watchlist,
      mode: paper.mode,
    },
  };
}

export const GREETING =
  "Hi, I'm Genie — your voice helper for Strategy Lab. Just speak: ask about the six strategies and their backtests, the sample signals (as of Nov 25, 2026 — stale), your paper account, GTT orders, or the History Lab.";

function pct1(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}
function signedPct1(n: number): string {
  return `${n >= 0 ? "+" : ""}${(n * 100).toFixed(1)}%`;
}
function withDisclaimer(body: string): string {
  return `${body}\n\n${DISCLAIMER}`;
}

function strategyLine(s: StrategyGenieData): string {
  const bt = s.backtest;
  return `${s.name} (${s.tier}) — ${s.explains.does} 2-year backtest ${signedPct1(bt.total)}, max drawdown ${pct1(bt.maxDD)}, annualised volatility ${pct1(bt.vol)}, estimated costs ${pct1(bt.estCostPct)} (${bt.trades} trades), ${bt.stopExits} stop exits (Year 1 ${signedPct1(bt.year1Total)}, Year 2 ${signedPct1(bt.year2Total)})`;
}

function findStrategies(text: string, ctx: GenieContext): StrategyGenieData[] {
  const lower = text.toLowerCase();
  const hits: StrategyGenieData[] = [];
  const matchers: { keys: string[]; id: string }[] = [
    { keys: ["balanced", "ensemble"], id: "balanced-ensemble" },
    { keys: ["growth momentum", "growth"], id: "growth-momentum" },
    { keys: ["dividend", "compounder"], id: "dividend-compounders" },
    { keys: ["flagship", "consensus"], id: "flagship-consensus" },
    { keys: ["ai infra", "infrastructure"], id: "ai-infra-leaders" },
    { keys: ["tactical", "rotation"], id: "tactical-rotation" },
  ];
  for (const m of matchers) {
    if (m.keys.some((k) => lower.includes(k))) {
      const s = ctx.strategies.find((x) => x.id === m.id);
      if (s && !hits.includes(s)) hits.push(s);
    }
  }
  return hits;
}

/** Find a ticker the user is asking about — by symbol, or by a word in its name. */
export function findTicker(text: string, ctx: GenieContext): TickerGenieData | null {
  const upper = text.toUpperCase();
  const tokens = upper.split(/[^A-Z0-9]+/).filter((t) => t.length >= 2);
  for (const t of tokens) {
    const hit = ctx.tickers.find((s) => s.sym === t);
    if (hit) return hit;
  }
  const lower = text.toLowerCase();
  const byName = ctx.tickers.find((s) => {
    const words = s.name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
    return words.some((w) => lower.includes(w));
  });
  return byName ?? null;
}

function tickerLine(t: TickerGenieData): string {
  return `${t.name} (${t.sym}, ${t.sector}) — ${fmtPrice(t.price)} at the last bundled close (${DATA_AS_OF}). Last month ${signedPct1(t.chg1)}, last 6 months ${signedPct1(t.chg6)}, 2 years ${signedPct1(t.chg2y)}.`;
}

/* ---------------- Contextual answers (from live app state) ---------------- */

function todayAnswer(ctx: GenieContext): string {
  const ranked = [...ctx.strategies].sort((a, b) => b.backtest.total - a.backtest.total);
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  const allSignals = ctx.strategies.flatMap((s) => s.signals.map((sig) => ({ s, sig })));
  const top = allSignals
    .slice()
    .sort((a, b) => b.sig.mom6 - a.sig.mom6)
    .slice(0, 3);
  const lines = top.map(
    ({ s, sig }) =>
      `${sig.sym} (${s.name}) — ${fmtPrice(sig.price)}, 6-mo momentum ${signedPct1(sig.mom6)}, entry ${fmtPrice(sig.entry)}, stop ${fmtPrice(sig.stop)}, target ${fmtPrice(sig.target)} (R:R ${sig.rr.toFixed(1)}), model agreement ${sig.agreement}/${sig.agreementTotal}${sig.isNew ? " — new this month" : ""}`,
  );
  const body = [
    `Here's the picture as of ${ctx.dataAsOf} (bundled sample closes, Oct 2024 – Oct 2026).`,
    `Best 2-year backtest so far: ${best.name} at ${signedPct1(best.backtest.total)} (max drawdown ${pct1(best.backtest.maxDD)}). Weakest: ${worst.name} at ${signedPct1(worst.backtest.total)}.`,
    `Strongest sample signals (as of Nov 25, 2026 — stale sample, not live):`,
    ...lines,
    `Open Signals (sample) to see all ${allSignals.length} signals across the six strategies, or the Leaderboard for the full ranking.`,
  ].join("\n");
  return withDisclaimer(body);
}

function leaderboardAnswer(ctx: GenieContext): string {
  const ranked = [...ctx.strategies].sort((a, b) => b.backtest.total - a.backtest.total);
  const lines = ranked.map((s, i) => `${i + 1}. ${strategyLine(s)}`);
  const body = [
    `The Leaderboard ranks all six strategies by their 2-year hypothetical backtest return (Oct 2024 – Oct 2026, monthly rebalance, bundled sample closes):`,
    ...lines,
    `Past hypothetical performance does not guarantee future results — and the ranking moves when the data refreshes. The History Lab shows each strategy's full backtest, stress view and walk-forward check.`,
  ].join("\n");
  return withDisclaimer(body);
}

function strategyAnswer(s: StrategyGenieData): string {
  const bt = s.backtest;
  const sigs = s.signals
    .map(
      (sig) =>
        `${sig.sym} ${fmtPrice(sig.price)} (6-mo momentum ${signedPct1(sig.mom6)}, stop ${fmtPrice(sig.stop)}, target ${fmtPrice(sig.target)}, R:R ${sig.rr.toFixed(1)}, agreement ${sig.agreement}/${sig.agreementTotal}${sig.isNew ? ", new this month" : ""})`,
    )
    .join("; ");
  const body = [
    `${s.name} — ${s.tagline}. ${s.tier === "premium" ? "Premium tier (free in this Beta; flagged for a later freemium switch)." : "Free tier."}`,
    `What it does: ${s.explains.does}`,
    `When it tends to work: ${s.explains.when}`,
    `Risks: ${s.explains.risks}`,
    `Rule: ${s.mandate}`,
    `Models behind it: ${s.models.join(", ")}. ${s.modelNote}`,
    `2-year hypothetical backtest (Oct 2024 – Oct 2026): total return ${signedPct1(bt.total)} (Year 1 ${signedPct1(bt.year1Total)}, Year 2 ${signedPct1(bt.year2Total)}), max drawdown ${pct1(bt.maxDD)} from the ${MONTH_LABELS[bt.peakMonth]} peak to the ${MONTH_LABELS[bt.valleyMonth]} valley, annualised volatility ${pct1(bt.vol)}, estimated costs ${pct1(bt.estCostPct)} over ${bt.trades} trades, ${bt.stopExits} stop exits at a ${Math.round(s.stopPct * 100)}% stop per position.`,
    `Sample signals (as of Nov 25, 2026 — stale): ${sigs || "none"}.`,
    s.id === "growth-momentum"
      ? `Honest caveat: the ${Math.round(s.stopPct * 100)}% stop caps each trade, NOT the portfolio. This strategy lost ${signedPct1(bt.total)} over two years with a ${pct1(bt.maxDD)} drawdown even though the stop fired ${bt.stopExits} times — it kept re-entering the next month and losing again. See the Stress view in the History Lab.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
  return withDisclaimer(body);
}

function compareAnswer(a: StrategyGenieData, b: StrategyGenieData): string {
  const rows = [a, b]
    .map((s) => strategyLine(s))
    .join("\n");
  const winner = a.backtest.total >= b.backtest.total ? a : b;
  const safer = a.backtest.maxDD >= b.backtest.maxDD ? a : b;
  const body = [
    `Comparing the two 2-year hypothetical backtests (Oct 2024 – Oct 2026):`,
    rows,
    `${winner.name} returned more over the two years; ${safer.name} had the smaller worst fall (max drawdown ${pct1(safer.backtest.maxDD)} vs ${pct1(winner === a ? b.backtest.maxDD : a.backtest.maxDD)}).`,
    `${a.name}: ${a.mandate}`,
    `${b.name}: ${b.mandate}`,
    `A higher backtest return is not a recommendation — check the drawdown, the stop exits and the walk-forward decay in the History Lab before judging either one.`,
  ].join("\n");
  return withDisclaimer(body);
}

function whyDownAnswer(t: TickerGenieData): string {
  const ps = t.perStock;
  const body = [
    `${tickerLine(t)}`,
    t.chg1 < 0
      ? `${t.sym} fell ${pct1(-t.chg1)} in the latest month in this dataset.`
      : `${t.sym} actually rose ${pct1(t.chg1)} in the latest month — it is not down on the app's latest data.`,
    `I can't tell you why it moved: this app has no news feed and no daily data — only monthly bundled sample closes as of ${DATA_AS_OF} — so there is no news or event in the app that explains a move. Any reason I gave would be invented.`,
    `What the app does show: a single-stock backtest (buy with a 12% trailing stop, re-enter after sitting out a month) returned ${signedPct1(ps.total)} over two years vs ${signedPct1(ps.buyHold)} for buy-and-hold, with a ${pct1(ps.maxDD)} max drawdown and ${ps.stopExits} stop exits.`,
  ].join("\n");
  return withDisclaimer(body);
}

function paperAnswer(ctx: GenieContext): string {
  const p = ctx.paper;
  const lines = p.holdings.length
    ? p.holdings.map(
        (h) =>
          `${h.sym}: ${h.shares} shares @ avg ${fmtMoney(h.avgCost)}, now ${fmtPrice(h.price)} — value ${fmtMoney(h.value)}, unrealised ${h.unrealised >= 0 ? "+" : ""}${fmtMoney(h.unrealised)}`,
      )
    : ["No open positions."];
  const body = [
    `Your paper account (virtual $100,000 start, paper-only): cash ${fmtMoney(p.cash)}, portfolio value ${fmtMoney(p.portfolioValue)} (${fmtMoney(p.invested)} invested, unrealised ${p.unrealised >= 0 ? "+" : ""}${fmtMoney(p.unrealised)}, realised ${p.realised >= 0 ? "+" : ""}${fmtMoney(p.realised)}). ${p.tradeCount} paper trade${p.tradeCount === 1 ? "" : "s"} in the journal.`,
    ...lines,
    p.gtt.length
      ? `GTT orders: ${p.gtt.filter((g) => g.status === "armed").length} armed, ${p.gtt.length} total.`
      : `No GTT orders.`,
    `Watchlist: ${p.watchlist.join(", ") || "empty"}. Mode: ${p.mode}.`,
  ].join("\n");
  return withDisclaimer(body);
}

function gttAnswer(ctx: GenieContext): string {
  const p = ctx.paper;
  const armed = p.gtt.filter((g) => g.status === "armed");
  const lines = p.gtt.length
    ? p.gtt.map(
        (g) =>
          `${g.sym}: ${g.status} — buy ${g.qty} at trigger ${fmtMoney(g.trigger)}, paired target ${fmtMoney(g.target)} / stop ${fmtMoney(g.stop)}${g.note ? ` (${g.note})` : ""}`,
      )
    : ["You have no GTT orders yet."];
  const body = [
    `A GTT (good-til-triggered) order waits for a price. In the Paper account, tap "New GTT order", pick a stock, a quantity and a trigger price — the app arms it with a paired target (trigger × 1.3) and stop (trigger × 0.88). When the latest bundled close reaches your trigger, the paper buy happens; the target or stop then sells it. It stays armed until it fires or you cancel it.`,
    ...lines,
    armed.length
      ? `${armed.length} order${armed.length === 1 ? " is" : "s are"} armed right now. GTT triggers are checked against the latest bundled closes — ask me again after a refresh to see if anything fired.`
      : `Nothing is armed right now.`,
    `This is paper-only; a GTT never places a real order.`,
  ].join("\n");
  return withDisclaimer(body);
}

/* ---------------- Knowledge base ---------------- */

type AnswerFn = (ctx: GenieContext) => string;
interface Intent {
  id: string;
  keywords: string[];
  answer: AnswerFn | string;
}
function fixed(text: string): AnswerFn {
  return () => text;
}

const INTENTS: Intent[] = [
  {
    id: "greeting",
    keywords: ["hello", "hi", "hey", "good morning", "good afternoon", "good evening"],
    answer: fixed(GREETING),
  },
  {
    id: "today",
    keywords: ["today", "look at", "what should i", "what to look", "what to do today", "market today", "overview", "summary"],
    answer: todayAnswer,
  },
  {
    id: "leaderboard",
    keywords: ["leaderboard", "ranking", "ranked", "rank", "best strategy", "which strategy is best", "top strategy", "worst strategy"],
    answer: leaderboardAnswer,
  },
  {
    id: "backtest",
    keywords: ["backtest", "back test", "backtesting", "history test", "hypothetical"],
    answer: (ctx) => {
      const ranked = [...ctx.strategies].sort((a, b) => b.backtest.total - a.backtest.total);
      const lines = ranked.map((s) => strategyLine(s));
      return withDisclaimer(
        [
          `A backtest replays a fixed rule on old prices — here, 2 years of bundled sample closes (Oct 2024 – Oct 2026), monthly rebalance, no transaction costs, no taxes, no dividends. The app shows total return, max drawdown, year-1 vs year-2 returns and stop exits for each strategy:`,
          ...lines,
          `Backtests are hypothetical and easy to make look good on the past. In the History Lab, the walk-forward check tunes on year 1 and tests untouched on year 2, and the Time Machine uses only closes up to the chosen month — those two have no look-ahead. The self-tuning loop is different: it picks the setting with the best year-2 return, so year 2 is used for selection there and is not an untouched test; its only guard is rolling back if the winner gives up year-1 performance. Forward paper trading is the real test. Past results never promise future results.`,
        ].join("\n"),
      );
    },
  },
  {
    id: "stop",
    keywords: ["stop-loss", "stop loss", "stop caps", "drawdown", "why is growth momentum down", "growth momentum down", "stress"],
    answer: (ctx) => {
      const g = ctx.strategies.find((s) => s.id === "growth-momentum")!;
      const t = ctx.strategies.find((s) => s.id === "tactical-rotation")!;
      return withDisclaimer(
        [
          `A stop-loss sells one position once it has fallen 12% below what you paid (10% for Tactical Rotation). It limits the loss on that one trade — though if a month gaps down hard, the exit can land past 12%, because the stop executes at the month-end close, not at exactly −12%.`,
          `It does NOT cap what your whole portfolio can lose. Growth Momentum is the proof: its 12% stop fired ${g.backtest.stopExits} times, yet the strategy still lost ${signedPct1(g.backtest.total)} over two years with a ${pct1(g.backtest.maxDD)} max drawdown — it re-entered the next month and lost again. Tactical Rotation is the same story: ${t.backtest.stopExits} stop exits, ${signedPct1(t.backtest.total)} total, ${pct1(t.backtest.maxDD)} drawdown.`,
          `The History Lab's Stress view shows this happening month by month. A per-trade stop is not a portfolio loss limit.`,
        ].join("\n"),
      );
    },
  },
  {
    id: "signals",
    keywords: ["signal", "signals", "today's signals", "sample signals", "picks", "what are the signals"],
    answer: (ctx) => {
      const lines = ctx.strategies.flatMap((s) =>
        s.signals.map(
          (sig) =>
            `${sig.sym} (${s.name}) — ${fmtPrice(sig.price)}, 6-mo momentum ${signedPct1(sig.mom6)}, entry ${fmtPrice(sig.entry)}, stop ${fmtPrice(sig.stop)}, target ${fmtPrice(sig.target)} (R:R ${sig.rr.toFixed(1)}), agreement ${sig.agreement}/${sig.agreementTotal}${sig.isNew ? ", new this month" : ""}`,
        ),
      );
      return withDisclaimer(
        [
          `The sample signals are the picks each strategy's rule makes on the Oct 2026 bundled sample closes (snapshot as of ${ctx.dataAsOf} — stale, not live, no daily refresh). Each signal shows entry, stop and target — the target is always 2.5× the stop distance (risk:reward 2.5), and the stop is the strategy's per-position stop (12%, or 10% for Tactical Rotation), checked at the month-end close — so a trade's loss can exceed the stop percentage when a month gaps down.`,
          ...lines,
          `Model agreement is how many of that strategy's own models back the pick (out of 3, 4 or 5 — never a fixed 5). A signal is a screening result, not a buy order.`,
        ].join("\n"),
      );
    },
  },
  {
    id: "paper",
    keywords: ["paper trading", "paper trade", "paper account", "my account", "my portfolio", "my holdings", "my positions", "virtual", "practice", "how does paper", "cash"],
    answer: paperAnswer,
  },
  {
    id: "gtt",
    keywords: ["gtt", "good till triggered", "good-til-triggered", "trigger order", "trigger"],
    answer: gttAnswer,
  },
  {
    id: "basket",
    keywords: ["basket", "basket buy"],
    answer: fixed(
      withDisclaimer(
        `A basket buy buys several signals at once with paper money. On Signals (sample), tick the Basket checkbox on the signals you want, then "Review basket" — the preview shows the total cost up front before you commit. Buying spends your paper cash split by each signal's target weight, in whole shares only. It is a quick way to practise holding several signals at once instead of buying one by one.`,
      ),
    ),
  },
  {
    id: "lab",
    keywords: ["history lab", "lab", "walk-forward", "walk forward", "self-tuning", "self tuning", "self-tune", "tune", "overfit", "overfitting", "rollback"],
    answer: (ctx) => {
      const wfLines = ctx.strategies.map((s) => {
        const wf = s.walkForward;
        return `${s.name}: best year-1 settings lookback ${wf.tuned.lookback} mo, stop ${Math.round(wf.tuned.stopPct * 100)}%, top ${wf.tuned.topN} (year 1 ${signedPct1(wf.tuned.year1)}) → untouched year 2 ${signedPct1(wf.year2)}${wf.decayFlag ? " — decay flagged" : " — held up"}.`;
      });
      const tuneLines = ctx.strategies.map((s) => {
        const st = s.selfTune;
        return `${s.name}: ${st.rolledBack ? "rolled back to the original rule" : "kept the tuned setting"} — ${st.note}`;
      });
      return withDisclaimer(
        [
          `The History Lab is where every strategy is stress-tested on the 2-year bundled sample data:`,
          `Walk-forward — tune on year 1, test untouched on year 2:`,
          ...wfLines,
          `Self-tuning loop — tries nearby settings and picks the best year-2 return, so year 2 is selection data there, not an untouched test; it rolls back to the original rule only when that winner gives up year-1 performance:`,
          ...tuneLines,
          `Time Machine — pick any month and see what the rule would have picked using only closes up to that month (no look-ahead), then what those picks actually did 1, 3 and 6 months later. The Stress view shows how stop-outs and re-entries produced the big drawdowns. All of it is hypothetical — forward paper trading is the real test.`,
        ].join("\n"),
      );
    },
  },
  {
    id: "timemachine",
    keywords: ["time machine"],
    answer: (ctx) => {
      const s = ctx.strategies.find((x) => x.id === "balanced-ensemble")!;
      const tm = timeMachine(s.rule, 12);
      const picks = tm.picks.map((p) => `${p.sym} (${signedPct1(p.mom)} 6-mo momentum then, ${fmtPrice(p.price)})`).join(", ");
      const outcomes = tm.outcomes
        .filter((o) => !Number.isNaN(o.ret))
        .map((o) => `${o.label}: ${signedPct1(o.ret)}`)
        .join("; ");
      return withDisclaimer(
        [
          `The Time Machine answers "what would the rule have said back then?" Pick any month in the History Lab — the signal uses only closes up to that month, no look-ahead — then the app shows what those picks actually did 1, 3 and 6 months later.`,
          `Worked example, ${s.name} as of ${tm.atLabel}: it would have picked ${picks}. Those picks then returned ${outcomes} as an equal-weight basket. One window proves nothing either way — try several months.`,
        ].join("\n"),
      );
    },
  },
  {
    id: "builder",
    keywords: ["rule builder", "build a rule", "build my own", "custom rule", "no-code", "no code"],
    answer: fixed(
      withDisclaimer(
        `The Rule builder lets you build your own strategy with no code, in four plain choices: 1) which stocks it can pick from (any of the 12), 2) how many to hold at once (top 1–5 by momentum, equal weight), 3) momentum lookback (3, 6 or 12 months), 4) stop-loss per position (5–20%, checked at the month-end close, so a loss can exceed that percentage). The engine runs your rule over the same 2-year bundled sample data and shows the backtest — total return, drawdown, stop exits — plus a walk-forward check: lookback, stop and top-N are tuned on year 1 only and tested untouched on year 2, with your chosen universe held fixed. The defaults and Reset are exactly Growth Momentum's rule, so they show the same figures as the Leaderboard and History Lab.`,
      ),
    ),
  },
  {
    id: "momentum",
    keywords: ["momentum", "what is momentum", "how does momentum work"],
    answer: fixed(
      withDisclaimer(
        `Momentum means holding what has already been going up. Each strategy ranks stocks by how much they rose over the last 3 or 6 months and holds the strongest ones, equal weight, rebalanced monthly. It works until it doesn't — when the market turns, yesterday's winners can fall fast. That is why every strategy here also has a stop-loss. The Learn section explains it in plain language.`,
      ),
    ),
  },
  {
    id: "rr",
    keywords: ["risk:reward", "risk reward", "r:r", "2.5", "risk-reward"],
    answer: fixed(
      withDisclaimer(
        `Every signal shows an entry, a stop and a target. If the stop is 12% below the entry and the target is 30% above it, the reward is 2.5 times the risk. That does not mean the target will be hit — it means the trade only makes sense if you believe the upside is at least 2.5 times the downside you accept.`,
      ),
    ),
  },
  {
    id: "ant",
    keywords: ["ant", "anthropic", "ipo", "unlock"],
    answer: fixed(
      withDisclaimer(
        [
          `ANT (Anthropic) listed Nov 19, 2026 — day-one close $97.17. There are only a few trading days of history in this dataset, so there is not enough history for a 2-year backtest: ANT is shown separately and never stretched into the 2-year figures, and no strategy holds it yet.`,
          `Lock-up unlocks on file: ${ANT_INFO.unlocks.map((u) => `${u.date} — ${u.shares}`).join("; ")}. ${ANT_INFO.unlocks[3].shares.includes("differs") ? "The 4th tranche date differs by source (Feb 2 vs Feb 26) — re-check the prospectus before relying on it." : ""}`,
        ].join("\n"),
      ),
    ),
  },
  {
    id: "watchlist",
    keywords: ["watchlist", "watch list", "follow", "track a stock"],
    answer: (ctx) => {
      const w = ctx.paper.watchlist;
      return `Your watchlist now: ${w.length ? w.join(", ") : "empty"}. On Signals (sample), tap the star next to any signal to add or remove it — in Personal mode, stocks you hold or watch get flagged on the signal rows. The watchlist lives on this device only.`;
    },
  },
  {
    id: "mode",
    keywords: ["personal mode", "shared mode", "personal", "shared", "mode"],
    answer: (ctx) =>
      `The mode toggle (top bar) switches between Personal and Shared. Personal mode — the default, currently ${ctx.paper.mode === "personal" ? "on" : "off"} — tailors the view to your own holdings and watchlist: signals flag stocks you hold or watch. Shared mode drops that tailoring. Either way the app is paper-only with no broker and no live orders.`,
  },
  {
    id: "learn",
    keywords: ["learn", "lesson", "lessons", "broker", "brokers", "tfsa", "rrsp", "account type", "where to trade"],
    answer: fixed(
      [
        `The Learn section explains the ideas in plain language: ${LESSONS.map((l) => l.title).join("; ")}.`,
        `It also lists general broker examples for education only (Fidelity, Schwab, Interactive Brokers, E*TRADE, Robinhood, Webull, Alpaca) — that is not a recommendation of any of them. Several are US-focused, so Canadian residents must verify availability, provincial registration, account types and current fees with the broker before opening anything; fees and features change and are not verified live here.`,
        `Account types in general terms (general information, not tax advice): a TFSA shelters Canadian tax on growth within your contribution room, though US withholding tax can still apply to US dividends; an RRSP defers Canadian tax, with treaty treatment of US dividends depending on how holdings are held; in a non-registered account only part of a capital gain is included in income and the inclusion rules can change, so verify current CRA guidance. For your own situation, ask a qualified tax professional.`,
        `Strategy Lab itself never connects to a broker — it is a facilitator tool for learning and paper practice.`,
      ].join("\n"),
    ),
  },
  {
    id: "limits",
    keywords: ["not do", "limit", "limitation", "disclaimer", "advice", "real order", "live order", "broker", "does it buy", "is this advice", "recommendation"],
    answer: fixed(
      withDisclaimer(
        `What Strategy Lab does NOT do: it is not a broker, it never places a live order, and it never gives investment advice. Everything is signals and paper trading only, with virtual money on bundled sample data (Oct 2024 – Oct 2026, as of ${DATA_AS_OF}). Backtests are hypothetical replays — past performance does not guarantee future results. Model names (GPT-6.2 Astra, Claude Fable 5.2, Gemini, Groq GPT-OSS, DeepSeek, Mistral, Grok, Perplexity Sonar, Cohere) refer to the published model panels behind each strategy — no live model calls are made for the strategies — Genie voice is the only live AI call in this app, grounded in the app's own sample data.`,
      ),
    ),
  },
  {
    id: "help",
    keywords: ["help", "how do i use", "how to use", "what can you", "guide"],
    answer: fixed(
      `I can help with how to use Strategy Lab — the six strategies and their backtests, the sample signals (as of Nov 25, 2026 — stale), paper trading, GTT orders, baskets, the History Lab (backtests, Time Machine, walk-forward, self-tuning), the rule builder, and what each figure means. Try one of the suggestions below, or ask about a stock by its name or symbol (for example, NVDA).`,
    ),
  },
];

const FALLBACK =
  "I can help with how to use Strategy Lab — the six strategies and their backtests, the sample signals (as of Nov 25, 2026 — stale), paper trading, GTT orders, baskets, the History Lab, the rule builder, and what each figure means. Try one of the suggestions below, or ask about a stock by its name or symbol (for example, NVDA).";

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Does a keyword match the question? Plain words and phrases must
 * match whole words — "hi" must not fire inside "which", "ant" must
 * not fire inside "important", "mode" must not fire inside "model".
 * Keywords with punctuation (e.g. "r:r") fall back to substring
 * matching, where word boundaries do not apply. */
function keywordHit(lower: string, kw: string): boolean {
  if (/^[a-z0-9 ]+$/.test(kw)) {
    return new RegExp(`\\b${escapeRegExp(kw)}\\b`, "i").test(lower);
  }
  return lower.includes(kw.toLowerCase());
}

/**
 * Answer a user question. Stock-specific questions are answered first
 * (a named stock beats a topic keyword); then strategy comparisons;
 * then single-strategy detail; then the best keyword-matching intent;
 * then the fallback.
 */
export function answerQuestion(text: string, ctx: GenieContext): { text: string } {
  const lower = text.toLowerCase();
  const ticker = findTicker(text, ctx);
  if (ticker && /(down|fall|fell|drop|dropped|crash|why|losing|declin)/.test(lower)) {
    return { text: whyDownAnswer(ticker) };
  }
  if (ticker) {
    return { text: withDisclaimer(tickerLine(ticker)) };
  }
  const strategies = findStrategies(text, ctx);
  if (strategies.length >= 2 && /(compar|versus|vs\b|better|which)/.test(lower)) {
    return { text: compareAnswer(strategies[0], strategies[1]) };
  }
  if (strategies.length === 1) {
    if (/(backtest|return|drawdown|performance|how did|how has|tell me|what is|explain|detail|signal)/.test(lower)) {
      return { text: strategyAnswer(strategies[0]) };
    }
    if (/(time machine|walk|tune|self)/.test(lower)) {
      // Fall through to the Lab intent, which covers all six.
    } else {
      return { text: strategyAnswer(strategies[0]) };
    }
  }
    let best: Intent | null = null;
  let bestHits = 0;
  for (const intent of INTENTS) {
    let hits = 0;
    for (const kw of intent.keywords) {
      if (kw && keywordHit(lower, kw)) hits++;
    }
    if (hits > bestHits) {
      bestHits = hits;
      best = intent;
    }
  }
  if (best && bestHits > 0) {
    const fn = best.answer;
    return { text: typeof fn === "function" ? fn(ctx) : fn };
  }
  return { text: FALLBACK };
}

/* ---------------- Gemini Live grounding (Talk mode, live voice) ---------------- */

/**
 * Compact live snapshot for the Gemini Live session: the six strategies
 * with their verified backtest totals and drawdowns (including the honest
 * Growth Momentum caveat), top sample signals (stale Nov 25, 2026), the paper balance and
 * GTT state, the biggest monthly movers, and the ANT note. Seeded into
 * the session system instruction at connect and re-pushed when the
 * paper state changes mid-conversation. Never invents numbers: when
 * data is missing it says so.
 */
export function buildLiveSnapshot(ctx: GenieContext): string {
  const lines: string[] = [];
  lines.push(`Data as of: ${ctx.dataAsOf} (bundled sample closes, Oct 2024 – Oct 2026; monthly data only, no news feed).`);
  const ranked = [...ctx.strategies].sort((a, b) => b.backtest.total - a.backtest.total);
  lines.push(
    "Strategies (2-year hypothetical backtest, total return / max drawdown / stop exits): " +
      ranked.map((s) => `${s.name} ${signedPct1(s.backtest.total)} / ${pct1(s.backtest.maxDD)} / ${s.backtest.stopExits} stops`).join("; ") +
      ".",
  );
  const g = ctx.strategies.find((s) => s.id === "growth-momentum")!;
  lines.push(
    `Honest caveat: Growth Momentum's 12% stop caps each trade, NOT the portfolio — it lost ${signedPct1(g.backtest.total)} with a ${pct1(g.backtest.maxDD)} drawdown despite ${g.backtest.stopExits} stop exits, through re-entries.`,
  );
  const top = ctx.strategies
    .flatMap((s) => s.signals.map((sig) => ({ s, sig })))
    .sort((a, b) => b.sig.mom6 - a.sig.mom6)
    .slice(0, 5);
  lines.push(
    "Top sample signals (as of Nov 25, 2026 — stale): " +
      top.map(({ s, sig }) => `${sig.sym} (${s.name}, entry ${fmtPrice(sig.entry)}, stop ${fmtPrice(sig.stop)}, target ${fmtPrice(sig.target)}, R:R ${sig.rr.toFixed(1)})`).join("; ") +
      ".",
  );
  const movers = [...ctx.tickers].sort((a, b) => b.chg1 - a.chg1);
  lines.push(
    `Biggest monthly movers: up ${movers[0].sym} ${signedPct1(movers[0].chg1)}; down ${movers[movers.length - 1].sym} ${signedPct1(movers[movers.length - 1].chg1)}.`,
  );
  const p = ctx.paper;
  lines.push(
    `Paper account: cash ${fmtMoney(p.cash)}, portfolio value ${fmtMoney(p.portfolioValue)}, ${p.holdings.length} holding${p.holdings.length === 1 ? "" : "s"}, ${p.gtt.filter((x) => x.status === "armed").length} GTT orders armed, watchlist ${p.watchlist.join(", ") || "empty"}.`,
  );
  lines.push(`ANT (Anthropic, IPO Nov 19, 2026, day-one close $97.17) has too little history for a 2-year backtest and is excluded from all 2-year figures.`);
  return lines.join("\n");
}

/**
 * System instruction for the Live session. The snapshot is the model's
 * only source of numbers — it must never invent a price, return or
 * target, and must say when data is missing. Signals are screening
 * results, never recommendations; the model says so once per session.
 */
export function buildLiveSystemInstruction(snapshot: string): string {
  return [
    `You are Genie, the voice helper inside the Strategy Lab app (US stocks, paper trading only). Reply in English. Keep spoken replies short — one or two sentences where possible, plain numbers, no markdown, no lists unless asked.`,
    `Use ONLY the numbers in the live snapshot below, and numbers returned by the getMarketSnapshot tool. Never invent a price, return, drawdown, entry, stop, target or percentage. If a number is missing or the data has not loaded, say so plainly instead of guessing. The app has monthly bundled sample data only and no news feed, so you cannot explain why a stock moved today — say that plainly if asked.`,
    `These are screening signals, never investment advice and never a recommendation to buy or sell. Say that once in your first reply of the session, briefly. The app never places a live order — everything is paper trading with virtual money, and all backtests are hypothetical.`,
    `If the user asks how to use a feature (strategies, leaderboard, signals, paper trading, GTT orders, baskets, History Lab, Time Machine, walk-forward, self-tuning, rule builder), explain the steps briefly.`,
    `Live snapshot (data as stated inside it):\n${snapshot}`,
  ].join("\n\n");
}

/**
 * Execute the getMarketSnapshot tool call client-side, against the
 * already-loaded app context — zero extra API cost. Returns a plain
 * JSON object the model can read.
 */
export function executeMarketSnapshot(
  ctx: GenieContext,
  args: Record<string, unknown>,
): Record<string, unknown> {
  const include = Array.isArray(args.include)
    ? (args.include as unknown[]).map(String)
    : null;
  const want = (section: string) => !include || include.includes(section);
  const out: Record<string, unknown> = {
    asOf: ctx.dataAsOf,
    hasData: ctx.tickers.length > 0,
  };
  const strategyId = typeof args.strategyId === "string" ? args.strategyId : null;
  const strat = strategyId ? ctx.strategies.find((s) => s.id === strategyId) : null;
  if (Array.isArray(args.symbols) && args.symbols.length) {
    const wanted = (args.symbols as unknown[]).map(String);
    out.stocks = wanted.map((sym) => {
      const t = findTicker(sym, ctx);
      if (!t) return { symbol: sym, found: false };
      return {
        symbol: t.sym,
        name: t.name,
        sector: t.sector,
        price: t.price,
        change1mo: t.chg1,
        change6mo: t.chg6,
        change2y: t.chg2y,
        perStockBacktest: {
          total: t.perStock.total,
          buyHold: t.perStock.buyHold,
          maxDD: t.perStock.maxDD,
          stopExits: t.perStock.stopExits,
        },
      };
    });
  }
  if (want("strategies")) {
    out.strategies = (strat ? [strat] : ctx.strategies).map((s) => ({
      id: s.id,
      name: s.name,
      tier: s.tier,
      backtest: {
        total: s.backtest.total,
        maxDD: s.backtest.maxDD,
        vol: s.backtest.vol,
        estCostPct: s.backtest.estCostPct,
        trades: s.backtest.trades,
        year1: s.backtest.year1Total,
        year2: s.backtest.year2Total,
        stopExits: s.backtest.stopExits,
      },
      mandate: s.mandate,
      models: s.models,
    }));
  }
  if (want("signals")) {
    out.topSignals = (strat ? strat.signals : ctx.strategies.flatMap((s) => s.signals))
      .slice(0, 5)
      .map((s) => ({
        symbol: s.sym,
        strategyId: s.strategyId,
        price: s.price,
        mom6: s.mom6,
        entry: s.entry,
        stop: s.stop,
        target: s.target,
        rr: s.rr,
        agreement: `${s.agreement}/${s.agreementTotal}`,
        isNew: s.isNew,
      }));
  }
  if (want("lab") && strat) {
    out.lab = {
      walkForward: {
        tuned: strat.walkForward.tuned,
        year2: strat.walkForward.year2,
        decayFlag: strat.walkForward.decayFlag,
      },
      selfTune: {
        chosen: strat.selfTune.chosen.params,
        rolledBack: strat.selfTune.rolledBack,
        note: strat.selfTune.note,
      },
    };
  }
  if (want("paper")) {
    out.paper = {
      cash: ctx.paper.cash,
      portfolioValue: ctx.paper.portfolioValue,
      holdings: ctx.paper.holdings,
      gttArmed: ctx.paper.gtt.filter((x) => x.status === "armed").length,
      gtt: ctx.paper.gtt.map((x) => ({ sym: x.sym, status: x.status, trigger: x.trigger, target: x.target, stop: x.stop })),
      watchlist: ctx.paper.watchlist,
    };
  }
  return out;
}

export type { Strategy };
