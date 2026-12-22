// Portfolio Builder — app shell: sidebar navigation + topbar, responsive mobile-first.
// Views: Home, Leaderboard, Today's signals, Paper account, History Lab, Rule builder,
// Learn. Personal/Shared mode toggle + theme toggle in the topbar.
"use client";

import React, { useState } from "react";
import Leaderboard from "../components/Leaderboard";
import Signals from "../components/Signals";
import Paper from "../components/Paper";
import Lab from "../components/Lab";
import Builder from "../components/Builder";
import Learn from "../components/Learn";
import { Carousel, ModeToggle, ThemeToggle } from "../components/ui";
import { DATA_AS_OF } from "../lib/data";

type View = "home" | "leaderboard" | "signals" | "paper" | "lab" | "builder" | "learn";

const NAV: { id: View; label: string; hint: string }[] = [
  { id: "home", label: "Home", hint: "Start here" },
  { id: "leaderboard", label: "Leaderboard", hint: "6 strategies ranked" },
  { id: "signals", label: "Today's signals", hint: "What the rules say now" },
  { id: "paper", label: "Paper account", hint: "$100k virtual · GTT orders" },
  { id: "lab", label: "History Lab", hint: "2-year backtests & stress" },
  { id: "builder", label: "Rule builder", hint: "Build your own rule" },
  { id: "learn", label: "Learn & brokers", hint: "Plain-language lessons" },
];

// Three steps, one at a time — each with a small diagram, not a paragraph.
const HOME_STEPS = [
  {
    title: "1 · Pick a strategy",
    line: "Six AI-model strategies, ranked by their 2-year backtest.",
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
    title: "2 · See today's signals",
    line: "Each pick shows entry, stop and target — nothing to guess.",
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
      <div className="text-center py-4 py-lg-5">
        <p className="mb-2">
          <span className="badge text-bg-warning me-1">Beta</span>
          <span className="badge text-bg-secondary me-1">Paper-only · virtual money</span>
          <span className="badge text-bg-secondary">Not investment advice</span>
        </p>
        <h1 className="h2 mb-2">Build your portfolio, on paper first.</h1>
        <p className="lead mb-3">Six AI-model strategies, ranked and backtested — practise with $100,000 of virtual money.</p>
        <p className="text-muted mb-4">Pick a strategy, check today&apos;s signals, paper-trade it. No real money, no broker.</p>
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

export default function Home() {
  const [view, setView] = useState<View>("home");
  const [labFocus, setLabFocus] = useState<string | undefined>(undefined);

  const openLab = (target: string) => {
    const id = target.replace("lab-", "");
    setLabFocus(id);
    setView("lab");
  };

  const go = (v: View) => {
    if (v !== "lab") setLabFocus(undefined);
    setView(v);
  };

  return (
    <div>
      {/* Sidebar — desktop */}
      <aside className="app-sidebar d-none d-lg-flex flex-column p-3 no-print" aria-label="Main navigation">
        <div className="mb-4">
          <div className="fs-4 fw-bold">
            Portfolio Builder <span className="badge text-bg-warning align-middle">Beta</span>
          </div>
          <div className="small" style={{ color: "rgba(255,255,255,0.75)" }}>
            DIY portfolio management · paper-only · not investment advice
          </div>
        </div>
        <nav className="nav flex-column gap-1" aria-label="Sections">
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`nav-link text-start ${view === n.id ? "active" : ""}`}
              aria-current={view === n.id ? "page" : undefined}
              onClick={() => go(n.id)}
            >
              <span className="d-block">{n.label}</span>
              <span className="d-block small" style={{ opacity: 0.75 }}>{n.hint}</span>
            </button>
          ))}
        </nav>
        <div className="mt-auto pt-4 small" style={{ color: "rgba(255,255,255,0.75)" }}>
          <div>Data as of {DATA_AS_OF}</div>
          <div>Daily refresh 06:30 ET</div>
          <div className="mt-2">Paper-only. No live orders, no broker connected. Not investment advice.</div>
        </div>
      </aside>

      <div className="app-main">
        {/* Topbar */}
        <nav className="app-topbar navbar sticky-top bg-body border-bottom no-print" aria-label="Top bar">
          <div className="container-fluid">
            <span className="navbar-brand d-lg-none">
              Portfolio Builder <span className="badge text-bg-warning align-middle">Beta</span>
            </span>
            <span className="navbar-text d-none d-lg-inline small text-muted">
              {NAV.find((n) => n.id === view)?.label} — {NAV.find((n) => n.id === view)?.hint}
            </span>
            <div className="ms-auto d-flex align-items-center gap-2">
              <span className="badge text-bg-light border d-none d-md-inline">Data as of {DATA_AS_OF}</span>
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
            connected. Facilitator tool, <strong>not investment advice</strong>.
          </div>
          {/* Mobile nav — horizontal pills */}
          <div className="d-lg-none mt-3 mb-3 no-print" role="navigation" aria-label="Sections">
            <div className="d-flex gap-2 overflow-auto pb-1">
              {NAV.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`btn btn-sm text-nowrap ${view === n.id ? "btn-primary" : "btn-outline-secondary"}`}
                  onClick={() => go(n.id)}
                >
                  {n.label}
                </button>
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
              <strong>Portfolio Builder (Beta)</strong> is a facilitator tool — not investment advice.
              Signals only, paper-only; no live orders are placed and no broker is connected.
            </p>
            <details>
              <summary style={{ cursor: "pointer" }} className="fw-bold">Full disclosure</summary>
              <p className="mb-1 mt-2">
                It shows pre-computed, impersonal strategy rules and paper-trading simulations on
                bundled sample data (Nov 2024 – Nov 2026). It is not a recommendation to buy, sell
                or hold any security, and hypothetical past performance does not guarantee future
                results. All trading is paper-only with virtual money.
              </p>
              <p className="mb-1">
                Free strategies are free; premium strategies are flagged for a later freemium switch
                and are free today. Model names (GPT-6.2 Astra, Claude Fable 5.2, Gemini, Groq
                GPT-OSS, DeepSeek, Mistral, Grok, Perplexity Sonar, Cohere) refer to the published
                model panels behind each strategy — no live model calls are made from this app, and
                provider terms (including Anthropic&apos;s human-review requirement for personalised
                recommendations) mean personalised advice is out of scope by design.
              </p>
              <p className="mb-0">
                Data: bundled sample closes, as of {DATA_AS_OF}. ANT (Anthropic, IPO Nov 19, 2026)
                is shown separately — insufficient history for a 2-year backtest. Prices, unlock
                dates and model prices change fast; verify on the vendor page before relying on
                any figure.
              </p>
            </details>
          </footer>
        </div>
      </div>
    </div>
  );
}
