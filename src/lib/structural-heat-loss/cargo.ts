import { CARGO_LABEL, type CargoId } from "./tno/charts";
import { CARGOS, CARGO_TEMPERATURES } from "./tno/comparison";
import { TNO_CONDUCTIVITY, type TnoCargoId } from "./tno/conductivity";
import { SPECIFIC_HEAT } from "./tno/specific-heat";
import { MINERAL_OILS, OIL_SOURCES, isMineralOil, mineralViscosity } from "./tno/mineral-oils";
import { TABLE_I_VISCOSITY } from "./tno/method";

export type CargoChoice = CargoId | "custom";
export type Source = { label: string; url: string };

export const STEEL_SOURCE: Source = {
  label: "EN 1993-1-2:2005, section 3.4.1.3",
  url: "https://www.phd.eng.br/wp-content/uploads/2015/12/en.1993.1.2.2005.pdf",
};

export function carbonSteelConductivity(temperature: number): number {
  const t = Math.max(20, Math.min(800, temperature));
  return 54 - 0.0333 * t;
}

const noaa = (code: string): Source => ({
  label: `NOAA CAMEO Chemicals (${code})`,
  url: `https://cameochemicals.noaa.gov/chris/${code}.pdf`,
});

const DENSITY: Record<CargoId, { value: number; source: Source; note: string }> = {
  tallow: { value: 870, source: noaa("TLO"), note: "80 °C" },
  "palm-oil": { value: 906, source: noaa("OPM"), note: "38 °C" },
  "fatty-acids": { value: 890, source: noaa("OLA"), note: "Oleic acid, 25 °C" },
  glycerol: { value: 1261, source: noaa("GCR"), note: "20 °C" },
  diethanolamine: { value: 1095, source: noaa("DEA"), note: "28 °C" },
  "propylene-glycol": { value: 1040, source: noaa("PPG"), note: "20 °C" },
  creosote: { value: 1070, source: noaa("CCT"), note: "Midpoint of 1,050–1,090 kg/m³ at 15 °C" },
  molasses: {
    value: 1400,
    source: {
      label: "Physical Properties of Common Liquids, Goulds Pumps",
      url: "https://b-k.com/services/technical-resources/physical-properties-of-common-liquids",
    },
    note: "Molasses A, 16 °C",
  },
  "sodium-hydroxide": {
    value: 1384.2,
    source: {
      label: "OxyChem Caustic Soda Handbook, Table 1",
      url: "https://www.oxychem.com/siteassets/documents/chlor-alkali/caustic-soda-handbook.pdf",
    },
    note: "35% solution, 15.6 °C",
  },
  "crude-oil": {
    value: MINERAL_OILS["crude-oil"].density,
    source: { label: MINERAL_OILS["crude-oil"].sourceLabel, url: MINERAL_OILS["crude-oil"].source },
    note: "16 °C",
  },
  hfo: {
    value: MINERAL_OILS.hfo.density,
    source: { label: MINERAL_OILS.hfo.sourceLabel, url: MINERAL_OILS.hfo.source },
    note: "15 °C",
  },
};

const TNO_SOURCE: Source = {
  label: "TNO Report 174 M (1972), Table I",
  url: "",
};

export type CargoProperties = {
  id: CargoChoice;
  label: string;
  temperature: number;
  conductivity: number;
  specificHeat: number;
  density: number;
  viscosity: number;
  viscosityReference: string;
  conductivitySource: Source | null;
  specificHeatSource: Source | null;
  densitySource: Source | null;
  viscositySource: Source | null;
  conductivityNote: string;
  specificHeatNote: string;
  densityNote: string;
};

export const CARGO_IDS: CargoId[] = CARGOS;

export function cargoDefaults(id: CargoId): CargoProperties {
  const mineral = isMineralOil(id) ? MINERAL_OILS[id] : null;
  const cond = mineral ? null : TNO_CONDUCTIVITY[id as TnoCargoId];
  const sh = SPECIFIC_HEAT[id];
  return {
    id,
    label: CARGO_LABEL[id],
    temperature: CARGO_TEMPERATURES[id].unloading,
    conductivity: mineral ? mineral.conductivity * 1.163 : cond!.conductivity * 1.163,
    specificHeat: sh.value * 4.1868,
    density: DENSITY[id].value,
    viscosity: TABLE_I_VISCOSITY[id],
    viscosityReference: mineral
      ? `${mineral.referenceTemperature} °C; varies with temperature`
      : "40 °C; constant value used by TNO",
    conductivitySource: mineral
      ? { label: "Cragoe, US Bureau of Standards (1929)", url: OIL_SOURCES.cragoe }
      : { label: cond!.sourceLabel, url: cond!.source },
    specificHeatSource: { label: sh.sourceLabel, url: sh.source },
    densitySource: DENSITY[id].source,
    viscositySource: mineral
      ? { label: mineral.sourceLabel, url: mineral.source }
      : TNO_SOURCE,
    conductivityNote: mineral
      ? `${mineral.referenceTemperature} °C; estimated`
      : `${cond!.temperature}${cond!.note ? "; " + cond!.note : ""}`,
    specificHeatNote: `${sh.temperature}; ${sh.note}`,
    densityNote: DENSITY[id].note,
  };
}

export type TankConditions = {
  length: string;
  breadth: string;
  height: string;
  volumeMode: "tank" | "manual";
  cargo: CargoChoice;
  temperature: string;
  sea: string;
  air: string;
  steelMode: "eurocode" | "custom";
  steel: string;
  conductivity: string;
  specificHeat: string;
  density: string;
  viscosity: string;
  viscosityChanged: boolean;
};

const str = (n: number, digits = 4) => String(Number(n.toFixed(digits)));

export function selectCargo(prev: TankConditions, id: CargoChoice): TankConditions {
  if (id === "custom") return { ...prev, cargo: "custom" };
  const p = cargoDefaults(id);
  return {
    ...prev,
    cargo: id,
    temperature: String(p.temperature),
    conductivity: str(p.conductivity),
    specificHeat: str(p.specificHeat),
    density: str(p.density, 2),
    viscosity: str(p.viscosity),
    viscosityChanged: false,
  };
}

export function defaultTank(): TankConditions {
  return selectCargo(
    {
      length: "10",
      breadth: "6",
      height: "4",
      volumeMode: "tank",
      cargo: "hfo",
      temperature: "45",
      sea: "10",
      air: "20",
      steelMode: "eurocode",
      steel: "48",
      conductivity: "",
      specificHeat: "",
      density: "",
      viscosity: "",
      viscosityChanged: false,
    },
    "hfo",
  );
}

export function steelValue(tank: TankConditions, temperature = Number(tank.temperature)): string {
  if (tank.steelMode === "custom") return tank.steel;
  return str(carbonSteelConductivity(temperature));
}

export function cargoViscosity(tank: TankConditions, temperature: number): number {
  if (
    tank.cargo !== "custom" &&
    isMineralOil(tank.cargo) &&
    !tank.viscosityChanged
  ) {
    return mineralViscosity(tank.cargo, temperature);
  }
  return Number(tank.viscosity);
}
