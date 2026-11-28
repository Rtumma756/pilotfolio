// No-code rule builder — build a rule from plain choices, run it, see the result.
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { MONTH_LABELS, TICKERS, fmtPct } from "../lib/data";
import { backtest } from "../lib/engine";
import { Disclaimer, SectionTitle, Stat } from "./ui";
import { EquityChart, ProgressBar } from "./charts";

export default function Builder() {
  const [universe, setUniverse] = useState<string[]>(TICKERS.map((t) => t.sym));
  const [topN, setTopN] = useState(3);
  const [lookback, setLookback] = useState(6);
  const [stopPct, setStopPct] = useState(12);
  const [computing, setComputing] = useState(false);

  const result = useMemo(() => {
    if (universe.length === 0) return null;
    return backtest({ universe, topN: Math.min(topN, universe.length), lookback, stopPct: stopPct / 100 });
  }, [universe, topN, lookback, stopPct]);

  // Progress indicator while the rule re-runs after each change.
  useEffect(() => {
    setComputing(true);
    const t = window.setTimeout(() => setComputing(false), 350);
    return () => window.clearTimeout(t);
  }, [universe, topN, lookback, stopPct]);

  const toggleSym = (sym: string) => {
    setUniverse((u) => (u.includes(sym) ? u.filter((x) => x !== sym) : [...u, sym]));
  };

  return (
    <div>
      <SectionTitle
        title="Rule builder — no code needed"
        sub="Pick the pieces in plain language, and the engine runs your rule over the same 2-year bundled sample data. This is how strategies are built here: rules you can read, not a black box."
      />
      <Disclaimer />
      <div className="row g-3">
        <div className="col-md-5">
          <div className="card">
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label fw-bold">1. Which stocks can it pick from?</label>
                <div className="d-flex flex-wrap gap-1">
                  {TICKERS.map((t) => (
                    <button
                      key={t.sym}
                      type="button"
                      className={`btn btn-sm ${universe.includes(t.sym) ? "btn-primary" : "btn-outline-secondary"}`}
                      onClick={() => toggleSym(t.sym)}
                    >
                      {t.sym}
                    </button>
                  ))}
                </div>
                <div className="small text-muted mt-1">{universe.length} selected.</div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-bold">2. How many to hold at once? <span className="badge bg-primary">{topN}</span></label>
                <input type="range" className="form-range" min={1} max={5} value={topN} onChange={(e) => setTopN(Number(e.target.value))} />
                <div className="small text-muted">Top {topN} by momentum, equal weight.</div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-bold">3. Momentum lookback: {lookback} months</label>
                <div className="btn-group btn-group-sm" role="group">
                  {[3, 6, 12].map((m) => (
                    <button key={m} type="button" className={`btn ${lookback === m ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setLookback(m)}>
                      {m} mo
                    </button>
                  ))}
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-bold">4. Stop-loss per position: {stopPct}%</label>
                <input type="range" className="form-range" min={5} max={20} step={1} value={stopPct} onChange={(e) => setStopPct(Number(e.target.value))} />
                <div className="small text-muted">Exit a position at the first month-end close {stopPct}% below its entry price. Re-entry allowed next month.</div>
              </div>
              <button className="btn btn-outline-secondary btn-sm" onClick={() => { setUniverse(TICKERS.map((t) => t.sym)); setTopN(3); setLookback(6); setStopPct(12); }}>
                Reset to Growth Momentum
              </button>
            </div>
          </div>
        </div>
        <div className="col-md-7">
          {result === null ? (
            <div className="alert alert-warning">Pick at least one stock for the universe.</div>
          ) : (
            <>
              <div className="row row-cols-2 g-2 mb-3">
                <Stat label="2-yr total return *" value={fmtPct(result.total)} tone={result.total >= 0 ? "good" : "bad"} sub={`Year 1 ${fmtPct(result.year1Total)} · Year 2 ${fmtPct(result.year2Total)}`} />
                <Stat label="Max drawdown *" value={fmtPct(result.maxDD)} tone="bad" sub="Peak-to-valley" />
                <Stat label="Stop exits *" value={String(result.stopExits)} sub={`${stopPct}% stop per position`} />
                <Stat label="Equity end *" value={`$${result.curve[24].toFixed(0)}`} sub="On $100 paper start" />
              </div>
              {computing && (
                <div className="card mb-3">
                  <div className="card-body py-2">
                    <ProgressBar value={65} label="Recomputing your rule…" striped />
                  </div>
                </div>
              )}
              <div className="card mb-3">
                <div className="card-body">
                  <h3 className="h6">Your rule&apos;s equity curve — $100 paper start</h3>
                  <EquityChart
                    values={result.curve}
                    labels={MONTH_LABELS}
                    peakIdx={result.peakMonth}
                    valleyIdx={result.valleyMonth}
                    height={170}
                    ariaLabel="Equity curve for the custom rule"
                  />
                </div>
              </div>
              <div className="card mb-3">
                <div className="card-body">
                  <h3 className="h6">What your rule did, month by month</h3>
                  <div className="table-responsive">
                    <table className="table table-sm mb-0">
                      <thead className="table-light">
                        <tr><th>Month</th><th>Held</th><th className="text-end">Equity</th></tr>
                      </thead>
                      <tbody>
                        {result.curve.slice(1).map((eq, i) => (
                          <tr key={i}>
                            <td className="small">{["Nov 2024","Dec 2024","Jan 2025","Feb 2025","Mar 2025","Apr 2025","May 2025","Jun 2025","Jul 2025","Aug 2025","Sep 2025","Oct 2025","Nov 2025","Dec 2025","Jan 2026","Feb 2026","Mar 2026","Apr 2026","May 2026","Jun 2026","Jul 2026","Aug 2026","Sep 2026","Oct 2026","Nov 2026"][i]}</td>
                            <td className="small">{(result.holdingsByMonth[i] ?? []).join(", ") || "—"}</td>
                            <td className="text-end">${eq.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
              <div className="alert alert-info py-2 small">
                Read this before trusting it: a rule that looks great here was tuned on these
                exact 24 months. Change one input and watch the result move — that movement is
                the overfitting risk. The History Lab&apos;s walk-forward test exists to catch it.
              </div>
            </>
          )}
          <p className="small text-muted">
            * Hypothetical backtest on bundled sample closes. Monthly rebalance, no transaction
            costs, no taxes, no dividends.
          </p>
        </div>
      </div>
    </div>
  );
}
