// Leaderboard — six strategies, sample paper record + hypothetical backtests.
// Sortable columns; strategy detail opens in a slide-in drawer.
"use client";

import React, { useMemo, useState } from "react";
import { DATA_AS_OF, STRATEGIES, Strategy, TICKER_MAP, fmtPct, fmtPrice } from "../lib/data";
import { BacktestResult, COST_NOTE, backtest, todaysSignals, worstDrawdown } from "../lib/engine";
import { Disclaimer, Drawer, ModeNote, PremiumBadge, SectionTitle, Stat } from "./ui";
import { EquityChart } from "./charts";
import { MONTH_LABELS } from "../lib/data";

type SortKey = "return" | "dd" | "vol" | "cost" | "stops" | "tier" | "name";

export default function Leaderboard({ onOpen, onSignals }: { onOpen: (view: string) => void; onSignals: () => void }) {
  const [sortKey, setSortKey] = useState<SortKey>("return");
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [detail, setDetail] = useState<{ s: Strategy; bt: BacktestResult } | null>(null);

  const rows = useMemo(
    () =>
      STRATEGIES.map((s) => {
        const bt = backtest(s.rule);
        return { s, bt };
      }),
    []
  );

  const sorted = useMemo(() => {
    const val = (r: { s: Strategy; bt: BacktestResult }): number | string => {
      switch (sortKey) {
        case "return": return r.bt.total;
        case "dd": return r.bt.maxDD;
        case "vol": return r.bt.vol;
        case "cost": return r.bt.estCostPct;
        case "stops": return r.bt.stopExits;
        case "tier": return r.s.tier;
        case "name": return r.s.name;
      }
    };
    return [...rows].sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb));
      return cmp * sortDir;
    });
  }, [rows, sortKey, sortDir]);

  // Loss-limit honesty, in the app's own numbers: the worst peak-to-valley
  // fall among the six, even though every strategy's stop fired.
  // Shared helper — the same computed value the signals view uses.
  const worst = useMemo(() => worstDrawdown(), []);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === -1 ? 1 : -1));
    } else {
      setSortKey(key);
      setSortDir(key === "name" || key === "tier" ? 1 : -1);
    }
  };

  const SortTh = ({ k, label, className }: { k: SortKey; label: string; className?: string }) => (
    <th className={`sortable ${className ?? ""}`} aria-sort={sortKey === k ? (sortDir === -1 ? "descending" : "ascending") : "none"}>
      <button type="button" onClick={() => toggleSort(k)}>
        {label} {sortKey === k ? (sortDir === -1 ? "▼" : "▲") : ""}
      </button>
    </th>
  );

  return (
    <div>
      <SectionTitle
        title="Strategy leaderboard"
        sub="Six sample AI-model strategies, ranked by 2-year hypothetical backtest return (Oct 2024 – Oct 2026 monthly closes; bundled sample snapshot as of Nov 25, 2026 — stale, not live AI picks)."
      />
      <Disclaimer />
      <ModeNote />
      <div className="row row-cols-2 row-cols-md-4 g-2 mb-3">
        <Stat label="Strategies published" value="6" sub="3 free · 3 premium-flagged" />
        <Stat label="Paper account" value="$100,000" sub="Virtual — paper-only" />
        <Stat label="Backtest window" value="24 months" sub="Oct 2024 start → Oct 2026" />
        <Stat label="Data" value="Bundled sample" sub="Snapshot Nov 25, 2026 — stale" />
      </div>
      <div className="table-responsive">
        <table className="table table-hover align-middle">
          <thead className="table-light">
            <tr>
              <th>#</th>
              <SortTh k="name" label="Strategy" />
              <SortTh k="tier" label="Tier" />
              <th>Models</th>
              <SortTh k="return" label="2-yr return *" className="text-end" />
              <SortTh k="dd" label="Max drawdown *" className="text-end" />
              <SortTh k="vol" label="Volatility (ann.) *" className="text-end" />
              <SortTh k="cost" label="Est. costs *" className="text-end" />
              <SortTh k="stops" label="Stop exits *" className="text-end" />
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map(({ s, bt }, i) => (
              <tr key={s.id}>
                <td>{i + 1}</td>
                <td>
                  <button type="button" className="btn btn-link p-0 text-start fw-bold" onClick={() => setDetail({ s, bt })}>
                    {s.name}
                  </button>
                  <div className="small text-muted">{s.tagline}</div>
                  <div className="small text-muted">{s.mandate}</div>
                </td>
                <td>
                  {s.tier === "free" ? <span className="badge bg-success">Free</span> : <span className="badge bg-warning text-dark">Premium</span>}
                  {s.tier === "premium" && <div className="small text-muted">Free in this Beta — premium switch later</div>}
                </td>
                <td className="small">{s.models.join(", ")}</td>
                <td className={`text-end fw-bold ${bt.total >= 0 ? "text-success" : "text-danger"}`}>{fmtPct(bt.total)}</td>
                <td className="text-end text-danger">{fmtPct(bt.maxDD)}</td>
                <td className="text-end">{fmtPct(bt.vol, 1)}</td>
                <td className="text-end" title={COST_NOTE}>{fmtPct(bt.estCostPct, 2)}</td>
                <td className="text-end">{bt.stopExits}</td>
                <td className="text-nowrap">
                  <button className="btn btn-sm btn-outline-primary me-1" onClick={() => setDetail({ s, bt })}>
                    Details
                  </button>
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => onOpen(`lab-${s.id}`)}>
                    History Lab
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small text-muted">
        * Hypothetical backtest on bundled sample closes (Oct 2024 start close + 24 monthly
        closes to Oct 2026), monthly rebalance, 12% (or 10% for Tactical Rotation) stop per
        position. Returns exclude transaction costs — the estimated-costs column adds the
        estimate back separately ({COST_NOTE}). Volatility is annualised from the 24 monthly
        returns. Max drawdown is the worst peak-to-valley fall of the
        same equity curve shown in the History Lab and Rule builder — one computed source. Year 1 and year 2 are
        shown separately in the History Lab. ANT (Anthropic, IPO Nov 19, 2026) is excluded
        from every 2-year figure — there is not enough history — and is shown separately.
        Click a column heading to sort; click a strategy name for its detail panel.
      </p>
      <div className="alert alert-warning" role="alert">
        <strong>Loss-limit honesty:</strong> the {Math.round(worst.s.rule.stopPct * 100)}% stop caps{" "}
        <strong>one trade, not the portfolio</strong>. {worst.s.name} still fell{" "}
        <strong>{fmtPct(worst.bt.maxDD)}</strong> peak-to-valley even though its stop fired{" "}
        <strong>{worst.bt.stopExits} times</strong> — the rule re-entered the next month and lost
        again. Stops are checked at the month-end close, so the loss on one trade can
        exceed the stop % when a month gaps down. See the Stress view in the History Lab.
      </div>

      <Drawer open={detail !== null} onClose={() => setDetail(null)} title={detail ? detail.s.name : ""}>
        {detail && (
          <div>
            <p className="text-muted mb-2">{detail.s.tagline}</p>
            <p className="mb-2">
              {detail.s.tier === "free" ? <span className="badge bg-success me-2">Free</span> : <span className="badge bg-warning text-dark me-2">Premium</span>}
              {detail.s.tier === "premium" && <span className="small text-muted">Free in this Beta — premium switch later</span>}
            </p>
            <p className="small">{detail.s.mandate}</p>
            <p className="small text-muted">{detail.s.modelNote}</p>
            <h3 className="h6 mt-3">How it works</h3>
            <ul className="small mb-3">
              <li><strong>What it does:</strong> {detail.s.explains.does}</li>
              <li><strong>When it tends to work:</strong> {detail.s.explains.when}</li>
              <li><strong>Risks:</strong> {detail.s.explains.risks}</li>
            </ul>
            <h3 className="h6 mt-3">Models behind it</h3>
            <ul className="small mb-3">
              {detail.s.models.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            <h3 className="h6">Rule</h3>
            <p className="small">
              Top {detail.s.rule.topN} by {detail.s.rule.lookback}-month momentum, equal weight,{" "}
              {detail.s.rebalance.toLowerCase()} rebalance. {Math.round(detail.s.rule.stopPct * 100)}% stop per position.
              Universe: {detail.s.rule.universe.join(", ")}.
            </p>
            <h3 className="h6">Sample picks — Oct 2026 closes (stale snapshot)</h3>
            <p className="small text-muted">
              The names the rule picks on the last sample month (Oct 2026 closes; snapshot
              as of {DATA_AS_OF} — stale sample, not live prices). This is the strategy&apos;s
              sample portfolio — not your paper-account holdings.
            </p>
            <ul className="small mb-3">
              {todaysSignals(detail.s.id, detail.s.rule).map((sig) => (
                <li key={sig.sym}>
                  <strong>{sig.sym}</strong> — {TICKER_MAP[sig.sym].name} · {fmtPrice(sig.price)} · target weight {fmtPct(sig.targetWeight, 1)}
                </li>
              ))}
            </ul>
            <h3 className="h6">2-year hypothetical backtest</h3>
            <div className="row row-cols-2 g-2 mb-2">
              <Stat label="Total return" value={fmtPct(detail.bt.total)} tone={detail.bt.total >= 0 ? "good" : "bad"} sub={`Year 1 ${fmtPct(detail.bt.year1Total)} · Year 2 ${fmtPct(detail.bt.year2Total)}`} />
              <Stat label="Max drawdown" value={fmtPct(detail.bt.maxDD)} tone="bad" sub={`Peak ${MONTH_LABELS[detail.bt.peakMonth]} → valley ${MONTH_LABELS[detail.bt.valleyMonth]}`} />
              <Stat label="Volatility (ann.)" value={fmtPct(detail.bt.vol, 1)} sub="From the 24 monthly returns" />
              <Stat label="Est. costs" value={fmtPct(detail.bt.estCostPct, 2)} sub={`$${detail.bt.estCost.toFixed(2)} on $100 start · ${detail.bt.trades} trades`} />
              <Stat label="Stop exits" value={String(detail.bt.stopExits)} sub={`${Math.round(detail.s.rule.stopPct * 100)}% stop per position`} />
              <Stat label="Equity end" value={`$${detail.bt.curve[24].toFixed(0)}`} sub="On $100 paper start" />
            </div>
            <p className="small mb-2">
              <strong>Loss-limit honesty:</strong> the {Math.round(detail.s.rule.stopPct * 100)}% stop caps{" "}
              one trade, not the portfolio. This strategy fell {fmtPct(detail.bt.maxDD)} peak-to-valley
              even though its stop fired {detail.bt.stopExits} times — re-entries after a stop-out can
              lose again.
            </p>
            <p className="small text-muted mb-2">{COST_NOTE}</p>
            <h3 className="h6">Equity curve — $100 paper start</h3>
            <EquityChart
              values={detail.bt.curve}
              labels={MONTH_LABELS}
              peakIdx={detail.bt.peakMonth}
              valleyIdx={detail.bt.valleyMonth}
              height={170}
              ariaLabel={`Equity curve for ${detail.s.name}`}
            />
            <p className="small text-muted mt-2">
              Hypothetical backtest on bundled sample closes. Monthly rebalance, no taxes, no
              dividends. Returns exclude transaction costs; the estimated cost is shown above.
            </p>
            <div className="d-flex gap-2 mt-3 no-print">
              <button className="btn btn-primary btn-sm" onClick={() => { const id = detail.s.id; setDetail(null); onOpen(`lab-${id}`); }}>
                Open in History Lab
              </button>
              <button className="btn btn-outline-primary btn-sm" onClick={() => { setDetail(null); onSignals(); }}>
                See sample signals
              </button>
            </div>
          </div>
        )}
      </Drawer>

      <details className="card mb-3">
        <summary className="card-body py-2" style={{ cursor: "pointer" }}>
          <strong className="h6 mb-0">ANT — shown separately, never stretched</strong>
          <span className="small text-muted d-block">Anthropic listed Nov 19, 2026 (day-one close $97.17). Too little history for a 2-year backtest — no strategy holds it yet.</span>
        </summary>
        <div className="card-body pt-0">
          <p className="mb-0 small">
            Lock-up unlocks: Dec 15, 2026 (303M shares — that date has passed),
            then Jan 5, 2027 (303M) and Jan 19, 2027 (353M) still to watch. The
            4th tranche date differs by source (Feb 2 vs Feb 26, 2027) —
            re-check the prospectus before relying on it.
          </p>
        </div>
      </details>
      <details className="mb-3">
        <summary style={{ cursor: "pointer" }} className="h6">How to read this page</summary>
        <ul className="small">
          <li><strong>2-yr return</strong> is what the fixed rule would have returned on old prices. It is not a promise.</li>
          <li><strong>Max drawdown</strong> is the worst peak-to-valley fall. A strategy can be up over two years and still have scared its owner halfway through.</li>
          <li><strong>Volatility (ann.)</strong> is how jumpy the monthly returns were, annualised. Higher means a bumpier ride, even if the end result is good.</li>
          <li><strong>Est. costs</strong> is the trading-cost drag estimated from this backtest&apos;s own trades ($0 commission + 0.10% slippage per trade leg) — an estimate, not a real bill. Fast-rotating strategies pay more.</li>
          <li><strong>Stop exits</strong> counts how many times the 12% stop fired. More exits is not automatically worse — but each exit followed by a re-entry is a chance to lose again (see the Stress view).</li>
          <li>Premium strategies are flagged for a later freemium switch. In this Beta, everything is free.</li>
        </ul>
      </details>
    </div>
  );
}
