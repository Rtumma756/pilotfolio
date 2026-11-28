// Paper account — virtual $100k, one-tap trades, GTT orders, replay, journal.
"use client";

import React, { useMemo, useState } from "react";
import { ACCOUNT_TYPES, TICKERS, fmtMoney, fmtPct, fmtPrice, lastClose } from "../lib/data";
import { backtest } from "../lib/engine";
import { usePaper } from "../lib/store";
import { Disclaimer, ModeNote, SectionTitle, Stat } from "./ui";
import { STRATEGIES } from "../lib/data";

export default function Paper() {
  const { state, buy, sell, addGtt, cancelGtt, checkTriggers, reset, portfolioValue, invested, unrealised } = usePaper();
  const [msg, setMsg] = useState("");
  const [gttSym, setGttSym] = useState("NVDA");
  const [gttQty, setGttQty] = useState(5);
  const [gttTrigger, setGttTrigger] = useState(190);
  const [replayStrategy, setReplayStrategy] = useState("growth-momentum");
  const [replayMonth, setReplayMonth] = useState(24);

  const totalReturn = portfolioValue / 100000 - 1;
  const replay = useMemo(() => {
    const s = STRATEGIES.find((x) => x.id === replayStrategy) ?? STRATEGIES[1];
    return backtest(s.rule);
  }, [replayStrategy]);
  const replayValue = replay.curve[replayMonth];

  return (
    <div>
      <SectionTitle
        title="Paper account — virtual $100,000"
        sub="Paper-only. Nothing here places a live order or touches real money. Holdings are valued at the latest bundled closes (Nov 25, 2026)."
      />
      <Disclaimer />
      <ModeNote />
      {msg && (
        <div className="alert alert-info py-2" role="alert">
          {msg}
          <button type="button" className="btn-close float-end" aria-label="Close" onClick={() => setMsg("")} />
        </div>
      )}

      <div className="row row-cols-2 row-cols-md-4 g-2 mb-3">
        <Stat label="Portfolio value" value={fmtMoney(portfolioValue)} sub={`Total return ${fmtPct(totalReturn)}`} tone={totalReturn >= 0 ? "good" : "bad"} />
        <Stat label="Cash" value={fmtMoney(state.cash)} sub="Paper cash available" />
        <Stat label="Invested (at cost)" value={fmtMoney(invested)} sub="Sum of average costs" />
        <Stat label="Unrealised P&L" value={fmtMoney(unrealised)} sub={`Realised P&L ${fmtMoney(state.realised)}`} tone={unrealised >= 0 ? "good" : "bad"} />
      </div>

      <div className="card mb-3">
        <div className="card-header"><strong>Holdings</strong></div>
        <div className="table-responsive">
          <table className="table table-sm mb-0 align-middle">
            <thead className="table-light">
              <tr><th>Stock</th><th className="text-end">Shares</th><th className="text-end">Avg cost</th><th className="text-end">Last close</th><th className="text-end">Value</th><th className="text-end">Unrealised</th><th></th></tr>
            </thead>
            <tbody>
              {Object.values(state.holdings).length === 0 && (
                <tr><td colSpan={7} className="text-muted small">No holdings yet — buy from Today&apos;s signals, or use the quick trade below.</td></tr>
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
                      <button className="btn btn-sm btn-outline-danger" onClick={() => setMsg(sell(h.sym, h.shares, "Manual sell from paper account"))}>
                        Sell all
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="card-body border-top">
          <div className="row g-2 align-items-end">
            <div className="col-auto">
              <label className="form-label small mb-1">Quick trade</label>
              <select className="form-select form-select-sm" value={gttSym} onChange={(e) => setGttSym(e.target.value)}>
                {TICKERS.map((t) => (
                  <option key={t.sym} value={t.sym}>{t.sym} — {fmtPrice(lastClose(t.sym))}</option>
                ))}
              </select>
            </div>
            <div className="col-auto">
              <label className="form-label small mb-1">Shares</label>
              <input type="number" className="form-control form-control-sm" min={1} value={gttQty} onChange={(e) => setGttQty(Math.max(1, Number(e.target.value) || 1))} />
            </div>
            <div className="col-auto">
              <button className="btn btn-sm btn-primary" onClick={() => setMsg(buy(gttSym, gttQty, "Quick paper buy"))}>Paper buy</button>
            </div>
            <div className="col-auto">
              <button className="btn btn-sm btn-outline-secondary" onClick={() => { if (confirm("Reset the paper account to $100,000 cash and clear all holdings, orders and trades?")) { reset(); setMsg("Paper account reset to $100,000."); } }}>
                Reset account
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-header d-flex justify-content-between align-items-center">
          <strong>GTT orders — good-til-triggered, with paired target + stop</strong>
          <button className="btn btn-sm btn-outline-primary" onClick={() => setMsg(checkTriggers().join(" "))}>Check triggers now</button>
        </div>
        <div className="card-body">
          <p className="small text-muted">
            A GTT order waits until the price reaches your trigger, then buys — with a target
            (take profit) and a stop (12% stop-loss) already paired, like Zerodha GTT / OCO
            orders that can live up to a year. “Check triggers now” evaluates every armed
            order against the latest bundled closes. This is a simulation: no broker is involved.
          </p>
          <div className="row g-2 align-items-end mb-3">
            <div className="col-auto">
              <label className="form-label small mb-1">Stock</label>
              <select className="form-select form-select-sm" value={gttSym} onChange={(e) => setGttSym(e.target.value)}>
                {TICKERS.map((t) => (
                  <option key={t.sym} value={t.sym}>{t.sym}</option>
                ))}
              </select>
            </div>
            <div className="col-auto">
              <label className="form-label small mb-1">Shares</label>
              <input type="number" className="form-control form-control-sm" min={1} value={gttQty} onChange={(e) => setGttQty(Math.max(1, Number(e.target.value) || 1))} />
            </div>
            <div className="col-auto">
              <label className="form-label small mb-1">Trigger price ($)</label>
              <input type="number" className="form-control form-control-sm" step={1} value={gttTrigger} onChange={(e) => setGttTrigger(Number(e.target.value) || 0)} />
            </div>
            <div className="col-auto">
              <button className="btn btn-sm btn-primary" onClick={() => setMsg(addGtt(gttSym, gttQty, gttTrigger, "Manual GTT"))}>Arm GTT</button>
            </div>
            <div className="col-auto small text-muted">
              Paired target ${(gttTrigger * 1.3).toFixed(2)} · paired stop ${(gttTrigger * 0.88).toFixed(2)}
            </div>
          </div>
          {state.gtt.length === 0 ? (
            <p className="small text-muted mb-0">No GTT orders yet.</p>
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
                      <td>{g.status === "armed" && <button className="btn btn-sm btn-outline-secondary" onClick={() => cancelGtt(g.id)}>Cancel</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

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
              <label className="form-label small mb-1">Month: {replayMonth === 0 ? "Start (Oct 2024)" : ["Nov 2024","Dec 2024","Jan 2025","Feb 2025","Mar 2025","Apr 2025","May 2025","Jun 2025","Jul 2025","Aug 2025","Sep 2025","Oct 2025","Nov 2025","Dec 2025","Jan 2026","Feb 2026","Mar 2026","Apr 2026","May 2026","Jun 2026","Jul 2026","Aug 2026","Sep 2026","Oct 2026","Nov 2026"][replayMonth - 1]}</label>
              <input type="range" className="form-range" min={0} max={24} value={replayMonth} onChange={(e) => setReplayMonth(Number(e.target.value))} />
            </div>
            <div className="col-auto">
              <strong>{fmtMoney(replayValue * 1000)}</strong>
              <div className="small text-muted">on $100,000 paper start</div>
            </div>
          </div>
          <p className="small text-muted mb-0">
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
