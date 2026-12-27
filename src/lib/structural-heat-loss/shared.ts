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

export function createPrismaticSurfaces(): Surface[] {
  const definitions: [string, SurfaceType, SurfaceBoundary][] = [
    ["Port side", "singleSide", "sea"],
    ["Starboard side", "singleSide", "sea"],
    ["Forward bulkhead", "doubleSide", "cofferdam"],
    ["Aft bulkhead", "doubleSide", "cofferdam"],
    ["Deck", "deck", "air"],
    ["Bottom", "doubleBottom", "sea"],
  ];
  return definitions.map(([name, type, boundary], i) => ({
    ...createSurface(i + 1, type, name),
    boundary,
    adjacentTemperature: "30",
    cofferdamTemperature: "20",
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
      ...(s.type === "deck" && s.boundary === "cofferdam" ? { speed: "0" } : {}),
      external:
        s.boundary === "cofferdam"
          ? s.cofferdamTemperature ?? ""
          : s.boundary === "air"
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

export type ComparisonMode = "reference" | "common";

export function compareAllCargoes(
  surfaces: Surface[],
  heating: Heating,
  tank: TankConditions,
  mode: ComparisonMode,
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
    return {
      id,
      label: id === "custom" ? "Custom cargo" : cargoDefaults(id).label,
      temperature: numeric(conditions.temperature),
      structural: structural.errors.length ? null : structural.totalLoss,
      structuralError: structural.errors[0],
      heating: structural.errors.length ? null : structural.heat?.heating ?? null,
    };
  });
}
