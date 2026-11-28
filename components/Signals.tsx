// Today's signals — all six strategies on the latest refresh closes.
"use client";

import React, { useMemo, useState } from "react";
import { DATA_AS_OF, REFRESH_RUN, STRATEGIES, TICKER_MAP, fmtPct, fmtPrice } from "../lib/data";
import { todaysSignals, Signal } from "../lib/engine";
import { usePaper } from "../lib/store";
import { Disclaimer, ModeNote, PremiumBadge, SectionTitle } from "./ui";

export default function Signals() {
  const { state, buy, buyBasket, toggleWatch } = usePaper();
  const [msg, setMsg] = useState("");
  const [basket, setBasket] = useState<Record<string, boolean>>({});
  const [watchInput, setWatchInput] = useState("");

  const all = useMemo(() => STRATEGIES.map((s) => ({ s, signals: todaysSignals(s.id, s.rule) })), []);

  const personalFlag = (sym: string): string | null => {
    if (state.mode !== "personal") return null;
    if (state.holdings[sym]) return "You hold this";
    if (state.watchlist.includes(sym)) return "On your watchlist";
    return null;
  };

  const basketItems = useMemo(() => {
    const items: { sym: string; weight: number; price: number }[] = [];
    for (const { signals } of all) {
      for (const sig of signals) {
        if (basket[`${sig.strategyId}:${sig.sym}`]) {
          items.push({ sym: sig.sym, weight: sig.targetWeight, price: sig.price });
        }
      }
    }
    return items;
  }, [basket, all]);

  const basketCost = useMemo(() => {
    // Cost preview: one full target-weight position per selected signal, sized on $100k paper value.
    let total = 0;
    for (const it of basketItems) {
      const qty = Math.floor((100000 * it.weight) / it.price);
      total += qty * it.price;
    }
    return total;
  }, [basketItems]);

  const buySignal = (sig: Signal) => {
    const qty = Math.max(1, Math.floor((100000 * sig.targetWeight) / sig.price));
    setMsg(buy(sig.sym, qty, `Today's signal — ${STRATEGY_MAP_NAME(sig.strategyId)}`));
  };

  return (
    <div>
      <SectionTitle
        title="Today's signals"
        sub={`Computed from the latest refresh closes — as of ${DATA_AS_OF} (refresh run ${REFRESH_RUN}). "Today" means today: each signal shows its as-of date, and "New today" means the name was not signalled on the previous trading day.`}
      />
      <Disclaimer />
      <ModeNote />
      {msg && (
        <div className="alert alert-info py-2" role="alert">
          {msg}
          <button type="button" className="btn-close float-end" aria-label="Close" onClick={() => setMsg("")} />
        </div>
      )}

      {all.map(({ s, signals }) => (
        <div className="card mb-3" key={s.id}>
          <div className="card-header d-flex justify-content-between align-items-center">
            <span>
              <strong>{s.name}</strong>
              {s.tier === "premium" && <PremiumBadge />}
              <span className="text-muted small ms-2">{s.tagline}</span>
            </span>
            <span className="small text-muted">Models: {s.models.join(", ")}</span>
          </div>
          <div className="table-responsive">
            <table className="table table-sm mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Stock</th>
                  <th className="text-end">Price</th>
                  <th className="text-end">6-mo momentum</th>
                  <th className="text-end">Target weight</th>
                  <th className="text-center">Model agreement</th>
                  <th>Rule basis</th>
                  <th className="text-end">Entry / Stop / Target</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {signals.map((sig) => {
                  const flag = personalFlag(sig.sym);
                  const key = `${sig.strategyId}:${sig.sym}`;
                  return (
                    <tr key={key}>
                      <td>
                        <strong>{sig.sym}</strong>{" "}
                        <span className="text-muted small">{TICKER_MAP[sig.sym].name}</span>
                        {sig.isNew && <span className="badge bg-info ms-1">New today</span>}
                        {flag && <span className="badge bg-secondary ms-1">{flag}</span>}
                      </td>
                      <td className="text-end">{fmtPrice(sig.price)}</td>
                      <td className={`text-end ${sig.mom6 >= 0 ? "text-success" : "text-danger"}`}>{fmtPct(sig.mom6, 1)}</td>
                      <td className="text-end">{fmtPct(sig.targetWeight, 1)}</td>
                      <td className="text-center">
                        {sig.agreement}/{sig.agreementTotal} models
                      </td>
                      <td className="small">
                        Ranked top-{s.rule.topN} by {s.rule.lookback}-mo momentum ({fmtPct(sig.mom6, 1)} over 6 mo,{" "}
                        {fmtPct(sig.mom3, 1)} over 3 mo). Stop {Math.round(s.rule.stopPct * 100)}% below entry; target is
                        2.5× the risk (R:R {sig.rr.toFixed(1)}).
                      </td>
                      <td className="text-end small">
                        {fmtPrice(sig.entry)} / <span className="text-danger">{fmtPrice(sig.stop)}</span> /{" "}
                        <span className="text-success">{fmtPrice(sig.target)}</span>
                      </td>
                      <td className="text-nowrap">
                        <button className="btn btn-sm btn-primary me-1" onClick={() => buySignal(sig)}>
                          Paper buy
                        </button>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          title="Add to basket"
                          checked={!!basket[key]}
                          onChange={(e) => setBasket((b) => ({ ...b, [key]: e.target.checked }))}
                        />{" "}
                        <span className="small">Basket</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      <div className="card mb-3">
        <div className="card-body">
          <h3 className="h6">Basket preview — total cost up front</h3>
          {basketItems.length === 0 ? (
            <p className="small text-muted mb-0">Tick “Basket” next to any signal above to add it here. The total cost is shown before you buy anything.</p>
          ) : (
            <>
              <ul className="small mb-2">
                {basketItems.map((it) => {
                  const qty = Math.floor((100000 * it.weight) / it.price);
                  return (
                    <li key={it.sym}>
                      {qty} × {it.sym} @ {fmtPrice(it.price)} = {fmtPrice(qty * it.price)}
                    </li>
                  );
                })}
              </ul>
              <p>
                <strong>Total cost: {fmtPrice(basketCost)}</strong>{" "}
                <span className="text-muted small">(paper cash available: {fmtPrice(state.cash)})</span>
              </p>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const items = basketItems.map((it) => ({ sym: it.sym, weight: it.weight }));
                  setMsg(buyBasket(items, "Basket buy from Today's signals"));
                  setBasket({});
                }}
              >
                Paper buy basket
              </button>
            </>
          )}
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-body">
          <h3 className="h6">Watchlist</h3>
          <p className="small text-muted">
            In Personal mode, watchlist names are flagged on signals. In Shared mode the flags are hidden.
          </p>
          <div className="mb-2">
            {state.watchlist.map((sym) => (
              <span key={sym} className="badge bg-light text-dark border me-1 mb-1">
                {sym}{" "}
                <button type="button" className="btn-close btn-close-sm" aria-label={`Remove ${sym}`} onClick={() => toggleWatch(sym)} />
              </span>
            ))}
            {state.watchlist.length === 0 && <span className="small text-muted">Watchlist is empty.</span>}
          </div>
          <div className="input-group input-group-sm" style={{ maxWidth: 320 }}>
            <input
              className="form-control"
              placeholder="Add ticker, e.g. NVDA"
              value={watchInput}
              onChange={(e) => setWatchInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter" && TICKER_MAP[watchInput]) {
                  toggleWatch(watchInput);
                  setWatchInput("");
                }
              }}
            />
            <button
              className="btn btn-outline-primary"
              disabled={!TICKER_MAP[watchInput]}
              onClick={() => {
                toggleWatch(watchInput);
                setWatchInput("");
              }}
            >
              Add
            </button>
          </div>
          <p className="small text-muted mt-2 mb-0">Universe: {Object.keys(TICKER_MAP).join(", ")}.</p>
        </div>
      </div>
    </div>
  );
}

function STRATEGY_MAP_NAME(id: string): string {
  const s = STRATEGIES.find((x) => x.id === id);
  return s ? s.name : id;
}
