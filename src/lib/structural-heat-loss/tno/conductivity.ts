import type { CargoId } from "./charts";

export type TnoCargoId = Exclude<CargoId, "crude-oil" | "hfo">;

export type ConductivityDefault = {
  conductivity: number; // kcal/(m h °C)
  sourceValue: string;
  temperature: string;
  source: string;
  sourceLabel: string;
  note: string;
};

// International Table calorie: 1 kcal/h = 1.163 W.
const fromSI = (value: number) => value / 1.163;
const NIST = "https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=931484";
const ASHRAE = "https://www.kingson-foodtech.com/files/L3.pdf";

export const TNO_CONDUCTIVITY: Record<TnoCargoId, ConductivityDefault> = {
  tallow: {
    conductivity: fromSI(0.190), sourceValue: "0.190 W/(m K)", temperature: "35 °C",
    source: ASHRAE, sourceLabel: "ASHRAE Handbook—Refrigeration (2006), Table 5",
    note: "Melted beef fat, 100% fat.",
  },
  "palm-oil": {
    conductivity: fromSI(0.1649), sourceValue: "0.1649 W/(m K)", temperature: "40 °C",
    source: "https://hal.science/hal-01455659/", sourceLabel: "Hoffmann et al. (2016), International Journal of Thermal Sciences",
    note: "Calculated from the fitted curve for liquid palm oil in Table 3.",
  },
  "fatty-acids": {
    conductivity: fromSI(0.150), sourceValue: "0.150 W/(m K)", temperature: "50 °C",
    source: NIST, sourceLabel: "Huber, NIST, Thermal Conductivity of Liquids",
    note: "Representative value: liquid decanoic (capric) acid.",
  },
  glycerol: {
    conductivity: fromSI(0.285), sourceValue: "0.285 W/(m K)", temperature: "25 °C",
    source: NIST, sourceLabel: "Huber, NIST, Thermal Conductivity of Liquids",
    note: "The TNO 8.5 example retains its published value of 0.252 kcal/m h °C as an entered value.",
  },
  diethanolamine: {
    conductivity: fromSI(0.2172), sourceValue: "0.2172 W/(m K)", temperature: "40 °C",
    source: "https://www.ijche.com/article_11673.html", sourceLabel: "Shokouhi et al. (2013), Iranian Journal of Chemical Engineering",
    note: "Pure diethanolamine.",
  },
  "propylene-glycol": {
    conductivity: fromSI(0.200), sourceValue: "0.200 W/(m K)", temperature: "25 °C",
    source: NIST, sourceLabel: "Huber, NIST, Thermal Conductivity of Liquids",
    note: "Pure propylene glycol (1,2-propanediol).",
  },
  creosote: {
    conductivity: fromSI(0.147), sourceValue: "0.147 W/(m K)", temperature: "25 °C",
    source: NIST, sourceLabel: "Huber, NIST, Thermal Conductivity of Liquids",
    note: "Approximate substitute: quinoline, a coal-tar constituent. No direct creosote measurement was found.",
  },
  molasses: {
    conductivity: fromSI(0.346), sourceValue: "0.346 W/(m K)", temperature: "30 °C",
    source: ASHRAE, sourceLabel: "ASHRAE Handbook—Refrigeration (2006), Table 5",
    note: "Molasses syrup with 23% water.",
  },
  "sodium-hydroxide": {
    conductivity: 0.555 + (35 - 29.9) / (40.6 - 29.9) * (0.554 - 0.555),
    sourceValue: "0.555 and 0.554 kcal/m h °C", temperature: "20 °C",
    source: "https://doi.org/10.1002/cite.330220303", sourceLabel: "Riedel (1950), Chemie Ingenieur Technik",
    note: "Interpolated for 35% NaOH between measurements at 29.9% and 40.6%.",
  },
};

export function defaultTnoConductivity(cargo: CargoId): ConductivityDefault | null {
  return cargo === "crude-oil" || cargo === "hfo" ? null : TNO_CONDUCTIVITY[cargo];
}

export const TNO_CONDUCTIVITY_CARGOS = Object.keys(TNO_CONDUCTIVITY) as TnoCargoId[];
