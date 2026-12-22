// Strategy Lab — app shell at /app: sidebar navigation + topbar, responsive
// mobile-first. Views: Home, Leaderboard, Signals (sample), Paper account,
// History Lab, Rule builder, Learn. Hash deep links (#leaderboard, #signals,
// #paper, #lab, #lab/<strategy>, #builder, #learn) so reload/share/Back
// restore the section. Personal/Shared mode toggle + theme toggle in topbar.
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Leaderboard from "../../components/Leaderboard";
import Signals from "../../components/Signals";
import Paper from "../../components/Paper";
import Lab from "../../components/Lab";
import Builder from "../../components/Builder";
import Learn from "../../components/Learn";
import Genie from "../../components/Genie";
import { Carousel, ModeToggle, ThemeToggle } from "../../components/ui";
import { DATA_AS_OF, DATA_STALE_LABEL } from "../../lib/data";
import { buildGenieContext } from "../../lib/genie";
import { usePaper } from "../../lib/store";

type View = "home" | "leaderboard" | "signals" | "paper" | "lab" | "builder" | "learn";

const NAV: { id: View; label: string; hint: string }[] = [
  { id: "home", label: "Home", hint: "Start here" },
  { id: "leaderboard", label: "Leaderboard", hint: "6 strategies ranked" },
  { id: "signals", label: "Signals (sample)", hint: "As of Nov 25, 2026 · stale sample" },
  { id: "paper", label: "Paper account", hint: "$100k virtual · GTT orders" },
  { id: "lab", label: "History Lab", hint: "2-year backtests & stress" },
  { id: "builder", label: "Rule builder", hint: "Build your own rule" },
  { id: "learn", label: "Learn & brokers", hint: "Plain-language lessons" },
];

// Three steps, one at a time — each with a small diagram, not a paragraph.
const HOME_STEPS = [
  {
    title: "1 · Pick a strategy",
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
    title: "2 · See the sample signals",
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
    title: "3 · Practise paper-only",
    line: "$100,000 virtual. GTT orders and baskets — no real money.",
    visual: (
      <svg viewBox="0 0 200 64" className="w-100" style={{ height: 64, display: "block" }} role="img" aria-label="Paper account growing from 100 thousand virtual dollars">
        <rect x="30" y="10" width="140" height="44" rx="8" fill="none" stroke="#2563eb" strokeWidth="2" />
        <text x="100" y="30" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2563eb">$100,000</text>
        <text x="100" y="46" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.7">virtual · paper-only</text>
      </svg>
    ),
  },
];

function HomeView({ onStart }: { onStart: () => void }) {
  const [step, setStep] = useState(0);
  const s = HOME_STEPS[step];
  return (
    <div>
      {/* Mobile-only photo band: the same /growth-bg.jpg, unwashed, so the
          photo is actually visible on phones (solid panels cover the page
          background on narrow screens). No text sits on it, so no scrim.
          Hidden on desktop by CSS; see .pf-photo-band in globals.css. */}
      <div className="pf-photo-band no-print" aria-hidden="true" />
      <div className="text-center py-4 py-lg-5">
        <p className="mb-2">
          <span className="badge text-bg-warning me-1">Beta</span>
          <span className="badge text-bg-secondary me-1">Paper-only · virtual money</span>
          <span className="badge text-bg-secondary">Not investment advice</span>
        </p>
        <h1 className="h2 mb-2">Build your portfolio, on paper first.</h1>
        <p className="lead mb-3">Six sample/hypothetical AI-model strategies, ranked by 2-year backtest on stale Nov 25, 2026 sample data — not live AI picks. Practise with $100,000 of virtual money.</p>
        <p className="text-muted mb-4">Pick a strategy, check the sample signals (as of {DATA_AS_OF} — stale bundled sample, not live), paper-trade it. No real money, no broker.</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          Get started
        </button>
        <p className="small text-muted mt-3 mb-0">Signals only — never investment advice. Paper trading only; no live orders.</p>
      </div>
      <div className="card mx-auto" style={{ maxWidth: 560 }}>
        <div className="card-body">
          <Carousel index={step} count={HOME_STEPS.length} onChange={setStep} label="How it works">
            <h2 className="h5 text-center mb-1">{s.title}</h2>
            {s.visual}
            <p className="text-center text-muted small mb-0 mt-2">{s.line}</p>
          </Carousel>
        </div>
      </div>
    </div>
  );
}

const VIEWS: View[] = ["home", "leaderboard", "signals", "paper", "lab", "builder", "learn"];

// Parse "#lab/growth-momentum" / "#signals" into view + optional lab focus.
function parseHash(): { view: View; labFocus?: string } {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const [head, tail] = raw.split("/");
  const LAB_IDS = ["balanced-ensemble", "growth-momentum", "dividend-compounders", "flagship-consensus", "ai-infra-leaders", "tactical-rotation"];
  if (head === "lab" && tail && LAB_IDS.includes(tail)) return { view: "lab", labFocus: tail };
  return { view: (VIEWS as string[]).includes(head) ? (head as View) : "home" };
}

export default function Home() {
  const [view, setView] = useState<View>("home");
  const [labFocus, setLabFocus] = useState<string | undefined>(undefined);

  // Deep links + Back/Forward: the hash is the source of truth after mount.
  useEffect(() => {
    const apply = () => {
      const { view: v, labFocus: f } = parseHash();
      setView(v);
      setLabFocus(f);
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);
  const paper = usePaper();
  // Genie reads the app's own data: strategy backtests, sample
  // signals (stale Nov 25, 2026), paper account, GTT orders. Recomputed when paper state
  // changes; backtests come from the same engine the Leaderboard uses.
  const genieCtx = useMemo(
    () => buildGenieContext(paper.state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paper.state],
  );

  const openLab = (target: string) => {
    const id = target.replace("lab-", "");
    window.location.hash = `lab/${id}`;
  };

  const go = (v: View) => {
    if (window.location.hash === `#${v}`) {
      setView(v);
      if (v !== "lab") setLabFocus(undefined);
    } else {
      window.location.hash = v;
    }
  };

  return (
    <div>
      {/* Sidebar — desktop */}
      <aside className="app-sidebar d-none d-lg-flex flex-column p-3 no-print" aria-label="Main navigation">
        <div className="mb-4">
          <div className="fs-4 fw-bold">
            Strategy Lab <span className="badge text-bg-warning align-middle">Beta</span>
          </div>
          <div className="small" style={{ color: "rgba(255,255,255,0.75)" }}>
            DIY portfolio management · paper-only · not investment advice
          </div>
        </div>
        <nav className="nav flex-column gap-1" aria-label="Sections">
          {NAV.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              className={`nav-link text-start ${view === n.id ? "active" : ""}`}
              aria-current={view === n.id ? "page" : undefined}
            >
              <span className="d-block">{n.label}</span>
              <span className="d-block small" style={{ opacity: 0.75 }}>{n.hint}</span>
            </a>
          ))}
        </nav>
        <div className="mt-auto pt-4 small" style={{ color: "rgba(255,255,255,0.75)" }}>
          <div>{DATA_STALE_LABEL}</div>
          <div className="mt-2">Paper-only. No live orders, no broker connected. Not investment advice.</div>
        </div>
      </aside>

      <div className="app-main">
        {/* Topbar */}
        <nav className="app-topbar navbar sticky-top bg-body border-bottom no-print" aria-label="Top bar">
          <div className="container-fluid">
            <span className="navbar-brand d-lg-none">
              Strategy Lab <span className="badge text-bg-warning align-middle">Beta</span>
            </span>
            <span className="navbar-text d-none d-lg-inline small text-muted">
              {NAV.find((n) => n.id === view)?.label} — {NAV.find((n) => n.id === view)?.hint}
            </span>
            <div className="ms-auto d-flex align-items-center gap-2">
              <span className="badge text-bg-light border d-none d-md-inline">Sample data as of {DATA_AS_OF} — stale</span>
              <ThemeToggle />
              <ModeToggle />
            </div>
          </div>
        </nav>

        <div className="container-fluid">
          {/* Honesty strip — visible on every view, phone and desktop */}
          <div
            className="alert alert-warning py-2 px-3 mt-3 mb-0 small no-print"
            role="note"
            aria-label="Beta, paper-only, not investment advice"
          >
            <strong>Beta · Paper-only</strong> — virtual money only, no live orders, no broker
            connected. Facilitator tool, <strong>not investment advice</strong>.{" "}
            {DATA_STALE_LABEL}.
          </div>
          {/* Mobile nav — horizontal pills */}
          <div className="d-lg-none mt-3 mb-3 no-print" role="navigation" aria-label="Sections">
            <div className="d-flex gap-2 overflow-auto pb-1">
              {NAV.map((n) => (
                <a
                  key={n.id}
                  href={`#${n.id}`}
                  className={`btn btn-sm text-nowrap ${view === n.id ? "btn-primary" : "btn-outline-secondary"}`}
                  aria-current={view === n.id ? "page" : undefined}
                >
                  {n.label}
                </a>
              ))}
            </div>
          </div>

          <main className="pb-4 pt-3">
            {view === "home" && <HomeView onStart={() => go("leaderboard")} />}
            {view === "leaderboard" && <Leaderboard onOpen={openLab} onSignals={() => go("signals")} />}
            {view === "signals" && <Signals />}
            {view === "paper" && <Paper />}
            {view === "lab" && <Lab key={labFocus ?? "default"} focusId={labFocus} />}
            {view === "builder" && <Builder />}
            {view === "learn" && <Learn />}
          </main>

          <footer className="border-top pt-3 pb-4 small text-muted">
            <p className="mb-1">
              <strong>Strategy Lab (Beta)</strong> is a facilitator tool — not investment advice.
              Signals only, paper-only; no live orders are placed and no broker is connected.
            </p>
            <details>
              <summary style={{ cursor: "pointer" }} className="fw-bold">Full disclosure</summary>
              <p className="mb-1 mt-2">
                It shows pre-computed, impersonal strategy rules and paper-trading simulations on
                bundled sample data (Oct 2024 – Oct 2026 monthly closes; snapshot as of Nov 25, 2026 — stale, not live, no daily refresh). It is not a recommendation to buy, sell
                or hold any security, and hypothetical past performance does not guarantee future
                results. All trading is paper-only with virtual money.
              </p>
              <p className="mb-1">
                Free strategies are free; premium strategies are flagged for a later freemium switch
                and are free in this Beta. Model names are shown exactly, with versions, on each
                strategy (for example GPT-6.2 Astra, Claude Fable 5.2, Gemini 4 Carbon) and refer
                to the published model panels behind each strategy — no live model calls are made
                for the strategies. The only live AI call in this app is the optional Genie voice
                helper, grounded in the app&apos;s own sample data. Provider terms (including
                Anthropic&apos;s human-review requirement for personalised recommendations) mean
                personalised advice is out of scope by design.
              </p>
              <p className="mb-0">
                Data: {DATA_STALE_LABEL}. Monthly closes run Oct 2024 – Oct 2026. ANT (Anthropic, IPO Nov 19, 2026)
                is shown separately — insufficient history for a 2-year backtest. Prices, unlock
                dates and model prices change fast; verify on the vendor page before relying on
                any figure.
              </p>
            </details>
          </footer>
        </div>
      </div>

      <Genie ctx={genieCtx} />
    </div>
  );
}
