"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatNumber, minimumSize, requiredEedi, type EediInput, type ShipType } from "@/lib/eedi/phase3";
import type { EediResult } from "@/lib/eedi/explanations";

const RANGES: Record<ShipType, [number, number]> = {
  bulk: [8000, 400000],
  tanker: [3500, 400000],
  combination: [3500, 400000],
  container: [8000, 260000],
  gas: [1800, 100000],
  lng: [8000, 180000],
  generalCargo: [2500, 60000],
  reefer: [2500, 40000],
  roroVehicle: [6000, 50000],
  roroCargo: [900, 40000],
  ropax: [220, 20000],
  cruise: [20000, 260000],
};

type Point = [number, number];

function atSize(input: EediInput, size: number): EediInput {
  return input.shipType === "cruise"
    ? { ...input, gt: size }
    : { ...input, dwt: size, gt: (input.gt * size) / input.dwt };
}

function tickStep(max: number) {
  const raw = max / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5, 10].find((step) => step * power >= raw) ?? 10) * power;
}

export function LimitChart({ input, result }: { input: EediInput; result: EediResult }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const clip = `eedi${useId().replace(/[^\w]/g, "")}`;

  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const data = useMemo(() => {
    const rawSize = input.shipType === "cruise" ? input.gt : input.dwt;
    const size = Number.isFinite(rawSize) && rawSize > 0 ? rawSize : null;
    let [lo, hi] = RANGES[input.shipType];
    if (size !== null) {
      lo = Math.min(lo, size / 1.6);
      hi = Math.max(hi, size * 1.6);
    }
    const sizes = Array.from({ length: 260 }, (_, i) => lo * (hi / lo) ** (i / 259));
    const threshold = minimumSize(input.shipType);
    if (threshold > lo && threshold < hi) {
      sizes.push(threshold);
      sizes.sort((a, b) => a - b);
    }
    const base = size !== null ? input : { ...input, dwt: lo };
    const reference: Point[] = [];
    const limits: Point[][] = [];
    let current: Point[] | null = null;
    for (const s of sizes) {
      const req = requiredEedi(atSize(base, s));
      if (Number.isFinite(req.reference.value)) reference.push([s, req.reference.value]);
      if (req.value !== null && Number.isFinite(req.value)) {
        if (!current) {
          current = [];
          limits.push(current);
        }
        current.push([s, req.value]);
      } else {
        current = null;
      }
    }
    const center = requiredEedi(atSize(base, size ?? Math.sqrt(lo * hi))).reference.value;
    const yMax = Math.max(center * 1.9, (result.attained ?? 0) * 1.3);
    return { lo, hi, size, reference, limits, yMax, threshold };
  }, [input, result.attained]);

  const { lo, hi, size, reference, limits, yMax, threshold } = data;
  const height = width < 480 ? 290 : 330;
  const unit = input.shipType === "cruise" ? "GT" : "DWT";

  if (!Number.isFinite(yMax) || yMax <= 0) {
    return (
      <div ref={ref} className="eedi-chart">
        <p className="eedi-empty">Grafiği görmek için gemi büyüklüğünü (DWT ve GT) girin.</p>
      </div>
    );
  }

  const pad = { l: 40, r: 12, t: 12, b: 42 };
  const right = width - pad.r;
  const bottom = height - pad.b;
  const x = (s: number) => pad.l + (Math.log(s / lo) / Math.log(hi / lo)) * (right - pad.l);
  const y = (value: number) => bottom - (value / yMax) * (bottom - pad.t);
  const line = (points: Point[]) =>
    points.map(([s, value], i) => `${i ? "L" : "M"}${x(s).toFixed(1)},${y(value).toFixed(1)}`).join("");
  const area = (points: Point[], edge: number) =>
    `${line(points)}L${x(points[points.length - 1][0]).toFixed(1)},${edge}L${x(points[0][0]).toFixed(1)},${edge}Z`;

  const step = tickStep(yMax);
  const yTicks = Array.from({ length: Math.floor(yMax / step) + 1 }, (_, i) => i * step);
  const xTicks: number[] = [];
  for (let p = Math.floor(Math.log10(lo)); p <= Math.ceil(Math.log10(hi)); p++) {
    for (const m of [1, 2, 5]) {
      const tick = m * 10 ** p;
      const previous = xTicks[xTicks.length - 1];
      if (
        tick >= lo &&
        tick <= hi &&
        x(tick) < right - 18 &&
        (previous === undefined || x(tick) - x(previous) > 54)
      ) {
        xTicks.push(tick);
      }
    }
  }

  const selected = size === null ? null : (hover ?? size);
  const selectedReq = selected !== null ? requiredEedi(atSize(input, selected)) : null;
  const point = size !== null && result.attained !== null ? { x: x(size), y: y(result.attained) } : null;
  const limit = result.required?.value ?? null;
  const labelLeft = point !== null && point.x > pad.l + (right - pad.l) * 0.55;
  const hasNoLimitZone = threshold > lo;

  const onPointer = (event: React.PointerEvent<SVGSVGElement>) => {
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const ratio = Math.min(1, Math.max(0, (offset - pad.l) / (right - pad.l)));
    setHover(lo * (hi / lo) ** ratio);
  };

  return (
    <div ref={ref} className="eedi-chart">
      {width > 0 && (
        <>
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`Gemi büyüklüğüne göre EEDI sınırı. Ulaşılan EEDI ${formatNumber(result.attained)}, gerekli EEDI ${formatNumber(limit)}.`}
            data-testid="chart-limits"
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <clipPath id={clip}>
                <rect x={pad.l} y={pad.t} width={right - pad.l} height={bottom - pad.t} />
              </clipPath>
              <pattern
                id={`${clip}-hatch`}
                width="7"
                height="7"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line x1="0" y1="0" x2="0" y2="7" stroke="hsl(188 58% 20% / 0.25)" strokeWidth="2" />
              </pattern>
            </defs>
            <rect x={pad.l} y={pad.t} width={right - pad.l} height={bottom - pad.t} fill="var(--e-card)" />
            <g clipPath={`url(#${clip})`}>
              {limits.map((points, i) => (
                <g key={i}>
                  <path d={area(points, pad.t)} fill="hsl(14 52% 91%)" />
                  <path d={area(points, bottom)} fill="hsl(168 14% 87%)" />
                </g>
              ))}
              {hasNoLimitZone && (
                <rect
                  x={pad.l}
                  y={pad.t}
                  width={x(threshold) - pad.l}
                  height={bottom - pad.t}
                  fill={`url(#${clip}-hatch)`}
                  data-testid="zone-no-limit"
                />
              )}
              {yTicks.map((tick) => (
                <line
                  key={`y${tick}`}
                  x1={pad.l}
                  x2={right}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke="hsl(188 58% 20% / 0.15)"
                />
              ))}
              {xTicks.map((tick) => (
                <line
                  key={`x${tick}`}
                  x1={x(tick)}
                  x2={x(tick)}
                  y1={pad.t}
                  y2={bottom}
                  stroke="hsl(188 58% 20% / 0.15)"
                />
              ))}
              <path
                d={line(reference)}
                fill="none"
                stroke="var(--e-primary)"
                strokeWidth="1.25"
                strokeDasharray="6 4"
              />
              {limits.map((points, i) => (
                <path key={i} d={line(points)} fill="none" stroke="var(--e-primary)" strokeWidth="2.5" />
              ))}
              {hover !== null && (
                <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={bottom} stroke="var(--e-fg)" />
              )}
              {point && limit !== null && (
                <line
                  x1={point.x}
                  x2={point.x}
                  y1={point.y}
                  y2={y(limit)}
                  stroke="var(--e-deep)"
                  strokeWidth="1.5"
                  strokeDasharray="2 3"
                />
              )}
            </g>
            <rect
              x={pad.l}
              y={pad.t}
              width={right - pad.l}
              height={bottom - pad.t}
              fill="none"
              stroke="var(--e-primary)"
            />
            {limits.length > 0 && (
              <g fill="var(--e-fg)" fontSize="12" fontWeight="500">
                <text x={right - 10} y={pad.t + 20} textAnchor="end">
                  Sınırın üstü
                </text>
                <text x={(hasNoLimitZone ? x(threshold) : pad.l) + 10} y={bottom - 11}>
                  Uygun bölge
                </text>
              </g>
            )}
            {point && (
              <g>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="8"
                  fill="var(--e-card)"
                  stroke="var(--e-deep)"
                  strokeWidth="2"
                />
                <circle cx={point.x} cy={point.y} r="2.5" fill="var(--e-deep)" />
                <text
                  x={point.x + (labelLeft ? -14 : 14)}
                  y={point.y + 5}
                  textAnchor={labelLeft ? "end" : "start"}
                  className="eedi-num"
                  fill="var(--e-deep)"
                  stroke="var(--e-card)"
                  strokeWidth="4"
                  fontSize="14"
                  fontWeight="600"
                  style={{ paintOrder: "stroke" }}
                >
                  {formatNumber(result.attained)}
                </text>
              </g>
            )}
            <g className="eedi-num" fill="var(--e-muted)" fontSize="11">
              {yTicks.map((tick) => (
                <text key={`yt${tick}`} x={pad.l - 7} y={y(tick) + 4} textAnchor="end">
                  {formatNumber(tick, step < 1 ? 2 : 1, 0)}
                </text>
              ))}
              {xTicks.map((tick) => (
                <text key={`xt${tick}`} x={x(tick)} y={bottom + 16} textAnchor="middle">
                  {formatNumber(tick, 0)}
                </text>
              ))}
            </g>
            <g fill="var(--e-muted)" fontSize="12">
              <text x={pad.l} y={bottom + 35}>
                Dikey: EEDI
              </text>
              <text x={right} y={bottom + 35} textAnchor="end">
                Büyüklük ({unit}, logaritmik)
              </text>
            </g>
          </svg>
          <ul className="eedi-legend">
            <li>
              <svg width="26" height="6" aria-hidden="true">
                <line x1="0" x2="26" y1="3" y2="3" stroke="var(--e-primary)" strokeWidth="2.5" />
              </svg>
              Faz 3 sınırı
            </li>
            <li>
              <svg width="26" height="6" aria-hidden="true">
                <line
                  x1="0"
                  x2="26"
                  y1="3"
                  y2="3"
                  stroke="var(--e-primary)"
                  strokeWidth="1.25"
                  strokeDasharray="6 4"
                />
              </svg>
              Referans hattı
            </li>
            {hasNoLimitZone && (
              <li>
                <span className="eedi-hatch" aria-hidden="true" />
                {formatNumber(threshold, 0)} {unit} altında sınır yok
              </li>
            )}
          </ul>
          {selected !== null && selectedReq && (
            <p className="eedi-chart-readout" data-testid="text-chart-readout">
              <span className="eedi-num">{formatNumber(selected, 0)}</span> {unit}: sınır{" "}
              <span className="eedi-num">
                {selectedReq.value === null ? "yok" : formatNumber(selectedReq.value)}
              </span>
              , referans <span className="eedi-num">{formatNumber(selectedReq.reference.value)}</span>
              <span className="eedi-hint eedi-block">Başka bir büyüklüğü okumak için grafiğe dokunun.</span>
            </p>
          )}
        </>
      )}
    </div>
  );
}
