import {
  BOILER_STEAM,
  BOILER_THERMAL,
  EXHAUST_CURVES,
  TANK_TABLE,
  TANK_TEMPERATURES,
  fmt,
  interpolate,
  itemName,
  type Item,
  type VentilationResult,
} from "./calculation";

export interface Curve {
  label: string;
  color: string;
  min: number;
  max: number;
  value: (x: number) => number;
  dashed?: boolean;
}

export interface ChartPoint {
  id: string;
  name: string;
  x: number;
  y: number | null;
  custom: boolean;
  note: string;
}

export interface ChartDefinition {
  id: string;
  title: string;
  reference: string;
  description: string;
  xLabel: string;
  yLabel: string;
  xUnit: string;
  yUnit: string;
  xRange: [number, number];
  yRange: [number, number];
  xLog: boolean;
  yLog: boolean;
  xTicks: number[];
  yTicks: number[];
  curves: Curve[];
  points: ChartPoint[];
}

const TEAL = "#164e55";
const BLUE = "#285da8";
const PURPLE = "#7b4296";

function exhaustAt(delta: number, diameter: number): number {
  const exact = EXHAUST_CURVES.find((c) => c.delta === delta);
  if (exact) return exact.coefficient * Math.pow(diameter, exact.exponent);
  const lower = delta <= 300 ? EXHAUST_CURVES[0] : EXHAUST_CURVES[1];
  const upper = delta <= 300 ? EXHAUST_CURVES[1] : EXHAUST_CURVES[2];
  const a = lower.coefficient * Math.pow(diameter, lower.exponent);
  const b = upper.coefficient * Math.pow(diameter, upper.exponent);
  return a + (b - a) * (delta - lower.delta) / (upper.delta - lower.delta);
}

export function buildCharts(items: Item[], result: VentilationResult): ChartDefinition[] {
  const active = items.filter((i) => i.status === "active");
  const heat = (item: Item) => result.items.find((r) => r.id === item.id)?.heat ?? 0;
  const count = (item: Item) => Number(item.v.count || 1);

  const engine = (stroke: "2" | "4"): ChartDefinition => {
    const two = stroke === "2";
    const range: [number, number] = two ? [2500, 50000] : [420, 30000];
    const points: ChartPoint[] = active
      .filter((i) => (i.kind === "dp" || i.kind === "dg") && i.v.stroke === stroke)
      .map((i) => {
        const n = count(i);
        const custom = i.v.heatMode !== "default";
        return {
          id: i.id,
          name: itemName(i),
          x: Number(i.v.power),
          y: heat(i) / n,
          custom,
          note: `${custom ? "Manufacturer / user data" : "ISO 8861 equation"}${n > 1 ? `; per engine, ${n} identical engines` : "; per engine"}.`,
        };
      });
    return {
      id: two ? "engine-2" : "engine-4",
      title: two ? "2-stroke diesel engines" : "4-stroke diesel engines",
      reference: "7.1",
      description: two
        ? "φ = 0.141 × P^0.76, at an ambient air temperature of 35 °C. P is the power of one engine."
        : "φ = 0.396 × P^0.70, at an ambient air temperature of 35 °C. Applies to propulsion and generator engines; P is the power of one engine.",
      xLabel: "Continuous power per engine (kW)",
      yLabel: "Heat emission per engine (kW)",
      xUnit: "kW",
      yUnit: "kW",
      xRange: [400, 80000],
      yRange: [20, 1000],
      xLog: true,
      yLog: true,
      xTicks: [400, 1000, 2000, 5000, 10000, 20000, 50000, 80000],
      yTicks: [20, 40, 60, 100, 200, 400, 700, 1000],
      curves: [{
        label: two ? "2-stroke engine" : "4-stroke engine",
        color: TEAL,
        min: range[0],
        max: range[1],
        value: (x) => two ? 0.141 * Math.pow(x, 0.76) : 0.396 * Math.pow(x, 0.7),
      }],
      points,
    };
  };

  const boiler = (steam: boolean): ChartDefinition => {
    const table = steam ? BOILER_STEAM : BOILER_THERMAL;
    const lo = table[0][0];
    const hi = table[table.length - 1][0];
    const points: ChartPoint[] = active
      .filter((i) => i.kind === "b" && (i.v.basis === "steam") === steam)
      .map((i) => ({
        id: i.id,
        name: itemName(i),
        x: steam ? Number(i.v.steam) / 3600 : Number(i.v.thermal),
        y: i.v.heatMode === "direct" ? null :
          i.v.heatMode === "percent" ? Number(i.v.heatPercent) :
            interpolate(table, steam ? Number(i.v.steam) / 3600 : Number(i.v.thermal), true).value,
        custom: i.v.heatMode !== "default",
        note: i.v.heatMode === "direct"
          ? `Direct heat emission: ${fmt(Number(i.v.heatDirect))} kW per unit; no heat-loss percentage is used.`
          : `${i.v.heatMode === "percent" ? "Manufacturer / user heat loss" : "Approximation of ISO graph"}; before location factor B1 = ${i.v.location}.`,
      }));
    return {
      id: steam ? "boiler-steam" : "boiler-thermal",
      title: steam ? "Boilers — steam capacity" : "Boilers and thermal fluid heaters — thermal capacity",
      reference: "7.2",
      description: `Approximation of the ${steam ? "steam" : "thermal"} capacity axis. Each point represents one boiler or heater; the location factor is applied afterwards.`,
      xLabel: steam ? "Steam capacity per boiler (kg/s)" : "Thermal capacity per unit (kW)",
      yLabel: "Heat loss (%)",
      xUnit: steam ? "kg/s" : "kW",
      yUnit: "%",
      xRange: [lo, hi],
      yRange: [0, 1.2],
      xLog: true,
      yLog: false,
      xTicks: steam ? [0.2, 0.3, 0.5, 1, 2.5, 5, 10, 20, 30] : [500, 1000, 2000, 5000, 10000, 25000, 75000],
      yTicks: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2],
      curves: [{
        label: "Boiler heat loss",
        color: TEAL,
        min: lo,
        max: hi,
        value: (x) => interpolate(table, x, true).value,
      }],
      points,
    };
  };

  const exhaustColors = [PURPLE, BLUE, TEAL];
  const exhaustCurves: Curve[] = EXHAUST_CURVES.map((c, index) => ({
    label: `Δt = ${c.delta} K`,
    color: exhaustColors[index],
    min: 60,
    max: 2000,
    value: (d) => c.coefficient * Math.pow(d, c.exponent),
  }));
  const exhaustPoints: ChartPoint[] = [];
  for (const i of active.filter((item) => item.kind === "ep")) {
    const v = i.v;
    if (v.method !== "graph") {
      exhaustPoints.push({
        id: i.id,
        name: itemName(i),
        x: NaN,
        y: null,
        custom: true,
        note: v.method === "linear"
          ? `User data: ${fmt(Number(v.linear))} kW/m; no diameter is used in this input method.`
          : `User data: ${fmt(Number(v.heatDirect))} kW per unit before the location factor; no diameter is used in this input method.`,
      });
      continue;
    }
    const delta = v.tempMode === "2" ? 250 : v.tempMode === "4" ? 320 :
      v.tempMode === "custom" ? Number(v.temperature) : Number(v.tempMode);
    const d = Number(v.diameter);
    if (!EXHAUST_CURVES.some((c) => c.delta === delta) &&
        !exhaustCurves.some((c) => c.dashed && c.label === `Δt = ${fmt(delta)} K (interpolated)`)) {
      exhaustCurves.push({
        label: `Δt = ${fmt(delta)} K (interpolated)`,
        color: "#a65316",
        min: 60,
        max: 2000,
        dashed: true,
        value: (diameter) => exhaustAt(delta, diameter),
      });
    }
    exhaustPoints.push({
      id: i.id,
      name: itemName(i),
      x: d,
      y: exhaustAt(delta, d),
      custom: false,
      note: `Δt = ${fmt(delta)} K; multiply by ${fmt(Number(v.length))} m, ${fmt(count(i))} item(s), and B1 = ${v.location}.`,
    });
  }

  const tankCurves: Curve[] = Object.entries(TANK_TABLE).map(([insulation, row], index) => ({
    label: insulation === "0" ? "Uninsulated" : `${insulation} mm insulation`,
    color: [TEAL, BLUE, PURPLE][index],
    min: 60,
    max: 100,
    value: (t) => interpolate(TANK_TEMPERATURES.map((temp, i) => [temp, row[i]]), t).value,
  }));

  return [
    engine("2"),
    engine("4"),
    boiler(true),
    boiler(false),
    {
      id: "exhaust",
      title: "Exhaust pipes",
      reference: "6.7; 7.3",
      description: "Approximations of the exhaust curves for approximately 70 mm insulation. Intermediate temperature differences are linearly interpolated.",
      xLabel: "Exhaust pipe diameter (mm)",
      yLabel: "Heat emission (kW/m)",
      xUnit: "mm",
      yUnit: "kW/m",
      xRange: [50, 2500],
      yRange: [0.05, 1.2],
      xLog: true,
      yLog: true,
      xTicks: [50, 100, 200, 400, 600, 1000, 2000],
      yTicks: [0.05, 0.1, 0.2, 0.4, 0.6, 1, 1.2],
      curves: exhaustCurves,
      points: exhaustPoints,
    },
    {
      id: "tanks",
      title: "Hot tanks",
      reference: "6.8, Table 1",
      description: "Plot of the heat-emission values in Table 1, with linear interpolation between tabulated temperatures.",
      xLabel: "Tank temperature (°C)",
      yLabel: "Heat emission (kW/m²)",
      xUnit: "°C",
      yUnit: "kW/m²",
      xRange: [60, 100],
      yRange: [0, 0.6],
      xLog: false,
      yLog: false,
      xTicks: [60, 70, 80, 90, 100],
      yTicks: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6],
      curves: tankCurves,
      points: active.filter((i) => i.kind === "t").map((i) => ({
        id: i.id,
        name: itemName(i),
        x: i.v.method === "direct" ? NaN : Number(i.v.temperature),
        y: i.v.method === "direct" ? null :
          interpolate(TANK_TEMPERATURES.map((t, index) => [t, TANK_TABLE[i.v.insulation][index]]), Number(i.v.temperature)).value,
        custom: i.v.method === "direct",
        note: i.v.method === "direct"
          ? `User data: ${fmt(heat(i))} kW total heat emission.`
          : `${i.v.insulation === "0" ? "Uninsulated" : `${i.v.insulation} mm insulation`}; exposed area ${fmt(Number(i.v.area))} m².`,
      })),
    },
  ];
}
