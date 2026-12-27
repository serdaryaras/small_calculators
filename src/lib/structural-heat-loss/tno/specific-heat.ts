import type { CargoId } from "./charts";
import { MINERAL_OILS, OIL_SOURCES } from "./mineral-oils";
import { num } from "./comparison";

export type SpecificHeatDefault = {
  value: number; // kcal/(kg °C)
  sourceValue: string;
  temperature: string;
  source: string;
  sourceLabel: string;
  note: string;
};

// International Table calorie: 1 kcal = 4.1868 kJ; 1 Btu/(lb °F) = 1 kcal/(kg °C).
const fromKJ = (value: number) => value / 4.1868;
const noaa = (code: string) => ({
  source: `https://cameochemicals.noaa.gov/chris/${code}.pdf`,
  sourceLabel: `NOAA CAMEO Chemicals, CHRIS ${code}`,
});

export const SPECIFIC_HEAT: Record<CargoId, SpecificHeatDefault> = {
  tallow: {
    value: 0.478, sourceValue: "0.478 Btu/(lb °F)", temperature: "87.8–126.7 °C",
    ...noaa("TLO"), note: "Liquid tallow. The source temperature range is above the default cargo temperatures.",
  },
  "palm-oil": {
    value: 0.480, sourceValue: "0.480 Btu/(lb °F)", temperature: "37.2–50 °C",
    ...noaa("OPM"), note: "Liquid palm oil.",
  },
  "fatty-acids": {
    value: fromKJ(2.013 + (40 - 25) / 25 * (2.155 - 2.013)),
    sourceValue: "2.013 and 2.155 kJ/(kg K)", temperature: "40 °C",
    source: "https://cyberleninka.ru/article/n/termodinamicheskie-i-kaloricheskie-svoystva-oleinovoy-kisloty-v-shirokom-diapazone-davleniy",
    sourceLabel: "Shamsetdinov et al., oleic acid measurements",
    note: "Representative value: oleic acid. Interpolated between measurements at 25 °C and 50 °C.",
  },
  glycerol: {
    value: fromKJ(2.49), sourceValue: "2.49 kJ/(kg K)", temperature: "40 °C",
    source: "https://webbook.nist.gov/cgi/cbook.cgi?ID=C56815&Mask=2",
    sourceLabel: "NIST Chemistry WebBook, Chen and Ge (1982)",
    note: "Liquid glycerol.",
  },
  diethanolamine: {
    value: 0.599 + 0.8 * (0.604 - 0.599),
    sourceValue: "0.599 and 0.604 Btu/(lb °F)", temperature: "40 °C",
    ...noaa("DEA"), note: "Liquid diethanolamine. Interpolated between 37.8 °C and 40.6 °C.",
  },
  "propylene-glycol": {
    value: 0.610 + (95 - 90) / 10 * (0.618 - 0.610),
    sourceValue: "0.610 and 0.618 Btu/(lb °F)", temperature: "35 °C",
    ...noaa("PPG"), note: "Liquid propylene glycol. Interpolated between 32.2 °C and 37.8 °C.",
  },
  creosote: {
    value: 0.400, sourceValue: "0.400 Btu/(lb °F)", temperature: "10.6–24.4 °C",
    ...noaa("CCT"), note: "Coal-tar creosote.",
  },
  molasses: {
    value: 0.5, sourceValue: "0.5 kcal/(kg °C)", temperature: "Not stated",
    source: "http://www.biotechnologie-kempe.de/Molasses_OLBRICH.pdf",
    sourceLabel: "Olbrich (1963), The Molasses, Table 43",
    note: "Typical value for molasses. The source does not state a temperature; specific heat varies with water content.",
  },
  "sodium-hydroxide": {
    value: 0.826 + (77 - 60) / 20 * (0.8345 - 0.826),
    sourceValue: "0.824–0.837 Btu/(lb °F)", temperature: "25 °C",
    source: "https://www.oxychem.com/siteassets/documents/chlor-alkali/caustic-soda-handbook.pdf",
    sourceLabel: "OxyChem Caustic Soda Handbook, Table 3",
    note: "Interpolated to 35% NaOH from 34% and 36%, and to 25 °C from 15.6 °C and 26.7 °C.",
  },
  "crude-oil": {
    value: MINERAL_OILS["crude-oil"].specificHeat,
    sourceValue: "Cragoe correlation", temperature: "40 °C",
    source: OIL_SOURCES.cragoe, sourceLabel: "Cragoe, US Bureau of Standards (1929)",
    note: "Estimated from the density of Arabian crude oil (NOAA ADIOS).",
  },
  hfo: {
    value: MINERAL_OILS.hfo.specificHeat,
    sourceValue: "Cragoe correlation", temperature: "50 °C",
    source: OIL_SOURCES.cragoe, sourceLabel: "Cragoe, US Bureau of Standards (1929)",
    note: "Estimated from the density of residual fuel oil No. 6 (NIST SRM 1619b). This density is above the correlation's specific-gravity range of 0.75–0.96.",
  },
};

export function resolveSpecificHeat(cargo: CargoId, entered: string): number {
  return entered.trim() ? num(entered) : SPECIFIC_HEAT[cargo].value;
}
