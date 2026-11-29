// Shared UI pieces: disclaimer, stats, mode toggle, toasts, modal, drawer,
// theme toggle. Presentation only — no figures or engine logic live here.
"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePaper } from "../lib/store";

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`alert alert-warning py-2 ${compact ? "small mb-2" : "mb-3"}`} role="alert">
      <strong>Facilitator tool — not investment advice.</strong> Signals only, paper-only — no live orders.
      {" "}
      <details className="d-inline">
        <summary className="d-inline fw-bold" style={{ cursor: "pointer" }}>Learn more</summary>
        <span className="d-block mt-1">
          Portfolio Builder shows pre-computed, impersonal strategy rules and paper-trading
          simulations on bundled sample data. It is not a recommendation to buy, sell or hold
          any security, and hypothetical past performance does not guarantee future results.
          All trading here is paper-only with virtual money. No live orders are placed.
        </span>
      </details>
    </div>
  );
}

// --- Step carousel ----------------------------------------------------------
// One thing at a time: Previous/Next buttons, clickable dots, touch swipe
// on mobile, arrow keys on desktop. Same pattern as the Exam Prep
// dashboard area carousel (Rtumma756/cfa-level-i-prep, commit c2b3db4).
// `index` is controlled by the parent; only the active slide renders.
export function Carousel({
  index,
  count,
  onChange,
  label,
  children,
}: {
  index: number;
  count: number;
  onChange: (next: number) => void;
  label: string;
  children: React.ReactNode;
}) {
  const touchXRef = React.useRef<number | null>(null);
  const next = () => onChange(Math.min(index + 1, count - 1));
  const prev = () => onChange(Math.max(index - 1, 0));
  const onTouchStart = (e: React.TouchEvent) => {
    touchXRef.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchXRef.current === null) return;
    const dx = e.changedTouches[0].clientX - touchXRef.current;
    touchXRef.current = null;
    if (Math.abs(dx) < 50) return;
    if (dx < 0) next();
    else prev();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    }
  };
  return (
    <div
      className="pf-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={0}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onKeyDown={onKeyDown}
    >
      {children}
      <div className="d-flex align-items-center justify-content-between mt-3 no-print pf-carousel-nav-row">
        <button
          type="button"
          className="btn btn-outline-primary pf-carousel-nav"
          onClick={prev}
          disabled={index === 0}
          aria-label="Previous"
        >
          ← Previous
        </button>
        <div className="pf-carousel-dots d-flex gap-1" role="tablist" aria-label={`${label} — choose step`}>
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`${label} — step ${i + 1} of ${count}`}
              className={`pf-carousel-dot ${i === index ? "active" : ""}`}
              onClick={() => onChange(i)}
            />
          ))}
        </div>
        <button
          type="button"
          className="btn btn-outline-primary pf-carousel-nav"
          onClick={next}
          disabled={index === count - 1}
          aria-label="Next"
        >
          Next →
        </button>
      </div>
      <div className="small text-muted text-center mt-1" aria-live="polite">
        Step {index + 1} of {count}
      </div>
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

// --- Toasts -----------------------------------------------------------------
type ToastKind = "success" | "info" | "danger";
interface ToastItem {
  id: number;
  msg: string;
  kind: ToastKind;
}

const ToastCtx = createContext<(msg: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const push = useCallback((msg: string, kind: ToastKind = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-container position-fixed bottom-0 end-0 p-3 no-print" style={{ zIndex: 1090 }} aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast show align-items-center border-0 text-bg-${t.kind === "success" ? "success" : t.kind === "danger" ? "danger" : "primary"}`}
            role="status"
          >
            <div className="d-flex">
              <div className="toast-body">{t.msg}</div>
              <button type="button" className="btn-close btn-close-white me-2 m-auto" aria-label="Close notification" onClick={() => dismiss(t.id)} />
            </div>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// --- Modal ------------------------------------------------------------------
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="pf-modal-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div
        className="modal-content pf-modal-card"
        style={{ maxWidth: wide ? 720 : 540 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title h5 mb-0">{title}</h2>
          <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

// --- Drawer (slide-in detail panel) -----------------------------------------
export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="pf-drawer-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="pf-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="d-flex justify-content-between align-items-start border-bottom pb-2 mb-3">
          <h2 className="h5 mb-0">{title}</h2>
          <button type="button" className="btn-close" aria-label="Close panel" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}

// --- Theme toggle (dark mode) -----------------------------------------------
export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const saved = window.localStorage.getItem("pilotfolio-theme");
    const initial =
      saved === "dark" || saved === "light"
        ? saved
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    setTheme(initial);
    document.documentElement.setAttribute("data-bs-theme", initial);
  }, []);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-bs-theme", next);
    window.localStorage.setItem("pilotfolio-theme", next);
  };
  return (
    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={toggle} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
      {theme === "dark" ? "☀ Light" : "☾ Dark"}
    </button>
  );
}
