// Pilotfolio — main shell. Views: Leaderboard, Today's signals, Paper account,
// History Lab, Rule builder, Learn. Personal/Shared mode toggle in the header.
"use client";

import React, { useState } from "react";
import Leaderboard from "../components/Leaderboard";
import Signals from "../components/Signals";
import Paper from "../components/Paper";
import Lab from "../components/Lab";
import Builder from "../components/Builder";
import Learn from "../components/Learn";
import { ModeToggle } from "../components/ui";
import { DATA_AS_OF } from "../lib/data";

type View = "leaderboard" | "signals" | "paper" | "lab" | "builder" | "learn";

const NAV: { id: View; label: string }[] = [
  { id: "leaderboard", label: "Leaderboard" },
  { id: "signals", label: "Today's signals" },
  { id: "paper", label: "Paper account" },
  { id: "lab", label: "History Lab" },
  { id: "builder", label: "Rule builder" },
  { id: "learn", label: "Learn & brokers" },
];

export default function Home() {
  const [view, setView] = useState<View>("leaderboard");
  const [labFocus, setLabFocus] = useState<string | undefined>(undefined);

  const openLab = (target: string) => {
    // target is "lab-<strategyId>" from the leaderboard
    const id = target.replace("lab-", "");
    setLabFocus(id);
    setView("lab");
  };

  return (
    <div>
      <nav className="navbar navbar-expand-lg navbar-dark bg-primary sticky-top">
        <div className="container-fluid">
          <span className="navbar-brand">Pilotfolio</span>
          <span className="navbar-text text-white-50 d-none d-md-inline small">
            DIY portfolio management · AI-model strategies · paper-only
          </span>
          <div className="ms-auto d-flex align-items-center gap-2">
            <span className="badge bg-light text-dark d-none d-lg-inline">Data as of {DATA_AS_OF}</span>
            <ModeToggle />
          </div>
        </div>
      </nav>

      <div className="container-fluid">
        <ul className="nav nav-tabs mt-3 mb-3 flex-nowrap overflow-auto">
          {NAV.map((n) => (
            <li className="nav-item" key={n.id}>
              <button
                type="button"
                className={`nav-link text-nowrap ${view === n.id ? "active" : ""}`}
                onClick={() => setView(n.id)}
              >
                {n.label}
              </button>
            </li>
          ))}
        </ul>

        <main className="pb-4">
          {view === "leaderboard" && <Leaderboard onOpen={openLab} />}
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
  );
}
