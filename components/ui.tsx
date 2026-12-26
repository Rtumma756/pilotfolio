// Shared UI pieces: disclaimer, stats, mode toggle, toasts, modal, drawer,
// theme toggle. Presentation only — no figures or engine logic live here.
"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePaper } from "../lib/store";
import { storageKey } from "../lib/data-env.mjs";

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`alert alert-warning py-2 ${compact ? "small mb-2" : "mb-3"}`} role="alert">
      <strong>Facilitator tool — not investment advice.</strong> Signals only, paper-only — no live orders.
      {" "}
      <details className="d-inline">
        <summary className="d-inline fw-bold" style={{ cursor: "pointer" }}>Learn more</summary>
        <span className="d-block mt-1">
          Strategy Lab shows pre-computed, impersonal strategy rules and paper-trading
          simulations on bundled sample data. It is not a recommendation to buy, sell or hold
          any security, and hypothetical past performance does not guarantee future results.
          All trading here is paper-only with virtual money. No live orders are placed.
        </span>
      </details>
    </div>
  );
}

// --- Step carousel ----------------------------------------------------------
// One thing at a time: Previous/Next buttons, clickable dots, arrow keys on
// desktop, and pointer drag — mouse, touch and pen alike — on every device.
// Pointer events are the single drag path: the old touch-only handlers left
// mouse/trackpad drags selecting the card text instead of advancing a step.
// A drag starts only from non-interactive content, so Prev/Next buttons,
// dots and links keep their normal click behaviour. While a horizontal drag
// is in progress, text selection is suppressed (preventDefault on
// pointerdown + user-select none on the container). Vertical drags are left
// alone so the page still scrolls on touch (`touch-action: pan-y` in CSS).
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
  const dragRef = React.useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    dx: number;
    horizontal: boolean | null;
  } | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const next = () => onChange(Math.min(index + 1, count - 1));
  const prev = () => onChange(Math.max(index - 1, 0));
  const onPointerDown = (e: React.PointerEvent) => {
    // Right-click (or any non-primary mouse button) is not a drag.
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Never hijack a drag that starts on a control — buttons, dots and
    // links must still receive their click.
    if ((e.target as HTMLElement).closest("button, a, input, select, textarea, summary")) return;
    dragRef.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, dx: 0, horizontal: null };
    // Mouse/pen drags select text by default — stop that at the source.
    // Touch is left alone: a swipe never selects, and cancelling a touch
    // pointerdown would also block the page scroll that starts here.
    if (e.pointerType !== "touch") e.preventDefault();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (d.horizontal === null && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
      d.horizontal = Math.abs(dx) > Math.abs(dy);
      if (d.horizontal) {
        // Only capture once we know it is a horizontal drag — a vertical
        // touch drag must stay free to scroll the page (pointercancel
        // then resets us). Capturing keeps tracking the drag even if the
        // pointer leaves the card mid-flick.
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Capture is best-effort; moves still arrive while over us.
        }
      }
    }
    if (d.horizontal) {
      d.dx = dx;
      setDragging(true);
    }
  };
  const endDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (d.horizontal && Math.abs(d.dx) >= 50) {
      if (d.dx < 0) next();
      else prev();
    }
  };
  const onPointerCancel = () => {
    dragRef.current = null;
    setDragging(false);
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
      className={`pf-carousel${dragging ? " pf-carousel-dragging" : ""}`}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={onPointerCancel}
      onDragStart={(e) => e.preventDefault()}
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
  return <span className="badge bg-warning text-dark ms-2">Premium — free in this Beta</span>;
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


// Focus trap for modal/drawer: initial focus inside, Tab/Shift+Tab cycle,
// Escape closes, focus returns to opener on close.
function useFocusTrap(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const root = ref.current;
    const focusables = () => Array.from(root?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) ?? []).filter((el) => el.offsetParent !== null);
    const first = focusables()[0];
    (first ?? root)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onCloseRef.current(); return; }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (!items.length) { e.preventDefault(); root?.focus(); return; }
      const firstEl = items[0], lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
      else if (!root?.contains(document.activeElement)) { e.preventDefault(); firstEl.focus(); }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      opener?.focus?.();
    };
  }, [open]); // onClose via ref: inline arrows must not retrigger trap on typing
  return ref;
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
  const trapRef = useFocusTrap(open, onClose);
  if (!open) return null;
  return (
    <div className="pf-modal-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div
        ref={trapRef}
        tabIndex={-1}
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
  const trapRef = useFocusTrap(open, onClose);
  if (!open) return null;
  return (
    <div className="pf-drawer-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div ref={trapRef} tabIndex={-1} className="pf-drawer" onClick={(e) => e.stopPropagation()}>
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
    const themeKey = storageKey("pilotfolio-theme");
    const saved = themeKey ? window.localStorage.getItem(themeKey) : null;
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
    const themeKey = storageKey("pilotfolio-theme");
    if (themeKey) { try { window.localStorage.setItem(themeKey, next); } catch { /* ignore */ } }
  };
  return (
    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={toggle} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
      {theme === "dark" ? "☀ Light" : "☾ Dark"}
    </button>
  );
}
