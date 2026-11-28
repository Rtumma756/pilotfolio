// Learn — plain-language lessons + broker-fit guide.
"use client";

import React from "react";
import { BROKERS, LESSONS } from "../lib/data";
import { Disclaimer, SectionTitle } from "./ui";

export default function Learn() {
  return (
    <div>
      <SectionTitle
        title="Learn — in plain language"
        sub="Short lessons that explain what each part of Pilotfolio actually does, and a broker-fit guide for when you are ready to open a real account. Nothing here is advice about what you should buy."
      />
      <Disclaimer />
      <div className="row g-3 mb-4">
        {LESSONS.map((l) => (
          <div className="col-md-6" key={l.title}>
            <div className="card h-100">
              <div className="card-body">
                <h3 className="h6">{l.title}</h3>
                <p className="small mb-0">{l.body}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <h2 className="h5 mb-2">Broker-fit guide</h2>
      <p className="text-muted small">
        Pilotfolio is broker-free and paper-only. When you want a real account, this is how the
        major brokers line up — best-of-best features drawn from Fidelity, Schwab, IBKR, E*TRADE,
        Robinhood and Webull. Pilotfolio does not place orders with any of them.
      </p>
      <div className="table-responsive mb-3">
        <table className="table table-hover align-middle">
          <thead className="table-light">
            <tr><th>Broker</th><th>Best for</th><th>Why</th><th>Note</th></tr>
          </thead>
          <tbody>
            {BROKERS.map((b) => (
              <tr key={b.name}>
                <td><strong>{b.name}</strong></td>
                <td>{b.bestFor}</td>
                <td className="small">{b.why}</td>
                <td className="small text-muted">{b.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <div className="card-body">
          <h3 className="h6">How the best-of-best shows up inside Pilotfolio</h3>
          <ul className="small mb-0">
            <li><strong>Fidelity-style:</strong> beginner onboarding, fractional-share thinking (whole shares in paper, sized by weight).</li>
            <li><strong>Schwab-style:</strong> paper trading with historical replay (see the Paper account).</li>
            <li><strong>IBKR-style:</strong> conditional orders (GTT with paired target + stop) and near-zero FX display for CAD totals.</li>
            <li><strong>E*TRADE-style:</strong> education embedded per module (this page).</li>
            <li><strong>Robinhood-style:</strong> one-tap paper ticket from any signal.</li>
            <li><strong>Webull-style:</strong> practice-mode scorecard — your paper record is the scorecard.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
