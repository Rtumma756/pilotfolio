// ---------------------------------------------------------------------------
// Strategy Lab — GTT (good-til-triggered) paper orders, pure logic.
// Extracted from lib/store.tsx (2026-12-29) so the trigger state machine
// is exactly testable without React: the store owns persistence and
// rendering, this file owns what a trigger check does to cash, holdings,
// orders, trades and realised P&L. Paper-only, sample closes only.
// ---------------------------------------------------------------------------

export interface Holding {
  sym: string;
  shares: number;
  avgCost: number;
}

export interface GttOrder {
  id: string;
  sym: string;
  qty: number;
  trigger: number;
  target: number;
  stop: number;
  status: "armed" | "filled" | "target-hit" | "stop-hit" | "cancelled";
  createdAt: string;
  note: string;
}

export interface PaperTrade {
  id: string;
  sym: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  at: string;
  reason: string;
}

export interface GttAccountSlice {
  cash: number;
  holdings: Record<string, Holding>;
  gtt: GttOrder[];
  trades: PaperTrade[];
  realised: number;
}

export interface GttCheckResult extends GttAccountSlice {
  messages: string[];
}

/**
 * One trigger check against the current (sample) closes.
 * - armed + price at/above trigger: buy qty if cash covers it, order
 *   becomes "filled" with its paired target/stop now live.
 * - filled + price at/above target (or at/below stop): sell up to the
 *   order's qty from what is actually held, order closes.
 * Returns new objects; the input slice is not mutated.
 */
export function applyGttTriggers(
  slice: GttAccountSlice,
  priceOf: (sym: string) => number,
  nowMs: number = Date.now(),
): GttCheckResult {
  const messages: string[] = [];
  const at = new Date(nowMs).toISOString();
  let cash = slice.cash;
  let realised = slice.realised;
  const holdings: Record<string, Holding> = { ...slice.holdings };
  const trades: PaperTrade[] = [...slice.trades];
  const gtt = slice.gtt.map((order) => {
    const g = { ...order };
    const px = priceOf(g.sym);
    if (g.status === "armed") {
      if (px >= g.trigger) {
        const cost = px * g.qty;
        if (cost <= cash) {
          cash -= cost;
          const prev = holdings[g.sym];
          holdings[g.sym] = prev
            ? { sym: g.sym, shares: prev.shares + g.qty, avgCost: (prev.shares * prev.avgCost + cost) / (prev.shares + g.qty) }
            : { sym: g.sym, shares: g.qty, avgCost: px };
          g.status = "filled";
          trades.unshift({ id: `t${nowMs}-${g.id}`, sym: g.sym, side: "BUY", qty: g.qty, price: px, at, reason: `GTT trigger hit at $${g.trigger.toFixed(2)}` });
          messages.push(`GTT filled: bought ${g.qty} ${g.sym} @ $${px.toFixed(2)} (paper). Target $${g.target.toFixed(2)} / stop $${g.stop.toFixed(2)} now armed.`);
        } else {
          messages.push(`GTT for ${g.sym} hit its trigger but there is not enough paper cash to fill it.`);
        }
      }
    } else if (g.status === "filled") {
      if (px >= g.target) {
        const held = holdings[g.sym];
        const qty = Math.min(g.qty, held ? held.shares : 0);
        if (qty > 0 && held) {
          const proceeds = px * qty;
          cash += proceeds;
          realised += (px - held.avgCost) * qty;
          const rem = held.shares - qty;
          if (rem <= 0) delete holdings[g.sym];
          else holdings[g.sym] = { ...held, shares: rem };
          trades.unshift({ id: `t${nowMs}-${g.id}t`, sym: g.sym, side: "SELL", qty, price: px, at, reason: "GTT target hit" });
        }
        g.status = "target-hit";
        // Report what was actually sold: the holding may already be
        // gone (manual Sell all — a filled GTT cannot be cancelled)
        // or partly gone (another exit took shares first). Claiming
        // the order's full qty would invent a sale that never happened.
        messages.push(
          qty === 0
            ? `GTT target reached for ${g.sym} @ $${px.toFixed(2)}, but no ${g.sym} shares held — nothing sold, order closed (paper).`
            : qty < g.qty
              ? `GTT target hit: sold ${qty} of ${g.qty} ${g.sym} @ $${px.toFixed(2)} — only ${qty} held (paper).`
              : `GTT target hit: sold ${g.qty} ${g.sym} @ $${px.toFixed(2)} (paper).`,
        );
      } else if (px <= g.stop) {
        const held = holdings[g.sym];
        const qty = Math.min(g.qty, held ? held.shares : 0);
        if (qty > 0 && held) {
          const proceeds = px * qty;
          cash += proceeds;
          realised += (px - held.avgCost) * qty;
          const rem = held.shares - qty;
          if (rem <= 0) delete holdings[g.sym];
          else holdings[g.sym] = { ...held, shares: rem };
          trades.unshift({ id: `t${nowMs}-${g.id}s`, sym: g.sym, side: "SELL", qty, price: px, at, reason: "GTT stop hit (12% stop)" });
        }
        g.status = "stop-hit";
        messages.push(
          qty === 0
            ? `GTT stop reached for ${g.sym} @ $${px.toFixed(2)}, but no ${g.sym} shares held — nothing sold, order closed (paper).`
            : qty < g.qty
              ? `GTT stop hit: sold ${qty} of ${g.qty} ${g.sym} @ $${px.toFixed(2)} — only ${qty} held (paper). The 12% stop did its job on this trade.`
              : `GTT stop hit: sold ${g.qty} ${g.sym} @ $${px.toFixed(2)} (paper). The 12% stop did its job on this trade.`,
        );
      }
    }
    return g;
  });
  return { cash, holdings, gtt, trades, realised, messages };
}
