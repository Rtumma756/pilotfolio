// Shared UI pieces: disclaimer, stats, mode toggle.
"use client";

import React from "react";
import { usePaper } from "../lib/store";

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`alert alert-warning py-2 ${compact ? "small mb-2" : "mb-3"}`} role="alert">
      <strong>Facilitator tool — not investment advice.</strong> Pilotfolio shows
      pre-computed, impersonal strategy rules and paper-trading simulations on bundled
      sample data. It is not a recommendation to buy, sell or hold any security, and
      hypothetical past performance does not guarantee future results. All trading here
      is paper-only with virtual money. No live orders are placed.
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" | "" }) {
  return (
    <div className="col">
      <div className="card h-100">
        <div className="card-body py-2">
          <div className="text-muted small">{label}</div>
          <div className={`fs-5 fw-bold ${tone === "good" ? "text-success" : tone === "bad" ? "text-danger" : ""}`}>{value}</div>
          {sub && <div className="small text-muted">{sub}</div>}
        </div>
      </div>
    </div>
  );
}

export function ModeToggle() {
  const { state, setMode } = usePaper();
  return (
    <div className="btn-group btn-group-sm" role="group" aria-label="Mode">
      <button
        type="button"
        className={`btn ${state.mode === "personal" ? "btn-primary" : "btn-outline-primary"}`}
        onClick={() => setMode("personal")}
      >
        Personal mode
      </button>
      <button
        type="button"
        className={`btn ${state.mode === "shared" ? "btn-primary" : "btn-outline-primary"}`}
        onClick={() => setMode("shared")}
      >
        Shared mode
      </button>
    </div>
  );
}

export function ModeNote() {
  const { state } = usePaper();
  return (
    <p className="small text-muted mb-3">
      {state.mode === "personal"
        ? "Personal mode (default): signals may be flagged against your own holdings and watchlist. This is for your own use; it is still paper-only and still not advice."
        : "Shared mode: strict impersonal rules. No tailoring to any one person's holdings or watchlist — personal flags are hidden and every panel is the same for everyone."}
    </p>
  );
}

export function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-3">
      <h2 className="h4 mb-1">{title}</h2>
      {sub && <p className="text-muted mb-0">{sub}</p>}
    </div>
  );
}

export function PremiumBadge() {
  return <span className="badge bg-warning text-dark ms-2">Premium — free today</span>;
}
