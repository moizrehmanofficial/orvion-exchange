"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import CountUp from "@/components/halo/CountUp";

interface Flow {
  range: number;
  labels: string[];
  deposits: number[];
  withdrawals: number[];
}

const PAD = { l: 44, r: 8, t: 10, b: 26 };
const ease = (p: number) => 1 - Math.pow(1 - p, 3);
const niceMax = (v: number) => {
  if (v <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};
const fmtDate = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const money = (n: number) => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 });

function smooth(p: number[][]) {
  if (p.length < 2) return "";
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    d += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)},${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)},${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`;
  }
  return d;
}

export default function CashflowChart({ isMainAdmin }: { isMainAdmin: boolean }) {
  const [range, setRange] = useState(30);
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const height = 240;
  const [cur, setCur] = useState<{ d: number[]; w: number[]; max: number } | null>(null);
  const curRef = useRef(cur);
  const [hover, setHover] = useState<number | null>(null);

  const { data } = useQuery<Flow>({
    queryKey: ["adminCashflow", range],
    queryFn: async () => (await apiClient.get(`/admin/dashboard/cashflow?range=${range}`)).data,
  });

  useEffect(() => {
    if (!boxRef.current) return;
    const ro = new ResizeObserver(() => boxRef.current && setWidth(boxRef.current.clientWidth));
    ro.observe(boxRef.current);
    setWidth(boxRef.current.clientWidth);
    return () => ro.disconnect();
  }, []);

  // When the range changes, the line morphs into the new data
  useEffect(() => {
    if (!data) return;
    const toMax = niceMax(Math.max(...data.deposits, ...data.withdrawals, 0));
    const prev = curRef.current;
    const from = prev && prev.d.length === data.deposits.length
      ? prev
      : { d: data.deposits.map(() => 0), w: data.withdrawals.map(() => 0), max: toMax };
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const e = ease(Math.min(1, (t - t0) / 800));
      const next = {
        d: from.d.map((x, i) => x + (data.deposits[i] - x) * e),
        w: from.w.map((x, i) => x + (data.withdrawals[i] - x) * e),
        max: from.max + (toMax - from.max) * e,
      };
      curRef.current = next;
      setCur(next);
      if (e < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [data]);

  const n = data?.labels.length || 0;
  const bottom = height - PAD.b;
  const px = (i: number) => PAD.l + (n > 1 ? (i * (width - PAD.l - PAD.r)) / (n - 1) : 0);
  const py = (v: number, max: number) => PAD.t + (1 - v / max) * (bottom - PAD.t);

  const totalDep = data ? data.deposits.reduce((a, b) => a + b, 0) : 0;
  const totalWd = data ? data.withdrawals.reduce((a, b) => a + b, 0) : 0;

  const onMove = (e: React.PointerEvent) => {
    if (!n || !boxRef.current) return;
    const r = boxRef.current.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - PAD.l) / (width - PAD.l - PAD.r)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  const dPts = cur ? cur.d.map((v, i) => [px(i), py(v, cur.max)]) : [];
  const wPts = cur ? cur.w.map((v, i) => [px(i), py(v, cur.max)]) : [];
  const ticks = cur ? [0, cur.max / 2, cur.max] : [];
  const xi = n ? [0, Math.floor(n * 0.25), Math.floor(n * 0.5), Math.floor(n * 0.75), n - 1] : [];

  return (
    <section className="h-card glass">
      <div className="h-card-h">
        <div>
          <h3>Cash flow</h3>
          <p>{isMainAdmin ? "Deposits received (after reset) and withdrawals approved, per day" : "Net deposits and approved withdrawals, per day"}</p>
        </div>
        <div className="h-seg">
          {[7, 30, 90].map((r) => (
            <button key={r} className={r === range ? "on" : ""} onClick={() => setRange(r)}>
              {r}D
            </button>
          ))}
        </div>
      </div>

      <div className="h-legend" style={{ marginBottom: 8 }}>
        <span><i style={{ background: "var(--accent)" }} />{isMainAdmin ? "Deposits" : "Deposits (net)"} <b style={{ color: "var(--text)" }}><CountUp value={totalDep} format={money} /></b></span>
        <span><i style={{ background: "var(--amber)" }} />Withdrawals <b style={{ color: "var(--text)" }}><CountUp value={totalWd} format={money} /></b></span>
      </div>

      <div className="h-chart" ref={boxRef} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Cash flow chart">
          <defs>
            <linearGradient id="cfgrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: "var(--accent)", stopOpacity: 0.3 }} />
              <stop offset="1" style={{ stopColor: "var(--accent)", stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          {cur && ticks.map((t) => {
            const y = py(t, cur.max);
            return (
              <g key={t}>
                <line x1={PAD.l} x2={width - PAD.r} y1={y} y2={y} style={{ stroke: "var(--line)" }} />
                <text className="h-axis" x={PAD.l - 8} y={y + 3.5} textAnchor="end">{money(t)}</text>
              </g>
            );
          })}
          {data && xi.map((i, k) => (
            <text key={i} className="h-axis" x={px(i)} y={height - 6} textAnchor={k === 0 ? "start" : k === xi.length - 1 ? "end" : "middle"}>
              {fmtDate(data.labels[i])}
            </text>
          ))}
          {dPts.length > 1 && (
            <>
              <path d={`${smooth(dPts)} L${dPts[dPts.length - 1][0]},${bottom} L${dPts[0][0]},${bottom} Z`} fill="url(#cfgrad)" />
              <path d={smooth(dPts)} fill="none" style={{ stroke: "var(--accent)" }} strokeWidth="2.4" strokeLinecap="round" />
              <path d={smooth(wPts)} fill="none" style={{ stroke: "var(--amber)" }} strokeWidth="2.2" strokeLinecap="round" />
            </>
          )}
          {hover !== null && dPts[hover] && (
            <g>
              <line x1={dPts[hover][0]} x2={dPts[hover][0]} y1={PAD.t} y2={bottom} style={{ stroke: "var(--line-2)" }} />
              <circle cx={dPts[hover][0]} cy={dPts[hover][1]} r="4.5" style={{ fill: "var(--accent)", stroke: "var(--solid)" }} strokeWidth="2" />
              <circle cx={wPts[hover][0]} cy={wPts[hover][1]} r="4.5" style={{ fill: "var(--amber)", stroke: "var(--solid)" }} strokeWidth="2" />
            </g>
          )}
        </svg>
        {hover !== null && data && dPts[hover] && (
          <div
            className="h-tip"
            style={{ opacity: 1, left: Math.max(80, Math.min(width - 80, dPts[hover][0])), top: Math.min(dPts[hover][1], wPts[hover][1]) }}
          >
            <small>{fmtDate(data.labels[hover])}</small>
            Deposits <b>{money(data.deposits[hover])}</b> · Withdrawals <b>{money(data.withdrawals[hover])}</b>
          </div>
        )}
      </div>
    </section>
  );
}