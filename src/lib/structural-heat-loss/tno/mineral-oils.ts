export type MineralOilId = "crude-oil" | "hfo";

export function isMineralOil(id: string): id is MineralOilId {
  return id === "crude-oil" || id === "hfo";
}

// 1 BTU in / (h ft² °F) = 0.1442279 W/(m K); 1 kcal/(h m °C) = 1.163 W/(m K).
const CONDUCTIVITY = 0.1442278645 / 1.163;

export type MineralOil = {
  density: number;
  specificHeat: number;
  conductivity: number;
  expansion: number;
  viscosity: { t: number; cS: number }[];
  referenceTemperature: number;
  source: string;
  sourceLabel: string;
  dataset: string;
};

function oil(
  id: MineralOilId,
  density: number,
  viscosity: { t: number; cS: number }[],
  referenceTemperature: number,
  source: string,
  sourceLabel: string,
  dataset: string,
): MineralOil {
  // API MPMS Chapter 11.1, metric coefficients.
  const expansion = id === "crude-oil" ? 613.9723 / density ** 2 : 186.9696 / density ** 2 + 0.4862 / density;
  // Cragoe, US Bureau of Standards Miscellaneous Publication 97 (1929), equations (4) and (5).
  const sg = density / 999.016;
  const f = referenceTemperature * 1.8 + 32;
  const conductivity = 0.82 / sg * (1 - 0.0003 * (f - 32)) * CONDUCTIVITY;
  const specificHeat = (0.388 + 0.00045 * f) / Math.sqrt(sg);
  return { density, specificHeat, conductivity, expansion, viscosity, referenceTemperature, source, sourceLabel, dataset };
}

export const MINERAL_OILS: Record<MineralOilId, MineralOil> = {
  "crude-oil": oil(
    "crude-oil", 862,
    // NOAA records these reference temperatures as rounded values of 313 K and 373 K.
    [{ t: 40, cS: 10 }, { t: 100, cS: 3 }],
    40,
    "https://github.com/NOAA-ORR-ERD/OilLibrary/blob/master/oil_library/OilLib",
    "NOAA ADIOS oil library: Arabian (1996), AD00038",
    "Arabian crude oil (1996)",
  ),
  hfo: oil(
    "hfo", 1010.1,
    [{ t: 40, cS: 322.9 }, { t: 50, cS: 151.1 }, { t: 100, cS: 16.17 }],
    50,
    "https://tsapps.nist.gov/srmext/msds/1619b-MSDS.pdf",
    "NIST SRM 1619b: residual fuel oil No. 6",
    "Residual fuel oil No. 6",
  ),
};

export const OIL_SOURCES = {
  tno: "https://publications.tno.nl/publication/34610183/ZHcXu6/heeden-1966-theoretical.pdf",
  api: "https://help.kelton.co.uk/c251-api-density-referral-2004/",
  cragoe: "https://doi.org/10.6028/nbs.mp.97",
  walther: "https://www.astm.org/d0341-20e01.html",
  hfoTemperature: "https://pame.is/images/03_Projects/AMSA/Heavy_Fuel_in_the_Arctic/Final_report_HFO_hazards_engines_and_fuels.pdf",
  crudeTemperature: "https://www.energyinst.org/?a=1839862",
};

export type MineralContext = {
  tc: number;
  viscosity: { t: number; cS: number }[];
  conductivity: number | null;
  diameterMm: number;
  verticalLength: number;
};

function interpolate(points: { t: number; cS: number }[], t: number, logarithmic: boolean): number {
  const rows = [...points].sort((a, b) => a.t - b.t);
  if (t <= rows[0].t) return rows[0].cS;
  if (t >= rows[rows.length - 1].t) return rows[rows.length - 1].cS;
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    if (t >= a.t && t <= b.t) {
      const f = (t - a.t) / (b.t - a.t);
      return logarithmic ? Math.exp(Math.log(a.cS) + f * (Math.log(b.cS) - Math.log(a.cS))) : a.cS + f * (b.cS - a.cS);
    }
  }
  return rows[rows.length - 1].cS;
}

export function mineralViscosity(id: MineralOilId, t: number, entered: { t: number; cS: number }[] = []): number {
  const valid = entered.filter((p) => Number.isFinite(p.t) && Number.isFinite(p.cS) && p.cS > 0);
  if (valid.length) return interpolate(valid, t, false);
  const rows = MINERAL_OILS[id].viscosity;
  if (t >= rows[0].t && t <= rows[rows.length - 1].t) return interpolate(rows, t, true);
  // ASTM D341 (Walther) extrapolation beyond the published viscosity range.
  const a = t < rows[0].t ? rows[0] : rows[rows.length - 2];
  const b = t < rows[0].t ? rows[1] : rows[rows.length - 1];
  const z = (v: number) => Math.log10(Math.log10(v + 0.7));
  const x = (c: number) => Math.log10(c + 273.15);
  const slope = (z(b.cS) - z(a.cS)) / (x(b.t) - x(a.t));
  return Math.pow(10, Math.pow(10, z(a.cS) + slope * (x(t) - x(a.t)))) - 0.7;
}

// TNO Report 86 M (1966), equations (1)–(4), printed pp. 8–9.
export function mineralAlpha(id: MineralOilId, figure: 1 | 2 | 3, tw: number, context: MineralContext): number {
  const p = MINERAL_OILS[id];
  const delta = Math.abs(context.tc - tw);
  if (delta === 0) return 0;
  const temperature = figure === 1 ? (context.tc + tw) / 2 : tw;
  const nu = mineralViscosity(id, temperature, context.viscosity) * 1e-6;
  const lambda = context.conductivity ?? p.conductivity;
  const pr = 3600 * nu * p.density * p.specificHeat * lambda ** -1;
  const length = figure === 1 ? 1 : figure === 2 ? context.diameterMm / 1000 : context.verticalLength;
  if (!Number.isFinite(length) || length <= 0) {
    throw new Error(figure === 2 ? "Enter a coil outer diameter greater than zero." : "Enter a wall length greater than zero for vertical heating coils.");
  }
  const rayleigh = 9.81 * p.expansion * delta * length ** 3 / nu ** 2 * pr;
  const turbulent = lambda / length * 0.129 * Math.cbrt(rayleigh);
  if (figure === 1) return turbulent;
  if (rayleigh >= 1e9) return turbulent;
  return lambda / length * (figure === 2 ? 0.40 : 0.632) * Math.pow(rayleigh, 0.25);
}

export function defaultMineralViscosity(id: MineralOilId): number {
  return mineralViscosity(id, MINERAL_OILS[id].referenceTemperature);
}
