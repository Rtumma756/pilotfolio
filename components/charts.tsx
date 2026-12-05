// Lightweight custom SVG charts — no chart dependency.
// All charts are pure presentation over numbers the engine already computed;
// nothing here changes any figure.
"use client";

import React, { useId } from "react";

const GREEN = "#16a34a";
const RED = "#dc2626";
const BLUE = "#2563eb";
const TEAL = "#0d9488";

export function EquityChart({
  values,
  labels,
  peakIdx,
  valleyIdx,
  markerIdx,
  height = 190,
  ariaLabel,
}: {
  values: number[];
  labels?: string[];
  peakIdx?: number;
  valleyIdx?: number;
  markerIdx?: number;
  height?: number;
  ariaLabel?: string;
}) {
  const gid = useId();
  // ViewBox 400 wide (was 640): at a 390px viewport the chart renders
  // ~358px wide, so 12px axis type stays ~11px on screen instead of
  // shrinking to ~6px. Desktop scales it up; nothing is lost.
  const W = 400;
  const H = height;
  const padL = 44;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const lo = min - span * 0.08;
  const hi = max + span * 0.08;
  const x = (i: number) => padL + (i * (W - padL - padR)) / (values.length - 1);
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);
  const line = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `M ${x(0).toFixed(1)},${y(values[0]).toFixed(1)} ` +
    values.map((v, i) => `L ${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ") +
    ` L ${x(values.length - 1).toFixed(1)},${H - padB} L ${x(0).toFixed(1)},${H - padB} Z`;
  const gridVals = [0.25, 0.5, 0.75].map((f) => lo + (hi - lo) * f);
  const mid = Math.floor(values.length / 2);
  // X labels: first anchored at the axis start, last at the axis end, so
  // no label runs past the svg edge (the last label used to render as
  // "Oct 20…" clipped at 390px). Middle stays centred.
  const xLabels = [
    { i: 0, t: labels?.[0] ?? "", anchor: "start" as const, lx: padL },
    { i: mid, t: labels?.[mid] ?? "", anchor: "middle" as const, lx: x(mid) },
    { i: values.length - 1, t: labels?.[values.length - 1] ?? "", anchor: "end" as const, lx: W - padR },
  ];
  // Peak/valley dot labels are centred on the dot; clamp the anchor so a
  // peak or valley at either end cannot push its label outside the svg.
  const clampLabelX = (cx: number) => Math.min(Math.max(cx, 30), W - 30);
  // When peak and valley fall within a few months of each other their
  // labels would print on top of one another — drop the valley label
  // below its dot in that case (seen on AI Infrastructure Leaders).
  const dotsClose =
    typeof peakIdx === "number" &&
    typeof valleyIdx === "number" &&
    Math.abs(x(peakIdx) - x(valleyIdx)) < 56;
  const dot = (idx: number, color: string, label: string, below = false) => (
    <g key={label}>
      <circle cx={x(idx)} cy={y(values[idx])} r={5} fill={color} stroke="#fff" strokeWidth={1.5}>
        <title>{label}: ${values[idx].toFixed(2)}</title>
      </circle>
      <text x={clampLabelX(x(idx))} y={below ? y(values[idx]) + 22 : y(values[idx]) - 10} textAnchor="middle" fontSize={12} fill={color} fontWeight={700}>
        {label}
      </text>
    </g>
  );
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-100"
      style={{ height, display: "block" }}
      role="img"
      aria-label={ariaLabel ?? "Equity curve chart"}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={BLUE} stopOpacity={0.25} />
          <stop offset="100%" stopColor={BLUE} stopOpacity={0.02} />
        </linearGradient>
      </defs>
      {gridVals.map((gv) => (
        <g key={gv}>
          <line x1={padL} x2={W - padR} y1={y(gv)} y2={y(gv)} stroke="currentColor" strokeOpacity={0.12} />
          <text x={padL - 6} y={y(gv) + 4} textAnchor="end" fontSize={12} fill="currentColor" opacity={0.6}>
            ${gv.toFixed(0)}
          </text>
        </g>
      ))}
      <line x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} stroke="currentColor" strokeOpacity={0.25} />
      <path d={area} fill={`url(#${gid})`} />
      <polyline points={line} fill="none" stroke={BLUE} strokeWidth={2} strokeLinejoin="round" />
      {typeof markerIdx === "number" && markerIdx >= 0 && markerIdx < values.length && (
        <g>
          <line x1={x(markerIdx)} x2={x(markerIdx)} y1={padT} y2={H - padB} stroke={TEAL} strokeWidth={1.5} strokeDasharray="4 3" />
          <circle cx={x(markerIdx)} cy={y(values[markerIdx])} r={5} fill={TEAL} stroke="#fff" strokeWidth={1.5}>
            <title>Selected month: ${values[markerIdx].toFixed(2)}</title>
          </circle>
        </g>
      )}
      {typeof peakIdx === "number" && dot(peakIdx, GREEN, "Peak")}
      {typeof valleyIdx === "number" && dot(valleyIdx, RED, "Valley", dotsClose)}
      {xLabels.map(({ i, t, anchor, lx }) => (
        <text key={i} x={lx} y={H - 8} textAnchor={anchor} fontSize={12} fill="currentColor" opacity={0.7}>
          {t}
        </text>
      ))}
    </svg>
  );
}

export function ReturnBars({
  items,
  height = 170,
  ariaLabel,
}: {
  items: { label: string; value: number; note?: string }[];
  height?: number;
  ariaLabel?: string;
}) {
  const W = 480;
  const H = height;
  const padL = 8;
  const padR = 8;
  const padT = 24;
  // A negative bar's value label sits below the bar; give it room so it
  // cannot collide with the category label underneath (the walk-forward
  // "-26.0%" used to print on top of "Year 2 (baseline rule)").
  const padB = items.some((i) => i.value < 0) ? 56 : 30;
  if (items.length === 0) return null;
  const maxAbs = Math.max(...items.map((i) => Math.abs(i.value)), 0.01);
  const zeroY = padT + (H - padT - padB) / 2;
  const slot = (W - padL - padR) / items.length;
  const barW = Math.min(56, slot * 0.55);
  const scale = ((H - padT - padB) / 2 / maxAbs) * 0.92;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-100" style={{ height, display: "block" }} role="img" aria-label={ariaLabel ?? "Return comparison bars"}>
      <line x1={padL} x2={W - padR} y1={zeroY} y2={zeroY} stroke="currentColor" strokeOpacity={0.4} />
      {items.map((it, i) => {
        const cx = padL + slot * i + slot / 2;
        const h = Math.abs(it.value) * scale;
        const yTop = it.value >= 0 ? zeroY - h : zeroY;
        const color = it.value >= 0 ? GREEN : RED;
        return (
          <g key={it.label}>
            <rect x={cx - barW / 2} y={yTop} width={barW} height={Math.max(h, 2)} rx={3} fill={color}>
              <title>{it.label}: {(it.value * 100).toFixed(1)}%</title>
            </rect>
            <text x={cx} y={it.value >= 0 ? yTop - 6 : yTop + h + 14} textAnchor="middle" fontSize={13} fontWeight={700} fill={color}>
              {(it.value * 100).toFixed(1)}%
            </text>
            <text x={cx} y={H - 10} textAnchor="middle" fontSize={13} fill="currentColor" opacity={0.8}>
              {it.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function DualBars({
  rows,
}: {
  rows: { label: string; a: number; b: number; aName: string; bName: string; highlight?: boolean }[];
}) {
  const maxAbs = Math.max(...rows.flatMap((r) => [Math.abs(r.a), Math.abs(r.b)]), 0.01);
  const bar = (v: number, color: string) => (
    <div className="d-flex align-items-center gap-1" style={{ minWidth: 0 }}>
      <div
        className="rounded"
        style={{
          width: `${Math.max((Math.abs(v) / maxAbs) * 100, 2)}%`,
          height: 10,
          backgroundColor: color,
          minWidth: 4,
        }}
      />
      <span className="small text-nowrap" style={{ color }}>{(v * 100).toFixed(1)}%</span>
    </div>
  );
  return (
    <div className="d-grid gap-2">
      {rows.map((r) => (
        <div key={r.label} className={`p-2 rounded border ${r.highlight ? "border-primary bg-body-tertiary" : ""}`}>
          <div className="small fw-bold mb-1">
            {r.label} {r.highlight && <span className="badge bg-primary ms-1">Chosen</span>}
          </div>
          <div className="row g-1 align-items-center">
            <div className="col-3 small text-muted">{r.aName}</div>
            <div className="col-9">{bar(r.a, BLUE)}</div>
            <div className="col-3 small text-muted">{r.bName}</div>
            <div className="col-9">{bar(r.b, TEAL)}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProgressBar({ value, label, striped = false }: { value: number; label?: string; striped?: boolean }) {
  return (
    <div>
      {label && (
        <div className="d-flex justify-content-between small mb-1">
          <span>{label}</span>
          <span className="text-muted">{Math.round(value)}%</span>
        </div>
      )}
      <div className="progress" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} style={{ height: 8 }}>
        <div
          className={`progress-bar ${striped ? "progress-bar-striped progress-bar-animated" : ""}`}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  );
}
