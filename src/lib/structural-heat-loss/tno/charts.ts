import { isMineralOil, mineralAlpha, type MineralContext } from "./mineral-oils";

export type Point = { t: number; v: number };
export type CurveMap = Record<string, Point[]>;
export type CurveBook = Record<string, CurveMap>;

export type Nomograms = {
  fig4: {
    baselineY: number;
    alphaTicks: { x: number; alpha: number }[];
    wZeroX: number;
    wMaxX: number;
    curves: Record<string, { w: number; y: number }[]>;
    diameterLines: Record<string, { c0: number; c1: number }>;
  };
  fig5: {
    kTicks: { x: number; k: number }[];
    alpha1Ticks: { alpha1: number; x: number }[];
    sCurves: Record<string, { x: number; y: number }[]>;
    alphaCurves: Record<string, { x: number; y: number }[]>;
    baselineY: number;
    verticalSlope: number;
  };
};

export type Reading = {
  value: number;
  figure: string;
  curve: string;
  scale: string;
  tw?: number;
  note: string;
  quantity: "alpha" | "q" | "alphaI" | "k";
};

export type CargoId =
  | "tallow"
  | "palm-oil"
  | "fatty-acids"
  | "glycerol"
  | "diethanolamine"
  | "propylene-glycol"
  | "creosote"
  | "molasses"
  | "sodium-hydroxide"
  | "crude-oil"
  | "hfo";

export const CARGO_LABEL: Record<CargoId, string> = {
  tallow: "Tallow",
  "palm-oil": "Palm oil",
  "fatty-acids": "Fatty acids",
  glycerol: "Glycerol",
  diethanolamine: "Diethanolamine",
  "propylene-glycol": "Propylene glycol",
  creosote: "Creosote",
  molasses: "Molasses",
  "sodium-hydroxide": "Sodium hydroxide, 35%",
  "crude-oil": "Crude oil",
  hfo: "Heavy fuel oil (HFO)",
};

export function curveLabel(curve: string): string {
  return curve in CARGO_LABEL ? CARGO_LABEL[curve as CargoId] : curve;
}

export const CHART_TC: Record<string, number> = {
  tallow: 55,
  "palm-oil": 50,
  glycerol: 40,
  molasses: 40,
  creosote: 35,
  "sodium-hydroxide": 25,
};

type CurveRef = { curve: string; factor: number; chartTc: number; rule: string };

export function curveRef(cargo: CargoId, figure: 1 | 2 | 3): CurveRef {
  if (cargo === "fatty-acids") {
    if (figure === 1) return { curve: "glycerol", factor: 0.85, chartTc: 40, rule: "Figure 1: fatty acids, 15% lower than glycerol" };
    if (figure === 2) return { curve: "tallow", factor: 0.9, chartTc: 55, rule: "Figure 2: fatty acids, 10% lower than tallow" };
    return { curve: "tallow", factor: 0.94, chartTc: 55, rule: "Figure 3: fatty acids, 6% lower than tallow" };
  }
  if (cargo === "diethanolamine") {
    if (figure === 1) return { curve: "glycerol", factor: 0.85, chartTc: 40, rule: "Figure 1: diethanolamine, 15% lower than glycerol" };
    if (figure === 2) return { curve: "tallow", factor: 1, chartTc: 55, rule: "Figure 2: diethanolamine, same as tallow" };
    return { curve: "tallow", factor: 1.07, chartTc: 55, rule: "Figure 3: diethanolamine, 7% higher than tallow" };
  }
  if (cargo === "propylene-glycol") {
    if (figure === 1) return { curve: "creosote", factor: 1, chartTc: 35, rule: "Figure 1: propylene glycol, same as creosote" };
    if (figure === 2) return { curve: "tallow", factor: 1.2, chartTc: 55, rule: "Figure 2: propylene glycol, 20% higher than tallow" };
    return { curve: "tallow", factor: 1.25, chartTc: 55, rule: "Figure 3: propylene glycol, 25% higher than tallow" };
  }
  return {
    curve: cargo,
    factor: 1,
    chartTc: CHART_TC[cargo],
    rule: `Figure ${figure}: ${CARGO_LABEL[cargo]} curve`,
  };
}

function tr(value: number, digits = 2): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export function lerp(x: number, x0: number, x1: number, v0: number, v1: number): number {
  if (x1 === x0) return v0;
  return v0 + ((x - x0) * (v1 - v0)) / (x1 - x0);
}

export function readSeries(points: Point[], t: number): { value: number; clamped: boolean } | null {
  if (!points.length) return null;
  const rows = [...points].sort((a, b) => a.t - b.t);
  if (t < rows[0].t - 0.6 || t > rows[rows.length - 1].t + 0.6) return null;
  if (t <= rows[0].t) return { value: rows[0].v, clamped: t < rows[0].t };
  if (t >= rows[rows.length - 1].t) return { value: rows[rows.length - 1].v, clamped: t > rows[rows.length - 1].t };
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i];
    const b = rows[i + 1];
    if (a.t <= t && t <= b.t) return { value: lerp(t, a.t, b.t, a.v, b.v), clamped: false };
  }
  return null;
}

function scaleNote(figure: 1 | 2 | 3, curve: string, kind: "alpha" | "q"): string {
  if (figure === 1 && curve === "sodium-hydroxide") return "upper scale";
  if (figure === 2 && curve === "sodium-hydroxide") return "upper scale";
  if (figure === 3 && (curve === "sodium-hydroxide" || curve === "glycerol")) return "upper scale";
  return kind === "alpha" ? "lower scale" : "lower scale";
}

const mineralContexts = new WeakMap<CurveBook, MineralContext>();

export function withMineralContext(book: CurveBook, context: MineralContext): CurveBook {
  const copy = { ...book };
  mineralContexts.set(copy, context);
  return copy;
}

export function readChart(
  book: CurveBook,
  figure: 1 | 2 | 3,
  kind: "alpha" | "q",
  cargo: CargoId,
  tw: number,
): Reading | { error: string } {
  if (isMineralOil(cargo)) {
    const context = mineralContexts.get(book);
    if (!context) return { error: "Mineral oil calculation context is missing." };
    try {
      const alpha = mineralAlpha(cargo, figure, tw, context);
      const value = kind === "alpha" ? alpha : alpha * Math.abs(context.tc - tw);
      return {
        value,
        figure: "TNO 86 M",
        curve: cargo,
        scale: "approximate",
        tw,
        quantity: kind,
        note: `Approximate natural-convection calculation using TNO Report 86 M (1966); tw = ${tr(tw, 1)} °C.`,
      };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Mineral oil calculation failed." };
    }
  }
  const ref = curveRef(cargo, figure);
  const key = `fig${figure}_${kind}`;
  const points = book[key]?.[ref.curve];
  const symbol = kind === "alpha" ? "α" : "q";
  if (!points) return { error: `The ${symbol} curve for ${curveLabel(ref.curve)} was not found in Figure ${figure}.` };
  const hit = readSeries(points, tw);
  if (!hit) {
    const span = points.length ? `${tr(points[0].t)}–${tr(points[points.length - 1].t)} °C` : "?";
    return { error: `Figure ${figure}, ${curveLabel(ref.curve)} ${symbol} curve: tw = ${tr(tw, 1)} °C is outside the readable range of ${span}.` };
  }
  const value = hit.value * ref.factor;
  const scale = scaleNote(figure, ref.curve, kind);
  return {
    value,
    figure: `Figure ${figure}`,
    curve: ref.curve,
    scale,
    tw,
    quantity: kind,
    note: `${ref.rule}; ${scale}; tw = ${tr(tw, 1)} °C${hit.clamped ? "; the endpoint value of the curve was used" : ""}${ref.factor !== 1 ? `; correction factor ${tr(ref.factor)}` : ""}. Reading ${symbol} = ${tr(value, kind === "alpha" ? 1 : 0)}.`,
  };
}

export function diameterFactor(duMm: number): number | { error: string } {
  const table = [
    [30, 1.14],
    [40, 1.06],
    [50, 1.0],
    [60, 0.96],
    [70, 0.92],
  ];
  if (duMm < 30 || duMm > 70) return { error: "The Figure 2 diameter correction is only available for 30–70 mm." };
  for (let i = 0; i < table.length - 1; i++) {
    const [d0, f0] = table[i];
    const [d1, f1] = table[i + 1];
    if (duMm >= d0 && duMm <= d1) return lerp(duMm, d0, d1, f0, f1);
  }
  return { error: "The diameter correction could not be calculated." };
}

function interpAlpha(ticks: { x: number; alpha: number }[], x: number): number {
  const rows = [...ticks].sort((a, b) => a.x - b.x);
  if (x <= rows[0].x) return rows[0].alpha;
  if (x >= rows[rows.length - 1].x) return rows[rows.length - 1].alpha;
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].x <= x && x <= rows[i + 1].x) return lerp(x, rows[i].x, rows[i + 1].x, rows[i].alpha, rows[i + 1].alpha);
  }
  return rows[rows.length - 1].alpha;
}

function yAtW(points: { w: number; y: number }[], w: number): number | null {
  const rows = [...points].sort((a, b) => a.w - b.w);
  if (w < rows[0].w - 0.02 || w > rows[rows.length - 1].w + 0.02) return null;
  if (w <= rows[0].w) return rows[0].y;
  if (w >= rows[rows.length - 1].w) return rows[rows.length - 1].y;
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].w <= w && w <= rows[i + 1].w) return lerp(w, rows[i].w, rows[i + 1].w, rows[i].y, rows[i + 1].y);
  }
  return null;
}

export function readFig4(nom: Nomograms, diMm: number, w: number, tb: number): Reading | { error: string } {
  if (w < 0.4 || w > 3.2) return { error: "The Figure 4 velocity axis covers 0.4–3.2 m/s." };
  if (tb < 80 || tb > 250) return { error: "The Figure 4 temperature curves cover 80–250 °C." };
  if (diMm < 30 || diMm > 60) return { error: "The Figure 4 diameter lines cover 30–60 mm." };
  const temps = Object.keys(nom.fig4.curves).map(Number).sort((a, b) => a - b);
  const lo = [...temps].reverse().find((t) => t <= tb) ?? temps[0];
  const hi = temps.find((t) => t >= tb) ?? temps[temps.length - 1];
  const yLo = yAtW(nom.fig4.curves[String(lo)], w);
  const yHi = yAtW(nom.fig4.curves[String(hi)], w);
  if (yLo == null || yHi == null) return { error: "The Figure 4 temperature curve could not be read at this velocity." };
  const y = lo === hi ? yLo : lerp(tb, lo, hi, yLo, yHi);
  const dis = Object.keys(nom.fig4.diameterLines).map(Number).sort((a, b) => a - b);
  const d0 = [...dis].reverse().find((d) => d <= diMm) ?? dis[0];
  const d1 = dis.find((d) => d >= diMm) ?? dis[dis.length - 1];
  const x0 = nom.fig4.diameterLines[String(d0)].c0 + nom.fig4.diameterLines[String(d0)].c1 * y;
  const x1 = nom.fig4.diameterLines[String(d1)].c0 + nom.fig4.diameterLines[String(d1)].c1 * y;
  const x = d0 === d1 ? x0 : lerp(diMm, d0, d1, x0, x1);
  const alpha = interpAlpha(nom.fig4.alphaTicks, x);
  return {
    value: alpha,
    figure: "Figure 4",
    scale: "αi scale",
    quantity: "alphaI",
    curve: `di = ${tr(diMm)} mm`,
    note: `Figure 4: starting from w = ${tr(w)} m/s and tb = ${tr(tb, 1)} °C, the di = ${tr(diMm)} mm line gives αi = ${tr(alpha, 0)} kcal/m² h °C.`,
  };
}

function xFromAlpha1(ticks: { alpha1: number; x: number }[], alpha1: number): number | null {
  const rows = [...ticks].sort((a, b) => a.alpha1 - b.alpha1);
  if (!(alpha1 >= rows[0].alpha1 && alpha1 <= rows[rows.length - 1].alpha1)) return null;
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].alpha1 <= alpha1 && alpha1 <= rows[i + 1].alpha1) {
      return lerp(Math.log10(alpha1), Math.log10(rows[i].alpha1), Math.log10(rows[i + 1].alpha1), rows[i].x, rows[i + 1].x);
    }
  }
  return null;
}

function kFromX(ticks: { x: number; k: number }[], x: number): number | null {
  const rows = [...ticks].sort((a, b) => a.x - b.x);
  if (x < rows[0].x - 2 || x > rows[rows.length - 1].x + 2) return null;
  if (x <= rows[0].x) return rows[0].k;
  if (x >= rows[rows.length - 1].x) return rows[rows.length - 1].k;
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].x <= x && x <= rows[i + 1].x) return lerp(x, rows[i].x, rows[i + 1].x, rows[i].k, rows[i + 1].k);
  }
  return null;
}

function xOnAlphaCurve(points: { x: number; y: number }[], y: number): number | null {
  const rows = [...points].sort((a, b) => a.y - b.y);
  if (!rows.length || y < rows[0].y - 2 || y > rows[rows.length - 1].y + 2) return null;
  if (y <= rows[0].y) return rows[0].x;
  if (y >= rows[rows.length - 1].y) return rows[rows.length - 1].x;
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].y <= y && y <= rows[i + 1].y) return lerp(y, rows[i].y, rows[i + 1].y, rows[i].x, rows[i + 1].x);
  }
  return null;
}

function spacingIntersection(fig: Nomograms["fig5"], spacing: number, axisX: number, alpha1: number): number | null {
  const rows = fig.sCurves[String(spacing)];
  if (!rows?.length) return null;
  // Follow lines parallel to the chart's central divider.
  const residual = (p: { x: number; y: number }) => p.x - (axisX + fig.verticalSlope * (p.y - fig.baselineY));
  if (residual(rows[0]) > 1) return null;
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i];
    const b = rows[i + 1];
    const ra = residual(a);
    const rb = residual(b);
    if ((ra <= 0 && rb >= 0) || (i === 0 && ra > 0)) {
      return ra === rb ? a.y : lerp(0, ra, rb, a.y, b.y);
    }
  }
  // The printed spacing curves stop a few pixels before the 10^4 steam tick.
  const last = rows[rows.length - 1];
  const prev = rows[Math.max(0, rows.length - 6)];
  const gap = -residual(last);
  if (alpha1 <= 10000 && gap <= 8) {
    const slope = (last.y - prev.y) / (last.x - prev.x);
    const dx = gap / (1 - fig.verticalSlope * slope);
    return last.y + slope * dx;
  }
  return null;
}

export function readFig5(
  nom: Nomograms,
  alpha1: number,
  alpha2: number,
  spacingM: number,
): Reading | { error: string } {
  const fig = nom.fig5;
  if (!(spacingM >= 0.3 && spacingM <= 0.9)) return { error: "For Figure 5, the angle-bar spacing must be between 0.3 and 0.9 m." };
  if (!(alpha2 >= 50 && alpha2 <= 400)) {
    return {
      error: `The α2 curves in Figure 5 cover 50–400 kcal/m² h °C. The calculated α2 = ${tr(alpha2, 1)} kcal/m² h °C is outside this range. Choose a different wall temperature.`,
    };
  }
  const x1 = xFromAlpha1(fig.alpha1Ticks, alpha1);
  if (x1 == null) return { error: "The Figure 5 α1 axis covers 100–10,000 kcal/m² h °C." };
  const spacings = Object.keys(fig.sCurves).map(Number).sort((a, b) => a - b);
  const s0 = [...spacings].reverse().find((s) => s <= spacingM) ?? spacings[0];
  const s1 = spacings.find((s) => s >= spacingM) ?? spacings[spacings.length - 1];
  const y0 = spacingIntersection(fig, s0, x1, alpha1);
  const y1 = spacingIntersection(fig, s1, x1, alpha1);
  if (y0 == null || y1 == null) {
    return {
      error: `The spacing curves in Figure 5 do not cover α1 = ${tr(alpha1, 0)} kcal/m² h °C. These curves start at approximately 340 kcal/m² h °C.`,
    };
  }
  const y = s0 === s1 ? y0 : lerp(spacingM, s0, s1, y0, y1);
  const alphas = Object.keys(fig.alphaCurves).map(Number).sort((a, b) => a - b);
  const a0 = [...alphas].reverse().find((a) => a <= alpha2) ?? alphas[0];
  const a1 = alphas.find((a) => a >= alpha2) ?? alphas[alphas.length - 1];
  const xa = xOnAlphaCurve(fig.alphaCurves[String(a0)], y);
  const xb = xOnAlphaCurve(fig.alphaCurves[String(a1)], y);
  if (xa == null || xb == null) return { error: "The selected values do not intersect the plotted portion of the α2 curves in Figure 5." };
  const x = a0 === a1 ? xa : lerp(alpha2, a0, a1, xa, xb);
  const k = kFromX(fig.kTicks, x - fig.verticalSlope * (y - fig.baselineY));
  if (k == null) return { error: "The value of k read from Figure 5 is outside the range of 10–110 kcal/m² h °C." };
  return {
    value: k,
    figure: "Figure 5",
    curve: `α1 = ${tr(alpha1, 0)}, α2 = ${tr(alpha2, 1)}, s = ${tr(spacingM)} m`,
    scale: "k scale",
    quantity: "k",
    note: `Figure 5: from α1 = ${tr(alpha1, 0)} on the bottom-right axis, move up to the s = ${tr(spacingM)} m curve, then horizontally to the α2 = ${tr(alpha2, 1)} curve, and read k = ${tr(k, 1)} kcal/m² h °C on the bottom-left axis.`,
  };
}

export const KCAL_H_TO_W = 1.163;
export const KCAL_M2_TO_W = 1.163;
