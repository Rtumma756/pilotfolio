// ---------------------------------------------------------------------------
// Strategy Lab — paper account store (client-side only, localStorage).
// Virtual $100,000. Paper-only: no live orders, no broker, no real money.
// ---------------------------------------------------------------------------
"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { lastClose } from "./data";
import { storageKey } from "./data-env.mjs";
import { prepareGttCheck } from "./gtt";
import type { GttOrder, Holding, PaperTrade } from "./gtt";

export type { GttOrder, Holding, PaperTrade };

export interface PaperState {
  cash: number;
  holdings: Record<string, Holding>;
  gtt: GttOrder[];
  trades: PaperTrade[];
  watchlist: string[];
  mode: "personal" | "shared";
  realised: number; // realised P&L vs $100k start, from sells
}

const START_CASH = 100000;
const KEY = "pilotfolio-paper-v1";

const DEFAULT_STATE: PaperState = {
  cash: START_CASH,
  holdings: {},
  gtt: [],
  trades: [],
  watchlist: ["NVDA", "MSFT"],
  mode: "personal",
  realised: 0,
};

function load(): PaperState {
  // Isolation: production keeps the legacy KEY; Preview/Development get
  // their own namespace; ambiguous env fails closed (null key = read and
  // write nothing, fresh paper account in memory only).
  const key = storageKey(KEY);
  if (!key) return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PaperState>;
    // Stored JSON is untrusted input: only accept well-typed fields, so a
    // corrupted/tampered value cannot crash the app or invent balances.
    const num = (v: unknown, fallback: number) =>
      typeof v === "number" && Number.isFinite(v) ? v : fallback;
    // Entry-level validation (2026-12-26): container types alone let
    // a corrupted holding/order/trade through to NaN balances and
    // render crashes. Keep only well-typed entries; drop the rest.
    const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
    const holdings: Record<string, Holding> = {};
    if (parsed.holdings && typeof parsed.holdings === "object" && !Array.isArray(parsed.holdings)) {
      for (const [k, h] of Object.entries(parsed.holdings as Record<string, unknown>)) {
        const v = h as Partial<Holding> | null;
        if (v && typeof v.sym === "string" && fin(v.shares) && fin(v.avgCost)) {
          holdings[k] = { sym: v.sym, shares: v.shares, avgCost: v.avgCost };
        }
      }
    }
    const gtt = (Array.isArray(parsed.gtt) ? parsed.gtt : []).filter(
      (g): g is GttOrder =>
        !!g && typeof g.id === "string" && typeof g.sym === "string" &&
        fin(g.qty) && fin(g.trigger) && fin(g.target) && fin(g.stop) &&
        typeof g.status === "string" && typeof g.createdAt === "string",
    ).map((g) => ({ ...g, note: typeof g.note === "string" ? g.note : "" }));
    const trades = (Array.isArray(parsed.trades) ? parsed.trades : []).filter(
      (t): t is PaperTrade =>
        !!t && typeof t.id === "string" && typeof t.sym === "string" &&
        (t.side === "BUY" || t.side === "SELL") && fin(t.qty) && fin(t.price) &&
        typeof t.at === "string",
    ).map((t) => ({ ...t, reason: typeof t.reason === "string" ? t.reason : "" }));
    return {
      cash: num(parsed.cash, DEFAULT_STATE.cash),
      holdings,
      gtt,
      trades,
      watchlist: Array.isArray(parsed.watchlist)
        ? parsed.watchlist.filter((s): s is string => typeof s === "string")
        : DEFAULT_STATE.watchlist,
      mode: parsed.mode === "shared" ? "shared" : "personal",
      realised: num(parsed.realised, 0),
    };
  } catch {
    return DEFAULT_STATE;
  }
}

interface PaperCtx {
  state: PaperState;
  buy: (sym: string, qty: number, reason: string) => string;
  sell: (sym: string, qty: number, reason: string) => string;
  buyBasket: (items: { sym: string; weight: number }[], reason: string) => string;
  addGtt: (sym: string, qty: number, trigger: number, reason: string) => string;
  cancelGtt: (id: string) => void;
  checkTriggers: () => string[];
  toggleWatch: (sym: string) => void;
  setMode: (m: "personal" | "shared") => void;
  reset: () => void;
  portfolioValue: number;
  invested: number;
  unrealised: number;
}

const Ctx = createContext<PaperCtx | null>(null);

export function PaperProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PaperState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(load());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) {
      const key = storageKey(KEY);
      if (!key) return; // ambiguous env: fail closed, persist nothing
      try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* ignore */ }
    }
  }, [state, hydrated]);

  const portfolioValue = useMemo(() => {
    let v = state.cash;
    for (const h of Object.values(state.holdings)) v += h.shares * lastClose(h.sym);
    return v;
  }, [state]);

  const invested = useMemo(() => {
    let v = 0;
    for (const h of Object.values(state.holdings)) v += h.shares * h.avgCost;
    return v;
  }, [state]);

  const unrealised = useMemo(() => {
    let v = 0;
    for (const h of Object.values(state.holdings)) v += h.shares * (lastClose(h.sym) - h.avgCost);
    return v;
  }, [state]);

  const buy = (sym: string, qty: number, reason: string): string => {
    const price = lastClose(sym);
    const cost = price * qty;
    if (qty <= 0) return "Quantity must be above zero.";
    if (cost > state.cash) return `Not enough paper cash: need $${cost.toFixed(2)}, have $${state.cash.toFixed(2)}.`;
    const prev = state.holdings[sym];
    const holding: Holding = prev
      ? { sym, shares: prev.shares + qty, avgCost: (prev.shares * prev.avgCost + cost) / (prev.shares + qty) }
      : { sym, shares: qty, avgCost: price };
    setState((s) => ({
      ...s,
      cash: s.cash - cost,
      holdings: { ...s.holdings, [sym]: holding },
      trades: [{ id: `t${Date.now()}`, sym, side: "BUY", qty, price, at: new Date().toISOString(), reason }, ...s.trades],
    }));
    return `Bought ${qty} ${sym} @ $${price.toFixed(2)} (paper).`;
  };

  const sell = (sym: string, qty: number, reason: string): string => {
    const prev = state.holdings[sym];
    if (!prev || prev.shares < qty) return `You hold ${prev ? prev.shares : 0} ${sym} — cannot sell ${qty}.`;
    const price = lastClose(sym);
    const proceeds = price * qty;
    const realisedDelta = (price - prev.avgCost) * qty;
    const remaining = prev.shares - qty;
    const holdings = { ...state.holdings };
    if (remaining <= 0) delete holdings[sym];
    else holdings[sym] = { ...prev, shares: remaining };
    setState((s) => ({
      ...s,
      cash: s.cash + proceeds,
      realised: s.realised + realisedDelta,
      holdings,
      trades: [{ id: `t${Date.now()}`, sym, side: "SELL", qty, price, at: new Date().toISOString(), reason }, ...s.trades],
    }));
    return `Sold ${qty} ${sym} @ $${price.toFixed(2)} (paper). Realised ${realisedDelta >= 0 ? "+" : ""}$${realisedDelta.toFixed(2)} on this sale.`;
  };

  const buyBasket = (items: { sym: string; weight: number }[], reason: string): string => {
    // Spend up to the available cash, split by weight, whole shares only.
    let remaining = state.cash;
    const fills: string[] = [];
    const holdings = { ...state.holdings };
    const trades: PaperTrade[] = [];
    for (const item of items) {
      const price = lastClose(item.sym);
      const budget = state.cash * item.weight;
      const qty = Math.floor(budget / price);
      if (qty <= 0) continue;
      const cost = qty * price;
      if (cost > remaining) continue;
      remaining -= cost;
      const prev = holdings[item.sym];
      holdings[item.sym] = prev
        ? { sym: item.sym, shares: prev.shares + qty, avgCost: (prev.shares * prev.avgCost + cost) / (prev.shares + qty) }
        : { sym: item.sym, shares: qty, avgCost: price };
      trades.push({ id: `t${Date.now()}-${item.sym}`, sym: item.sym, side: "BUY", qty, price, at: new Date().toISOString(), reason });
      fills.push(`${qty} ${item.sym}`);
    }
    if (fills.length === 0) return "Basket could not be filled with the cash available (whole shares only).";
    setState((s) => ({ ...s, cash: remaining, holdings, trades: [...trades, ...s.trades] }));
    return `Basket bought (paper): ${fills.join(", ")}.`;
  };

  const addGtt = (sym: string, qty: number, trigger: number, reason: string): string => {
    const price = lastClose(sym);
    const target = +(trigger * 1.3).toFixed(2);
    const stop = +(trigger * 0.88).toFixed(2);
    const order: GttOrder = {
      id: `g${Date.now()}`,
      sym, qty, trigger, target, stop,
      status: "armed",
      createdAt: new Date().toISOString(),
      note: reason || `GTT on ${sym}: buy ${qty} if price reaches $${trigger.toFixed(2)} (last close $${price.toFixed(2)}). Paired target $${target.toFixed(2)} / stop $${stop.toFixed(2)}.`,
    };
    setState((s) => ({ ...s, gtt: [order, ...s.gtt] }));
    return `GTT armed for ${sym}: buy ${qty} at $${trigger.toFixed(2)} with target $${target.toFixed(2)} and stop $${stop.toFixed(2)}.`;
  };

  const cancelGtt = (id: string) => {
    setState((s) => ({ ...s, gtt: s.gtt.map((g) => (g.id === id ? { ...g, status: "cancelled" as const } : g)) }));
  };

  const checkTriggers = (): string[] => {
    // Pure state machine in lib/gtt.ts. Messages are computed
    // synchronously from the current render state (filling them
    // inside the setState updater would rely on React's eager-state
    // path), and the prepared transition is applied inside the
    // updater only if the state is still that exact object — so a
    // stale/double call can never clobber an intervening money
    // update. On the reachable click path state is unchanged, so
    // behaviour is identical to applying the result directly.
    const check = prepareGttCheck(state, lastClose);
    setState((s) => {
      const r = check.apply(s);
      return r === s ? s : { ...s, cash: r.cash, holdings: r.holdings, gtt: r.gtt, trades: r.trades, realised: r.realised };
    });
    return check.messages.length ? check.messages : ["No GTT triggers hit at the bundled sample closes (Oct 2026; snapshot Nov 25, 2026 — stale)."];
  };

  const toggleWatch = (sym: string) => {
    setState((s) => ({
      ...s,
      watchlist: s.watchlist.includes(sym) ? s.watchlist.filter((x) => x !== sym) : [...s.watchlist, sym],
    }));
  };

  const setMode = (m: "personal" | "shared") => setState((s) => ({ ...s, mode: m }));
  const reset = () => setState(DEFAULT_STATE);

  return (
    <Ctx.Provider value={{ state, buy, sell, buyBasket, addGtt, cancelGtt, checkTriggers, toggleWatch, setMode, reset, portfolioValue, invested, unrealised }}>
      {children}
    </Ctx.Provider>
  );
}

export function usePaper(): PaperCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePaper must be used inside PaperProvider");
  return ctx;
}

export { START_CASH };
