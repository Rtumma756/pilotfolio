// Learn — plain-language lessons + broker-fit guide.
// Lessons are one at a time in a swipeable carousel: each lesson gets a
// small diagram that shows the idea, plus one short explanation.
"use client";

import React, { useState } from "react";
import { ACCOUNT_TYPES, BROKERS, LESSONS } from "../lib/data";
import { Carousel, Disclaimer, SectionTitle } from "./ui";

// One small diagram per lesson — the picture carries the idea so the
// text can stay short.
function LessonVisual({ kind }: { kind: string }) {
  const common = { viewBox: "0 0 200 64", className: "w-100", style: { height: 64, display: "block" } as React.CSSProperties };
  switch (kind) {
    case "momentum":
      return (
        <svg {...common} role="img" aria-label="Line rising steadily: momentum means buying what is already going up">
          <polyline points="12,54 55,44 95,38 140,20 185,8" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinejoin="round" />
          <polyline points="172,8 185,8 185,21" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" />
          <text x="12" y="14" fontSize="11" fill="currentColor" opacity="0.7">What rose, keeps rising…</text>
          <text x="188" y="60" textAnchor="end" fontSize="11" fill="currentColor" opacity="0.7">…until it turns</text>
        </svg>
      );
    case "stop":
      return (
        <svg {...common} role="img" aria-label="Price falling to a dashed stop line, where the position is sold">
          <polyline points="12,14 60,22 110,36 150,52 185,58" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="10" x2="190" y1="46" y2="46" stroke="#dc2626" strokeWidth="1.5" strokeDasharray="5 3" />
          <text x="192" y="42" textAnchor="end" fontSize="11" fontWeight="700" fill="#dc2626">Stop −12%</text>
          <circle cx="150" cy="46" r="4.5" fill="#dc2626" stroke="#fff" strokeWidth="1.5" />
          <text x="150" y="62" textAnchor="middle" fontSize="10" fontWeight="700" fill="#dc2626">Sold here</text>
        </svg>
      );
    case "backtest":
      return (
        <svg {...common} role="img" aria-label="Past on the left, dashed and labelled hypothetical; future on the right, solid and labelled paper trading">
          <rect x="10" y="10" width="86" height="44" rx="6" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x="53" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="#64748b">Past</text>
          <text x="53" y="44" textAnchor="middle" fontSize="10" fill="#64748b">Backtest</text>
          <rect x="104" y="10" width="86" height="44" rx="6" fill="none" stroke="#2563eb" strokeWidth="2" />
          <text x="147" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="#2563eb">Sample →</text>
          <text x="147" y="44" textAnchor="middle" fontSize="10" fill="#2563eb">Paper trading</text>
        </svg>
      );
    case "drawdown":
      return (
        <svg {...common} role="img" aria-label="Line rising to a peak then dipping to a valley: the drop between them is the drawdown">
          <polyline points="12,44 55,30 95,12 140,38 185,24" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="95" cy="12" r="4.5" fill="#16a34a" stroke="#fff" strokeWidth="1.5" />
          <text x="95" y="8" textAnchor="middle" fontSize="10" fontWeight="700" fill="#16a34a">Peak $100k</text>
          <circle cx="140" cy="38" r="4.5" fill="#dc2626" stroke="#fff" strokeWidth="1.5" />
          <text x="140" y="56" textAnchor="middle" fontSize="10" fontWeight="700" fill="#dc2626">Valley $73k</text>
          <line x1="95" x2="140" y1="12" y2="38" stroke="#dc2626" strokeWidth="1.5" strokeDasharray="4 3" />
        </svg>
      );
    case "rr":
      return (
        <svg {...common} role="img" aria-label="Two bars: a short red risk bar and a green reward bar two and a half times taller">
          <rect x="30" y="40" width="40" height="16" rx="3" fill="#dc2626" />
          <text x="50" y="36" textAnchor="middle" fontSize="11" fontWeight="700" fill="#dc2626">Risk 12%</text>
          <rect x="130" y="16" width="40" height="40" rx="3" fill="#16a34a" />
          <text x="150" y="12" textAnchor="middle" fontSize="11" fontWeight="700" fill="#16a34a">Reward 30%</text>
          <text x="100" y="62" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">2.5× the risk</text>
        </svg>
      );
    case "walkforward":
      return (
        <svg {...common} role="img" aria-label="Year 1 box labelled tune, arrow to Year 2 box labelled test untouched">
          <rect x="10" y="14" width="76" height="36" rx="6" fill="rgba(37,99,235,0.12)" stroke="#2563eb" strokeWidth="1.5" />
          <text x="48" y="29" textAnchor="middle" fontSize="11" fontWeight="700" fill="#2563eb">Year 1</text>
          <text x="48" y="43" textAnchor="middle" fontSize="10" fill="#2563eb">Tune it</text>
          <polyline points="92,32 104,32 104,32" fill="none" stroke="#64748b" strokeWidth="2" />
          <text x="98" y="26" textAnchor="middle" fontSize="12" fill="#64748b">→</text>
          <rect x="114" y="14" width="76" height="36" rx="6" fill="rgba(22,163,74,0.12)" stroke="#16a34a" strokeWidth="1.5" />
          <text x="152" y="29" textAnchor="middle" fontSize="11" fontWeight="700" fill="#16a34a">Year 2</text>
          <text x="152" y="43" textAnchor="middle" fontSize="10" fill="#16a34a">Test untouched</text>
        </svg>
      );
    default:
      return null;
  }
}

// Lesson titles map to a diagram kind, in LESSONS order.
const LESSON_KINDS = ["momentum", "stop", "backtest", "drawdown", "rr", "walkforward"];

export default function Learn() {
  const [lessonIdx, setLessonIdx] = useState(0);
  const lesson = LESSONS[lessonIdx];
  return (
    <div>
      <SectionTitle
        title="Learn — in plain language"
        sub="One lesson at a time. Nothing here is advice about what you should buy."
      />
      <Disclaimer />
      <div className="card mb-4">
        <div className="card-body">
          <Carousel index={lessonIdx} count={LESSONS.length} onChange={setLessonIdx} label="Plain-language lessons">
            <h3 className="h6 text-center mb-1">{lesson.title}</h3>
            <LessonVisual kind={LESSON_KINDS[lessonIdx] ?? ""} />
            <p className="small mb-0 mt-2">{lesson.body}</p>
          </Carousel>
        </div>
      </div>

      <h2 className="h5 mb-2">Broker-fit guide</h2>
      <p className="text-muted small">
        Portfolio Builder is broker-free and paper-only. When you want a real account, this is
        how the major brokers line up. Portfolio Builder does not place orders with any of them.
      </p>
      <div className="alert alert-info py-2 small" role="note">
        <strong>Canada note:</strong> several brokers below are US-focused (for example IRA
        accounts). Availability to Canadian residents, registered account types
        (TFSA / RRSP / non-registered), FX costs and US dividend withholding differ in Canada
        and change over time — verify Canadian eligibility, registration and fees with the
        broker and your provincial regulator before opening anything. This guide is general
        information, not a recommendation, and no broker is connected to this app.
        <ul className="mb-0 mt-1">
          {ACCOUNT_TYPES.map((a) => (
            <li key={a.name}><strong>{a.name}:</strong> {a.note}</li>
          ))}
        </ul>
      </div>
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
      <details className="card">
        <summary className="card-body h6 mb-0" style={{ cursor: "pointer" }}>
          How the best-of-best shows up inside Portfolio Builder
        </summary>
        <div className="card-body pt-0">
          <ul className="small mb-0">
            <li><strong>Fidelity-style:</strong> beginner onboarding, fractional-share thinking (whole shares in paper, sized by weight).</li>
            <li><strong>Schwab-style:</strong> paper trading with historical replay (see the Paper account).</li>
            <li><strong>IBKR-style:</strong> conditional orders (GTT with paired target + stop) and near-zero FX display for CAD totals.</li>
            <li><strong>E*TRADE-style:</strong> education embedded per module (this page).</li>
            <li><strong>Robinhood-style:</strong> one-tap paper ticket from any signal.</li>
            <li><strong>Webull-style:</strong> practice-mode scorecard — your paper record is the scorecard.</li>
          </ul>
        </div>
      </details>
    </div>
  );
}
