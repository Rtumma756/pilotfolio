// Leaderboard — six strategies, live paper record + hypothetical backtests.
"use client";

import React, { useMemo } from "react";
import { STRATEGIES } from "../lib/data";
import { backtest } from "../lib/engine";
import { Disclaimer, ModeNote, PremiumBadge, SectionTitle, Stat } from "./ui";
import { fmtPct } from "../lib/data";

export default function Leaderboard({ onOpen }: { onOpen: (view: string) => void }) {
  const rows = useMemo(
    () =>
      STRATEGIES.map((s) => {
        const bt = backtest(s.rule);
        return { s, bt };
      }).sort((a, b) => b.bt.total - a.bt.total),
    []
  );

  return (
    <div>
      <SectionTitle
        title="Strategy leaderboard"
        sub="Six published AI-model strategies, ranked by 2-year hypothetical backtest return (Nov 2024 – Nov 2026, bundled sample closes). Backtests are labelled hypothetical — they replay a fixed rule on old prices. The live paper record starts when you follow a strategy in the paper account."
      />
      <Disclaimer />
      <ModeNote />
      <div className="row row-cols-2 row-cols-md-4 g-2 mb-3">
        <Stat label="Strategies published" value="6" sub="3 free · 3 premium-flagged" />
        <Stat label="Paper account" value="$100,000" sub="Virtual — paper-only" />
        <Stat label="Backtest window" value="24 months" sub="Nov 2024 – Nov 2026" />
        <Stat label="Data" value="Bundled sample" sub={`As of Nov 25, 2026`} />
      </div>
      <div className="table-responsive">
        <table className="table table-hover align-middle">
          <thead className="table-light">
            <tr>
              <th>#</th>
              <th>Strategy</th>
              <th>Tier</th>
              <th>Models</th>
              <th className="text-end">2-yr return *</th>
              <th className="text-end">Max drawdown *</th>
              <th className="text-end">Stop exits *</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ s, bt }, i) => (
              <tr key={s.id}>
                <td>{i + 1}</td>
                <td>
                  <strong>{s.name}</strong>
                  <div className="small text-muted">{s.tagline}</div>
                  <div className="small text-muted">{s.mandate}</div>
                </td>
                <td>
                  {s.tier === "free" ? <span className="badge bg-success">Free</span> : <span className="badge bg-warning text-dark">Premium</span>}
                  {s.tier === "premium" && <div className="small text-muted">Free today — premium switch later</div>}
                </td>
                <td className="small">{s.models.join(", ")}</td>
                <td className={`text-end fw-bold ${bt.total >= 0 ? "text-success" : "text-danger"}`}>{fmtPct(bt.total)}</td>
                <td className="text-end text-danger">{fmtPct(bt.maxDD)}</td>
                <td className="text-end">{bt.stopExits}</td>
                <td>
                  <button className="btn btn-sm btn-outline-primary" onClick={() => onOpen(`lab-${s.id}`)}>
                    History Lab
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small text-muted">
        * Hypothetical backtest on bundled sample closes, monthly rebalance, 12% (or 10% for
        Tactical Rotation) stop per position, no transaction costs. Year 1 and year 2 are
        shown separately in the History Lab. ANT (Anthropic, IPO Nov 19, 2026) is excluded
        from every 2-year figure — there is not enough history — and is shown separately.
      </p>
      <div className="card mb-3">
        <div className="card-body">
          <h3 className="h6">ANT — shown separately, never stretched</h3>
          <p className="mb-1 small">
            Anthropic (ANT) listed on Nov 19, 2026. Day-one close $97.17. Only a few trading
            days of history exist, so ANT has no 2-year backtest and no strategy holds it yet.
            Lock-up unlocks to watch: Dec 15, 2026 (303M shares), Jan 5, 2027 (303M), Jan 19,
            2027 (353M). The 4th tranche date differs by source (Feb 2 vs Feb 26, 2027) —
            re-check the prospectus before relying on it.
          </p>
        </div>
      </div>
      <h3 className="h6">How to read this page</h3>
      <ul className="small">
        <li><strong>2-yr return</strong> is what the fixed rule would have returned on old prices. It is not a promise.</li>
        <li><strong>Max drawdown</strong> is the worst peak-to-valley fall. A strategy can be up over two years and still have scared its owner halfway through.</li>
        <li><strong>Stop exits</strong> counts how many times the 12% stop fired. More exits is not automatically worse — but each exit followed by a re-entry is a chance to lose again (see the Stress view).</li>
        <li>Premium strategies are flagged for a later freemium switch. Today, everything is free.</li>
      </ul>
    </div>
  );
}
