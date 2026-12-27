export const U_CONVERSION = 5.678; // Btu/(ft²·h·°F) to W/(m²·K)
export const FLUX_CONVERSION = 3.154590745; // Btu/(ft²·h) to W/m²
const LB_FT3 = 16.01846337395;
const BTU_LB_F = 4.1868;
const CONDUCTIVITY_CONVERSION = 1.730734666;
const CST_TO_FT2_H = 1e-6 / (0.3048 * 0.3048) * 3600;
const PSI_TO_MPA = 0.006894757293;
const ATM_PSI = 14.6959487755;

export type SurfaceId = "deck" | "bottom" | "port" | "starboard" | "forward" | "aft";
export type Boundary = "air" | "sea" | "empty" | "same" | "custom";

export const SURFACES: { id: SurfaceId; name: string }[] = [
  { id: "deck", name: "Deck" },
  { id: "bottom", name: "Bottom" },
  { id: "port", name: "Port side" },
  { id: "starboard", name: "Starboard side" },
  { id: "forward", name: "Forward bulkhead" },
  { id: "aft", name: "Aft bulkhead" },
];

export const BOUNDARY_LABELS: Record<Boundary, string> = {
  air: "Outside air",
  sea: "Sea water",
  empty: "Empty adjacent tank",
  same: "Adjacent cargo at same temperature",
  custom: "Custom temperature",
};

export type SurfaceInput = {
  boundary: Boundary;
  coefficient: string;
  customTemperature: string;
};

export function britishCoefficient(id: SurfaceId, boundary: Boundary): number {
  if (boundary === "empty") return 0.8;
  if (boundary === "same") return 0;
  if (id === "deck" || id === "bottom") return 1.5;
  return 3.3;
}

export function defaultCoefficient(id: SurfaceId, boundary: Boundary): string {
  return String(Number((britishCoefficient(id, boundary) * U_CONVERSION).toFixed(4)));
}

function surface(id: SurfaceId, boundary: Boundary): SurfaceInput {
  return { boundary, coefficient: defaultCoefficient(id, boundary), customTemperature: "20" };
}

export type SaundersInput = {
  length: string;
  breadth: string;
  height: string;
  fill: string;
  cargoTemperature: string;
  airTemperature: string;
  seaTemperature: string;
  surfaces: Record<SurfaceId, SurfaceInput>;
  mode: "maintain" | "heat";
  initialTemperature: string;
  heatingTime: string;
  oil: "bachequero" | "custom";
  density: string;
  specificHeat: string;
  conductivity: string;
  viscosity: string;
  expansion: string;
  steamPressure: string;
  coilMethod: "properties" | "chart";
  factorA: string;
  factorBMode: "calculate" | "manual";
  factorB: string;
  pipeDiameter: string;
  parallelCoils: string;
  condensate: boolean;
  condensateTemperature: string;
  condensateCoefficient: string;
};

export function defaultInput(): SaundersInput {
  return {
    length: "55",
    breadth: "13",
    height: "6",
    fill: "100",
    cargoTemperature: "60",
    airTemperature: "-25",
    seaTemperature: "-5",
    surfaces: {
      deck: surface("deck", "air"),
      bottom: surface("bottom", "empty"),
      port: surface("port", "empty"),
      starboard: surface("starboard", "empty"),
      forward: surface("forward", "empty"),
      aft: surface("aft", "empty"),
    },
    mode: "maintain",
    initialTemperature: "50",
    heatingTime: "48",
    oil: "bachequero",
    density: "947",
    specificHeat: "2.127",
    conductivity: "0.12",
    viscosity: "36",
    expansion: "0.00067",
    steamPressure: "100",
    coilMethod: "properties",
    factorA: "6.2",
    factorBMode: "calculate",
    factorB: "1150",
    pipeDiameter: "57",
    parallelCoils: "1",
    condensate: false,
    condensateTemperature: "100",
    condensateCoefficient: String(Number((9.5 * U_CONVERSION).toFixed(2))),
  };
}

export const toF = (c: number) => c * 1.8 + 32;
export const toC = (f: number) => (f - 32) / 1.8;

/** IAPWS-IF97 region 4 saturation temperature; pressure in lb/in² gauge. */
export function steamTemperature(gaugePsi: number): number {
  const p = (gaugePsi + ATM_PSI) * PSI_TO_MPA;
  const b = Math.pow(p, 0.25);
  const E = b * b - 17.073846940092 * b + 14.915108613530;
  const F = 1167.0521452767 * b * b + 12020.824702470 * b - 4823.2657361591;
  const G = -724213.16703206 * b * b - 3232555.0322333 * b + 405113.40542057;
  const D = (2 * G) / (-F - Math.sqrt(F * F - 4 * E * G));
  return (
    (650.17534844798 +
      D -
      Math.sqrt(
        Math.pow(650.17534844798 + D, 2) -
          4 * (-0.23855557567849 + 650.17534844798 * D),
      )) /
      2 -
    273.15
  );
}

// Saturated steam latent heat, kJ/kg, interpolated from steam-table values.
const LATENT_HEAT: [number, number][] = [
  [100, 2256.5],
  [110, 2229.6],
  [120, 2202.1],
  [130, 2173.7],
  [140, 2144.3],
  [150, 2113.9],
  [160, 2082.2],
  [170, 2049.3],
  [180, 2014.9],
  [190, 1978.8],
  [200, 1940.7],
  [210, 1900.3],
  [220, 1857.4],
];

function interpolate(points: [number, number][], x: number): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return points[points.length - 1][1];
}

export type OilProperties = {
  density: number; // kg/m³
  specificHeat: number; // kJ/(kg·K)
  conductivity: number; // W/(m·K)
  viscosity: number; // cSt
  expansion: number; // 1/K
};

/** Saunders, p. 414: Bachequero crude, test 2. */
export function bachequero(temperatureC: number): OilProperties {
  const f = toF(temperatureC);
  const slope = (0.9813 - 0.91) / (250 - 40);
  const density = 0.9813 - slope * (f - 40);
  const viscosityPoints: [number, number][] = [
    [80, 3840],
    [120, 680],
    [150, 260],
    [200, 39],
    [250, 35],
  ];
  return {
    density: density * 1000,
    specificHeat: (0.48 + 0.0007 * (f - 100)) * BTU_LB_F,
    conductivity: (0.0747 - 2.227e-5 * f) * CONDUCTIVITY_CONVERSION,
    viscosity: Math.exp(
      interpolate(
        viscosityPoints.map(([t, v]) => [t, Math.log(v)]),
        f,
      ),
    ),
    expansion: (slope / density) * 1.8,
  };
}

export type SurfaceResult = {
  id: SurfaceId;
  name: string;
  boundary: Boundary;
  area: number;
  coefficient: number;
  externalTemperature: number;
  delta: number;
  heatKw: number;
};

export type SaundersResult = {
  tankVolume: number;
  cargoVolume: number;
  mass: number;
  bulkTemperature: number;
  emptyTemperature: number;
  surfaces: SurfaceResult[];
  totalArea: number;
  heatLoss: number;
  heatingPower: number;
  requiredPower: number;
  heatingEnergy: number;
  bulkOil: OilProperties;
  filmOil: OilProperties;
  steamTemperature: number;
  filmTemperature: number;
  factorA: number;
  factorB: number;
  fluxBritish: number;
  flux: number;
  steamArea: number;
  steamLength: number;
  steamFlow: number;
  latentHeat: number;
  condensateHeat: number;
  condensateArea: number;
  condensateLength: number;
  totalCoilArea: number;
  totalCoilLength: number;
  lengthPerCoil: number;
  warnings: string[];
};

export function calculateSaunders(
  input: SaundersInput,
): { ok: true; result: SaundersResult } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  function num(
    value: string,
    label: string,
    kind: "positive" | "nonnegative" | "temperature" = "positive",
  ): number {
    const n = value.trim() === "" ? NaN : Number(value);
    const valid =
      Number.isFinite(n) &&
      (kind === "positive"
        ? n > 0
        : kind === "nonnegative"
          ? n >= 0
          : n > -273.15);
    if (!valid) {
      errors.push(
        kind === "temperature"
          ? `${label} must be a valid temperature above −273.15 °C.`
          : `${label} must be ${kind === "positive" ? "greater than zero" : "zero or greater"}.`,
      );
    }
    return n;
  }

  const L = num(input.length, "Tank length");
  const B = num(input.breadth, "Tank breadth");
  const H = num(input.height, "Tank height");
  const fill = num(input.fill, "Cargo fill");
  if (fill > 100) errors.push("Cargo fill must not exceed 100%.");
  const target = num(
    input.cargoTemperature,
    input.mode === "heat" ? "Target cargo temperature" : "Cargo temperature",
    "temperature",
  );
  const air = num(input.airTemperature, "Air temperature", "temperature");
  const sea = num(input.seaTemperature, "Sea temperature", "temperature");

  let bulkTemperature = target;
  let initial = target;
  let time = 1;
  if (input.mode === "heat") {
    initial = num(input.initialTemperature, "Initial cargo temperature", "temperature");
    time = num(input.heatingTime, "Heating time");
    if (Number.isFinite(initial) && Number.isFinite(target) && initial > target) {
      errors.push("Initial cargo temperature must not exceed the target temperature.");
    }
    // Saunders Table I uses the mean temperature difference during heating.
    bulkTemperature = (initial + target) / 2;
  }

  const emptyTemperature = (bulkTemperature + sea) / 2;
  const areas: Record<SurfaceId, number> = {
    deck: L * B,
    bottom: L * B,
    port: L * H,
    starboard: L * H,
    forward: B * H,
    aft: B * H,
  };

  const surfaces: SurfaceResult[] = SURFACES.map(({ id, name }) => {
    const s = input.surfaces[id];
    let externalTemperature = bulkTemperature;
    if (s.boundary === "air") externalTemperature = air;
    if (s.boundary === "sea") externalTemperature = sea;
    if (s.boundary === "empty") externalTemperature = emptyTemperature;
    if (s.boundary === "custom") {
      externalTemperature = num(s.customTemperature, `${name} adjacent temperature`, "temperature");
    }
    const coefficient =
      s.boundary === "same"
        ? 0
        : num(s.coefficient, `${name} heat-transfer coefficient`, "nonnegative");
    const delta = bulkTemperature - externalTemperature;
    return {
      id,
      name,
      boundary: s.boundary,
      area: areas[id],
      coefficient,
      externalTemperature,
      delta,
      heatKw: (coefficient * areas[id] * delta) / 1000,
    };
  });

  const heatLoss = surfaces.reduce((sum, s) => sum + s.heatKw, 0);
  const totalArea = surfaces.reduce((sum, s) => sum + s.area, 0);

  const pressure = num(input.steamPressure, "Steam pressure", "nonnegative");
  if (pressure > 300) errors.push("Steam pressure must not exceed 300 lb/in² gauge.");
  const steam = steamTemperature(Math.min(300, Math.max(0, pressure || 0)));
  const filmTemperature = (steam + bulkTemperature) / 2;

  let bulkOil: OilProperties;
  let filmOil: OilProperties;
  if (input.oil === "bachequero") {
    bulkOil = bachequero(bulkTemperature);
    filmOil = bachequero(filmTemperature);
  } else {
    const needsCoilProperties = input.coilMethod === "properties";
    bulkOil = {
      density: num(input.density, "Oil density"),
      specificHeat: num(input.specificHeat, "Oil specific heat"),
      conductivity: needsCoilProperties
        ? num(input.conductivity, "Oil thermal conductivity")
        : 0,
      viscosity: needsCoilProperties ? num(input.viscosity, "Oil kinematic viscosity") : 0,
      expansion: needsCoilProperties ? num(input.expansion, "Oil expansion coefficient") : 0,
    };
    filmOil = bulkOil;
  }

  const tankVolume = L * B * H;
  const cargoVolume = (tankVolume * fill) / 100;
  const mass = cargoVolume * bulkOil.density;
  const heatingEnergy =
    input.mode === "heat" ? mass * bulkOil.specificHeat * (target - initial) : 0;
  const heatingPower = heatingEnergy / time / 3600;
  const requiredPower = Math.max(0, heatLoss + heatingPower);

  const theta = (steam - bulkTemperature) * 1.8;
  if (Number.isFinite(theta) && theta <= 0) {
    errors.push("Steam temperature must be higher than the cargo temperature.");
  }

  let factorA: number;
  let factorB: number;
  if (input.coilMethod === "properties") {
    const o = filmOil;
    factorA =
      0.23 *
      Math.cbrt(
        ((o.expansion / 1.8) *
          4.17e8 *
          (o.density / LB_FT3) *
          (o.specificHeat / BTU_LB_F) *
          Math.pow(o.conductivity / CONDUCTIVITY_CONVERSION, 2)) /
          (o.viscosity * CST_TO_FT2_H),
      );
    factorB = theta > 0 ? Math.pow(theta, 4 / 3) : 0;
  } else {
    factorA = num(input.factorA, "Factor A");
    factorB =
      input.factorBMode === "manual"
        ? num(input.factorB, "Factor B")
        : theta > 0
          ? Math.pow(theta, 4 / 3)
          : 0;
  }

  const fluxBritish = factorA * factorB;
  const flux = fluxBritish * FLUX_CONVERSION;
  const diameter = num(input.pipeDiameter, "Coil pipe outside diameter") / 1000;
  const parallel = num(input.parallelCoils, "Number of parallel coils");
  if (!Number.isInteger(parallel)) {
    errors.push("Number of parallel coils must be a whole number.");
  }

  const latentHeat = interpolate(LATENT_HEAT, steam);
  let condensateSensible = 0;
  let condensateDelta = 1;
  let condensateU = 1;
  if (input.condensate) {
    const discharge = num(
      input.condensateTemperature,
      "Condensate discharge temperature",
      "temperature",
    );
    condensateU = num(input.condensateCoefficient, "Condensate heat-transfer coefficient");
    if (discharge >= steam || discharge <= bulkTemperature) {
      errors.push(
        "Condensate discharge temperature must be above the mean cargo temperature and below the steam temperature.",
      );
    }
    condensateSensible = 4.1868 * (steam - discharge);
    condensateDelta = (steam + discharge) / 2 - bulkTemperature;
  }

  const steamKgS = requiredPower / (latentHeat + condensateSensible);
  const condensateHeat = steamKgS * condensateSensible;
  const steamHeat = requiredPower - condensateHeat;
  const steamArea = steamHeat * 1000 / flux;
  const condensateArea = (condensateHeat * 1000) / (condensateU * condensateDelta);
  const circumference = Math.PI * diameter;
  const steamLength = steamArea / circumference;
  const condensateLength = condensateArea / circumference;
  const totalCoilArea = steamArea + condensateArea;
  const totalCoilLength = steamLength + condensateLength;

  if (pressure < 60 || pressure > 200) {
    warnings.push("Steam pressure is outside the 60–200 lb/in² range of Saunders Fig. 18.");
  }
  if (input.oil === "bachequero") {
    const temps = [toF(bulkTemperature)];
    if (input.coilMethod === "properties") temps.push(toF(filmTemperature));
    if (temps.some((t) => t < 80 || t > 250)) {
      warnings.push(
        "Oil temperature is outside the 80–250 °F viscosity data for Bachequero crude. Viscosity is held at the nearest tabulated endpoint; check the oil properties.",
      );
    }
  }
  if (sea < -1.9) {
    warnings.push(
      "Sea temperature is below the approximate freezing point of normal sea water (−1.9 °C). The entered value is used as given.",
    );
  }
  if (heatLoss < 0) {
    warnings.push(
      "The tank has a net heat gain from its surroundings. Required heating power is limited to zero or more.",
    );
  }

  if (errors.length > 0) return { ok: false, errors };

  const result: SaundersResult = {
    tankVolume,
    cargoVolume,
    mass,
    bulkTemperature,
    emptyTemperature,
    surfaces,
    totalArea,
    heatLoss,
    heatingPower,
    requiredPower,
    heatingEnergy,
    bulkOil,
    filmOil,
    steamTemperature: steam,
    filmTemperature,
    factorA,
    factorB,
    fluxBritish,
    flux,
    steamArea,
    steamLength,
    steamFlow: steamKgS * 3600,
    latentHeat,
    condensateHeat,
    condensateArea,
    condensateLength,
    totalCoilArea,
    totalCoilLength,
    lengthPerCoil: totalCoilLength / parallel,
    warnings,
  };

  const finite = (v: unknown): boolean => {
    if (typeof v === "number") return Number.isFinite(v);
    if (Array.isArray(v)) return v.every(finite);
    if (v && typeof v === "object") return Object.values(v).every(finite);
    return true;
  };
  if (!finite(result)) {
    return { ok: false, errors: ["Could not calculate — check the entered values."] };
  }
  return { ok: true, result };
}
