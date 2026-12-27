import {
  calculateAll,
  createSurface,
  type SurfaceBoundary,
  type SurfaceType,
  type Heating,
  type Surface,
} from "./calculation";
import {
  CARGO_IDS,
  cargoDefaults,
  cargoViscosity,
  selectCargo,
  steelValue,
  type CargoChoice,
  type TankConditions,
} from "./cargo";
import curves from "./tno/curves.json";
import type { CurveBook } from "./tno/charts";
import { heatLoss, type FaceInput } from "./tno/method";

export function createPrismaticSurfaces(): Surface[] {
  const definitions: [string, SurfaceType, SurfaceBoundary][] = [
    ["Port side", "singleSide", "sea"],
    ["Starboard side", "doubleSide", "sea"],
    ["Forward bulkhead", "doubleSide", "air"],
    ["Aft bulkhead", "doubleSide", "air"],
    ["Deck", "deck", "air"],
    ["Bottom", "doubleBottom", "sea"],
  ];
  return definitions.map(([name, type, boundary], i) => ({
    ...createSurface(i + 1, type, name),
    boundary,
    adjacentTemperature: "30",
  }));
}

export function allowedSurfaceTypes(id: number): SurfaceType[] {
  if (id === 5) return ["deck"];
  if (id === 6) return ["singleBottom", "doubleBottom"];
  return ["singleSide", "doubleSide"];
}

export function defaultBoundary(type: SurfaceType): SurfaceBoundary {
  return type === "deck" ? "air" : "sea";
}

export const SHARED_SURFACE_FIELDS = new Set([
  "length",
  "width",
  "cargo",
  "external",
  "steel",
  "fuel",
  "viscosity",
]);

function numeric(value: string): number {
  return value.trim() === "" ? NaN : Number(value);
}

export function surfaceDimensions(id: number, tank: TankConditions) {
  if (id === 1 || id === 2) return { length: tank.length, width: tank.height };
  if (id === 3 || id === 4) return { length: tank.breadth, width: tank.height };
  return { length: tank.length, width: tank.breadth };
}

export function applyTank(surfaces: Surface[], tank: TankConditions): Surface[] {
  return surfaces.map((s) => ({
    ...s,
    values: {
      ...s.values,
      ...surfaceDimensions(s.id, tank),
      cargo: tank.temperature,
      external:
        s.boundary === "air"
          ? tank.air
          : s.boundary === "adjacent"
            ? s.adjacentTemperature ?? ""
            : s.boundary === "same"
              ? tank.temperature
              : s.boundary === "sea"
                ? tank.sea
                : s.type === "deck"
                  ? tank.air
                  : tank.sea,
      steel: steelValue(tank),
      fuel: tank.conductivity,
      viscosity: tank.viscosity,
    },
    cargoViscosity: (t: number) => cargoViscosity(tank, t),
    ignoreHeatGain: true,
  }));
}

export function tankVolume(tank: TankConditions): number {
  return numeric(tank.length) * numeric(tank.breadth) * numeric(tank.height);
}

export function applyHeating(heating: Heating, tank: TankConditions): Heating {
  return {
    ...heating,
    values: {
      ...heating.values,
      volume:
        tank.volumeMode === "tank"
          ? String(tankVolume(tank))
          : heating.values.volume,
      final: tank.temperature,
      specificHeat: tank.specificHeat,
      density: tank.density,
    },
  };
}

export function calculateTank(surfaces: Surface[], heating: Heating, tank: TankConditions) {
  const applied = applyTank(surfaces, tank);
  const result = calculateAll(applied, applyHeating(heating, tank));
  const errors: string[] = [];

  const check = (value: string, label: string, temperature = false) => {
    const n = numeric(value);
    if (!Number.isFinite(n) || (temperature ? n <= -273.15 : n <= 0)) {
      errors.push(
        `${label}: enter ${temperature ? "a temperature above −273.15 °C" : "a number greater than zero"}.`,
      );
    }
  };
  check(tank.length, "Tank length");
  check(tank.breadth, "Tank breadth");
  check(tank.height, "Tank height");
  check(tank.temperature, "Cargo temperature", true);
  check(tank.sea, "Sea water temperature", true);
  check(tank.air, "Air temperature", true);
  check(steelValue(tank), "Steel conductivity");
  check(tank.conductivity, "Cargo thermal conductivity");
  check(tank.viscosity, "Cargo kinematic viscosity");
  check(tank.specificHeat, "Cargo specific heat");
  check(tank.density, "Cargo density");

  if (errors.length) {
    // Show shared input errors once instead of repeating them for every surface.
    const shared = [
      "Length (m)",
      "Height (m)",
      "Breadth (m)",
      "Cargo volume",
      "Cargo temperature",
      "External temperature",
      "Air temperature",
      "Steel conductivity",
      "Fuel conductivity",
      "Fuel viscosity",
      "Cargo specific heat",
      "Cargo density",
      "Final cargo temperature",
    ];
    const remaining = result.errors.filter(
      (e) => !shared.some((label) => e.includes(label)),
    );
    return { ...result, errors: [...errors, ...remaining] };
  }
  return result;
}

export type TnoBoundary = FaceInput["boundary"];

export function tnoBoundary(surface: Surface): TnoBoundary {
  if (surface.boundary === "same") return "heated-same";
  if (surface.boundary === "adjacent") return "unheated";
  if (surface.boundary === "air") return "air";
  return surface.type === "singleSide" || surface.type === "singleBottom"
    ? "wetted"
    : "air";
}

export type TnoResult = {
  surfaces: { id: number; heat: number | null; error?: string }[];
  total: number | null;
  error?: string;
};

export function calculateTno(
  surfaces: Surface[],
  tank: TankConditions,
  coilToBottom: string,
): TnoResult {
  const empty = { surfaces: [], total: null };
  if (tank.cargo === "custom") {
    return { ...empty, error: "TNO comparison is available for the eleven TNO calculator cargoes." };
  }
  const cargo = tank.cargo;
  const tc = numeric(tank.temperature);
  const conductivity = numeric(tank.conductivity);
  const gap = numeric(coilToBottom);
  const results: TnoResult["surfaces"] = surfaces.map((s) => {
    try {
      const ambient = numeric(s.type === "deck" ? tank.air : tank.sea);
      const area = numeric(s.values.length) * numeric(s.values.width);
      if (![tc, ambient, area, conductivity].every(Number.isFinite) || area <= 0 || conductivity <= 0) {
        throw new Error("Check the tank inputs.");
      }
      // Entered viscosity overrides apply to both methods. Default TNO cargoes
      // retain TNO's constant Table I viscosity.
      const viscosity = tank.viscosityChanged
        ? [{ t: tc, cS: numeric(tank.viscosity) }]
        : [];
      const face: FaceInput = {
        id: String(s.id),
        name: s.name,
        kind: s.type === "deck" ? "deck" : s.type === "singleBottom" || s.type === "doubleBottom" ? "bottom" : "wall",
        area,
        boundary: tnoBoundary(s),
        ambient,
        frames: "inside",
        frameOrientation: "vertical",
        spacing: numeric(s.values.vSpacing ?? s.values.hSpacing),
        thicknessMm: numeric(s.values.vThickness ?? s.values.hThickness) * 1000,
      };
      const r = heatLoss({
        book: curves as CurveBook,
        cargo,
        tc,
        faces: [face],
        viscosity,
        lambda: conductivity / 1.163,
        coilToBottomMm: Number.isFinite(gap) && gap > 0 ? gap : null,
      });
      const heat = (r.qtot * 1.163) / 1000;
      if (!Number.isFinite(heat)) throw new Error("TNO could not calculate this surface.");
      return { id: s.id, heat };
    } catch (e) {
      return {
        id: s.id,
        heat: null,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  });
  const failed = results.find((r) => r.error);
  return {
    surfaces: results,
    total: failed ? null : results.reduce((sum, r) => sum + (r.heat ?? 0), 0),
    error: failed?.error,
  };
}

export type ComparisonMode = "reference" | "common";

export function compareAllCargoes(
  surfaces: Surface[],
  heating: Heating,
  tank: TankConditions,
  mode: ComparisonMode,
  coilToBottom: string,
) {
  return CARGO_IDS.map((id: CargoChoice) => {
    let conditions: TankConditions;
    if (id === tank.cargo) {
      conditions = { ...tank };
    } else {
      conditions = selectCargo(tank, id);
    }
    if (mode === "common") {
      conditions.temperature = tank.temperature;
    } else if (id !== "custom") {
      conditions.temperature = String(cargoDefaults(id).temperature);
    }
    const structural = calculateTank(surfaces, heating, conditions);
    const tno = calculateTno(surfaces, conditions, coilToBottom);
    return {
      id,
      label: id === "custom" ? "Custom cargo" : cargoDefaults(id).label,
      temperature: numeric(conditions.temperature),
      structural: structural.errors.length ? null : structural.totalLoss,
      structuralError: structural.errors[0],
      heating: structural.errors.length ? null : structural.heat?.heating ?? null,
      tno: tno.total,
      tnoError: tno.error,
    };
  });
}
