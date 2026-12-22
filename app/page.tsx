// Strategy Lab — landing page (front door at "/").
// Pattern W6 (~/workspace/design-templates/TEMPLATES.md) + Framer picks:
// Clario (finance dashboard hero: headline + dashboard visual first) and
// Saasbright (proof in a tight rhythm: visual, social proof, process,
// numbers). The app itself lives at /app, one click away.
//
// Every figure on this page is derived from the same engine the app uses
// (lib/engine.ts + lib/data.ts) — never hard-coded showcase numbers.
// Backtests are hypothetical, on bundled sample closes Oct 2024 – Oct 2026
// (snapshot as of Nov 25, 2026 — stale, not live). Beta, paper-only.
import Link from "next/link";
import { STRATEGIES, DATA_STALE_LABEL, fmtPct, fmtMoney } from "../lib/data";
import { backtest, worstDrawdown } from "../lib/engine";

// --- Derived proof figures (single source of truth) -------------------------
const RESULTS = STRATEGIES.map((s) => ({ s, bt: backtest(s.rule) }));
const TOP = RESULTS.reduce((a, b) => (b.bt.total > a.bt.total ? b : a));
const WORST = worstDrawdown();
const FREE_COUNT = STRATEGIES.filter((s) => s.tier === "free").length;

// Equity curve of the top strategy, as a small dashboard visual (Clario:
// the dashboard mockup is the hero visual). Points from the backtest curve.
function CurveVisual() {
  const curve = TOP.bt.curve; // 25 points, starts at 100
  const W = 560;
  const H = 150;
  const min = Math.min(...curve);
  const max = Math.max(...curve);
  const pad = (max - min) * 0.15 || 1;
  const lo = min - pad;
  const hi = max + pad;
  const x = (i: number) => (i / (curve.length - 1)) * W;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const pts = curve.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const end = curve[curve.length - 1];
  return (
    <svg
      viewBox={`0 0 ${W} ${H + 28}`}
      className="w-100"
      style={{ height: "auto", display: "block" }}
      role="img"
      aria-label={`${TOP.s.name} hypothetical equity curve, ${fmtPct(TOP.bt.total)} over two years`}
    >
      <polyline points={pts} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx={x(0)} cy={y(curve[0])} r="4" fill="#2563eb" stroke="#fff" strokeWidth="1.5" />
      <circle cx={x(curve.length - 1)} cy={y(end)} r="4" fill="#16a34a" stroke="#fff" strokeWidth="1.5" />
      <text x={x(0)} y={H + 20} fontSize="12" fontWeight="700" fill="currentColor">100 · start</text>
      <text x={x(curve.length - 1)} y={H + 20} textAnchor="end" fontSize="12" fontWeight="700" fill="#16a34a">
        {end.toFixed(1)} · end
      </text>
    </svg>
  );
}

const STEPS = [
  {
    n: "1",
    title: "Pick a strategy",
    line: "Six sample AI-model strategies, ranked by hypothetical 2-year backtest (stale Nov 25, 2026 data).",
    visual: (
      <svg viewBox="0 0 200 64" className="w-100" style={{ height: 64, display: "block" }} role="img" aria-label="Bars ranking three strategies, best first">
        <rect x="20" y="34" width="34" height="24" rx="3" fill="#2563eb" />
        <rect x="83" y="20" width="34" height="38" rx="3" fill="#16a34a" />
        <rect x="146" y="44" width="34" height="14" rx="3" fill="#94a3b8" />
        <text x="37" y="30" textAnchor="middle" fontSize="11" fontWeight="700" fill="#2563eb">2nd</text>
        <text x="100" y="16" textAnchor="middle" fontSize="11" fontWeight="700" fill="#16a34a">1st</text>
        <text x="163" y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill="#64748b">3rd</text>
      </svg>
    ),
  },
  {
    n: "2",
    title: "See the sample signals",
    line: "Each sample signal shows entry, stop and target. Stops are checked at the month-end close, so a loss can exceed the stop %.",
    visual: (
      <svg viewBox="0 0 200 64" className="w-100" style={{ height: 64, display: "block" }} role="img" aria-label="Entry, stop and target levels on a rising price line">
        <line x1="10" x2="190" y1="14" y2="14" stroke="#16a34a" strokeWidth="1.5" strokeDasharray="5 3" />
        <text x="192" y="18" textAnchor="end" fontSize="10" fontWeight="700" fill="#16a34a">Target</text>
        <line x1="10" x2="190" y1="50" y2="50" stroke="#dc2626" strokeWidth="1.5" strokeDasharray="5 3" />
        <text x="192" y="54" textAnchor="end" fontSize="10" fontWeight="700" fill="#dc2626">Stop</text>
        <polyline points="15,44 60,36 105,26 150,20 185,12" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="60" cy="36" r="4" fill="#2563eb" stroke="#fff" strokeWidth="1.5" />
        <text x="60" y="60" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2563eb">Entry</text>
      </svg>
    ),
  },
  {
    n: "3",
    title: "Practise paper-only",
    line: "$100,000 virtual. GTT orders and baskets — no real money.",
    visual: (
      <svg viewBox="0 0 200 64" className="w-100" style={{ height: 64, display: "block" }} role="img" aria-label="Paper account with 100 thousand virtual dollars">
        <rect x="30" y="10" width="140" height="44" rx="8" fill="none" stroke="#2563eb" strokeWidth="2" />
        <text x="100" y="30" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2563eb">$100,000</text>
        <text x="100" y="46" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.7">virtual · paper-only</text>
      </svg>
    ),
  },
];

const FEATURES = [
  {
    title: "Six strategies, ranked",
    line: "Sample AI-model strategies on one leaderboard, best hypothetical backtest first — not live AI picks.",
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" fill="none" /></svg>
    ),
  },
  {
    title: "Signals (sample)",
    line: "Sample signals as of Nov 25, 2026 (stale) — entry, stop, target, per strategy.",
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="#2563eb" strokeWidth="2" fill="none" /><path d="M12 7v5l3 3" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" fill="none" /></svg>
    ),
  },
  {
    title: "$100k paper account",
    line: "Confirm-first paper trades, basket previews, GTT target + stop.",
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" stroke="#2563eb" strokeWidth="2" fill="none" /><path d="M3 10h18M7 15h4" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" /></svg>
    ),
  },
  {
    title: "History Lab",
    line: "2-year backtests. Time Machine and walk-forward use no look-ahead; self-tuning picks on year 2, so year 2 is not untouched there.",
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" fill="none" /><path d="M12 7v5l3 3" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" fill="none" /></svg>
    ),
  },
  {
    title: "Rule builder",
    line: "Build your own rule, no code — backtest plus a walk-forward check (tune year 1, test untouched year 2).",
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" /></svg>
    ),
  },
  {
    title: "Learn, in plain language",
    line: "Short lessons plus general broker examples — not a recommendation. No jargon, no advice.",
    icon: (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2Zm0 0a2 2 0 0 0 2 2h13" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" fill="none" /></svg>
    ),
  },
];

export default function Landing() {
  return (
    <div>
      {/* Sticky nav (W6): logo, links, one CTA */}
      <nav className="navbar sticky-top bg-body border-bottom" aria-label="Landing">
        <div className="container">
          <span className="navbar-brand fw-bold">Strategy Lab <span className="badge text-bg-warning align-middle">Beta</span></span>
          <div className="d-none d-md-flex gap-3 small">
            <a className="nav-link" href="#how">How it works</a>
            <a className="nav-link" href="#features">Features</a>
            <a className="nav-link" href="#free">Free</a>
          </div>
          <Link href="/app" className="btn btn-primary btn-sm">Launch app</Link>
        </div>
      </nav>

      <div className="container">
        <div className="alert alert-warning py-2 px-3 mt-3 mb-0 small" role="note" aria-label="Beta, paper-only, not investment advice">
          <strong>Beta · Paper-only</strong> — virtual money only, no live orders, no broker
          connected. Facilitator tool, <strong>not investment advice</strong>. {DATA_STALE_LABEL}.
        </div>
      </div>

      <main className="container pb-4">
        {/* Hero (W6 + Clario): headline + one-line value + dual CTA + dashboard visual */}
        <section className="text-center py-4 py-lg-5 hero-anim">
          <p><span className="badge text-bg-warning me-1">Beta</span><span className="badge text-bg-light border">Free · Paper-only · Not investment advice · Stale sample data</span></p>
          <h1 className="display-6 fw-bold mb-2">Six sample AI-model strategies. One paper portfolio.</h1>
          <p className="lead mb-3 mx-auto" style={{ maxWidth: 640 }}>
            Strategy Lab ranks six sample/hypothetical AI-model strategies on 2-year backtests — then lets you
            practise them with $100,000 of virtual money on stale bundled sample data (as of Nov 25, 2026 — not live AI picks). No real money, no broker.
          </p>
          <div className="d-flex flex-column flex-sm-row gap-2 justify-content-center">
            <Link href="/app" className="btn btn-primary btn-lg">Launch app</Link>
            <a href="#how" className="btn btn-outline-secondary btn-lg">See how it works</a>
          </div>
          <p className="small text-muted mt-3 mb-0">Signals only — never investment advice. Paper trading only; no live orders.</p>
        </section>

        {/* Dashboard visual: top strategy's real backtest curve + proof stats */}
        <section className="card mx-auto mb-4 hero-anim hero-anim-1" style={{ maxWidth: 720 }} aria-label="Top strategy backtest">
          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between gap-2 mb-1">
              <h2 className="h6 mb-0">Top backtest — {TOP.s.name}</h2>
              <span className="badge text-bg-success">{fmtPct(TOP.bt.total)} over 2 years</span>
            </div>
            <p className="small text-muted mb-2">Hypothetical backtest on bundled sample closes, Oct 2024 – Oct 2026 (snapshot as of Nov 25, 2026 — stale, not live).</p>
            <CurveVisual />
          </div>
        </section>

        {/* Proof band (Saasbright rhythm): numbers, all derived */}
        <section className="row g-2 text-center mb-5 hero-anim hero-anim-2" aria-label="At a glance">
          <div className="col-6 col-md-3">
            <div className="card h-100"><div className="card-body py-3">
              <div className="h4 mb-0">{STRATEGIES.length}</div>
              <div className="small text-muted">Sample AI-model strategies</div>
            </div></div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card h-100"><div className="card-body py-3">
              <div className="h4 mb-0">{fmtPct(TOP.bt.total)}</div>
              <div className="small text-muted">Top 2-year backtest · {TOP.s.name}</div>
            </div></div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card h-100"><div className="card-body py-3">
              <div className="h4 mb-0">{fmtPct(WORST.bt.maxDD)}</div>
              <div className="small text-muted">Worst drawdown · {WORST.s.name}</div>
            </div></div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card h-100"><div className="card-body py-3">
              <div className="h4 mb-0">{fmtMoney(100000)}</div>
              <div className="small text-muted">Virtual paper account</div>
            </div></div>
          </div>
        </section>

        {/* How it works in 3 steps */}
        <section id="how" className="mb-5 hero-anim">
          <h2 className="h4 text-center mb-1">How it works</h2>
          <p className="text-center text-muted mb-3">Three steps. No real money at any of them.</p>
          <div className="row g-3">
            {STEPS.map((s) => (
              <div className="col-12 col-md-4" key={s.n}>
                <div className="card h-100">
                  <div className="card-body text-center">
                    <span className="badge text-bg-primary mb-2">Step {s.n}</span>
                    <h3 className="h5 mb-1">{s.title}</h3>
                    {s.visual}
                    <p className="text-muted small mb-0 mt-2">{s.line}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Key features: short cards, visuals over paragraphs */}
        <section id="features" className="mb-5 hero-anim">
          <h2 className="h4 text-center mb-3">What you get</h2>
          <div className="row g-3">
            {FEATURES.map((f) => (
              <div className="col-12 col-md-4" key={f.title}>
                <div className="card h-100">
                  <div className="card-body">
                    {f.icon}
                    <h3 className="h6 mt-2 mb-1">{f.title}</h3>
                    <p className="text-muted small mb-0">{f.line}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Free note */}
        <section id="free" className="card mb-5 hero-anim" aria-label="Free">
          <div className="card-body text-center py-4">
            <h2 className="h4 mb-1">Free in this Beta</h2>
            <p className="mb-0 text-muted">
              All six strategies are free in this Beta — {FREE_COUNT} free and {STRATEGIES.length - FREE_COUNT} premium-flagged
              for a later freemium switch. No paywall, no billing, no broker.
            </p>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="text-center py-4 hero-anim">
          <h2 className="h4 mb-2">Practise first. Decide with evidence.</h2>
          <p className="text-muted mb-3">Open the app and pick a strategy — it takes a minute.</p>
          <Link href="/app" className="btn btn-primary btn-lg">Open Strategy Lab</Link>
        </section>
      </main>

      <footer className="border-top py-4 small text-muted">
        <div className="container">
          <p className="mb-1"><strong>Strategy Lab (Beta)</strong> is a facilitator tool — not investment advice. Signals only, paper-only; no live orders are placed and no broker is connected.</p>
          <p className="mb-0">Hypothetical backtests on bundled sample closes (Oct 2024 – Oct 2026), not a live feed and not real market data. {DATA_STALE_LABEL}. Past performance does not guarantee future results.</p>
        </div>
      </footer>
    </div>
  );
}
