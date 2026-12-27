export const RHO = 1.13;
export const C_AIR = 1.01;
export const DELTA_T = 12.5;

export type Kind = "dp" | "dg" | "b" | "p" | "g" | "el" | "ep" | "t" | "o";
export type Values = Record<string, string>;
export type Status = "active" | "standby" | "casing";

export interface Item {
  id: string;
  kind: Kind;
  name: string;
  status: Status;
  v: Values;
}

export interface VentilationInput {
  project: string;
  space: string;
  items: Item[];
  factorMode: "default" | "custom";
  factor: string;
  volume: string;
  fans: string;
}

export const CATEGORIES: { kind: Kind; title: string; clause: string; description: string }[] = [
  { kind: "dp", title: "Main propulsion diesel engines", clause: "5.2.2, 6.1", description: "Use the service standard power at maximum continuous output for each engine." },
  { kind: "dg", title: "Diesel generator engines", clause: "5.2.3, 6.2", description: "Use the mechanical power of each diesel engine. Exclude standby units." },
  { kind: "b", title: "Boilers and thermal fluid heaters", clause: "5.2.4, 6.3", description: "Include fuel-fired units operating under normal sea conditions. Enter exhaust gas-fired boilers under exhaust pipes." },
  { kind: "p", title: "Steam and condensate pipes", clause: "6.4", description: "Heat emission is a percentage of the total steam consumption." },
  { kind: "g", title: "Electrical generators", clause: "6.5", description: "Enter the generator power used as Pg in clause 6.5. Exclude standby sets." },
  { kind: "el", title: "Electrical installations", clause: "6.6", description: "Known simultaneous heat emissions take priority over the 20% estimate." },
  { kind: "ep", title: "Exhaust pipes and exhaust gas-fired boilers", clause: "6.7, 7.3", description: "Enter only the lengths within the engine room. The standard curves apply to approximately 70 mm of insulation." },
  { kind: "t", title: "Hot tanks", clause: "6.8, Table 1", description: "Enter the tank surface area exposed to the engine room." },
  { kind: "o", title: "Other components", clause: "6.9", description: "Include compressors, steam turbines, reduction gears, separators, heat exchangers, piping and hydraulic systems." },
];

export interface Field {
  key: string;
  label: string;
  initial: string;
  options?: [string, string][];
  description?: string | ((v: Values) => string);
  min?: number;
  max?: number;
  positive?: boolean;
  integer?: boolean;
  show?: (v: Values) => boolean;
}

const num = (
  key: string,
  label: string,
  initial: string,
  extra: Partial<Field> = {},
): Field => ({ key, label, initial, ...extra });

const sel = (
  key: string,
  label: string,
  initial: string,
  options: [string, string][],
  extra: Partial<Field> = {},
): Field => ({ key, label, initial, options, ...extra });

const count = (initial = "1") =>
  num("count", "Number of identical items", initial, { min: 1, max: 1000, integer: true });

const sourceOptions = (guidance: string): [string, string][] => [
  ["default", guidance],
  ["custom", "Manufacturer / user data"],
];

const is = (key: string, ...values: string[]) => (v: Values) => values.includes(v[key]);
const notDirect = (v: Values) => v.heatMode !== "direct";

function engineFields(kind: "dp" | "dg"): Field[] {
  return [
    count(kind === "dg" ? "2" : "1"),
    num("power", "Power per engine (kW)", kind === "dp" ? "6000" : "800", { positive: true }),
    sel("stroke", "Engine type", kind === "dp" ? "2" : "4", [
      ["2", "2-stroke"],
      ["4", "4-stroke"],
    ]),
    sel("airMode", "Combustion air data", "default", sourceOptions("ISO 8861 guidance value")),
    num("mad", "Specific combustion air mad (kg/(kW·s))", "0.002", {
      positive: true,
      show: is("airMode", "custom"),
    }),
    sel("heatMode", "Heat emission data", "default", [
      ["default", "ISO 8861 equation — 7.1"],
      ["percent", "Manufacturer heat loss (%)"],
      ["direct", "Manufacturer heat emission (kW)"],
    ]),
    num("heatPercent", "Heat loss Δhd (%)", "2", { max: 100, show: is("heatMode", "percent") }),
    num("heatDirect", "Heat emission per engine (kW)", "50", { show: is("heatMode", "direct") }),
  ];
}

const boilerThermalFuel = (v: Values) => v.basis === "thermal";

export const FIELDS: Record<Kind, Field[]> = {
  dp: engineFields("dp"),
  dg: engineFields("dg"),
  b: [
    count(),
    sel("basis", "Capacity basis", "steam", [
      ["steam", "Steam capacity (kg/h)"],
      ["thermal", "Thermal capacity (kW)"],
    ]),
    num("steam", "Steam capacity per boiler (kg/h)", "1800", { positive: true, show: is("basis", "steam") }),
    num("thermal", "Thermal capacity per unit (kW)", "1200", { positive: true, show: is("basis", "thermal") }),
    sel("fuelMode", "Fuel consumption data", "default", [
      ["default", "ISO 8861 guidance — 0.077 kg/kg"],
      ["custom", "Manufacturer / user data"],
    ], { show: is("basis", "steam") }),
    num("fuelSteam", "Fuel consumption mfs (kg fuel/kg steam)", "0.077", {
      positive: true,
      show: (v) => v.basis === "steam" && v.fuelMode === "custom",
    }),
    sel("thermalFuelMode", "Fuel consumption data", "hourly", [
      ["hourly", "0.11 kg/kWh — interpreted hourly value"],
      ["equivalent", "Derived from steam equivalent — 6.4"],
      ["custom", "Manufacturer / user data"],
      ["literal", "0.11 kg/(s·kW) — literal printed value"],
    ], {
      show: boilerThermalFuel,
      description: (v) =>
        v.thermalFuelMode === "custom"
          ? "Enter the manufacturer's fuel consumption per hour per kW."
          : "Clause 5.2.4 prints 0.11 kg/(s·kW), which is physically implausible. The default interprets 0.11 as kg/kWh; this is a calculator assumption.",
    }),
    num("fuelThermal", "Fuel consumption (kg fuel/kWh)", "0.11", {
      positive: true,
      show: (v) => v.basis === "thermal" && v.thermalFuelMode === "custom",
    }),
    sel("airMode", "Combustion air data", "default", sourceOptions("ISO 8861 guidance — 15.7 kg/kg")),
    num("maf", "Air requirement maf (kg air/kg fuel)", "15.7", { positive: true, show: is("airMode", "custom") }),
    sel("heatMode", "Heat emission data", "default", [
      ["default", "ISO 8861 graph — 7.2 (approximate)"],
      ["percent", "Manufacturer / user heat loss (%)"],
      ["direct", "Manufacturer heat emission (kW)"],
    ]),
    num("heatPercent", "Heat loss Δhb (%)", "0.8", { max: 100, show: is("heatMode", "percent") }),
    num("heatDirect", "Heat emission per unit to engine room (kW)", "10", {
      show: is("heatMode", "direct"),
      description: "Enter the final heat emitted to the engine room; the location factor is not applied again.",
    }),
    sel("calorificMode", "Fuel calorific value data", "default", sourceOptions("ISO 8861 guidance — 40,200 kJ/kg"), {
      show: (v) => v.basis === "steam" && notDirect(v),
    }),
    num("calorific", "Lower calorific value h (kJ/kg)", "40200", {
      positive: true,
      show: (v) => v.basis === "steam" && notDirect(v) && v.calorificMode === "custom",
    }),
    sel("location", "Boiler location factor B1", "1", [
      ["1", "B1 = 1 — normal engine-room location"],
      ["0.1", "B1 = 0.1 — directly below exposed casing"],
    ], {
      show: notDirect,
      description: "B1 = 0.1 is specified in 6.7. B1 = 1 applies the full calculated heat emission.",
    }),
  ],
  p: [
    sel("heatMode", "Heat emission data", "default", [
      ["default", "ISO 8861 guidance — 0.2%"],
      ["percent", "Manufacturer / user heat loss (%)"],
      ["direct", "Known heat emission (kW)"],
    ]),
    sel("basis", "Steam consumption basis", "kgh", [
      ["kgh", "Steam mass flow (kg/h)"],
      ["kw", "Steam consumption (kW)"],
    ], { show: notDirect }),
    num("steam", "Total steam consumption (kg/h)", "1800", { show: (v) => notDirect(v) && v.basis === "kgh" }),
    num("thermal", "Total steam consumption (kW)", "1125", { show: (v) => notDirect(v) && v.basis === "kw" }),
    num("heatPercent", "Heat loss Δhp (%)", "0.2", { max: 100, show: is("heatMode", "percent") }),
    num("heatDirect", "Total heat emission (kW)", "2", { show: is("heatMode", "direct") }),
  ],
  g: [
    count("2"),
    sel("cooling", "Generator cooling", "air", [
      ["air", "Air-cooled"],
      ["water", "Water-cooled — heat removed by cooling water"],
      ["direct", "Known heat emission to engine room"],
    ]),
    num("power", "Generator power Pg per unit (kW)", "760", { positive: true, show: is("cooling", "air") }),
    sel("effMode", "Efficiency data", "default", sourceOptions("ISO 8861 guidance — 94%"), { show: is("cooling", "air") }),
    num("efficiency", "Generator efficiency η (%)", "94", { positive: true, max: 100, show: (v) => v.cooling === "air" && v.effMode === "custom" }),
    num("heatDirect", "Heat emission per generator (kW)", "5", { show: is("cooling", "direct") }),
  ],
  el: [
    sel("method", "Electrical heat emission method", "known", [
      ["known", "6.6 a) — known simultaneous heat emission"],
      ["rated", "6.6 b) — 20% of rated power"],
    ]),
    num("heatDirect", "Simultaneous heat emission (kW)", "15", { show: is("method", "known") }),
    num("power", "Rated power of apparatus and lighting in use (kW)", "100", { show: is("method", "rated") }),
  ],
  ep: [
    count(),
    sel("method", "Heat emission data", "graph", [
      ["graph", "ISO 8861 graph — 7.3 (approximate)"],
      ["linear", "Known heat emission per metre"],
      ["direct", "Known heat emission (kW)"],
    ]),
    num("diameter", "Exhaust pipe diameter (mm)", "600", { positive: true, show: is("method", "graph") }),
    num("length", "Length per pipe in engine room (m)", "12", { show: is("method", "graph", "linear") }),
    sel("tempMode", "Exhaust temperature difference", "2", [
      ["2", "2-stroke guidance — 250 K"],
      ["4", "4-stroke guidance — 320 K"],
      ["250", "Graph curve — 250 K"],
      ["300", "Graph curve — 300 K"],
      ["350", "Graph curve — 350 K"],
      ["custom", "Enter temperature difference"],
    ], { show: is("method", "graph") }),
    num("temperature", "Temperature difference Δt (K)", "320", {
      min: 250,
      max: 350,
      show: (v) => v.method === "graph" && v.tempMode === "custom",
      description: "The graph covers 250–350 K. For other values, enter known heat emission.",
    }),
    num("linear", "Heat emission per metre (kW/m)", "0.3", { show: is("method", "linear") }),
    num("heatDirect", "Heat emission per unit before location factor (kW)", "5", { show: is("method", "direct") }),
    sel("location", "Location factor B1", "1", [
      ["1", "B1 = 1 — normal engine-room location"],
      ["0.1", "B1 = 0.1 — exhaust gas boiler below exposed casing"],
    ]),
  ],
  t: [
    sel("method", "Heat emission data", "table", [
      ["table", "ISO 8861 Table 1"],
      ["direct", "Known heat emission (kW)"],
    ]),
    num("area", "Exposed tank surface area (m²)", "40", { show: is("method", "table") }),
    sel("insulation", "Tank insulation", "30", [
      ["0", "Uninsulated"],
      ["30", "30 mm"],
      ["50", "50 mm"],
    ], { show: is("method", "table") }),
    num("temperature", "Tank temperature (°C)", "80", {
      min: 60,
      max: 100,
      show: is("method", "table"),
      description: "Table 1 covers 60–100 °C. Intermediate temperatures are linearly interpolated.",
    }),
    num("heatDirect", "Total heat emission (kW)", "2", { show: is("method", "direct") }),
  ],
  o: [
    count(),
    num("heatDirect", "Heat emission per item (kW)", "20"),
  ],
};

const DEFAULT_NAMES: Record<Kind, string> = {
  dp: "Main engine",
  dg: "Diesel generator engine",
  b: "Auxiliary boiler",
  p: "Steam and condensate pipes",
  g: "Air-cooled generator",
  el: "Electrical apparatus and lighting",
  ep: "Main engine exhaust pipe",
  t: "Heated fuel tank",
  o: "Auxiliary machinery",
};

export function createItem(kind: Kind, id: string, patch: Values = {}): Item {
  const v: Values = {};
  for (const f of FIELDS[kind]) v[f.key] = f.initial;
  return { id, kind, name: DEFAULT_NAMES[kind], status: "active", v: { ...v, ...patch } };
}

export function defaultInput(): VentilationInput {
  const items = [
    createItem("dp", "item-1", { count: "1" }),
    createItem("dg", "item-2", { count: "2" }),
    createItem("b", "item-3", { count: "1" }),
  ];
  return {
    project: "",
    space: "Main engine room",
    items,
    factorMode: "default",
    factor: "0.4",
    volume: "3000",
    fans: "2",
  };
}

export function fmt(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (n === 0) return "0";
  const a = Math.abs(n);
  if (a < 1e-7 || a >= 1e12) return n.toExponential(4);
  if (a < 1) return n.toLocaleString("en-US", { maximumSignificantDigits: 6, useGrouping: false });
  return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

// Round minimum fan capacities upward, allowing for floating-point error.
export function ceilCapacity(value: number): number {
  const nearest = Math.round(value);
  const tolerance = Number.EPSILON * Math.max(1, Math.abs(value)) * 8;
  return Math.abs(value - nearest) <= tolerance ? nearest : Math.ceil(value);
}

function p(n: number): string {
  return n < 0 ? `(${fmt(n)})` : fmt(n);
}

type Point = [number, number];

// Approximate readings from the two separate axes of ISO 8861:1998, 7.2.
export const BOILER_STEAM: Point[] = [
  [0.2, 1.101], [0.2449, 1.056], [0.3, 1.011], [0.3873, 0.939],
  [0.5, 0.870], [0.7071, 0.791], [1, 0.717], [1.581, 0.625],
  [2.5, 0.542], [3.536, 0.489], [5, 0.442], [7.071, 0.400],
  [10, 0.362], [14.14, 0.328], [20, 0.300], [24.49, 0.281], [30, 0.271],
];
export const BOILER_THERMAL: Point[] = [
  [500, 1.111], [707.1, 1.026], [1000, 0.939], [1414, 0.855],
  [2000, 0.776], [3162, 0.680], [5000, 0.592], [7071, 0.532],
  [10000, 0.481], [15810, 0.420], [25000, 0.368], [43300, 0.319], [75000, 0.279],
];

export const TANK_TEMPERATURES = [60, 70, 80, 90, 100];
export const TANK_TABLE: Record<string, number[]> = {
  "0": [0.14, 0.234, 0.328, 0.42, 0.515],
  "30": [0.02, 0.035, 0.05, 0.06, 0.08],
  "50": [0.01, 0.02, 0.03, 0.04, 0.05],
};

// Power-law approximations fitted to the log-log curves of ISO 8861:1998, 7.3.
export const EXHAUST_CURVES: { delta: number; coefficient: number; exponent: number }[] = [
  { delta: 250, coefficient: 0.003562, exponent: 0.7029 },
  { delta: 300, coefficient: 0.004501, exponent: 0.6915 },
  { delta: 350, coefficient: 0.005306, exponent: 0.6926 },
];

export function interpolate(points: Point[], x: number, logarithmic = false) {
  let i = 0;
  while (i < points.length - 2 && x > points[i + 1][0]) i++;
  const [x1, y1] = points[i];
  const [x2, y2] = points[i + 1];
  const exact = points.find((pt) => Math.abs(pt[0] - x) < 1e-10);
  if (exact) return { value: exact[1], x1: exact[0], x2: exact[0], y1: exact[1], y2: exact[1], exact: true };
  const t = logarithmic
    ? Math.log(x / x1) / Math.log(x2 / x1)
    : (x - x1) / (x2 - x1);
  return { value: y1 + t * (y2 - y1), x1, x2, y1, y2, exact: false };
}

export interface Step {
  id: string;
  group: "combustion" | "heat" | "total" | "supplementary";
  label: string;
  formula: string;
  substitution: string;
  value: number;
  unit: string;
  reference: string;
  explanation: string;
}

export interface ItemResult {
  id: string;
  kind: Kind;
  name: string;
  status: Status;
  combustion: number;
  heat: number;
}

export interface VentilationResult {
  items: ItemResult[];
  steps: Step[];
  combustion: Record<"dp" | "dg" | "b", number>;
  heat: Record<Kind, number>;
  qc: number;
  totalHeat: number;
  qh: number;
  combined: number;
  minimum: number;
  total: number;
  governing: "combined" | "minimum" | "equal";
  warnings: string[];
}

export type Calculation =
  | { ok: true; result: VentilationResult }
  | { ok: false; errors: string[]; invalid: string[] };

export function fieldId(item: Item, key: string) {
  return `vent-${item.id}-${key}`;
}

export function visibleFields(item: Item): Field[] {
  return FIELDS[item.kind].filter((f) => !f.show || f.show(item.v));
}

export function itemName(item: Item): string {
  return item.name.trim() || CATEGORIES.find((c) => c.kind === item.kind)!.title;
}

export function calculateVentilation(input: VentilationInput): Calculation {
  const errors: string[] = [];
  const invalid: string[] = [];
  const warnings: string[] = [];

  function read(
    raw: string | undefined,
    id: string,
    label: string,
    rules: Partial<Field> = {},
  ): number {
    const text = (raw ?? "").trim();
    const value = Number(text);
    let problem = "";
    if (text === "" || !Number.isFinite(value)) problem = "enter a valid number";
    else if (rules.positive && value <= 0) problem = "must be greater than 0";
    else if (value < (rules.min ?? 0)) problem = `must be at least ${fmt(rules.min ?? 0)}`;
    else if (rules.max !== undefined && value > rules.max) problem = `must be at most ${fmt(rules.max)}`;
    else if (rules.integer && !Number.isInteger(value)) problem = "must be a whole number";
    else if (Math.abs(value) > 1e9) problem = "is too large";
    if (problem) {
      errors.push(`${label}: ${problem}.`);
      invalid.push(id);
      return 0;
    }
    return value;
  }

  const steps: Step[] = [];
  const items: ItemResult[] = [];
  const combustion = { dp: 0, dg: 0, b: 0 };
  const heat: Record<Kind, number> = { dp: 0, dg: 0, b: 0, p: 0, g: 0, el: 0, ep: 0, t: 0, o: 0 };

  for (const item of input.items) {
    const name = itemName(item);
    if (item.status !== "active") {
      items.push({ id: item.id, kind: item.kind, name, status: item.status, combustion: 0, heat: 0 });
      continue;
    }
    const v = item.v;
    const values: Record<string, number> = {};
    for (const f of visibleFields(item)) {
      if (f.options) {
        if (!f.options.some(([value]) => value === v[f.key])) {
          errors.push(`${name} — ${f.label}: select a valid option.`);
          invalid.push(fieldId(item, f.key));
        }
      } else {
        values[f.key] = read(v[f.key], fieldId(item, f.key), `${name} — ${f.label}`, f);
      }
    }
    const x = (key: string) => values[key] ?? 0;
    const n = x("count") || 1;
    const hasCount = FIELDS[item.kind].some((f) => f.key === "count");
    const N = hasCount ? "n × " : "";
    const ns = hasCount ? `${p(n)} × ` : "";
    let sequence = 0;
    const add = (
      group: Step["group"],
      label: string,
      formula: string,
      substitution: string,
      value: number,
      unit: string,
      reference: string,
      explanation: string,
    ) => {
      steps.push({
        id: `${item.id}-${sequence++}`,
        group,
        label: `${name} — ${label}`,
        formula,
        substitution,
        value,
        unit,
        reference,
        explanation,
      });
    };
    const rangeError = (key: string, message: string) => {
      errors.push(`${name}: ${message}`);
      invalid.push(fieldId(item, key));
    };

    let q = 0;
    let h = 0;

    if (item.kind === "dp" || item.kind === "dg") {
      const P = x("power");
      const two = v.stroke === "2";
      const mad = v.airMode === "custom" ? x("mad") : two ? 0.0023 : 0.002;
      const airClause = item.kind === "dp" ? "5.2.2" : "5.2.3";
      const heatClause = item.kind === "dp" ? "6.1" : "6.2";
      q = n * P * mad / RHO;
      add("combustion", "combustion air", `q${sub(item.kind)} = ${N}P × mad / ρ`,
        `${ns}${p(P)} × ${p(mad)} / 1.13`, q, "m³/s", airClause,
        v.airMode === "custom"
          ? "Specific combustion air is entered by the user. Air density is 1.13 kg/m³."
          : `ISO guidance value for a ${two ? "2-stroke" : "4-stroke"} engine: mad = ${two ? "0.0023" : "0.0020"} kg/(kW·s).`);

      if (v.heatMode === "direct") {
        h = n * x("heatDirect");
        add("heat", "heat emission", `φ${sub(item.kind)} = ${N}φunit`, `${ns}${p(x("heatDirect"))}`, h, "kW",
          `${heatClause}; 5.1`, "Heat emission per engine is entered by the user from manufacturer data.");
      } else if (v.heatMode === "percent") {
        h = n * P * x("heatPercent") / 100;
        add("heat", "heat emission", `φ${sub(item.kind)} = ${N}P × Δhd / 100`,
          `${ns}${p(P)} × ${p(x("heatPercent"))} / 100`, h, "kW", heatClause,
          "Heat loss percentage is entered by the user.");
      } else {
        const a = two ? 0.141 : 0.396;
        const b = two ? 0.76 : 0.7;
        h = n * a * Math.pow(P, b);
        add("heat", "heat emission", `φ${sub(item.kind)} = ${N}${a} × P^${two ? "0.76" : "0.70"}`,
          `${ns}${a} × ${p(P)}^${two ? "0.76" : "0.70"}`, h, "kW", `${heatClause}; 7.1`,
          `ISO guidance equation for a ${two ? "2-stroke" : "4-stroke"} engine at 35 °C. Each engine is evaluated separately, then multiplied by the number of identical engines.${P > 0 ? ` Equivalent heat loss: ${fmt(h / (n * P) * 100)}% of engine power.` : ""}`);
        const [lo, hi] = two ? [2500, 50000] : [420, 30000];
        if (P > 0 && (P < lo || P > hi)) {
          warnings.push(`${name}: ${fmt(P)} kW is outside the approximate plotted range of ${fmt(lo)}–${fmt(hi)} kW in 7.1. The printed equation has been extrapolated; use manufacturer data where available.`);
        }
      }
    } else if (item.kind === "b") {
      const steam = v.basis === "steam";
      const capacity = steam ? x("steam") / 3600 : x("thermal");
      let fuel = 0;
      let fuelNote = "";
      if (steam) {
        add("combustion", "steam capacity conversion", "ms = steam capacity (kg/h) / 3600",
          `${p(x("steam"))} / 3600`, capacity, "kg/s", "5.2.4", "Steam capacity of one boiler, converted to kg/s.");
        fuel = v.fuelMode === "custom" ? x("fuelSteam") : 0.077;
        fuelNote = v.fuelMode === "custom" ? "Fuel consumption is entered by the user." : "ISO guidance value: mfs = 0.077 kg fuel/kg steam.";
      } else {
        let hourly = 0;
        if (v.thermalFuelMode === "literal") {
          fuel = 0.11;
          fuelNote = "Literal printed value in 5.2.4: 0.11 kg/(s·kW).";
          warnings.push(`${name}: the literal value 0.11 kg/(s·kW) printed in 5.2.4 gives a physically implausible fuel consumption. Check the boiler manufacturer's data.`);
        } else {
          if (v.thermalFuelMode === "custom") {
            hourly = x("fuelThermal");
            fuelNote = "Fuel consumption is entered by the user in kg/kWh.";
          } else if (v.thermalFuelMode === "equivalent") {
            hourly = 1.6 * 0.077;
            fuelNote = "Calculator derivation: 1 kW ≈ 1.6 kg/h steam (6.4), multiplied by 0.077 kg fuel/kg steam (5.2.4).";
          } else {
            hourly = 0.11;
            fuelNote = "Calculator assumption: the printed value 0.11 is interpreted as kg/kWh. Clause 5.2.4 prints 0.11 kg/(s·kW).";
          }
          fuel = hourly / 3600;
          add("combustion", "fuel consumption conversion",
            v.thermalFuelMode === "equivalent" ? "mfs = 1.6 × 0.077 / 3600" : "mfs = fuel consumption (kg/kWh) / 3600",
            v.thermalFuelMode === "equivalent" ? "1.6 × 0.077 / 3600" : `${p(hourly)} / 3600`,
            fuel, "kg/(s·kW)", v.thermalFuelMode === "equivalent" ? "5.2.4; 6.4" : "5.2.4", fuelNote);
        }
        if (v.thermalFuelMode === "hourly") {
          warnings.push(`${name}: fuel consumption uses 0.11 kg/kWh. ISO 8861:1998, 5.2.4 prints 0.11 kg/(s·kW); the hourly interpretation is identified here as a calculator assumption.`);
        }
      }
      const maf = v.airMode === "custom" ? x("maf") : 15.7;
      q = n * capacity * fuel * maf / RHO;
      add("combustion", "combustion air", `qb = ${N}${steam ? "ms" : "Qb"} × mfs × maf / ρ`,
        `${ns}${p(capacity)} × ${p(fuel)} × ${p(maf)} / 1.13`, q, "m³/s", "5.2.4",
        `${fuelNote} ${v.airMode === "custom" ? "Air requirement is entered by the user." : "ISO guidance value: maf = 15.7 kg air/kg fuel."}`);

      if (v.heatMode === "direct") {
        h = n * x("heatDirect");
        add("heat", "heat emission", `φb = ${N}φunit`, `${ns}${p(x("heatDirect"))}`, h, "kW", "6.3; 5.1",
          "Final heat emission to the engine room is entered by the user.");
      } else {
        let loss = x("heatPercent");
        if (v.heatMode === "default") {
          const table = steam ? BOILER_STEAM : BOILER_THERMAL;
          const lo = table[0][0];
          const hi = table[table.length - 1][0];
          const unit = steam ? "kg/s" : "kW";
          if (capacity < lo - 1e-9 || capacity > hi + 1e-9) {
            rangeError(steam ? "steam" : "thermal",
              `boiler capacity ${fmt(capacity)} ${unit} is outside the 7.2 graph range (${fmt(lo)}–${fmt(hi)} ${unit}). Select manufacturer / user heat loss or enter known heat emission.`);
            loss = 0;
          } else {
            const r = interpolate(table, capacity, true);
            loss = r.value;
            add("heat", "boiler heat loss",
              r.exact ? "Δhb = graph reading" : "Δhb = y₁ + (y₂ − y₁) × ln(x / x₁) / ln(x₂ / x₁)",
              r.exact ? `x = ${fmt(capacity)} ${unit}` :
                `${fmt(r.y1)} + (${fmt(r.y2)} − ${fmt(r.y1)}) × ln(${fmt(capacity)} / ${fmt(r.x1)}) / ln(${fmt(r.x2)} / ${fmt(r.x1)})`,
              loss, "%", "7.2",
              `Approximate reading of the ${steam ? "steam capacity" : "thermal capacity"} axis of the boiler graph. Interpolation is linear against the logarithm of capacity.`);
          }
        }
        const b1 = Number(v.location);
        const locationNote = b1 === 0.1
          ? "B1 = 0.1 for a boiler directly below an exposed casing (6.7)."
          : "B1 = 1: the full heat emission is assigned to the engine room.";
        if (steam) {
          const calorific = v.calorificMode === "custom" ? x("calorific") : 40200;
          h = n * capacity * fuel * calorific * loss / 100 * b1;
          add("heat", "heat emission", `φb = ${N}ms × mfs × h × Δhb / 100 × B1`,
            `${ns}${p(capacity)} × ${p(fuel)} × ${p(calorific)} × ${p(loss)} / 100 × ${fmt(b1)}`,
            h, "kW", "6.3; 6.7",
            `${v.calorificMode === "custom" ? "Lower calorific value is entered by the user." : "ISO guidance value: h = 40,200 kJ/kg."} ${locationNote}`);
        } else {
          h = n * capacity * b1 * loss / 100;
          add("heat", "heat emission", `φb = ${N}Qb × B1 × Δhb / 100`,
            `${ns}${p(capacity)} × ${fmt(b1)} × ${p(loss)} / 100`, h, "kW", "6.3; 6.7", locationNote);
        }
      }
    } else if (item.kind === "p") {
      if (v.heatMode === "direct") {
        h = x("heatDirect");
        add("heat", "heat emission", "φp = entered heat emission", fmt(h), h, "kW", "6.4; 5.1", "Heat emission is entered by the user.");
      } else {
        let msc = x("thermal");
        if (v.basis === "kgh") {
          msc = x("steam") / 1.6;
          add("heat", "steam consumption conversion", "msc = steam consumption (kg/h) / 1.6",
            `${p(x("steam"))} / 1.6`, msc, "kW", "6.4", "The standard gives 1 kW ≈ 1.6 kg/h of steam.");
        }
        const loss = v.heatMode === "percent" ? x("heatPercent") : 0.2;
        h = msc * loss / 100;
        add("heat", "heat emission", "φp = msc × Δhp / 100", `${p(msc)} × ${p(loss)} / 100`, h, "kW", "6.4",
          v.heatMode === "percent" ? "Heat loss percentage is entered by the user." : "ISO guidance value: Δhp = 0.2%.");
      }
    } else if (item.kind === "g") {
      if (v.cooling === "air") {
        const eta = v.effMode === "custom" ? x("efficiency") : 94;
        h = n * x("power") * (1 - eta / 100);
        add("heat", "heat emission", `φg = ${N}Pg × (1 − η / 100)`,
          `${ns}${p(x("power"))} × (1 − ${p(eta)} / 100)`, h, "kW", "6.5",
          v.effMode === "custom" ? "Generator efficiency is entered by the user." : "ISO guidance value: η = 94%.");
      } else if (v.cooling === "direct") {
        h = n * x("heatDirect");
        add("heat", "heat emission", `φg = ${N}φunit`, `${ns}${p(x("heatDirect"))}`, h, "kW", "6.5; 5.1",
          "Heat emitted to the engine room is entered by the user.");
      } else {
        add("heat", "heat emission", "φg = 0", "0", 0, "kW", "6.5",
          "Clause 6.5 calculates air-cooled generators. This generator is specified as water-cooled, with its heat removed by cooling water.");
      }
    } else if (item.kind === "el") {
      if (v.method === "known") {
        h = x("heatDirect");
        add("heat", "heat emission", "φel = entered simultaneous heat emission", fmt(h), h, "kW", "6.6 a)",
          "Known simultaneous heat emission is the preferred method.");
      } else {
        h = 0.2 * x("power");
        add("heat", "heat emission", "φel = 0.20 × Pel", `0.20 × ${p(x("power"))}`, h, "kW", "6.6 b)",
          "Estimate for conventional ships when full electrical details are unavailable: 20% of the rated power of apparatus and lighting in use at sea.");
      }
    } else if (item.kind === "ep") {
      const b1 = Number(v.location);
      let perMetre = 0;
      if (v.method === "graph") {
        const d = x("diameter");
        const dt = v.tempMode === "2" ? 250 : v.tempMode === "4" ? 320 : v.tempMode === "custom" ? x("temperature") : Number(v.tempMode);
        if (d > 0 && (d < 60 || d > 2000)) {
          rangeError("diameter", "exhaust pipe diameter is outside the supported graph range of 60–2,000 mm. Enter known heat emission per metre or total heat emission.");
        }
        const curveValue = (c: typeof EXHAUST_CURVES[number]) => c.coefficient * Math.pow(d, c.exponent);
        const exact = EXHAUST_CURVES.find((c) => c.delta === dt);
        if (exact) {
          perMetre = curveValue(exact);
          add("heat", "heat emission per metre", `φ′ep = ${exact.coefficient} × D^${exact.exponent}`,
            `${exact.coefficient} × ${p(d)}^${exact.exponent}`, perMetre, "kW/m", "6.7; 7.3",
            `Approximation of the Δt = ${dt} K curve, for approximately 70 mm insulation.`);
        } else {
          const lower = dt <= 300 ? EXHAUST_CURVES[0] : EXHAUST_CURVES[1];
          const upper = dt <= 300 ? EXHAUST_CURVES[1] : EXHAUST_CURVES[2];
          const a = curveValue(lower);
          const b = curveValue(upper);
          for (const [c, value] of [[lower, a], [upper, b]] as const) {
            add("heat", `curve at ${c.delta} K`, `φ′ep,${c.delta} = ${c.coefficient} × D^${c.exponent}`,
              `${c.coefficient} × ${p(d)}^${c.exponent}`, value, "kW/m", "7.3",
              "Approximation of the corresponding exhaust graph curve, for approximately 70 mm insulation.");
          }
          perMetre = a + (b - a) * (dt - lower.delta) / (upper.delta - lower.delta);
          add("heat", "interpolated heat emission per metre",
            "φ′ep = φ′₁ + (φ′₂ − φ′₁) × (Δt − Δt₁) / (Δt₂ − Δt₁)",
            `${fmt(a)} + (${fmt(b)} − ${fmt(a)}) × (${fmt(dt)} − ${lower.delta}) / (${upper.delta} − ${lower.delta})`,
            perMetre, "kW/m", "6.7; 7.3",
            `${v.tempMode === "4" ? "ISO guidance for 4-stroke engines: Δt = 320 K. " : ""}Linear interpolation between temperature curves is a calculator assumption.`);
        }
      } else if (v.method === "linear") {
        perMetre = x("linear");
      }
      if (v.method === "direct") {
        h = n * x("heatDirect") * b1;
        add("heat", "heat emission", `φep = ${N}φunit × B1`, `${ns}${p(x("heatDirect"))} × ${fmt(b1)}`,
          h, "kW", "6.7", "Heat emission before applying the location factor is entered by the user.");
      } else {
        h = n * x("length") * perMetre * b1;
        add("heat", "heat emission", `φep = ${N}L × φ′ep × B1`,
          `${ns}${p(x("length"))} × ${p(perMetre)} × ${fmt(b1)}`, h, "kW", "6.7",
          b1 === 0.1 ? "B1 = 0.1 for an exhaust gas boiler directly below an exposed casing." : "B1 = 1: the full heat emission is assigned to the engine room.");
      }
    } else if (item.kind === "t") {
      if (v.method === "direct") {
        h = x("heatDirect");
        add("heat", "heat emission", "φt = entered heat emission", fmt(h), h, "kW", "6.8; 5.1", "Heat emission is entered by the user.");
      } else {
        const row = TANK_TABLE[v.insulation] ?? TANK_TABLE["0"];
        const r = interpolate(TANK_TEMPERATURES.map((t, i) => [t, row[i]] as Point), x("temperature"));
        add("heat", "tank heat flux",
          r.exact ? "φ′t = Table 1 value" : "φ′t = y₁ + (y₂ − y₁) × (T − T₁) / (T₂ − T₁)",
          r.exact ? `T = ${fmt(x("temperature"))} °C` :
            `${fmt(r.y1)} + (${fmt(r.y2)} − ${fmt(r.y1)}) × (${fmt(x("temperature"))} − ${fmt(r.x1)}) / (${fmt(r.x2)} − ${fmt(r.x1)})`,
          r.value, "kW/m²", "6.8, Table 1",
          `${v.insulation === "0" ? "Uninsulated tank" : `Tank insulation: ${v.insulation} mm`}.${r.exact ? "" : " Linear interpolation between tabulated temperatures is a calculator assumption."}`);
        h = x("area") * r.value;
        add("heat", "heat emission", "φt = A × φ′t", `${p(x("area"))} × ${p(r.value)}`, h, "kW", "6.8",
          "Only tank surfaces contiguous with the engine room are included.");
      }
    } else if (item.kind === "o") {
      h = n * x("heatDirect");
      add("heat", "heat emission", `φo = ${N}φunit`, `${ns}${p(x("heatDirect"))}`, h, "kW", "6.9",
        "Heat emission of other components is entered by the user.");
    }

    if (item.kind === "dp" || item.kind === "dg" || item.kind === "b") combustion[item.kind] += q;
    heat[item.kind] += h;
    items.push({ id: item.id, kind: item.kind, name, status: item.status, combustion: q, heat: h });
  }

  if (!input.items.some((i) => i.status === "active")) {
    errors.push("Add or enable at least one item in operation to calculate ventilation.");
  }

  const factor = input.factorMode === "custom"
    ? read(input.factor, "vent-factor", "Combustion air heat-removal factor", { max: 1 })
    : 0.4;
  if (input.factorMode === "custom" && factor !== 0.4) {
    warnings.push(`A user-defined factor of ${fmt(factor)} replaces the usual factor of 0.4. Clause 5.3 allows this factor to be reconsidered for special arrangements.`);
  }

  const totalStep = (
    group: Step["group"], id: string, label: string, formula: string, substitution: string,
    value: number, unit: string, reference: string, explanation: string,
  ) => steps.push({ id, group, label, formula, substitution, value, unit, reference, explanation });

  for (const kind of ["dp", "dg", "b"] as const) {
    const values = items.filter((i) => i.kind === kind && i.status === "active").map((i) => i.combustion);
    totalStep("total", `sum-${kind}`, `Combustion air — ${CATEGORIES.find((c) => c.kind === kind)!.title.toLowerCase()}`,
      `q${sub(kind)} = Σ q${sub(kind)},i`, values.length ? values.map(p).join(" + ") : "0",
      combustion[kind], "m³/s", kind === "dp" ? "5.2.2" : kind === "dg" ? "5.2.3" : "5.2.4",
      "Sum of all included items in this category.");
  }
  const qc = combustion.dp + combustion.dg + combustion.b;
  totalStep("total", "qc", "Total combustion air", "qc = qdp + qdg + qb",
    `${p(combustion.dp)} + ${p(combustion.dg)} + ${p(combustion.b)}`, qc, "m³/s", "5.2.1",
    "Combustion air for main engines, diesel generator engines and boilers.");

  for (const c of CATEGORIES) {
    const values = items.filter((i) => i.kind === c.kind && i.status === "active").map((i) => i.heat);
    totalStep("total", `heat-${c.kind}`, `Heat emission — ${c.title.toLowerCase()}`,
      `φ${sub(c.kind)} = Σ φ${sub(c.kind)},i`, values.length ? values.map(p).join(" + ") : "0",
      heat[c.kind], "kW", `6.${CATEGORIES.indexOf(c) + 1}`, "Sum of all included items in this category.");
  }
  const totalHeat = CATEGORIES.reduce((sum, c) => sum + heat[c.kind], 0);
  totalStep("total", "heat-total", "Total heat emission",
    "Σφ = φdp + φdg + φb + φp + φg + φel + φep + φt + φo",
    CATEGORIES.map((c) => p(heat[c.kind])).join(" + "), totalHeat, "kW", "5.3",
    "Sum of all nine heat emission categories.");

  const thermalAir = totalHeat / (RHO * C_AIR * DELTA_T);
  totalStep("total", "thermal-air", "Airflow equivalent to total heat emission",
    "qthermal = Σφ / (ρ × c × ΔT)", `${p(totalHeat)} / (1.13 × 1.01 × 12.5)`,
    thermalAir, "m³/s", "4; 5.3",
    "ρ = 1.13 kg/m³ at 35 °C, 70% relative humidity and 101.3 kPa; c = 1.01 kJ/(kg·K); ΔT = 12.5 K.");

  const qh = thermalAir - factor * (combustion.dp + combustion.dg) - combustion.b;
  totalStep("total", "qh", "Airflow for evacuation of heat emission",
    "qh = Σφ / (ρ × c × ΔT) − k × (qdp + qdg) − qb",
    `${p(thermalAir)} − ${p(factor)} × (${p(combustion.dp)} + ${p(combustion.dg)}) − ${p(combustion.b)}`,
    qh, "m³/s", "5.3",
    `k = ${fmt(factor)}. ${input.factorMode === "custom" ? "Factor selected by the user." : "The usual factor is 0.4."} This term accounts for heat removed by combustion air.`);
  if (qh < 0) {
    warnings.push("The heat evacuation airflow qh is negative. Its signed value is retained in qc + qh, and the larger of the two total-airflow criteria determines the required airflow.");
  }

  const combined = qc + qh;
  const minimum = 1.5 * qc;
  totalStep("total", "combined", "Criterion a — combustion and heat evacuation", "Qa = qc + qh",
    `${p(qc)} + ${p(qh)}`, combined, "m³/s", "5.1 a)", "Sum of combustion airflow and heat evacuation airflow.");
  totalStep("total", "minimum", "Criterion b — minimum airflow", "Qb = 1.5 × qc",
    `1.5 × ${p(qc)}`, minimum, "m³/s", "5.1 b)", "Combustion airflow plus 50%.");
  const total = Math.max(combined, minimum);
  const governing = Math.abs(combined - minimum) < 1e-9 ? "equal" : combined > minimum ? "combined" : "minimum";
  totalStep("total", "total", "Required total airflow", "Q = max(Qa, Qb)",
    `max(${p(combined)}, ${p(minimum)})`, total, "m³/s", "5.1",
    governing === "equal" ? "Both criteria give the same airflow." :
      governing === "combined" ? "Criterion a governs." : "Criterion b governs.");
  totalStep("total", "hourly", "Required total airflow per hour", "Qh = ceil(Q × 3600)",
    `ceil(${p(total)} × 3600) = ceil(${p(total * 3600)})`, ceilCapacity(total * 3600), "m³/h", "Unit conversion",
    "Conversion from seconds to hours, rounded up to a whole number so the fan capacity meets the calculated requirement.");

  totalStep("supplementary", "distribution", "Air delivered at the top of the main engine",
    "Qdistribution ≈ 0.50 × Q", `0.50 × ${p(total * 3600)}`, total * 1800, "m³/h", "Annex A, A.1",
    "Informative guidance: approximately 50% of the ventilation air should be delivered at the level of the top of the main propulsion engine, close to the turbocharger inlet.");

  if (input.volume.trim() !== "") {
    const volume = read(input.volume, "vent-volume", "Engine room volume", { positive: true });
    totalStep("supplementary", "ach", "Air changes per hour", "ACH = Q × 3600 / V",
      `${p(total)} × 3600 / ${p(volume)}`, volume > 0 ? total * 3600 / volume : 0, "1/h",
      "Supplementary calculation", "Informational value. ISO 8861 determines the required airflow from combustion air and heat emission.");
  }
  if (input.fans.trim() !== "") {
    const fans = read(input.fans, "vent-fans", "Number of operating supply fans", { min: 1, max: 1000, integer: true });
    const perFan = fans > 0 ? total * 3600 / fans : 0;
    totalStep("supplementary", "fans", "Required airflow per operating supply fan", "Qfan = ceil(Q × 3600 / nfan)",
      `ceil(${p(total)} × 3600 / ${p(fans)}) = ceil(${p(perFan)})`, ceilCapacity(perFan), "m³/h",
      "Supplementary calculation", "Equal distribution among operating supply fans, rounded up to a whole number. Exclude standby fans from this count. No additional fan margin is applied.");
  }

  if (steps.some((s) => !Number.isFinite(s.value)) && errors.length === 0) {
    errors.push("The input values produce a result outside the supported numerical range.");
  }
  if (errors.length) return { ok: false, errors, invalid };
  return {
    ok: true,
    result: { items, steps, combustion, heat, qc, totalHeat, qh, combined, minimum, total, governing, warnings },
  };
}

function sub(kind: string): string {
  return `_${kind}`;
}
