// Paper account — virtual $100k, one-tap trades, GTT orders, replay, journal.
// Trades and GTT orders are placed through modal tickets with live previews
// and inline validation; every action confirms with a toast.
"use client";

import React, { useMemo, useState } from "react";
import { ACCOUNT_TYPES, MONTH_LABELS, TICKERS, fmtMoney, fmtPct, fmtPrice, lastClose } from "../lib/data";
import { backtest } from "../lib/engine";
import { usePaper } from "../lib/store";
import { Disclaimer, Modal, ModeNote, SectionTitle, Stat, useToast } from "./ui";
import { EquityChart } from "./charts";
import { STRATEGIES } from "../lib/data";

export default function Paper() {
  const { state, buy, sell, addGtt, cancelGtt, checkTriggers, reset, portfolioValue, invested, unrealised } = usePaper();
  const toast = useToast();
  const [tradeOpen, setTradeOpen] = useState(false);
  const [tradeSym, setTradeSym] = useState("NVDA");
  const [tradeQty, setTradeQty] = useState(5);
  const [gttOpen, setGttOpen] = useState(false);
  const [gttSym, setGttSym] = useState("NVDA");
  const [gttQty, setGttQty] = useState(5);
  const [gttTrigger, setGttTrigger] = useState(190);
  const [resetOpen, setResetOpen] = useState(false);
  const [replayStrategy, setReplayStrategy] = useState("growth-momentum");
  const [replayMonth, setReplayMonth] = useState(24);

  const totalReturn = portfolioValue / 100000 - 1;
  const replay = useMemo(() => {
    const s = STRATEGIES.find((x) => x.id === replayStrategy) ?? STRATEGIES[1];
    return backtest(s.rule);
  }, [replayStrategy]);
  const replayValue = replay.curve[replayMonth];

  const toastResult = (msg: string) => {
    const ok = /^(Bought|Sold|Basket|GTT)/.test(msg);
    toast(msg, ok ? "success" : "danger");
  };

  // Trade ticket preview
  const tradePrice = lastClose(tradeSym);
  const tradeCost = tradePrice * tradeQty;
  const tradeError =
    tradeQty < 1 ? "Shares must be at least 1." : tradeCost > state.cash ? `Not enough paper cash — need ${fmtMoney(tradeCost)}, have ${fmtMoney(state.cash)}.` : "";

  // GTT ticket preview
  const gttTarget = +(gttTrigger * 1.3).toFixed(2);
  const gttStop = +(gttTrigger * 0.88).toFixed(2);
  const gttError =
    gttQty < 1 ? "Shares must be at least 1." : gttTrigger <= 0 ? "Trigger price must be above $0." : "";

  return (
    <div>
      <SectionTitle
        title="Paper account — virtual $100,000"
        sub="Paper-only. Nothing here places a live order or touches real money. Holdings are valued at the latest bundled closes (Nov 25, 2026)."
      />
      <Disclaimer />
      <ModeNote />

      <div className="row row-cols-2 row-cols-md-4 g-2 mb-3">
        <Stat label="Portfolio value" value={fmtMoney(portfolioValue)} sub={`Total return ${fmtPct(totalReturn)}`} tone={totalReturn >= 0 ? "good" : "bad"} />
        <Stat label="Cash" value={fmtMoney(state.cash)} sub="Paper cash available" />
        <Stat label="Invested (at cost)" value={fmtMoney(invested)} sub="Sum of average costs" />
        <Stat label="Unrealised P&L" value={fmtMoney(unrealised)} sub={`Realised P&L ${fmtMoney(state.realised)}`} tone={unrealised >= 0 ? "good" : "bad"} />
      </div>

      <div className="card mb-3">
        <div className="card-header d-flex justify-content-between align-items-center">
          <strong>Holdings</strong>
          <span className="no-print">
            <button className="btn btn-sm btn-primary me-2" onClick={() => setTradeOpen(true)}>New paper trade</button>
            <button className="btn btn-sm btn-outline-secondary" onClick={() => setResetOpen(true)}>Reset account</button>
          </span>
        </div>
        <div className="table-responsive">
          <table className="table table-sm mb-0 align-middle">
            <thead className="table-light">
              <tr><th>Stock</th><th className="text-end">Shares</th><th className="text-end">Avg cost</th><th className="text-end">Last close</th><th className="text-end">Value</th><th className="text-end">Unrealised</th><th></th></tr>
            </thead>
            <tbody>
              {Object.values(state.holdings).length === 0 && (
                <tr><td colSpan={7} className="text-muted small">No holdings yet — buy from Today&apos;s signals, or use “New paper trade” above.</td></tr>
              )}
              {Object.values(state.holdings).map((h) => {
                const px = lastClose(h.sym);
                const val = h.shares * px;
                const pnl = h.shares * (px - h.avgCost);
                return (
                  <tr key={h.sym}>
                    <td><strong>{h.sym}</strong></td>
                    <td className="text-end">{h.shares}</td>
                    <td className="text-end">{fmtPrice(h.avgCost)}</td>
                    <td className="text-end">{fmtPrice(px)}</td>
                    <td className="text-end">{fmtMoney(val)}</td>
                    <td className={`text-end ${pnl >= 0 ? "text-success" : "text-danger"}`}>{fmtMoney(pnl)}</td>
                    <td>
                      <button className="btn btn-sm btn-outline-danger no-print" onClick={() => toastResult(sell(h.sym, h.shares, "Manual sell from paper account"))}>
                        Sell all
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Trade ticket modal */}
      <Modal
        open={tradeOpen}
        onClose={() => setTradeOpen(false)}
        title="New paper trade"
        footer={
          <>
            <button type="button" className="btn btn-outline-secondary" onClick={() => setTradeOpen(false)}>Cancel</button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!!tradeError}
              onClick={() => {
                toastResult(buy(tradeSym, tradeQty, "Paper buy from trade ticket"));
                setTradeOpen(false);
              }}
            >
              Confirm paper buy
            </button>
          </>
        }
      >
        <div className="mb-3">
          <label className="form-label" htmlFor="trade-sym">Stock</label>
          <select id="trade-sym" className="form-select" value={tradeSym} onChange={(e) => setTradeSym(e.target.value)}>
            {TICKERS.map((t) => (
              <option key={t.sym} value={t.sym}>{t.sym} — {fmtPrice(lastClose(t.sym))}</option>
            ))}
          </select>
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="trade-qty">Shares</label>
          <input id="trade-qty" type="number" className="form-control" min={1} value={tradeQty} onChange={(e) => setTradeQty(Math.max(0, Number(e.target.value) || 0))} />
        </div>
        <div className="alert alert-light border mb-0">
          <div className="d-flex justify-content-between"><span>Price</span><strong>{fmtPrice(tradePrice)}</strong></div>
          <div className="d-flex justify-content-between"><span>Total cost</span><strong>{fmtMoney(tradeCost)}</strong></div>
          <div className="d-flex justify-content-between"><span>Cash after this buy</span><strong className={state.cash - tradeCost < 0 ? "text-danger" : ""}>{fmtMoney(state.cash - tradeCost)}</strong></div>
        </div>
        {tradeError && <div className="alert alert-danger py-2 mt-3 mb-0" role="alert">{tradeError}</div>}
        <p className="small text-muted mt-3 mb-0">Paper-only — this places no live order and touches no real money.</p>
      </Modal>

      {/* Reset confirmation modal */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset paper account?"
        footer={
          <>
            <button type="button" className="btn btn-outline-secondary" onClick={() => setResetOpen(false)}>Keep my account</button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                reset();
                setResetOpen(false);
                toast("Paper account reset to $100,000.", "info");
              }}
            >
              Reset to $100,000
            </button>
          </>
        }
      >
        <p className="mb-0">This clears all holdings, GTT orders and trades and returns the paper account to $100,000 cash. This cannot be undone.</p>
      </Modal>

      <div className="card mb-3">
        <div className="card-header d-flex justify-content-between align-items-center">
          <strong>GTT orders — good-til-triggered, with paired target + stop</strong>
          <span className="no-print">
            <button className="btn btn-sm btn-primary me-2" onClick={() => setGttOpen(true)}>New GTT order</button>
            <button className="btn btn-sm btn-outline-primary" onClick={() => toastResult(checkTriggers().join(" "))}>Check triggers now</button>
          </span>
        </div>
        <div className="card-body">
          <p className="small text-muted">
            A GTT order waits until the price reaches your trigger, then buys — with a target
            (take profit) and a stop (12% stop-loss) already paired, like Zerodha GTT / OCO
            orders that can live up to a year. “Check triggers now” evaluates every armed
            order against the latest bundled closes. This is a simulation: no broker is involved.
          </p>
          {state.gtt.length === 0 ? (
            <p className="small text-muted mb-0">No GTT orders yet — arm one with “New GTT order”.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm mb-0 align-middle">
                <thead className="table-light">
                  <tr><th>Order</th><th className="text-end">Trigger</th><th className="text-end">Target</th><th className="text-end">Stop</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                  {state.gtt.map((g) => (
                    <tr key={g.id}>
                      <td><strong>{g.sym}</strong> × {g.qty}<div className="small text-muted">{g.note}</div></td>
                      <td className="text-end">{fmtPrice(g.trigger)}</td>
                      <td className="text-end text-success">{fmtPrice(g.target)}</td>
                      <td className="text-end text-danger">{fmtPrice(g.stop)}</td>
                      <td>
                        <span className={`badge ${g.status === "armed" ? "bg-info" : g.status === "filled" ? "bg-primary" : g.status === "target-hit" ? "bg-success" : g.status === "stop-hit" ? "bg-danger" : "bg-secondary"}`}>
                          {g.status}
                        </span>
                      </td>
                      <td>{g.status === "armed" && <button className="btn btn-sm btn-outline-secondary no-print" onClick={() => { cancelGtt(g.id); toast(`GTT order for ${g.sym} cancelled.`, "info"); }}>Cancel</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* GTT order modal */}
      <Modal
        open={gttOpen}
        onClose={() => setGttOpen(false)}
        title="New GTT order"
        footer={
          <>
            <button type="button" className="btn btn-outline-secondary" onClick={() => setGttOpen(false)}>Cancel</button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!!gttError}
              onClick={() => {
                toastResult(addGtt(gttSym, gttQty, gttTrigger, "Manual GTT"));
                setGttOpen(false);
              }}
            >
              Arm GTT order
            </button>
          </>
        }
      >
        <div className="row g-2 mb-3">
          <div className="col-6">
            <label className="form-label" htmlFor="gtt-sym">Stock</label>
            <select id="gtt-sym" className="form-select" value={gttSym} onChange={(e) => setGttSym(e.target.value)}>
              {TICKERS.map((t) => (
                <option key={t.sym} value={t.sym}>{t.sym} — {fmtPrice(lastClose(t.sym))}</option>
              ))}
            </select>
          </div>
          <div className="col-6">
            <label className="form-label" htmlFor="gtt-qty">Shares</label>
            <input id="gtt-qty" type="number" className="form-control" min={1} value={gttQty} onChange={(e) => setGttQty(Math.max(0, Number(e.target.value) || 0))} />
          </div>
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="gtt-trigger">Trigger price ($) — buy when the price reaches this</label>
          <input id="gtt-trigger" type="number" className="form-control" step={1} value={gttTrigger} onChange={(e) => setGttTrigger(Number(e.target.value) || 0)} />
          <div className="form-text">Last close for {gttSym} is {fmtPrice(lastClose(gttSym))}.</div>
        </div>
        <div className="alert alert-light border mb-0">
          <div className="d-flex justify-content-between"><span>Paired target (take profit)</span><strong className="text-success">{fmtPrice(gttTarget)}</strong></div>
          <div className="d-flex justify-content-between"><span>Paired stop (12% stop-loss)</span><strong className="text-danger">{fmtPrice(gttStop)}</strong></div>
          <div className="d-flex justify-content-between"><span>Estimated cost if triggered (at trigger price)</span><strong>{fmtMoney(gttTrigger * gttQty)}</strong></div>
        </div>
        {gttError && <div className="alert alert-danger py-2 mt-3 mb-0" role="alert">{gttError}</div>}
        <p className="small text-muted mt-3 mb-0">Paper-only simulation. The order stays armed until you check triggers or cancel it.</p>
      </Modal>

      <div className="card mb-3">
        <div className="card-body">
          <h3 className="h6">Historical replay — what if you had followed a strategy?</h3>
          <div className="row g-2 align-items-end mb-2">
            <div className="col-auto">
              <label className="form-label small mb-1">Strategy</label>
              <select className="form-select form-select-sm" value={replayStrategy} onChange={(e) => setReplayStrategy(e.target.value)}>
                {STRATEGIES.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="col">
              <label className="form-label small mb-1">Month: {replayMonth === 0 ? "Start (Oct 2024)" : MONTH_LABELS[replayMonth]}</label>
              <input type="range" className="form-range" min={0} max={24} value={replayMonth} onChange={(e) => setReplayMonth(Number(e.target.value))} />
            </div>
            <div className="col-auto">
              <strong>{fmtMoney(replayValue * 1000)}</strong>
              <div className="small text-muted">on $100,000 paper start</div>
            </div>
          </div>
          <EquityChart
            values={replay.curve}
            labels={MONTH_LABELS}
            markerIdx={replayMonth}
            height={170}
            ariaLabel="Historical replay equity curve"
          />
          <p className="small text-muted mb-0 mt-2">
            Drag the slider through Nov 2024 – Nov 2026. This replays the strategy&apos;s
            hypothetical equity curve — the same curve the History Lab breaks down. Holdings at
            the selected month: {(replay.holdingsByMonth[replayMonth - 1] ?? []).join(", ") || "— (no position yet; the rule needs 6 months of history first)"}.
          </p>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-header"><strong>Realised vs unrealised — Canada-shaped summary</strong></div>
        <div className="card-body">
          <div className="row row-cols-2 row-cols-md-4 g-2 mb-2">
            <Stat label="Realised P&L" value={fmtMoney(state.realised)} sub="From paper sells (incl. GTT exits)" tone={state.realised >= 0 ? "good" : "bad"} />
            <Stat label="Unrealised P&L" value={fmtMoney(unrealised)} sub="Open paper positions" tone={unrealised >= 0 ? "good" : "bad"} />
            <Stat label="Portfolio value" value={fmtMoney(portfolioValue)} sub="Cash + holdings at last close" />
            <Stat label="Total return" value={fmtPct(totalReturn)} sub="On $100,000 paper start" tone={totalReturn >= 0 ? "good" : "bad"} />
          </div>
          <ul className="small mb-0">
            {ACCOUNT_TYPES.map((a) => (
              <li key={a.name}><strong>{a.name}:</strong> {a.note}</li>
            ))}
            <li>Paper trades are not tax events. A real account would need this same realised-vs-unrealised split at tax time.</li>
          </ul>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-header"><strong>Trade journal</strong></div>
        <div className="table-responsive">
          <table className="table table-sm mb-0">
            <thead className="table-light">
              <tr><th>When</th><th>Side</th><th>Stock</th><th className="text-end">Qty</th><th className="text-end">Price</th><th>Reason</th></tr>
            </thead>
            <tbody>
              {state.trades.length === 0 && (
                <tr><td colSpan={6} className="text-muted small">No paper trades yet.</td></tr>
              )}
              {state.trades.slice(0, 50).map((t) => (
                <tr key={t.id}>
                  <td className="small">{new Date(t.at).toLocaleString("en-CA")}</td>
                  <td><span className={`badge ${t.side === "BUY" ? "bg-success" : "bg-danger"}`}>{t.side}</span></td>
                  <td><strong>{t.sym}</strong></td>
                  <td className="text-end">{t.qty}</td>
                  <td className="text-end">{fmtPrice(t.price)}</td>
                  <td className="small">{t.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
