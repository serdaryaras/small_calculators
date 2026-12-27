"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { fmt, type Item, type VentilationResult } from "@/lib/engine-room-ventilation/calculation";
import { buildCharts, type ChartDefinition, type ChartPoint } from "@/lib/engine-room-ventilation/charts";

const MARKER = "#b44716";

function tickLabel(n: number) {
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function Chart({ chart }: { chart: ChartDefinition }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState<number | null>(null);
  const clip = `vent-chart-${useId().replace(/[^\w]/g, "")}`;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const height = width < 450 ? 300 : 350;
  const pad = { left: 52, right: 24, top: 28, bottom: 48 };
  const right = Math.max(pad.left + 1, width - pad.right);
  const bottom = height - pad.bottom;

  const scale = (value: number, range: [number, number], log: boolean) =>
    log
      ? Math.log(value / range[0]) / Math.log(range[1] / range[0])
      : (value - range[0]) / (range[1] - range[0]);
  const X = (value: number) => pad.left + scale(value, chart.xRange, chart.xLog) * (right - pad.left);
  const Y = (value: number) => bottom - scale(value, chart.yRange, chart.yLog) * (bottom - pad.top);

  const plotted = (point: ChartPoint): point is ChartPoint & { y: number } =>
    point.y !== null && Number.isFinite(point.x) && Number.isFinite(point.y) &&
    point.x >= chart.xRange[0] && point.x <= chart.xRange[1] &&
    point.y >= chart.yRange[0] && point.y <= chart.yRange[1];

  const xTicks: number[] = [];
  for (const tick of chart.xTicks) {
    const previous = xTicks[xTicks.length - 1];
    if (previous === undefined || X(tick) - X(previous) >= (width < 450 ? 43 : 46)) xTicks.push(tick);
  }
  const yTicks: number[] = [];
  for (const tick of chart.yTicks) {
    const previous = yTicks[yTicks.length - 1];
    if (previous === undefined || Y(previous) - Y(tick) >= 19) yTicks.push(tick);
  }

  const minorX: number[] = [];
  if (chart.xLog) {
    for (let e = Math.floor(Math.log10(chart.xRange[0])); e <= Math.ceil(Math.log10(chart.xRange[1])); e++) {
      for (let m = 1; m <= 9; m++) {
        const value = Number((m * 10 ** e).toPrecision(6));
        if (value >= chart.xRange[0] && value <= chart.xRange[1]) minorX.push(value);
      }
    }
  }
  const minorY: number[] = [];
  if (chart.yLog) {
    for (let e = Math.floor(Math.log10(chart.yRange[0])); e <= Math.ceil(Math.log10(chart.yRange[1])); e++) {
      for (let m = 1; m <= 9; m++) {
        const value = Number((m * 10 ** e).toPrecision(6));
        if (value >= chart.yRange[0] && value <= chart.yRange[1]) minorY.push(value);
      }
    }
  }

  function onPointer(event: React.PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width * width;
    if (px < pad.left || px > right) {
      setHover(null);
      return;
    }
    const t = (px - pad.left) / (right - pad.left);
    const [lo, hi] = chart.xRange;
    setHover(chart.xLog ? lo * Math.pow(hi / lo, t) : lo + t * (hi - lo));
  }

  const hoverCurves = hover === null ? [] : chart.curves.filter((c) => hover >= c.min && hover <= c.max);

  return (
    <figure className="ventilation-chart" data-testid={`chart-${chart.id}`}>
      <figcaption>
        <h4>{chart.title}</h4>
        <a href="#ventilation-references" className="ventilation-reference">ISO 8861:1998 · {chart.reference}</a>
      </figcaption>
      <p className="ventilation-note">{chart.description}</p>
      <ul className="ventilation-chart-legend">
        {chart.curves.map((curve) => (
          <li key={curve.label}>
            <svg width="26" height="8" aria-hidden="true">
              <line x1="0" x2="26" y1="4" y2="4" stroke={curve.color} strokeWidth="2.5" strokeDasharray={curve.dashed ? "5 3" : undefined} />
            </svg>
            {curve.label}
          </li>
        ))}
      </ul>
      <div ref={ref} className="ventilation-chart-plot">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="img"
          aria-label={`${chart.title}, ISO 8861:1998 ${chart.reference}. ${chart.yLabel} versus ${chart.xLabel}.`}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <clipPath id={clip}>
              <rect x={pad.left} y={pad.top} width={right - pad.left} height={bottom - pad.top} />
            </clipPath>
          </defs>
          <rect x={pad.left} y={pad.top} width={right - pad.left} height={bottom - pad.top} fill="#fff" stroke="#9eafad" />
          <g stroke="#164e55" strokeOpacity="0.08">
            {minorX.map((t) => <line key={`mx${t}`} x1={X(t)} x2={X(t)} y1={pad.top} y2={bottom} />)}
            {minorY.map((t) => <line key={`my${t}`} x1={pad.left} x2={right} y1={Y(t)} y2={Y(t)} />)}
          </g>
          <g fontSize="11" fill="#405454">
            {xTicks.map((t) => (
              <g key={`x${t}`}>
                <line x1={X(t)} x2={X(t)} y1={pad.top} y2={bottom} stroke="#164e55" strokeOpacity="0.18" />
                <text x={X(t)} y={bottom + 17} textAnchor="middle">{tickLabel(t)}</text>
              </g>
            ))}
            {yTicks.map((t) => (
              <g key={`y${t}`}>
                <line x1={pad.left} x2={right} y1={Y(t)} y2={Y(t)} stroke="#164e55" strokeOpacity="0.18" />
                <text x={pad.left - 7} y={Y(t) + 4} textAnchor="end">{tickLabel(t)}</text>
              </g>
            ))}
            <text x={pad.left} y={16} fontSize="12">{chart.yLabel}{chart.yLog ? " — logarithmic" : ""}</text>
            <text x={(pad.left + right) / 2} y={height - 9} textAnchor="middle" fontSize="12">
              {chart.xLabel}{chart.xLog ? " — logarithmic" : ""}
            </text>
          </g>
          <g clipPath={`url(#${clip})`}>
            {chart.curves.map((curve) => {
              const path = Array.from({ length: 161 }, (_, i) => {
                const t = i / 160;
                const x = chart.xLog ? curve.min * Math.pow(curve.max / curve.min, t) : curve.min + t * (curve.max - curve.min);
                return `${i === 0 ? "M" : "L"}${X(x).toFixed(2)},${Y(curve.value(x)).toFixed(2)}`;
              }).join(" ");
              return <path key={curve.label} d={path} fill="none" stroke={curve.color} strokeWidth="2.3" strokeDasharray={curve.dashed ? "6 4" : undefined} />;
            })}
            {chart.points.map((point) => plotted(point) && (
              <g key={`guide-${point.id}`} stroke={MARKER} strokeWidth="1.2" strokeDasharray="4 3" opacity="0.85">
                <line x1={X(point.x)} x2={X(point.x)} y1={Y(point.y)} y2={bottom} />
                <line x1={pad.left} x2={X(point.x)} y1={Y(point.y)} y2={Y(point.y)} />
              </g>
            ))}
            {hover !== null && <line x1={X(hover)} x2={X(hover)} y1={pad.top} y2={bottom} stroke="#405454" strokeDasharray="2 3" />}
          </g>
          {chart.points.map((point, index) => {
            if (!plotted(point)) return null;
            const x = X(point.x);
            const y = Y(point.y);
            const labelRight = x < right - 35;
            return (
              <g key={point.id} data-testid={`chart-point-${point.id}`}>
                <title>{`${index + 1}. ${point.name}: ${fmt(point.x)} ${chart.xUnit}, ${fmt(point.y)} ${chart.yUnit}`}</title>
                {point.custom ? (
                  <path d={`M${x},${y - 7} L${x + 7},${y} L${x},${y + 7} L${x - 7},${y} Z`} fill="#fff" stroke={MARKER} strokeWidth="2.5" />
                ) : (
                  <circle cx={x} cy={y} r="5.5" fill={MARKER} stroke="#fff" strokeWidth="2" />
                )}
                <text
                  x={x + (labelRight ? 10 : -10)}
                  y={Math.max(pad.top + 13, y - 10)}
                  textAnchor={labelRight ? "start" : "end"}
                  fill={MARKER}
                  stroke="#fff"
                  strokeWidth="3"
                  paintOrder="stroke"
                  fontSize="12"
                  fontWeight="700"
                >
                  {index + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="ventilation-chart-readout no-print" data-testid={`readout-${chart.id}`}>
        {hover === null ? "Move the pointer over the graph or touch it to read curve values." : (
          <>
            <strong>{fmt(Number(hover.toPrecision(4)))} {chart.xUnit}</strong>
            {hoverCurves.length > 0
              ? hoverCurves.map((c) => <span key={c.label}>{c.label}: {fmt(c.value(hover))} {chart.yUnit}</span>)
              : <span>Outside the plotted curve range.</span>}
          </>
        )}
      </div>
      {chart.points.length > 0 ? (
        <ol className="ventilation-chart-points">
          {chart.points.map((point, index) => (
            <li key={point.id}>
              <strong>{index + 1}. {point.name}</strong>
              {point.y !== null && (
                <div className="ventilation-chart-value">
                  {fmt(point.x)} {chart.xUnit} → {fmt(point.y)} {chart.yUnit}
                </div>
              )}
              <div>{point.note}</div>
              {point.y !== null && !plotted(point) && (
                <div>This point is outside the displayed axes. Its calculated value is included in the results.</div>
              )}
              {point.y !== null && plotted(point) && !point.custom &&
                (point.x < chart.curves[0].min || point.x > chart.curves[0].max) && (
                  <div>Extrapolated beyond the standard curve; see the calculation warning.</div>
                )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="ventilation-note">No active equipment uses this graph in the current calculation.</p>
      )}
    </figure>
  );
}

export function VentilationCharts({ items, result }: { items: Item[]; result: VentilationResult }) {
  const charts = useMemo(() => buildCharts(items, result), [items, result]);
  return (
    <section className="calculator-phase ventilation-output" id="ventilation-graphs" aria-label="Heat emission graphs">
      <div className="calculator-phase__header">
        <h2 className="calculator-phase__title">Heat emission graphs</h2>
        <p className="ventilation-note">
          Graphs reconstructed from ISO 8861:1998, clauses 7.1–7.3, and Table 1, using the same data as the calculation.
          Numbered orange circles mark current equipment. Hollow diamonds mark manufacturer or user data.
          Standby equipment and equipment within the casing or funnel are excluded.
        </p>
      </div>
      <div className="ventilation-chart-grid">
        {charts.map((chart) => <Chart key={chart.id} chart={chart} />)}
      </div>
    </section>
  );
}
