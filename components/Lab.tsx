// History Lab — 2-year backtests, peak/valley scorecards, walk-forward,
// Time Machine (no look-ahead), Stress view, self-tuning loop.
// Charts are live SVG over the same engine numbers; no figure is changed.
"use client";

import React, { useMemo, useState } from "react";
import { MONTH_LABELS, STRATEGIES, TICKERS, fmtPct, fmtPrice } from "../lib/data";
import { backtest, COST_NOTE, perStock, selfTune, timeMachine, walkForward } from "../lib/engine";
import { Disclaimer, ModeNote, PremiumBadge, SectionTitle, Stat } from "./ui";
import { DualBars, EquityChart, ProgressBar, ReturnBars } from "./charts";

// Short month for the per-stock Peak → valley column ("Feb 25 → Feb 26"):
// the full "February 2025 → February 2026" form forces the table wider
// than a 390px viewport and the column off-screen.
function shortMonth(label: string): string {
  return label.replace(/20(\d\d)$/, "$1");
}

export default function Lab({ focusId }: { focusId?: string }) {
  const [strategyId, setStrategyId] = useState(focusId ?? "growth-momentum");
  const [tmMonth, setTmMonth] = useState(12); // Oct 2025 — a date with 6+ months of follow-up
  const [runId, setRunId] = useState(0);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const strategy = STRATEGIES.find((s) => s.id === strategyId) ?? STRATEGIES[1];

  const bt = useMemo(() => backtest(strategy.rule), [strategy, runId]);
  const perStockRows = useMemo(() => TICKERS.map((t) => perStock(t.sym, strategy.rule.stopPct)), [strategy, runId]);
  const wf = useMemo(() => walkForward(strategy.rule), [strategy, runId]);
  const tune = useMemo(() => selfTune(strategy.rule), [strategy, runId]);
  const tm = useMemo(() => timeMachine(strategy.rule, tmMonth), [strategy, tmMonth, runId]);

  const isGrowth = strategy.id === "growth-momentum";

  const rerun = () => {
    if (running) return;
    setRunning(true);
    setProgress(0);
    const t0 = Date.now();
    const iv = window.setInterval(() => {
      const p = Math.min(100, ((Date.now() - t0) / 800) * 100);
      setProgress(p);
      if (p >= 100) {
        window.clearInterval(iv);
        setRunning(false);
        setRunId((id) => id + 1);
      }
    }, 80);
  };

  const runStage =
    progress < 35 ? "Loading bundled closes…" : progress < 70 ? "Replaying 24 months…" : progress < 100 ? "Scoring peaks & valleys…" : "Done";

  return (
    <div>
      <SectionTitle
        title="History Lab — 2-year testing"
        sub="Every figure here is a hypothetical backtest on bundled sample closes (Oct 2024 start + 24 monthly closes to Oct 2026; snapshot as of Nov 25, 2026 — stale, not live). Nothing here is a promise."
      />
      <Disclaimer />
      <ModeNote />

      <div className="row g-2 align-items-end mb-3">
        <div className="col-auto">
          <label className="form-label small mb-1">Strategy</label>
          <select className="form-select form-select-sm" value={strategyId} onChange={(e) => setStrategyId(e.target.value)}>
            {STRATEGIES.map((s) => (
              <option key={s.id} value={s.id}>{s.name}{s.tier === "premium" ? " (Premium)" : ""}</option>
            ))}
          </select>
        </div>
        <div className="col-auto small text-muted">
          {strategy.mandate}
          {strategy.tier === "premium" && <PremiumBadge />}
        </div>
        <div className="col-auto ms-auto no-print">
          <button className="btn btn-sm btn-outline-primary" onClick={rerun} disabled={running}>
            {running ? "Re-running…" : "Re-run analysis"}
          </button>
        </div>
      </div>

      {running && (
        <div className="card mb-3">
          <div className="card-body py-2">
            <ProgressBar value={progress} label={runStage} striped />
          </div>
        </div>
      )}

      <div className="row row-cols-2 row-cols-md-3 g-2 mb-3">
        <Stat label="2-yr total return *" value={fmtPct(bt.total)} sub={`Year 1 ${fmtPct(bt.year1Total)} · Year 2 ${fmtPct(bt.year2Total)}`} tone={bt.total >= 0 ? "good" : "bad"} />
        <Stat label="Max drawdown *" value={fmtPct(bt.maxDD)} sub={`Peak ${MONTH_LABELS[bt.peakMonth]} → valley ${MONTH_LABELS[bt.valleyMonth]}`} tone="bad" />
        <Stat label="Volatility (ann.) *" value={fmtPct(bt.vol, 1)} sub="From the 24 monthly returns" />
        <Stat label="Est. costs *" value={fmtPct(bt.estCostPct, 2)} sub={`$${bt.estCost.toFixed(2)} on $100 start · ${bt.trades} trades`} />
        <Stat label="Stop exits *" value={String(bt.stopExits)} sub={`${Math.round(strategy.rule.stopPct * 100)}% stop per position`} />
        <Stat label="Equity end *" value={`$${bt.curve[24].toFixed(0)}`} sub="On $100 paper start" />
      </div>
      <p className="small text-muted mb-3">{COST_NOTE} Returns above exclude transaction costs; the estimate is shown separately.</p>

      <div className="card mb-3">
        <div className="card-header"><strong>Equity curve — $100 paper start, peak &amp; valley marked</strong></div>
        <div className="card-body">
          <EquityChart
            values={bt.curve}
            labels={MONTH_LABELS}
            peakIdx={bt.peakMonth}
            valleyIdx={bt.valleyMonth}
            height={210}
            ariaLabel={`Equity curve for ${strategy.name}`}
          />
          <p className="small text-muted mb-0">
            The green dot is the peak (${bt.curve[bt.peakMonth].toFixed(2)} in {MONTH_LABELS[bt.peakMonth]});
            the red dot is the valley (${bt.curve[bt.valleyMonth].toFixed(2)} in {MONTH_LABELS[bt.valleyMonth]}).
            The distance between them is the {fmtPct(bt.maxDD)} max drawdown.
          </p>
        </div>
      </div>

      <div className="card mb-3 border-danger">
        <div className="card-header bg-danger text-white"><strong>Stress view — the stop caps one trade, not the portfolio</strong></div>
        <div className="card-body">
          {/* Whipsaw diagram: each stop-out (red dot) is followed by a re-entry that loses again. */}
          <svg viewBox="0 0 480 90" className="w-100" style={{ height: 90, display: "block" }} role="img" aria-label="Equity line falling in steps: each red dot is a stop-out, followed by a re-entry that loses again">
            <polyline points="10,18 90,30 150,52 210,44 270,66 330,58 390,78 470,84" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="150" cy="52" r="5" fill="#dc2626" stroke="#fff" strokeWidth="1.5" />
            <circle cx="270" cy="66" r="5" fill="#dc2626" stroke="#fff" strokeWidth="1.5" />
            <circle cx="390" cy="78" r="5" fill="#dc2626" stroke="#fff" strokeWidth="1.5" />
            <text x="150" y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill="#dc2626">Stop-out</text>
            <text x="210" y="34" textAnchor="middle" fontSize="11" fill="#64748b">Re-enter</text>
            <text x="270" y="54" textAnchor="middle" fontSize="11" fontWeight="700" fill="#dc2626">Stop-out</text>
            <text x="330" y="48" textAnchor="middle" fontSize="11" fill="#64748b">Re-enter</text>
            <text x="390" y="66" textAnchor="middle" fontSize="11" fontWeight="700" fill="#dc2626">Stop-out</text>
          </svg>
          <p className="mt-2 mb-2">
            {bt.total < 0 ? (
              <>
                {strategy.name} lost <strong>{fmtPct(bt.total)}</strong> over two years with a{" "}
                <strong>{fmtPct(bt.maxDD)}</strong> drawdown — even though its {Math.round(strategy.rule.stopPct * 100)}%
                stop fired <strong>{bt.stopExits} times</strong>. Each stopped trade was exited by the stop; the portfolio was not protected.
              </>
            ) : bt.total > 0 ? (
              <>
                {strategy.name} ended <strong>+{fmtPct(bt.total)}</strong> over two years, but still fell{" "}
                <strong>{fmtPct(bt.maxDD)}</strong> peak-to-valley along the way, and its {Math.round(strategy.rule.stopPct * 100)}%
                stop fired <strong>{bt.stopExits} times</strong>. A positive total does not mean the stop protected the portfolio — it only exits one trade at a time.
              </>
            ) : (
              <>
                {strategy.name} ended flat (<strong>{fmtPct(bt.total)}</strong>) over two years with a{" "}
                <strong>{fmtPct(bt.maxDD)}</strong> drawdown, and its {Math.round(strategy.rule.stopPct * 100)}%
                stop fired <strong>{bt.stopExits} times</strong>. The stop only exits one trade at a time; it does not protect the portfolio.
              </>
            )}
          </p>
          <details>
            <summary style={{ cursor: "pointer" }} className="small fw-bold">Why this happens</summary>
          {isGrowth ? (
            <>
              <p className="small mt-2">
                After a stop-out, the monthly rule re-entered the same kind of names the next month and
                lost again. Each trade was exited by the stop; the portfolio was not protected.
                That repeated re-entry — called whipsaw — is the whole cost. Note too that a
                stop executes at the month-end close, so when a month gaps down the loss on that
                trade can run past 12% (see the −19.7% NVDA exit below).
              </p>
              <p className="small mb-2">
                In the Nov 27, 2026 verification run of the original build, this same strategy
                showed −23.19% total return and a −26.87% max drawdown with 4 stop exits. This
                rebuild&apos;s bundled-data run now shows ({fmtPct(bt.total)} /{" "}
                {fmtPct(bt.maxDD)} / {bt.stopExits} exits) after a Dec 28, 2026 fix stopped a
                stopped-out name being refilled in the same month (which had counted that
                month&apos;s return twice) — the lesson is identical: a per-trade
                stop is not a portfolio loss limit.
              </p>
            </>
          ) : (
            <p className="small mt-2">
              This strategy&apos;s 2-year return is <strong>{fmtPct(bt.total)}</strong> with a{" "}
              <strong>{fmtPct(bt.maxDD)}</strong> max drawdown and <strong>{bt.stopExits}</strong>{" "}
              stop exits. The same warning applies as for Growth Momentum: the{" "}
              {Math.round(strategy.rule.stopPct * 100)}% stop exits each single trade at the first
              close through the stop level. If the rule re-enters after a stop-out and loses
              again, the portfolio drawdown can run well past {Math.round(strategy.rule.stopPct * 100)}%.
            </p>
          )}
            <p className="small text-muted mb-0">
              Plain language: the stop is a seatbelt for one trade. It does not stop the car from
              hitting the wall again next month. A portfolio-level guardrail (max-drawdown rule,
              go-to-cash rule) is a separate feature — it is not in this strategy. And because
              the stop executes at the month-end close, a bad month can gap through the stop and
              lose more than 12% on that trade.
            </p>
          </details>
          <h4 className="h6 mt-3">Stop events (each exit followed the stop rule)</h4>
          {bt.stops.length === 0 ? (
            <p className="small text-muted mb-0">No stop fired in this backtest.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm mb-0">
                <thead className="table-light">
                  <tr><th>When</th><th>Stock</th><th className="text-end">Entry</th><th className="text-end">Exit</th><th className="text-end">Loss on that trade</th></tr>
                </thead>
                <tbody>
                  {bt.stops.map((st, i) => (
                    <tr key={i}>
                      <td>{st.monthLabel}</td>
                      <td><strong>{st.sym}</strong></td>
                      <td className="text-end">{fmtPrice(st.entry)}</td>
                      <td className="text-end">{fmtPrice(st.exit)}</td>
                      <td className="text-end text-danger">{fmtPct(st.lossPct, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-header"><strong>Per-stock results — 2-year, {Math.round(strategy.rule.stopPct * 100)}% stop with re-entry</strong></div>
        <div className="table-responsive">
          <table className="table table-sm mb-0 align-middle">
            <thead className="table-light">
              <tr><th>Stock</th><th className="text-end">Buy &amp; hold *</th><th className="text-end">With stop rule *</th><th className="text-end">Max drawdown *</th><th className="text-end">Stop exits</th><th>Peak → valley</th></tr>
            </thead>
            <tbody>
              {perStockRows.map((r) => (
                <tr key={r.sym}>
                  <td><strong>{r.sym}</strong></td>
                  <td className={`text-end ${r.buyHold >= 0 ? "text-success" : "text-danger"}`}>{fmtPct(r.buyHold)}</td>
                  <td className={`text-end ${r.total >= 0 ? "text-success" : "text-danger"}`}>{fmtPct(r.total)}</td>
                  <td className="text-end text-danger">{fmtPct(r.maxDD)}</td>
                  <td className="text-end">{r.stopExits}</td>
                  <td className="small">{shortMonth(MONTH_LABELS[r.peakMonth])} → {shortMonth(MONTH_LABELS[r.valleyMonth])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-body border-top">
          <h4 className="h6">Peak / valley scorecards</h4>
          <p className="small mb-0">
            Peak <strong>${bt.curve[bt.peakMonth].toFixed(2)}</strong> in{" "}
            <strong>{MONTH_LABELS[bt.peakMonth]}</strong> → valley{" "}
            <strong>${bt.curve[bt.valleyMonth].toFixed(2)}</strong> in{" "}
            <strong>{MONTH_LABELS[bt.valleyMonth]}</strong> — a {fmtPct(bt.maxDD)} fall. Each high
            and low was scored on its own, so the rule was not tuned to one lucky window.
          </p>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-header"><strong>Walk-forward — tune year 1, test untouched year 2</strong></div>
            <div className="card-body">
              <p className="small">
                Best year-1 settings found: lookback {wf.tuned.lookback} mo, stop{" "}
                {Math.round(wf.tuned.stopPct * 100)}%, top {wf.tuned.topN} — year 1{" "}
                {fmtPct(wf.tuned.year1)}.
              </p>
              <ReturnBars
                items={[
                  { label: "Year 1 (tuned)", value: wf.tuned.year1 },
                  { label: "Year 2 (same settings)", value: wf.year2 },
                  { label: "Year 2 (baseline rule)", value: wf.baselineYear2 },
                ]}
                height={160}
                ariaLabel="Walk-forward year 1 versus year 2 returns"
              />
              <p className={`small mb-0 mt-2 ${wf.decayFlag ? "text-danger fw-bold" : "text-success"}`}>
                {wf.decayFlag ? "⚠ Decay flagged. " : "✓ No decay flagged. "}{wf.note}
              </p>
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-header"><strong>Self-tuning loop — picks on year 2, with rollback</strong></div>
            <div className="card-body">
              <p className="small">
                The loop tries parameter sets and picks the one with the best year-2 return —
                so year 2 is used for selection here and is <strong>not</strong> an untouched
                test (that is the walk-forward panel). The only guard is rollback: if the
                year-2 winner gives up year-1 performance versus the original rule, the
                original rule is kept. Treat the chosen year-2 figure as in-sample selection,
                not out-of-sample proof.
              </p>
              <DualBars
                rows={tune.steps.map((st) => ({
                  label: `Lookback ${st.params.lookback} mo · stop ${Math.round(st.params.stopPct * 100)}% · top ${st.params.topN}`,
                  a: st.year1,
                  b: st.year2,
                  aName: "Year 1",
                  bName: "Year 2",
                  highlight: st === tune.chosen,
                }))}
              />
              <p className={`small mb-0 mt-2 ${tune.rolledBack ? "text-danger fw-bold" : "text-success"}`}>{tune.note}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-header"><strong>Time Machine — predict using only data up to that date</strong></div>
        <div className="card-body">
          <p className="small">
            Pick any month. The signal uses <em>only</em> closes up to that month — no look-ahead.
          </p>
          <div className="row g-2 align-items-end mb-3">
            <div className="col-auto">
              <label className="form-label small mb-1">As-of month</label>
              <select className="form-select form-select-sm" value={tmMonth} onChange={(e) => setTmMonth(Number(e.target.value))}>
                {MONTH_LABELS.slice(6, 19).map((label, i) => (
                  <option key={i} value={i + 6}>{label}</option>
                ))}
              </select>
            </div>
            <div className="col-auto small text-muted">Months with at least 6 months of follow-up are offered.</div>
          </div>
          <h4 className="h6">Worked example — signal as of {tm.atLabel}</h4>
          <div className="table-responsive">
            <table className="table table-sm mb-2">
              <thead className="table-light">
                <tr><th>Picked (top {strategy.rule.topN})</th><th className="text-end">{strategy.rule.lookback}-mo momentum then</th><th className="text-end">Price then</th><th className="text-end">Price 6 mo later</th></tr>
              </thead>
              <tbody>
                {tm.picks.map((p) => {
                  const later = tm.actualPrices.find((a) => a.sym === p.sym);
                  return (
                    <tr key={p.sym}>
                      <td><strong>{p.sym}</strong></td>
                      <td className="text-end">{fmtPct(p.mom, 1)}</td>
                      <td className="text-end">{fmtPrice(p.price)}</td>
                      <td className="text-end">{later ? fmtPrice(later.priceLater) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <h4 className="h6">Predicted vs actual — equal-weight basket of the picks</h4>
          <ReturnBars
            items={tm.outcomes
              .filter((o) => !Number.isNaN(o.ret))
              .map((o) => ({ label: o.label, value: o.ret }))}
            height={160}
            ariaLabel="Actual returns of the Time Machine picks over 1, 3 and 6 months"
          />
          <div className="table-responsive mt-2">
            <table className="table table-sm mb-0">
              <thead className="table-light">
                <tr><th>Horizon</th><th className="text-end">Actual return</th><th>Reading</th></tr>
              </thead>
              <tbody>
                {tm.outcomes.map((o) => (
                  <tr key={o.horizon}>
                    <td>{o.label}</td>
                    <td className={`text-end ${Number.isNaN(o.ret) ? "" : o.ret >= 0 ? "text-success" : "text-danger"}`}>
                      {Number.isNaN(o.ret) ? "—" : fmtPct(o.ret)}
                    </td>
                    <td className="small">
                      {Number.isNaN(o.ret)
                        ? "No follow-up data inside the window."
                        : o.ret >= 0
                          ? "The picks rose over this horizon — the signal pointed the right way this time."
                          : "The picks fell over this horizon — the signal pointed the wrong way this time. One window proves nothing either way."}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small text-muted mt-2 mb-0">
            Per-model scoreboard: the models behind {strategy.name} share one rule — the
            scoreboard is the strategy&apos;s own record, not a contest between live model calls.
          </p>
        </div>
      </div>

      <p className="small text-muted">
        * Hypothetical performance on bundled sample closes. Max drawdown above is the worst
        peak-to-valley fall of this equity curve — the same computed figure as the Leaderboard
        and Rule builder for the same rule. Monthly rebalance, no transaction
        costs, no taxes, no dividends. Backtests are labelled hypothetical and are shown
        separately from any forward paper record. ANT is excluded from all 2-year figures.
      </p>
    </div>
  );
}
