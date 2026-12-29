// No-code rule builder — build a rule from plain choices, run it, see the result.
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { MONTH_LABELS, TICKERS, fmtPct } from "../lib/data";
import { backtest, clampTopN, walkForward } from "../lib/engine";
import { Disclaimer, SectionTitle, Stat } from "./ui";
import { EquityChart, ProgressBar, ReturnBars } from "./charts";

export default function Builder() {
  const [universe, setUniverse] = useState<string[]>(TICKERS.map((t) => t.sym));
  const [topN, setTopN] = useState(3);
  const [lookback, setLookback] = useState(6);
  const [stopPct, setStopPct] = useState(12);
  const [computing, setComputing] = useState(false);

  // Holdings count is clamped to what can actually be held: the
  // slider's 1-5 range AND the selected universe. The badge, slider
  // and help text all show this effective count — never a top-N
  // larger than the universe (which the engine could not hold).
  const topNCap = Math.min(5, universe.length);
  const effectiveTopN = clampTopN(topN, topNCap);
  const rule = useMemo(
    () => ({ universe, topN: effectiveTopN, lookback, stopPct: stopPct / 100 }),
    [universe, effectiveTopN, lookback, stopPct],
  );
  const result = useMemo(() => (universe.length === 0 ? null : backtest(rule)), [rule, universe.length]);
  // Walk-forward check for the custom rule, reusing the same engine
  // function the History Lab uses: tune lookback/stop/top-N on year 1
  // only, test those settings untouched on year 2. The universe you
  // picked is held fixed (it is not tuned). Defaults/reset are exactly
  // Growth Momentum's rule (all 12, top 3, 6-mo, 12% stop), so the
  // default figures match Leaderboard/Lab (-20.85% / -27.84%, after the Dec 28 stop-refill fix).
  const wf = useMemo(() => (universe.length === 0 ? null : walkForward(rule)), [rule, universe.length]);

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
        sub="Pick the pieces in plain language, and the engine runs your rule over the same 2-year bundled sample data (Oct 2024 – Oct 2026; snapshot as of Nov 25, 2026 — stale). This is how strategies are built here: rules you can read, not a black box."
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
                <label className="form-label fw-bold">2. How many to hold at once? <span className="badge bg-primary" data-testid="builder-topn-badge">{effectiveTopN}</span></label>
                <input
                  type="range"
                  className="form-range"
                  aria-label="How many to hold at once"
                  data-testid="builder-topn"
                  min={1}
                  max={Math.max(1, topNCap)}
                  step={1}
                  value={Math.max(1, effectiveTopN)}
                  disabled={universe.length === 0}
                  onChange={(e) => setTopN(clampTopN(Number(e.target.value), topNCap))}
                />
                <div className="small text-muted">
                  {universe.length === 0
                    ? "Pick at least one stock above first."
                    : `Top ${effectiveTopN} by momentum, equal weight.${topN > effectiveTopN ? ` Capped at your ${universe.length} selected stock${universe.length === 1 ? "" : "s"}.` : ""}`}
                </div>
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
                <div className="small text-muted">Exit a position at the first month-end close {stopPct}% below its entry price — so a loss can exceed {stopPct}% when a month gaps down. Re-entry allowed next month.</div>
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
                <Stat label="Max drawdown *" value={fmtPct(result.maxDD)} tone="bad" sub={`Peak ${MONTH_LABELS[result.peakMonth]} → valley ${MONTH_LABELS[result.valleyMonth]} (same source as Leaderboard/Lab)`} />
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
              {wf && (
                <div className="card mb-3">
                  <div className="card-body">
                    <h3 className="h6">Walk-forward check — tune year 1, test untouched year 2</h3>
                    <p className="small">
                      Best year-1 settings found for your universe: lookback {wf.tuned.lookback} mo, stop{" "}
                      {Math.round(wf.tuned.stopPct * 100)}%, top {wf.tuned.topN} — year 1 {fmtPct(wf.tuned.year1)}.
                      Those settings are then tested on year 2, which played no part in choosing them.
                      Your chosen universe is held fixed; only lookback, stop and top-N are tuned.
                    </p>
                    <ReturnBars
                      items={[
                        { label: "Year 1 (tuned)", value: wf.tuned.year1 },
                        { label: "Year 2 (same settings)", value: wf.year2 },
                        { label: "Year 2 (your rule)", value: wf.baselineYear2 },
                      ]}
                      height={160}
                      ariaLabel="Walk-forward year 1 versus untouched year 2 returns for your custom rule"
                    />
                    <p className={`small mb-0 mt-2 ${wf.decayFlag ? "text-danger fw-bold" : "text-success"}`}>
                      {wf.decayFlag ? "⚠ Decay flagged. " : "✓ No decay flagged. "}{wf.note}
                    </p>
                  </div>
                </div>
              )}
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
                            <td className="small">{MONTH_LABELS[i + 1]}</td>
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
                A rule tuned on these exact 24 months can look better than it is. Change one
                input and watch the result move — that movement is the overfitting risk.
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
