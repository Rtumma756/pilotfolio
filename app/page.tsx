// Pilotfolio — app shell: sidebar navigation + topbar, responsive mobile-first.
// Views: Leaderboard, Today's signals, Paper account, History Lab, Rule builder,
// Learn. Personal/Shared mode toggle + theme toggle in the topbar.
"use client";

import React, { useState } from "react";
import Leaderboard from "../components/Leaderboard";
import Signals from "../components/Signals";
import Paper from "../components/Paper";
import Lab from "../components/Lab";
import Builder from "../components/Builder";
import Learn from "../components/Learn";
import { ModeToggle, ThemeToggle } from "../components/ui";
import { DATA_AS_OF } from "../lib/data";

type View = "leaderboard" | "signals" | "paper" | "lab" | "builder" | "learn";

const NAV: { id: View; label: string; hint: string }[] = [
  { id: "leaderboard", label: "Leaderboard", hint: "6 strategies ranked" },
  { id: "signals", label: "Today's signals", hint: "What the rules say now" },
  { id: "paper", label: "Paper account", hint: "$100k virtual · GTT orders" },
  { id: "lab", label: "History Lab", hint: "2-year backtests & stress" },
  { id: "builder", label: "Rule builder", hint: "Build your own rule" },
  { id: "learn", label: "Learn & brokers", hint: "Plain-language lessons" },
];

export default function Home() {
  const [view, setView] = useState<View>("leaderboard");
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
          <div className="fs-4 fw-bold">Pilotfolio</div>
          <div className="small" style={{ color: "rgba(255,255,255,0.75)" }}>
            DIY portfolio management · AI-model strategies · paper-only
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
            <span className="navbar-brand d-lg-none">Pilotfolio</span>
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
            {view === "leaderboard" && <Leaderboard onOpen={openLab} onSignals={() => go("signals")} />}
            {view === "signals" && <Signals />}
            {view === "paper" && <Paper />}
            {view === "lab" && <Lab key={labFocus ?? "default"} focusId={labFocus} />}
            {view === "builder" && <Builder />}
            {view === "learn" && <Learn />}
          </main>

          <footer className="border-top pt-3 pb-4 small text-muted">
            <p className="mb-1">
              <strong>Pilotfolio</strong> is a facilitator tool. It shows pre-computed, impersonal
              strategy rules and paper-trading simulations on bundled sample data (Nov 2024 – Nov 2026).
              It is not investment advice, not a recommendation to buy, sell or hold any security, and
              hypothetical past performance does not guarantee future results. All trading is paper-only
              with virtual money; no live orders are placed and no broker is connected.
            </p>
            <p className="mb-1">
              Free strategies are free; premium strategies are flagged for a later freemium switch and
              are free today. Model names (GPT-6.2 Astra, Claude Fable 5.2, Gemini, Groq GPT-OSS,
              DeepSeek, Mistral, Grok, Perplexity Sonar, Cohere) refer to the published model panels
              behind each strategy — no live model calls are made from this app, and provider terms
              (including Anthropic&apos;s human-review requirement for personalised recommendations)
              mean personalised advice is out of scope by design.
            </p>
            <p className="mb-0">
              Data: bundled sample closes, as of {DATA_AS_OF}. ANT (Anthropic, IPO Nov 19, 2026) is
              shown separately — insufficient history for a 2-year backtest. Prices, unlock dates and
              model prices change fast; verify on the vendor page before relying on any figure.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
