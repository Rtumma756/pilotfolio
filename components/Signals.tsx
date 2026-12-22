// Signals (sample) — all six strategies on the last bundled sample month
// (Oct 2026 closes; snapshot Nov 25, 2026 — stale, not live, no daily refresh).
// Basket preview lives in a modal with the total cost up front; every
// action confirms with a toast.
"use client";

import React, { useMemo, useState } from "react";
import { DATA_AS_OF, STRATEGIES, TICKER_MAP, fmtMoney, fmtPct, fmtPrice, lastClose } from "../lib/data";
import { todaysSignals, Signal, worstDrawdown } from "../lib/engine";
import { usePaper } from "../lib/store";
import { Disclaimer, Modal, ModeNote, PremiumBadge, SectionTitle, useToast } from "./ui";

export default function Signals() {
  const { state, buy, buyBasket, toggleWatch } = usePaper();
  const toast = useToast();
  const [basket, setBasket] = useState<Record<string, boolean>>({});
  const [basketOpen, setBasketOpen] = useState(false);
  const [pendingBuy, setPendingBuy] = useState<Signal | null>(null);
  const [watchInput, setWatchInput] = useState("");

  const all = useMemo(() => STRATEGIES.map((s) => ({ s, signals: todaysSignals(s.id, s.rule) })), []);

  // Loss-limit honesty, in the app's own numbers — the same computed value
  // the leaderboard uses (worst peak-to-valley fall across the six backtests).
  const worst = useMemo(() => worstDrawdown(), []);

  const personalFlag = (sym: string): string | null => {
    if (state.mode !== "personal") return null;
    if (state.holdings[sym]) return "You hold this";
    if (state.watchlist.includes(sym)) return "On your watchlist";
    return null;
  };

  const basketItems = useMemo(() => {
    const items: { sym: string; weight: number; price: number; strategyId: string }[] = [];
    for (const { signals } of all) {
      for (const sig of signals) {
        if (basket[`${sig.strategyId}:${sig.sym}`]) {
          items.push({ sym: sig.sym, weight: sig.targetWeight, price: lastClose(sig.sym), strategyId: sig.strategyId });
        }
      }
    }
    return items;
  }, [basket, all]);

  const basketCost = useMemo(() => {
    let total = 0;
    for (const it of basketItems) {
      const qty = Math.floor((100000 * it.weight) / it.price);
      total += qty * it.price;
    }
    return total;
  }, [basketItems]);

  const pendingQty = pendingBuy ? Math.max(1, Math.floor((100000 * pendingBuy.targetWeight) / lastClose(pendingBuy.sym))) : 0;
  const pendingPrice = pendingBuy ? lastClose(pendingBuy.sym) : 0;
  const pendingCost = pendingQty * pendingPrice;
  const confirmBuySignal = () => {
    if (!pendingBuy) return;
    const msg = buy(pendingBuy.sym, pendingQty, `Sample signal (as of Nov 25, 2026) — ${STRATEGY_MAP_NAME(pendingBuy.strategyId)}`);
    toast(msg, msg.startsWith("Bought") ? "success" : "danger");
    setPendingBuy(null);
  };

  const toggleBasket = (key: string, sym: string) => {
    setBasket((b) => {
      const next = { ...b, [key]: !b[key] };
      return next;
    });
    toast(
      basket[key] ? `${sym} removed from the basket.` : `${sym} added to the basket — review it below before buying.`,
      "info"
    );
  };

  return (
    <div>
      <SectionTitle
        title="Signals (sample) — as of Nov 25, 2026"
        sub={`Bundled sample snapshot as of ${DATA_AS_OF} — stale, not live, no daily refresh. Prices are the Oct 2026 sample closes. “New vs prior month” means the name was not signalled on the prior sample month (Sep 2026).`}
      />
      <Disclaimer />
      <ModeNote />
      <div className="alert alert-warning py-2" role="alert">
        <strong>Loss-limit honesty:</strong> the stop on each signal is <strong>per trade</strong> — it
        sells one position, it does not cap what a strategy can lose overall. {worst.s.name} still fell{" "}
        <strong>{fmtPct(worst.bt.maxDD)}</strong> peak-to-valley even though its stop fired{" "}
        <strong>{worst.bt.stopExits} times</strong> — a rule that re-enters the next month can lose
        again. Stops are checked at the month-end close, so a trade's loss can exceed
        the stop % when a month gaps down; see the Stress view in the History Lab.
      </div>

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
                  <th className="text-end">Sample close (Oct 2026)</th>
                  <th className="text-end">{s.rule.lookback}-mo momentum (ranking basis)</th>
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
                        {sig.isNew && <span className="badge bg-info ms-1">New vs prior month</span>}
                        {flag && <span className="badge bg-secondary ms-1">{flag}</span>}
                      </td>
                      <td className="text-end">{fmtPrice(lastClose(sig.sym))}</td>
                      <td className={`text-end ${(s.rule.lookback === 12 ? sig.mom12 : s.rule.lookback === 3 ? sig.mom3 : sig.mom6) >= 0 ? "text-success" : "text-danger"}`}>{fmtPct(s.rule.lookback === 12 ? sig.mom12 : s.rule.lookback === 3 ? sig.mom3 : sig.mom6, 1)}</td>
                      <td className="text-end">{fmtPct(sig.targetWeight, 1)}</td>
                      <td className="text-center">
                        {sig.agreement}/{sig.agreementTotal} models
                      </td>
                      <td className="small">
                        Ranked top-{s.rule.topN} by {s.rule.lookback}-mo momentum
                        ({fmtPct(s.rule.lookback === 12 ? sig.mom12 : s.rule.lookback === 3 ? sig.mom3 : sig.mom6, 1)} over {s.rule.lookback} mo;
                        context {fmtPct(sig.mom6, 1)} over 6 mo, {fmtPct(sig.mom3, 1)} over 3 mo).
                        Stop {Math.round(s.rule.stopPct * 100)}% below entry; target is
                        2.5× the risk (R:R {sig.rr.toFixed(1)}).
                      </td>
                      <td className="text-end small">
                        {fmtPrice(sig.entry)} / <span className="text-danger">{fmtPrice(sig.stop)}</span> /{" "}
                        <span className="text-success">{fmtPrice(sig.target)}</span>
                      </td>
                      <td className="text-nowrap no-print">
                        <button className="btn btn-sm btn-primary me-1" onClick={() => setPendingBuy(sig)}>
                          Paper buy
                        </button>
                        <label className="pf-check-target" title="Add to basket">
                          <input
                            type="checkbox"
                            className="form-check-input"
                            aria-label={`Add ${sig.sym} to basket`}
                            checked={!!basket[key]}
                            onChange={() => toggleBasket(key, sig.sym)}
                          />
                          <span className="small">Basket</span>
                        </label>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {/* Sticky basket bar — total cost up front, opens the preview modal */}
      {basketItems.length > 0 && (
        <div className="pf-basket-bar no-print">
          <div className="card shadow border-primary">
            <div className="card-body py-2 d-flex flex-wrap align-items-center gap-2">
              <strong>
                {basketItems.length} signal{basketItems.length > 1 ? "s" : ""} in basket — total cost {fmtPrice(basketCost)}
              </strong>
              <span className="small text-muted">Paper cash available: {fmtPrice(state.cash)}</span>
              <span className="ms-auto d-flex gap-2">
                <button className="btn btn-sm btn-outline-secondary" onClick={() => { setBasket({}); toast("Basket cleared.", "info"); }}>
                  Clear
                </button>
                <button className="btn btn-sm btn-primary" onClick={() => setBasketOpen(true)}>
                  Review basket
                </button>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Confirm single paper buy — confirm-first, never instant */}
      <Modal
        open={pendingBuy !== null}
        onClose={() => setPendingBuy(null)}
        title={pendingBuy ? `Confirm paper buy — ${pendingBuy.sym}` : "Confirm paper buy"}
        footer={
          <>
            <button type="button" className="btn btn-outline-secondary" onClick={() => setPendingBuy(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={!pendingBuy || pendingCost > state.cash} onClick={confirmBuySignal}>
              Confirm paper buy — {fmtMoney(pendingCost)}
            </button>
          </>
        }
      >
        {pendingBuy && (
          <>
            <div className="alert alert-light border mb-0">
              <div className="d-flex justify-content-between"><span>Shares</span><strong>{pendingQty} × {pendingBuy.sym}</strong></div>
              <div className="d-flex justify-content-between"><span>Sample close (Oct 2026; snapshot Nov 25, 2026 — stale)</span><strong>{fmtPrice(pendingPrice)}</strong></div>
              <div className="d-flex justify-content-between"><span>Total cost</span><strong>{fmtMoney(pendingCost)}</strong></div>
              <div className="d-flex justify-content-between"><span>Paper cash available</span><strong>{fmtMoney(state.cash)}</strong></div>
              <div className="d-flex justify-content-between"><span>Cash after this buy</span><strong className={state.cash - pendingCost < 0 ? "text-danger" : ""}>{fmtMoney(state.cash - pendingCost)}</strong></div>
            </div>
            {pendingCost > state.cash && <div className="alert alert-danger py-2 mt-3 mb-0" role="alert">Not enough paper cash for this buy.</div>}
            <p className="small text-muted mt-3 mb-0">Paper-only — this places no live order and touches no real money. Not investment advice.</p>
          </>
        )}
      </Modal>

      {/* Basket preview modal */}
      <Modal
        open={basketOpen}
        onClose={() => setBasketOpen(false)}
        title="Basket preview — total cost up front"
        footer={
          <>
            <button type="button" className="btn btn-outline-secondary" onClick={() => setBasketOpen(false)}>Keep editing</button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={basketItems.length === 0 || basketCost > state.cash}
              onClick={() => {
                const items = basketItems.map((it) => ({ sym: it.sym, weight: it.weight }));
                const msg = buyBasket(items, "Basket buy from sample signals (as of Nov 25, 2026)");
                toast(msg, msg.startsWith("Basket bought") ? "success" : "danger");
                setBasket({});
                setBasketOpen(false);
              }}
            >
              Paper buy basket — {fmtPrice(basketCost)}
            </button>
          </>
        }
      >
        {basketItems.length === 0 ? (
          <p className="small text-muted mb-0">Tick “Basket” next to any signal above to add it here. The total cost is shown before you buy anything.</p>
        ) : (
          <>
            <ul className="small mb-2">
              {basketItems.map((it) => {
                const qty = Math.floor((100000 * it.weight) / it.price);
                return (
                  <li key={`${it.strategyId}:${it.sym}`}>
                    {qty} × {it.sym} @ {fmtPrice(it.price)} = {fmtPrice(qty * it.price)}{" "}
                    <span className="text-muted">({STRATEGY_MAP_NAME(it.strategyId)})</span>
                  </li>
                );
              })}
            </ul>
            <div className="alert alert-light border mb-0">
              <div className="d-flex justify-content-between"><span>Total cost</span><strong>{fmtPrice(basketCost)}</strong></div>
              <div className="d-flex justify-content-between"><span>Paper cash available</span><strong>{fmtPrice(state.cash)}</strong></div>
              <div className="d-flex justify-content-between"><span>Cash after this basket</span><strong className={state.cash - basketCost < 0 ? "text-danger" : ""}>{fmtPrice(state.cash - basketCost)}</strong></div>
            </div>
            {basketCost > state.cash && (
              <div className="alert alert-danger py-2 mt-3 mb-0" role="alert">
                This basket costs more than your paper cash. Remove a signal or buy fewer items.
              </div>
            )}
            <p className="small text-muted mt-3 mb-0">Paper-only — this places no live order and touches no real money.</p>
          </>
        )}
      </Modal>

      <div className="card mb-3">
        <div className="card-body">
          <h3 className="h6">Watchlist</h3>
          {state.mode === "shared" ? (
            <p className="small text-muted mb-0">
              In Shared mode no personal watchlist is shown — every panel is the same for everyone.
            </p>
          ) : (
            <>
          <p className="small text-muted">
            In Personal mode, watchlist names are flagged on signals. In Shared mode the flags are hidden.
          </p>          <div className="mb-2">
            {state.watchlist.map((sym) => (
              <span key={sym} className="badge bg-light text-dark border me-1 mb-1">
                {sym}{" "}
                <button type="button" className="btn-close btn-close-sm" aria-label={`Remove ${sym}`} onClick={() => { toggleWatch(sym); toast(`${sym} removed from your watchlist.`, "info"); }} />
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
                  toast(`${watchInput} added to your watchlist.`, "success");
                  setWatchInput("");
                }
              }}
            />
            <button
              className="btn btn-outline-primary"
              disabled={!TICKER_MAP[watchInput]}
              onClick={() => {
                toggleWatch(watchInput);
                toast(`${watchInput} added to your watchlist.`, "success");
                setWatchInput("");
              }}
            >
              Add
            </button>
          </div>
            </>
          )}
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
