export type SurfaceType =
  | "singleSide"
  | "singleBottom"
  | "doubleSide"
  | "doubleBottom"
  | "deck";

export type FieldDef = {
  key: string;
  label: string;
  value: string;
  kind?: "positive" | "nonnegative" | "temperature";
};

export type Surface = {
  id: number;
  name: string;
  type: SurfaceType;
  values: Record<string, string>;
  cargoViscosity?: (temperature: number) => number;
  ignoreHeatGain?: boolean;
  boundary?: SurfaceBoundary;
  adjacentTemperature?: string;
  cofferdamTemperature?: string;
};

export type SurfaceBoundary = "sea" | "air" | "cofferdam" | "adjacent" | "same";

export const BOUNDARY_LABELS: Record<SurfaceBoundary, string> = {
  sea: "Sea water",
  air: "Open air",
  cofferdam: "Cofferdam",
  adjacent: "Adjacent tank at a different temperature",
  same: "Adjacent tank at the same temperature",
};

const f = (
  key: string,
  label: string,
  value: string,
  kind: FieldDef["kind"] = "positive",
): FieldDef => ({ key, label, value, kind });

const temp = (key: string, label: string, value: string) =>
  f(key, label, value, "temperature");

export const SURFACE_TYPES: Record<
  SurfaceType,
  { label: string; fields: FieldDef[] }
> = {
  singleSide: {
    label: "Single side",
    fields: [
      f("length", "Length (m)", "5.95"),
      f("width", "Height (m)", "3.85"),
      temp("cargo", "Cargo temperature (°C)", "60"),
      temp("external", "External temperature (°C)", "10"),
      f("hThickness", "Horizontal stiffener thickness (mm)", "10"),
      f("hSpacing", "Horizontal stiffener spacing (mm)", "610"),
      f("hHeight", "Horizontal stiffener width (mm)", "200"),
      f("vThickness", "Vertical stiffener thickness (mm)", "15"),
      f("vSpacing", "Vertical stiffener spacing (mm)", "1850"),
      f("vHeight", "Vertical stiffener width (mm)", "350"),
      f("viscosity", "Fuel viscosity at 50 °C (cSt)", "380"),
      f("steel", "Steel conductivity (W/(m·K))", "48"),
    ],
  },
  singleBottom: {
    label: "Single bottom",
    fields: [
      f("length", "Length (m)", "7.3"),
      f("width", "Breadth (m)", "6.1"),
      temp("cargo", "Cargo temperature (°C)", "60"),
      temp("external", "External temperature (°C)", "-5"),
      f("hThickness", "Floor thickness (mm)", "15"),
      f("hSpacing", "Floor spacing (mm)", "1840"),
      f("hHeight", "Floor height (mm)", "300"),
      f("vThickness", "Frame thickness (mm)", "10"),
      f("vSpacing", "Frame spacing (mm)", "650"),
      f("vHeight", "Frame height (mm)", "160"),
      f("boundary", "Boundary layer height (mm)", "350"),
      f("steel", "Steel conductivity (W/(m·K))", "48"),
      f("fuel", "Fuel conductivity (W/(m·K))", "0.12"),
    ],
  },
  doubleSide: {
    label: "Double side",
    fields: [
      f("length", "Length (m)", "5.5"),
      f("width", "Height (m)", "3.8"),
      temp("cargo", "Cargo temperature (°C)", "98"),
      temp("external", "External temperature (°C)", "10"),
      f("hThickness", "Horizontal stiffener thickness (mm)", "8"),
      f("hSpacing", "Horizontal stiffener spacing (mm)", "610"),
      f("vThickness", "Vertical stiffener thickness (mm)", "11"),
      f("vSpacing", "Vertical stiffener spacing (mm)", "1850"),
      f("gap", "Cofferdam width (mm)", "1220"),
      f("steel", "Steel conductivity (W/(m·K))", "48"),
    ],
  },
  doubleBottom: {
    label: "Double bottom",
    fields: [
      f("length", "Length (m)", "5.5"),
      f("width", "Breadth (m)", "6.1"),
      temp("cargo", "Cargo temperature (°C)", "98"),
      temp("external", "External temperature (°C)", "10"),
      f("boundary", "Boundary layer height (mm)", "200"),
      f("hThickness", "Longitudinal thickness (mm)", "10"),
      f("hSpacing", "Longitudinal spacing (mm)", "650"),
      f("vThickness", "Floor thickness (mm)", "10"),
      f("vSpacing", "Floor spacing (mm)", "1850"),
      f("gap", "Double bottom height (mm)", "1650"),
      f("steel", "Steel conductivity (W/(m·K))", "48"),
      f("fuel", "Fuel conductivity (W/(m·K))", "0.12"),
      f("air", "Air conductivity (W/(m·K))", "0.03"),
    ],
  },
  deck: {
    label: "Deck",
    fields: [
      f("length", "Length (m)", "5.49"),
      f("width", "Breadth (m)", "4.88"),
      temp("cargo", "Cargo temperature (°C)", "60"),
      temp("external", "Air temperature (°C)", "20"),
      f("speed", "Ship speed (kn)", "0", "nonnegative"),
      f("hThickness", "Longitudinal thickness (mm)", "10"),
      f("hSpacing", "Longitudinal spacing (mm)", "650"),
      f("hHeight", "Longitudinal height (mm)", "200"),
      f("vThickness", "Floor thickness (mm)", "15"),
      f("vSpacing", "Floor spacing (mm)", "2000"),
      f("vHeight", "Floor height (mm)", "500"),
      f("steel", "Steel conductivity (W/(m·K))", "48"),
    ],
  },
};

export function createSurface(id: number, type: SurfaceType, name?: string): Surface {
  return {
    id,
    name: name ?? SURFACE_TYPES[type].label,
    type,
    values: Object.fromEntries(
      SURFACE_TYPES[type].fields.map((field) => [field.key, field.value]),
    ),
  };
}

export const HEATING_FIELDS: FieldDef[] = [
  f("specificHeat", "Cargo specific heat (kJ/(kg·K))", "1.9"),
  f("density", "Cargo density (kg/m³)", "940"),
  f("volume", "Cargo volume (m³)", "300"),
  f("duration", "Heating time (h)", "12"),
  temp("initial", "Initial cargo temperature (°C)", "0"),
  temp("final", "Final cargo temperature (°C)", "60"),
  temp("steam", "Steam temperature (°C)", "165"),
  f("coilU", "Coil heat-transfer coefficient (W/(m²·K))", "120"),
  f("diameter", "Coil pipe outside diameter (mm)", "60.3"),
];

export type Heating = {
  enabled: boolean;
  mode: "heat" | "maintain";
  values: Record<string, string>;
};

export function defaultHeating(): Heating {
  return {
    enabled: true,
    mode: "heat",
    values: Object.fromEntries(HEATING_FIELDS.map((field) => [field.key, field.value])),
  };
}

export function defaultSurfaces(): Surface[] {
  return (
    ["singleSide", "singleBottom", "doubleSide", "doubleBottom", "deck"] as SurfaceType[]
  ).map((type, i) => createSurface(i + 1, type));
}

export type Solution = {
  rhs: number;
  b: number;
  iterations: number;
};

/** Solve (1 − exp(−B)) / B² = rhs by bisection. */
export function solveB(rhs: number): Solution {
  if (!Number.isFinite(rhs) || rhs <= 0) {
    throw new Error("The stiffener equation requires a positive, finite right-hand side.");
  }
  const fn = (b: number) => -Math.expm1(-b) / (b * b);
  let low = 0;
  let high = 1;
  while (fn(high) > rhs) {
    high *= 2;
    if (!Number.isFinite(high)) throw new Error("Could not solve the stiffener equation.");
  }
  let b = (low + high) / 2;
  let iterations = 0;
  for (; iterations < 200; iterations++) {
    b = (low + high) / 2;
    if (fn(b) > rhs) low = b;
    else high = b;
    if (high - low <= 1e-12 * Math.max(1, b)) {
      iterations++;
      break;
    }
  }
  return { rhs, b, iterations };
}

export type Detail = { label: string; value: number; unit?: string; digits?: number };
export type SurfaceResult = {
  id: number;
  name: string;
  type: SurfaceType;
  area: number;
  coefficient: number;
  delta: number;
  heat: number;
  details: Detail[];
  errors: string[];
};

function parse(
  value: string | undefined,
  field: FieldDef,
  errors: string[],
  prefix = "",
): number {
  const n = value === undefined || value.trim() === "" ? NaN : Number(value);
  const kind = field.kind ?? "positive";
  const valid =
    Number.isFinite(n) &&
    (kind === "temperature"
      ? n > -273.15
      : kind === "nonnegative"
        ? n >= 0
        : n > 0);
  if (!valid) {
    errors.push(
      `${prefix}${field.label}: enter ${
        kind === "temperature"
          ? "a temperature above −273.15 °C"
          : kind === "nonnegative"
            ? "zero or a positive number"
            : "a number greater than zero"
      }.`,
    );
  }
  return n;
}

export function calculateSurface(surface: Surface): SurfaceResult {
  const errors: string[] = [];
  const name = surface.name.trim() || SURFACE_TYPES[surface.type].label;
  const p: Record<string, number> = {};
  for (const field of SURFACE_TYPES[surface.type].fields) {
    p[field.key] = parse(surface.values[field.key], field, errors, `${name} — `);
    // All length inputs other than the prismatic tank dimensions are in millimeters.
    if (field.label.endsWith("(mm)")) {
      p[field.key] /= 1000;
    }
  }
  const result: SurfaceResult = {
    id: surface.id,
    name,
    type: surface.type,
    area: p.length * p.width,
    coefficient: 0,
    delta: p.cargo - p.external,
    heat: 0,
    details: [],
    errors,
  };
  if (errors.length) return result;

  const dt = result.delta;
  const add = (label: string, value: number, unit = "", digits = 4) =>
    result.details.push(
      unit === "m" && value * 1000 <= 5000
        ? { label, value: value * 1000, unit: "mm", digits: 1 }
        : { label, value, unit, digits },
    );
  const W = "W/(m²·K)";
  const steel = p.steel;

  try {
    if (surface.boundary === "same") {
      result.coefficient = 0;
      add("Adjacent tank at the same temperature", 0, "kW", 3);
    } else if (surface.ignoreHeatGain && dt < 0) {
      result.coefficient = 0;
      add("Heat gain excluded from heating capacity", 0, "kW", 3);
    } else if (
      (surface.type === "singleSide" || surface.type === "doubleSide") &&
      dt < 0
    ) {
      throw new Error(
        "Cargo temperature must be greater than or equal to the external temperature for this convection formula.",
      );
    } else if (
      (surface.type === "singleSide" || surface.type === "doubleSide") &&
      dt === 0
    ) {
      result.coefficient = 0;
    } else if (surface.type === "singleSide") {
      const cv = 116.01 * Math.log10(p.viscosity);
      const viscosity = (t: number) =>
        surface.cargoViscosity
          ? surface.cargoViscosity(t) * 1e-6
          : Math.pow(10, cv * Math.pow((t + 273.2) / 100, -4.054)) * 1e-6;
      const vc = viscosity(p.cargo);
      const ve = viscosity(p.external);
      const alpha =
        Math.pow(vc, -0.08) *
        Math.pow(ve, -0.17) *
        1.53 *
        Math.pow(dt / p.hSpacing, 0.25);
      const horizontal = solveB(
        ((steel / alpha / 1.5) * p.hThickness) / Math.pow(p.hHeight, 2),
      );
      const vertical = solveB(
        ((steel / 2 / alpha) * p.vThickness) / Math.pow(p.vHeight, 2),
      );
      const xh = p.hHeight / horizontal.b;
      const xv = p.vHeight / vertical.b;
      const ah = (steel / xh) * (p.hThickness / p.hSpacing);
      const av = (steel / xv) * (p.vThickness / p.vSpacing);
      result.coefficient = alpha + ah + av;

      add("Fuel viscosity at cargo temperature", vc * 1e6, "cSt", 3);
      add("Fuel viscosity at external temperature", ve * 1e6, "cSt", 3);
      add("Plate coefficient", alpha, W);
      add("Plate heat loss", (alpha * result.area * dt) / 1000, "kW", 3);
      add("Horizontal stiffener right-hand side", horizontal.rhs, "", 6);
      add("Horizontal stiffener B", horizontal.b, "", 6);
      add("Horizontal stiffener effective length", xh, "m");
      add("Horizontal stiffener coefficient", ah, W);
      add("Horizontal stiffener heat loss", (ah * result.area * dt) / 1000, "kW", 3);
      add("Vertical stiffener right-hand side", vertical.rhs, "", 6);
      add("Vertical stiffener B", vertical.b, "", 6);
      add("Vertical stiffener effective length", xv, "m");
      add("Vertical stiffener coefficient", av, W);
      add("Vertical stiffener heat loss", (av * result.area * dt) / 1000, "kW", 3);
    } else if (surface.type === "singleBottom") {
      const h1 = p.boundary - p.hHeight;
      const h2 = p.hHeight - p.vHeight;
      const h3 = p.vHeight;
      if (h1 <= 0 || h2 <= 0) {
        throw new Error(
          "Boundary layer height must exceed floor height, and floor height must exceed frame height.",
        );
      }
      const a1 = p.fuel / h1;
      const a2 = p.fuel / h2 + (steel / h2) * (p.hThickness / p.hSpacing);
      const a3 =
        p.fuel / h3 +
        (steel / h3) * (p.hThickness / p.hSpacing) +
        (steel / h3) * (p.vThickness / p.vSpacing);
      result.coefficient = 1 / (1 / a1 + 1 / a2 + 1 / a3);
      add("Layer 1 height", h1, "m");
      add("Layer 2 height", h2, "m");
      add("Layer 3 height", h3, "m");
      add("Layer 1 coefficient", a1, W);
      add("Layer 2 coefficient", a2, W);
      add("Layer 3 coefficient", a3, W);
    } else if (surface.type === "doubleSide") {
      const airViscosity = (t: number) => {
        const k = t + 273.15;
        return (k * k) / 1e10 + 3e-8 * k - 2e-6;
      };
      const vc = airViscosity(p.cargo);
      const ve = airViscosity(p.external);
      if (vc <= 0 || ve <= 0) {
        throw new Error("Temperature is outside the valid range of the air viscosity formula.");
      }
      const alpha =
        0.108 *
        Math.pow(dt / p.width, 0.25) *
        Math.pow(ve, -0.08) *
        Math.pow(vc, -0.17);
      const members =
        (steel / p.gap) *
        (p.hThickness / p.hSpacing + p.vThickness / p.vSpacing);
      result.coefficient = 1 / (1 / alpha + 1 / (members + alpha));
      add("Air viscosity at cargo temperature", vc, "m²/s", 8);
      add("Air viscosity at external temperature", ve, "m²/s", 8);
      add("Fuel and air convection coefficient", alpha, W);
      add("Structural member coefficient", members, W);
    } else if (surface.type === "doubleBottom") {
      const a1 = p.fuel / p.boundary;
      const a2 =
        (steel / p.gap) *
        (p.hThickness / p.hSpacing + p.vThickness / p.vSpacing + p.air / steel);
      result.coefficient = 1 / (1 / a1 + 1 / a2);
      add("Fuel layer coefficient", a1, W);
      add("Double bottom space coefficient", a2, W);
      add("Inner bottom temperature", p.cargo - (result.coefficient / a1) * dt, "°C", 2);
    } else {
      const members =
        (steel / p.hHeight) * (p.hThickness / p.hSpacing) +
        (steel / p.vHeight) * (p.vThickness / p.vSpacing);
      const speed = 3.64 * Math.pow(p.speed, 0.75);
      result.coefficient = members + speed;
      add("Structural member coefficient", members, W);
      add("Ship speed coefficient", speed, W);
    }
    result.heat = (result.coefficient * result.area * dt) / 1000;
    if (
      ![result.area, result.coefficient, result.heat, ...result.details.map((d) => d.value)].every(
        Number.isFinite,
      )
    ) {
      throw new Error("Could not calculate — check the entered values.");
    }
  } catch (e) {
    errors.push(`${name} — ${e instanceof Error ? e.message : String(e)}`);
  }
  return result;
}

export type HeatingResult = {
  heating: number;
  total: number;
  lmtd: number;
  coilArea: number;
  coilLength: number;
  steam: number;
};

export function calculateAll(surfaces: Surface[], heating: Heating) {
  const results = surfaces.map(calculateSurface);
  const errors = results.flatMap((r) => r.errors);
  const totalLoss = results.reduce((sum, r) => sum + r.heat, 0);
  const totalArea = results.reduce((sum, r) => sum + r.area, 0);
  let heat: HeatingResult | null = null;

  if (heating.enabled) {
    const p: Record<string, number> = {};
    const heatingErrors: string[] = [];
    for (const field of HEATING_FIELDS) {
      if (
        heating.mode === "maintain" &&
        ["specificHeat", "density", "volume", "duration", "initial"].includes(field.key)
      ) {
        continue;
      }
      p[field.key] = parse(heating.values[field.key], field, heatingErrors);
    }
    const initial = heating.mode === "maintain" ? p.final : p.initial;
    if (!heatingErrors.length) {
      if (initial > p.final) {
        heatingErrors.push("Initial cargo temperature must not exceed final cargo temperature.");
      }
      if (p.steam <= p.final) {
        heatingErrors.push("Steam temperature must be higher than the final cargo temperature.");
      }
    }
    if (!heatingErrors.length) {
      const power =
        heating.mode === "maintain"
          ? 0
          : (p.specificHeat * p.density * p.volume * (p.final - initial)) /
            (p.duration * 3600);
      const total = power + totalLoss;
      const lmtd =
        initial === p.final
          ? p.steam - p.final
          : (p.final - initial) /
            Math.log((p.steam - initial) / (p.steam - p.final));
      const coilArea = (total * 1000) / (p.coilU * lmtd);
      // The workbook uses 3.14 for the pipe circumference.
      const coilLength = coilArea / ((3.14 * p.diameter) / 1000);
      const steam = (total * 3600) / 2000;
      heat = { heating: power, total, lmtd, coilArea, coilLength, steam };
      if (!Object.values(heat).every(Number.isFinite)) {
        heatingErrors.push("Could not calculate heating power — check the entered values.");
      }
    }
    errors.push(...heatingErrors);
  }
  if (!Number.isFinite(totalLoss) || !Number.isFinite(totalArea)) {
    errors.push("Could not calculate the total — check the entered values.");
  }
  return { results, errors, totalLoss, totalArea, heat };
}
