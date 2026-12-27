import {
  curveRef,
  diameterFactor,
  readChart,
  readFig4,
  readFig5,
  type CargoId,
  type CurveBook,
  type Nomograms,
  type Point,
  type Reading,
  withMineralContext,
} from "./charts";
import { defaultMineralViscosity, isMineralOil, MINERAL_OILS, mineralViscosity } from "./mineral-oils";
import { defaultTnoConductivity } from "./conductivity";

function tr(value: number, digits = 1): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export type ViscPoint = { t: number; cS: number };

export type FaceInput = {
  id: string;
  name: string;
  kind: "wall" | "deck" | "bottom";
  area: number;
  boundary: "air" | "wetted" | "unheated" | "ballast" | "heated-same" | "heated-other";
  ballastState?: "filled" | "empty";
  ambient: number;
  frames: "none" | "inside" | "outside";
  frameOrientation?: "vertical" | "horizontal";
  spacing: number;
  thicknessMm: number;
};

// TNO 174 M, section 8.5.
export const BALLAST_ALPHA = 500;

export function boundaryLabel(face: Pick<FaceInput, "boundary" | "ballastState">): string {
  switch (face.boundary) {
    case "air": return "Air / cofferdam";
    case "wetted": return "Seawater (wetted wall)";
    case "unheated": return "Unheated adjacent cargo";
    case "heated-other": return "Heated adjacent tank, different tc";
    case "heated-same": return "Heated adjacent tank, same tc";
    case "ballast": return face.ballastState === "empty" ? "Ballast tank (empty)" : "Ballast tank (filled with water)";
  }
}

export type OilProps = { t: number; gamma: number; c: number; lambda: number; visc: number };

export const TABLE_II: OilProps[] = [
  { t: 40, gamma: 863, c: 0.468, lambda: 0.112, visc: 45 },
  { t: 60, gamma: 850, c: 0.486, lambda: 0.11, visc: 19 },
  { t: 80, gamma: 838, c: 0.505, lambda: 0.109, visc: 10 },
  { t: 100, gamma: 824, c: 0.525, lambda: 0.108, visc: 6.5 },
  { t: 120, gamma: 811, c: 0.543, lambda: 0.106, visc: 4.2 },
  { t: 150, gamma: 791, c: 0.572, lambda: 0.104, visc: 2.6 },
  { t: 200, gamma: 760, c: 0.62, lambda: 0.101, visc: 1.4 },
];

export type FaceResult = {
  id: string;
  name: string;
  area: number;
  outsideTemperature: number;
  tw: number;
  wallTemperatureUnknown?: boolean;
  dt: number;
  alphaI: number;
  alphaU: number;
  cI: number;
  cU: number;
  alphaIc: number;
  alphaUc: number;
  k: number;
  q: number;
  boundary: FaceInput["boundary"];
  ballastState?: "filled" | "empty";
  frames: FaceInput["frames"];
  notes: string[];
  readings: Reading[];
};

export type HeatLossResult = {
  faces: FaceResult[];
  qtot: number;
  warnings: string[];
};

function oilAt(t: number): OilProps {
  const rows = TABLE_II;
  if (t <= rows[0].t) return rows[0];
  if (t >= rows[rows.length - 1].t) return rows[rows.length - 1];
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].t <= t && t <= rows[i + 1].t) {
      const f = (t - rows[i].t) / (rows[i + 1].t - rows[i].t);
      const mix = (a: number, b: number) => a + (b - a) * f;
      return {
        t,
        gamma: mix(rows[i].gamma, rows[i + 1].gamma),
        c: mix(rows[i].c, rows[i + 1].c),
        lambda: mix(rows[i].lambda, rows[i + 1].lambda),
        visc: mix(rows[i].visc, rows[i + 1].visc),
      };
    }
  }
  return rows[rows.length - 1];
}

// TNO 174 M, Table I (p. 9): kinematic viscosity at 40 °C, in cS.
export const TABLE_I_VISCOSITY: Record<CargoId, number> = {
  tallow: 45,
  "palm-oil": 35,
  "fatty-acids": 70,
  glycerol: 220,
  diethanolamine: 140,
  "propylene-glycol": 24,
  creosote: 7,
  molasses: 300,
  "sodium-hydroxide": 2.6,
  "crude-oil": defaultMineralViscosity("crude-oil"),
  hfo: defaultMineralViscosity("hfo"),
};

export function viscosityAt(points: ViscPoint[], t: number): number | null {
  const rows = points.filter((p) => Number.isFinite(p.t) && Number.isFinite(p.cS) && p.cS > 0).sort((a, b) => a.t - b.t);
  if (!rows.length) return null;
  if (t <= rows[0].t) return rows[0].cS;
  if (t >= rows[rows.length - 1].t) return rows[rows.length - 1].cS;
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].t <= t && t <= rows[i + 1].t) {
      const f = (t - rows[i].t) / (rows[i + 1].t - rows[i].t);
      return rows[i].cS + (rows[i + 1].cS - rows[i].cS) * f;
    }
  }
  return null;
}

function frameC(alpha: number, alphaF: number, thicknessMm: number, spacing: number): number {
  if (alpha <= 0 || spacing <= 0) return 1;
  return 1 + Math.sqrt(80 * alphaF * (thicknessMm / 1000)) / (alpha * spacing);
}

function readingOrThrow(value: Reading | { error: string }): Reading {
  if ("error" in value) throw new Error(value.error);
  return value;
}

export function wallAlpha(
  book: CurveBook,
  cargo: CargoId,
  tw: number,
): { alpha: Reading; q: Reading | { error: string } } {
  return {
    alpha: readingOrThrow(readChart(book, 1, "alpha", cargo, tw)),
    q: readChart(book, 1, "q", cargo, tw),
  };
}

function solveTw(
  tc: number,
  ta: number,
  alphaAt: (tw: number) => number,
  alphaU: number,
  points: Point[] | undefined,
): number {
  const bisect = (lo: number, hi: number): number => {
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const ai = alphaAt(mid);
      const left = ai * (tc - mid);
      const right = alphaU * (mid - ta);
      if (left > right) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };

  const min = Math.min(tc, ta);
  const max = Math.max(tc, ta);
  try {
    return bisect(min, max);
  } catch (error) {
    if (!points?.length) throw error;
    // An intermediate iteration may leave the chart even when the equilibrium is readable.
    const temperatures = points.map((point) => point.t);
    const lo = Math.max(min, Math.min(...temperatures));
    const hi = Math.min(max, Math.max(...temperatures));
    if (lo > hi) throw error;
    const residual = (tw: number) => alphaAt(tw) * (tc - tw) - alphaU * (tw - ta);
    const low = residual(lo);
    const high = residual(hi);
    if (low === 0) return lo;
    if (high === 0) return hi;
    if (Math.sign(low) === Math.sign(high)) {
      // The equilibrium lies outside the readable curve; do not extrapolate.
      throw new Error(`The equilibrium wall temperature is outside the readable range of the Figure 1 curve (${tr(Math.min(...temperatures))}–${tr(Math.max(...temperatures))} °C). Cargo temperature: ${tr(tc)} °C; ambient temperature: ${tr(ta)} °C.`);
    }
    return bisect(lo, hi);
  }
}

export function heatLoss(args: {
  book: CurveBook;
  cargo: CargoId;
  tc: number;
  faces: FaceInput[];
  viscosity: ViscPoint[];
  lambda: number | null;
  coilToBottomMm: number | null;
}): HeatLossResult {
  const mineral = isMineralOil(args.cargo) ? args.cargo : null;
  if (mineral) {
    args = {
      ...args,
      book: withMineralContext(args.book, { tc: args.tc, viscosity: args.viscosity, conductivity: args.lambda, diameterMm: 50, verticalLength: 1 }),
      lambda: args.lambda ?? MINERAL_OILS[mineral].conductivity,
    };
  }
  const warnings: string[] = [];
  const faces: FaceResult[] = [];

  for (const inputFace of args.faces) {
    const notes: string[] = [];
    const readings: Reading[] = [];
    const emptyBallast = inputFace.boundary === "ballast" && inputFace.ballastState === "empty";
    // Section 6.3: bulkheads bordering empty tanks are treated as walls bordered by air.
    const face: FaceInput = emptyBallast ? { ...inputFace, boundary: "air" } : inputFace;
    if (emptyBallast) {
      notes.push(`Adjacent compartment: empty ballast tank. The empty tank is treated as an air-bordering surface at ${tr(inputFace.ambient)} °C (TNO 174 M, section 6.3).`);
    }
    if (face.boundary === "heated-same") {
      faces.push({
        id: face.id,
        name: face.name,
        boundary: face.boundary,
        frames: face.frames,
        area: face.area,
        outsideTemperature: args.tc,
        tw: args.tc,
        dt: 0,
        alphaI: 0,
        alphaU: 0,
        cI: 1,
        cU: 1,
        alphaIc: 0,
        alphaUc: 0,
        k: 0,
        q: 0,
        notes: [`The adjacent tank is heated to the same temperature: tw = tc = ${tr(args.tc)} °C; Q = 0.`],
        readings: [],
      });
      continue;
    }

    if (!Number.isFinite(face.ambient)) {
      throw new Error(`${face.name}: enter a valid outside temperature.`);
    }

    if (!mineral && face.ambient > args.tc) {
      const note = `Outside temperature ${tr(face.ambient)} °C is higher than the cargo temperature ${tr(args.tc)} °C. Figure 1 does not cover heat flow into the cargo. For the heating-capacity calculation, this surface is assigned zero heat loss; heat entering the tank is not deducted from the losses of other surfaces. The wall temperature is not determined.`;
      faces.push({
        id: face.id,
        name: face.name,
        boundary: inputFace.boundary,
        ballastState: inputFace.boundary === "ballast" ? (inputFace.ballastState ?? "filled") : undefined,
        frames: face.frames,
        area: face.area,
        outsideTemperature: face.ambient,
        tw: args.tc,
        wallTemperatureUnknown: true,
        dt: args.tc - face.ambient,
        alphaI: 0,
        alphaU: 0,
        cI: 1,
        cU: 1,
        alphaIc: 0,
        alphaUc: 0,
        k: 0,
        q: 0,
        notes: [...notes, note],
        readings: [],
      });
      continue;
    }

    const alphaWall = (tw: number) => readingOrThrow(readChart(args.book, 1, "alpha", args.cargo, tw)).value;
    const wallPoints = args.book.fig1_alpha?.[curveRef(args.cargo, 1).curve];

    let tw = args.tc;
    let alphaU = 6.5;
    const dt = args.tc - face.ambient;

    if (face.boundary === "wetted") {
      tw = face.ambient;
      alphaU = 10000;
      notes.push(`Seawater temperature ts = ${tr(face.ambient)} °C. As in the worked examples, tw = ts = ${tr(tw)} °C; αu = 10⁴ kcal/m² h °C (TNO 174 M, section 6.1).`);
    } else if (face.boundary === "unheated" || face.boundary === "heated-other") {
      tw = (args.tc + face.ambient) / 2;
      notes.push(`Adjacent compartment temperature = ${tr(face.ambient)} °C. The adjacent tank contains liquid: tw = (tc + adjacent temperature) / 2 = (${tr(args.tc)} + ${tr(face.ambient)}) / 2 = ${tr(tw, 2)} °C, and αu = αi (TNO 174 M, section 6.2).`);
    } else if (face.boundary === "ballast") {
      tw = face.ambient;
      alphaU = BALLAST_ALPHA;
      notes.push(`Adjacent compartment: ballast tank filled with water at ${tr(face.ambient)} °C. As in section 8.5, the wall temperature is taken as the ballast water temperature: tw = ${tr(tw)} °C; αu = ${BALLAST_ALPHA} kcal/m² h °C.`);
    } else {
      alphaU = 6.5;
      notes.push(`${emptyBallast ? "Empty ballast tank" : "Air or cofferdam"}: outside air temperature ta = ${tr(face.ambient)} °C; αu = 6.5 kcal/m² h °C.`);
    }

    let alphaI: number;
    if (face.kind === "bottom") {
      const bottomAlpha = (twNow: number) => {
        const tf = (args.tc + twNow) / 2;
        const entered = viscosityAt(args.viscosity, tf);
        const visc = mineral ? mineralViscosity(mineral, tf, args.viscosity) : entered ?? TABLE_I_VISCOSITY[args.cargo];
        if (visc == null) throw new Error("Enter the cargo viscosity to calculate heat loss through the tank bottom.");
        if (visc >= 1000) {
          const conductivity = args.lambda ?? defaultTnoConductivity(args.cargo)?.conductivity ?? null;
          if (conductivity == null || args.coilToBottomMm == null || args.coilToBottomMm <= 0) {
            throw new Error(conductivity == null
              ? "For a viscosity of 1000 cS or higher, enter the thermal conductivity and the distance between the coil and the bottom to calculate bottom heat loss."
              : "For a viscosity of 1000 cS or higher, enter the distance between the coil and the bottom to calculate bottom heat loss.");
          }
          return { alpha: conductivity / (0.75 * (args.coilToBottomMm / 1000)), conductivity, visc, mode: "conduct" as const };
        }
        const fig = readingOrThrow(readChart(args.book, 1, "alpha", args.cargo, twNow));
        const fraction = visc < 10 ? 0.5 : 0.25;
        return { alpha: fraction * fig.value, visc, mode: "fraction" as const, fig, fraction };
      };
      if (face.boundary === "air") {
        // Section 8.1: take the bottom fraction of the corresponding vertical-wall value.
        tw = solveTw(args.tc, face.ambient, alphaWall, alphaU, wallPoints);
      }
      const done = bottomAlpha(tw);
      alphaI = done.alpha;
      const film = (args.tc + tw) / 2;
      const viscosityRows = args.viscosity.filter((p) => Number.isFinite(p.t) && Number.isFinite(p.cS) && p.cS > 0).sort((a, b) => a.t - b.t);
      if (mineral) {
        const oil = MINERAL_OILS[mineral];
        const extrapolated = film < oil.viscosity[0].t || film > oil.viscosity[oil.viscosity.length - 1].t;
        const viscositySource = viscosityRows.length ? "from the entered viscosity data" : `from ${oil.sourceLabel}${extrapolated ? ", extrapolated using ASTM D341" : ""}`;
        notes.push(`Approximate mineral-oil calculation: viscosity ${tr(done.visc, 2)} cS at the film temperature ${tr(film)} °C, ${viscositySource}.`);
      } else if (!viscosityRows.length) {
        const assumption = `${face.name}: no viscosity was entered. The calculation assumes the Table I viscosity of ${tr(done.visc, 2)} cS at 40 °C also applies at the reference film temperature of ${tr(film)} °C. The actual film viscosity may differ. Enter viscosity data to override this assumption.`;
        notes.push(assumption.slice(face.name.length + 2));
        warnings.push(assumption);
        if (args.cargo === "glycerol") {
          const glycerolNote = "Section 8.5 of the report describes a glycerol case with a bottom viscosity above 1000 cS. Enter a viscosity of 1000 cS or higher to calculate that case by conduction.";
          notes.push(glycerolNote);
          warnings.push(glycerolNote);
        }
      } else if (film < viscosityRows[0].t || film > viscosityRows[viscosityRows.length - 1].t) {
        const nearest = film < viscosityRows[0].t ? viscosityRows[0] : viscosityRows[viscosityRows.length - 1];
        const assumption = `${face.name}: no viscosity was entered for the reference film temperature of ${tr(film)} °C. The calculation assumes the entered viscosity of ${tr(nearest.cS, 2)} cS at ${tr(nearest.t)} °C also applies at this temperature. The actual film viscosity may differ.`;
        notes.push(assumption.slice(face.name.length + 2));
        warnings.push(assumption);
      }
      if (face.boundary === "unheated" || face.boundary === "heated-other") {
        const outside = readingOrThrow(readChart(args.book, 1, "alpha", args.cargo, tw));
        alphaU = outside.value;
        if (!readings.length) readings.push(outside);
        notes.push("The adjacent-tank coefficient αu was read from Figure 1 at the same wall temperature.");
      }
      if (face.boundary === "air") {
        notes.push(`For the bottom, the reference temperature tw = ${tr(tw, 2)} °C was calculated from the heat balance of a vertical wall under the same air conditions: αwall (tc − tw) = 6.5 (tw − ta) (TNO 174 M, section 8.1).`);
      }
      if (done.mode === "conduct") {
        const conductivityDefault = args.lambda == null ? defaultTnoConductivity(args.cargo) : null;
        const conductivitySource = conductivityDefault
          ? ` λ is the default value at ${conductivityDefault.temperature} (${conductivityDefault.sourceLabel}).`
          : "";
        notes.push(`Bottom viscosity ${tr(done.visc)} cS (1000 cS or higher): heat is transferred by conduction; l = 0.75 × ${tr(args.coilToBottomMm!, 2)} mm = ${tr(0.75 * args.coilToBottomMm! / 1000, 4)} m; αi = λ / l = ${tr(done.conductivity, conductivityDefault ? 4 : 3)} / ${tr(0.75 * args.coilToBottomMm! / 1000, 4)} = ${tr(done.alpha, 2)} kcal/m² h °C.${conductivitySource}`);
      } else {
        if (done.fig) readings.push(done.fig);
        notes.push(
          done.fraction === 0.5
            ? `Bottom viscosity ${tr(done.visc)} cS (below 10 cS): 50% of the α value from Figure 1 was used.`
            : `Bottom viscosity ${tr(done.visc)} cS (10–1000 cS): 25% of the α value from Figure 1 was used.`,
        );
      }
    } else if (face.boundary === "air") {
      tw = solveTw(args.tc, face.ambient, alphaWall, alphaU, wallPoints);
      const fig = readingOrThrow(readChart(args.book, 1, "alpha", args.cargo, tw));
      readings.push(fig);
      alphaI = fig.value;
      const qRead = readChart(args.book, 1, "q", args.cargo, tw);
      if (!("error" in qRead)) readings.push(qRead);
      notes.push(`Wall temperature tw = ${tr(tw, 2)} °C was calculated from the heat balance αi (tc − tw) = αu (tw − ta): ${tr(alphaI, 2)} × (${tr(args.tc)} − ${tr(tw, 2)}) ≈ 6.5 × (${tr(tw, 2)} − ${tr(face.ambient)}). αi was read from Figure 1 (TNO 174 M, section 6.3).`);
    } else {
      const fig = readingOrThrow(readChart(args.book, 1, "alpha", args.cargo, tw));
      readings.push(fig);
      alphaI = fig.value;
      const qRead = readChart(args.book, 1, "q", args.cargo, tw);
      if (!("error" in qRead)) readings.push(qRead);
      if (face.boundary === "unheated" || face.boundary === "heated-other") alphaU = alphaI;
    }

    // TNO 174 M, section 6.5 and chapter 10: use the average correction,
    // and calculate C for inside bottom frames where αf is greater than αi.
    let cI = 1;
    let cU = 1;
    if (face.frames === "none") {
      notes.push("No frames: Ci = 1 and Cu = 1.");
    } else if (face.frames === "outside") {
      cU = 1.3;
      notes.push(`Outside frames: Cu = 1.3, the average value for deep tanks (TNO 174 M, section 6.5); Ci = 1. αuc = 1.3 × ${tr(alphaU, 2)} = ${tr(cU * alphaU, 2)} kcal/m² h °C.`);
    } else {
      const horizontal = face.frameOrientation === "horizontal";
      const orientation = horizontal ? "horizontal" : "vertical";
      cI = 1.3;
      if (face.kind === "bottom") {
        const tfFrame = (tw + args.tc) / 2;
        const frameReading = readChart(args.book, 1, "alpha", args.cargo, tfFrame);
        if ("error" in frameReading) {
          const message = `Inside ${orientation} bottom frames: the frame coefficient at ${tr(tfFrame)} °C cannot be read from Figure 1. The average value Ci = 1.3 was used; Cu = 1.`;
          notes.push(message);
          warnings.push(`${face.name}: ${message}`);
        } else {
          const alphaF = frameReading.value * (horizontal ? 0.5 : 1);
          readings.push(frameReading);
          const frameDescription = `Inside ${orientation} bottom frames: αf = ${tr(alphaF, 2)} kcal/m² h °C from Figure 1 at ${tr(tfFrame)} °C${horizontal ? " (50% of the chart reading for horizontal frames)" : ""}.`;
          if (alphaF > alphaI) {
            if (!Number.isFinite(face.spacing) || face.spacing <= 0 || !Number.isFinite(face.thicknessMm) || face.thicknessMm < 0) {
              throw new Error(`${face.name}: enter a frame spacing greater than zero and a frame thickness of zero or greater.`);
            }
            cI = frameC(alphaI, alphaF, face.thicknessMm, face.spacing);
            notes.push(`${frameDescription} Since αf > αi (${tr(alphaI, 2)}), Ci = 1 + √(80 × ${tr(alphaF, 2)} × ${tr(face.thicknessMm / 1000, 4)}) / (${tr(alphaI, 2)} × ${tr(face.spacing, 3)}) = ${tr(cI, 3)}; Cu = 1.`);
          } else {
            notes.push(`${frameDescription} Since αf does not exceed αi (${tr(alphaI, 2)}), the average value Ci = 1.3 was used; Cu = 1.`);
          }
        }
      } else {
        notes.push(`Inside ${orientation} frames: Ci = 1.3, the average value for deep tanks (TNO 174 M, section 6.5); Cu = 1.`);
      }
      notes.push(`αic = ${tr(cI, 3)} × ${tr(alphaI, 2)} = ${tr(cI * alphaI, 2)} kcal/m² h °C.`);
    }

    if (mineral) {
      for (let i = 0; i < notes.length; i++) {
        notes[i] = notes[i]
          .replace("from Figure 1", "from the TNO 86 M natural-convection equations")
          .replace("Figure 1 was read", "the TNO 86 M natural-convection equations were used");
      }
      notes.unshift("Approximate mineral-oil result: TNO 174 M excludes mineral oils. Cargo-side coefficients use the turbulent natural-convection equation of TNO Report 86 M (1966); boundary and frame rules are adapted from TNO 174 M.");
    }

    const alphaIc = cI * alphaI;
    const alphaUc = cU * alphaU;
    // Section 6.1 and Tables IV and VIII neglect the seawater-side resistance.
    const k = face.boundary === "wetted" ? alphaIc : 1 / (1 / alphaIc + 1 / alphaUc);
    const q = face.area * k * dt;
    faces.push({
      id: face.id,
      name: face.name,
      boundary: inputFace.boundary,
      ballastState: inputFace.boundary === "ballast" ? (inputFace.ballastState ?? "filled") : undefined,
      frames: face.frames,
      area: face.area,
      outsideTemperature: face.ambient,
      tw,
      dt,
      alphaI,
      alphaU,
      cI,
      cU,
      alphaIc,
      alphaUc,
      k,
      q,
      notes,
      readings,
    });
  }

  const qtot = faces.reduce((sum, face) => sum + face.q, 0);
  return { faces, qtot, warnings };
}

export type CoilInput = {
  medium: "steam" | "oil" | "external";
  layout: "horizontal" | "vertical" | "mixed";
  horizontalFraction: number;
  diMm: number;
  duMm: number;
  applyDiameter: boolean;
  steamTw: number;
  oilT1: number;
  oilW: number;
  oilDiForExternal: boolean;
  externalAlpha1Mode: "steam" | "oil" | "manual";
  externalAlpha1: number;
  spacingM: number;
  wallLength: number;
  manualK: number | null;
};

export type CoilResult = {
  fu: number;
  length: number;
  tw: number;
  qh: number | null;
  qv: number | null;
  alphaH: number | null;
  alphaV: number | null;
  diameterFactor: number;
  oil?: {
    gamma: number;
    c: number;
    g: number;
    t2: number;
    tb: number;
    alphaI: number;
  };
  external?: {
    alpha1: number;
    alpha2: number;
    k: number;
    fe: number;
    bars: number | null;
    length: number | null;
  };
  readings: Reading[];
  notes: string[];
};

function coilAlpha(
  book: CurveBook,
  cargo: CargoId,
  figure: 2 | 3,
  tw: number,
  factor: number,
): { alpha: number; qChart: Reading | { error: string }; reading: Reading } {
  const reading = readingOrThrow(readChart(book, figure, "alpha", cargo, tw));
  return {
    alpha: reading.value * factor,
    qChart: readChart(book, figure, "q", cargo, tw),
    reading: { ...reading, value: reading.value * factor, note: reading.note + (factor !== 1 ? ` Diameter correction factor ${tr(factor, 3)}.` : "") },
  };
}

export function sizeCoil(args: {
  book: CurveBook;
  nom: Nomograms;
  cargo: CargoId;
  tc: number;
  qtot: number;
  coil: CoilInput;
  viscosity?: ViscPoint[];
  lambda?: number | null;
}): CoilResult {
  const mineral = isMineralOil(args.cargo) ? args.cargo : null;
  if (mineral) {
    args = {
      ...args,
      book: withMineralContext(args.book, {
        tc: args.tc,
        viscosity: args.viscosity ?? [],
        conductivity: args.lambda ?? null,
        diameterMm: args.coil.duMm,
        verticalLength: args.coil.wallLength,
      }),
    };
  }
  const notes: string[] = [];
  const readings: Reading[] = [];
  const factorRaw = args.coil.applyDiameter && !mineral ? diameterFactor(args.coil.duMm) : 1;
  if (typeof factorRaw !== "number") throw new Error(factorRaw.error);
  const factor = args.coil.layout === "vertical" ? 1 : factorRaw;
  if (args.coil.layout !== "vertical" && args.coil.applyDiameter) {
    if (args.coil.medium !== "external") {
      notes.push(`Figure 2 outer diameter du = ${tr(args.coil.duMm)} mm; diameter correction factor ${tr(factor, 3)}.`);
    }
  } else if (args.coil.layout !== "vertical" && args.coil.medium !== "external") {
    notes.push(mineral ? "Approximate mineral-oil coil calculation: TNO Report 86 M (1966), using the entered outer diameter for horizontal coils and the wall length for vertical coils." : "The Figure 2 diameter correction was not applied.");
  }
  if (mineral && (args.coil.layout === "vertical" || args.coil.medium === "external")) {
    notes.push("Approximate mineral-oil coil calculation using TNO Report 86 M (1966).");
  }
  if (mineral && args.coil.medium === "external") {
    notes.push("Figure 5 for external angle bars is taken from TNO 174 M and is an approximation for mineral oils.");
  }

  const fractionH = args.coil.layout === "horizontal" ? 1 : args.coil.layout === "vertical" ? 0 : args.coil.horizontalFraction;
  if (mineral && args.coil.medium !== "oil") {
    const tw = args.coil.steamTw;
    const custom = (args.viscosity ?? []).some((p) => Number.isFinite(p.t) && Number.isFinite(p.cS) && p.cS > 0);
    const range = MINERAL_OILS[mineral].viscosity;
    const outside = tw < range[0].t || tw > range[range.length - 1].t;
    notes.push(`Mineral-oil viscosity at the coil wall temperature ${tr(tw)} °C: ${tr(mineralViscosity(mineral, tw, args.viscosity ?? []), 2)} cS, ${custom ? "from the entered viscosity data" : `from ${MINERAL_OILS[mineral].sourceLabel}${outside ? ", extrapolated using ASTM D341" : ""}`}. TNO 86 M evaluates coil properties at the coil wall temperature.`);
  }

  const fluxAt = (tw: number, keep: boolean) => {
    let qh: number | null = null;
    let qv: number | null = null;
    let alphaH: number | null = null;
    let alphaV: number | null = null;
    if (fractionH > 0) {
      const h = coilAlpha(args.book, args.cargo, 2, tw, factor);
      alphaH = h.alpha;
      qh = h.alpha * (tw - args.tc);
      if (keep) {
        readings.push(h.reading);
        if (!("error" in h.qChart)) readings.push({ ...h.qChart, note: h.qChart.note + " The heat flux read from the curve is shown for comparison." });
      }
    }
    if (fractionH < 1) {
      const v = coilAlpha(args.book, args.cargo, 3, tw, 1);
      alphaV = v.alpha;
      qv = v.alpha * (tw - args.tc);
      if (keep) {
        readings.push(v.reading);
        if (!("error" in v.qChart)) readings.push({ ...v.qChart, note: v.qChart.note + " The heat flux read from the curve is shown for comparison." });
      }
    }
    const q = (qh ?? 0) * fractionH + (qv ?? 0) * (1 - fractionH);
    return { q, qh, qv, alphaH, alphaV };
  };

  if (args.coil.medium === "external") {
    const tw = args.coil.steamTw;
    const externalVertical = args.coil.layout === "vertical";
    let h = coilAlpha(args.book, args.cargo, externalVertical ? 3 : 2, tw, externalVertical ? 1 : factor);
    if (args.coil.layout === "mixed") {
      const v = coilAlpha(args.book, args.cargo, 3, tw, 1);
      readings.push(h.reading, v.reading);
      h = { ...h, alpha: h.alpha * fractionH + v.alpha * (1 - fractionH) };
    } else {
      readings.push(h.reading);
    }
    let alpha1 = args.coil.externalAlpha1;
    if (args.coil.externalAlpha1Mode === "steam") alpha1 = 10000;
    if (args.coil.externalAlpha1Mode === "oil") {
      const oil = readFig4(args.nom, 40, args.coil.oilW, args.coil.oilT1);
      const oilReading = readingOrThrow(oil);
      readings.push(oilReading);
      alpha1 = oilReading.value;
      notes.push("The thermal-oil coefficient α1 inside the external angle bar was read from the di = 40 mm line in Figure 4.");
    }
    let k: number;
    if (args.coil.manualK != null && args.coil.manualK > 0) {
      k = args.coil.manualK;
      notes.push("The calculation used the value of k you entered.");
    } else {
      const fig = readFig5(args.nom, alpha1, h.alpha, args.coil.spacingM);
      const figReading = readingOrThrow(fig);
      readings.push(figReading);
      k = figReading.value;
    }
    const fe = args.qtot / (k * (tw - args.tc));
    const height = args.coil.wallLength > 0 ? fe / args.coil.wallLength : null;
    const bars = height != null && args.coil.spacingM > 0 ? height / args.coil.spacingM : null;
    const length = bars != null ? bars * args.coil.wallLength : null;
    notes.push("Heated area Fe = Qtot / [k · (tw − tc)]. Figure 5 applies to 80–100 mm angle bars with spacings of 0.3–0.9 m.");
    return {
      fu: fe,
      length: length ?? 0,
      tw,
      qh: externalVertical ? null : h.alpha * (tw - args.tc),
      qv: externalVertical ? h.alpha * (tw - args.tc) : null,
      alphaH: externalVertical ? null : h.alpha,
      alphaV: externalVertical ? h.alpha : null,
      diameterFactor: 1,
      external: { alpha1, alpha2: h.alpha, k, fe, bars, length },
      readings,
      notes,
    };
  }

  if (args.coil.medium === "steam") {
    const tw = args.coil.steamTw;
    const flux = fluxAt(tw, true);
    if (flux.q <= 0) throw new Error("The coil heat flux could not be calculated.");
    const fu = args.qtot / flux.q;
    const length = fu / (Math.PI * (args.coil.duMm / 1000));
    notes.push("For steam heating, the wall temperature is assumed to be the steam saturation temperature. The coil area was calculated as Fu = Qtot / q, with heat flux q = αu · (tw − tc).");
    if ((flux.alphaH ?? 0) > 400 || (flux.alphaV ?? 0) > 400) {
      notes.push("αu is above 400 kcal/m² h °C. Check the actual wall temperature using the method in section 7.2 of the report; this calculation uses the steam saturation temperature you entered.");
    }
    return {
      fu,
      length,
      tw,
      qh: flux.qh,
      qv: flux.qv,
      alphaH: flux.alphaH,
      alphaV: flux.alphaV,
      diameterFactor: factor,
      readings,
      notes,
    };
  }

  const props = oilAt(args.coil.oilT1);
  const di = args.coil.diMm / 1000;
  const g = (Math.PI / 4) * di * di * args.coil.oilW * 3600 * props.gamma;
  const t2 = args.coil.oilT1 - args.qtot / (g * props.c);
  const tb = (args.coil.oilT1 + t2) / 2;
  const fig4 = readingOrThrow(readFig4(args.nom, args.coil.diMm, args.coil.oilW, tb));
  readings.push(fig4);
  const a = args.coil.duMm / args.coil.diMm;
  let tw = (tb + args.tc) / 2;
  for (let i = 0; i < 24; i++) {
    const flux = fluxAt(tw, false);
    const alphaU = flux.q / Math.max(1e-6, tw - args.tc);
    const next = (a * alphaU * args.tc + fig4.value * tb) / (a * alphaU + fig4.value);
    if (Math.abs(next - tw) < 0.02) {
      tw = next;
      break;
    }
    tw = next;
  }
  const flux = fluxAt(tw, true);
  const fu = args.qtot / flux.q;
  const length = fu / (Math.PI * (args.coil.duMm / 1000));
  notes.push("The thermal-oil flow rate, outlet temperature and wall temperature were calculated from the heat balance; the oil-side αi was read from Figure 4.");
  notes.push(`Thermal-oil properties (Table II, ${tr(args.coil.oilT1)} °C): density γ = ${tr(props.gamma)} kg/m³, specific heat c = ${tr(props.c, 3)} kcal/kg °C.`);
  return {
    fu,
    length,
    tw,
    qh: flux.qh,
    qv: flux.qv,
    alphaH: flux.alphaH,
    alphaV: flux.alphaV,
    diameterFactor: factor,
    oil: { gamma: props.gamma, c: props.c, g, t2, tb, alphaI: fig4.value },
    readings,
    notes,
  };
}

// mass is in kg; the interface and report accept and display metric tonnes.
export function heatingUp(qUnload: number, qVoyage: number, mass: number, c: number, rate: number) {
  const spare = qUnload - qVoyage;
  const need = mass * c * rate;
  return { spare, need, enough: spare >= need };
}
