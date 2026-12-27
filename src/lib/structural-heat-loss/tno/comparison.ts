import { CARGO_LABEL, type CargoId, type CurveBook, type Nomograms } from "./charts";
import { heatLoss, sizeCoil, type CoilInput, type CoilResult, type FaceInput, type FaceResult, type HeatLossResult, type ViscPoint } from "./method";

export const CARGOS = Object.keys(CARGO_LABEL) as CargoId[];

// TNO 174 M, Table I (printed p. 9).
export const CARGO_TEMPERATURES: Record<CargoId, { unloading: number; voyage: number }> = {
  tallow: { unloading: 55, voyage: 45 },
  "palm-oil": { unloading: 50, voyage: 35 },
  "fatty-acids": { unloading: 40, voyage: 35 },
  glycerol: { unloading: 40, voyage: 25 },
  diethanolamine: { unloading: 40, voyage: 35 },
  "propylene-glycol": { unloading: 35, voyage: 30 },
  creosote: { unloading: 35, voyage: 35 },
  molasses: { unloading: 40, voyage: 25 },
  "sodium-hydroxide": { unloading: 25, voyage: 20 },
  // Illustrative reference temperatures; these oils are excluded from TNO 174 M.
  "crude-oil": { unloading: 30, voyage: 30 },
  hfo: { unloading: 45, voyage: 45 },
};

export type CargoSettings = {
  tc: string;
  voyageTc: string;
  lambda: string;
  viscosity: ViscPoint[];
  mass: string; // Metric tonnes (1 t = 1,000 kg)
  specificHeat: string;
};

export type AllCargoSettings = Record<CargoId, CargoSettings>;

export function defaultCargoSettings(): AllCargoSettings {
  return Object.fromEntries(CARGOS.map((id) => [id, {
    tc: String(CARGO_TEMPERATURES[id].unloading),
    voyageTc: String(CARGO_TEMPERATURES[id].voyage),
    lambda: "",
    viscosity: [{ t: 40, cS: 0 }],
    mass: "",
    specificHeat: "",
  }])) as AllCargoSettings;
}

export function num(value: string): number {
  const text = value.trim();
  if (/^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(text)) {
    return Number(text.replace(/,/g, ""));
  }
  return Number(text);
}

export function massInKg(tonnes: string): number {
  return num(tonnes) * 1000;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : "The calculation could not be completed.";
}

export function cargoCalculationArgs(book: CurveBook, cargo: CargoId, settings: CargoSettings, coilGap: string) {
  const tc = settings.tc.trim() ? num(settings.tc) : NaN;
  if (!Number.isFinite(tc)) throw new Error("Enter a valid unloading temperature.");
  const lambda = settings.lambda.trim() ? num(settings.lambda) : null;
  const gap = coilGap.trim() ? num(coilGap) : null;
  if (lambda !== null && (!Number.isFinite(lambda) || lambda <= 0)) throw new Error("Enter a thermal conductivity greater than zero.");
  if (gap !== null && (!Number.isFinite(gap) || gap <= 0)) throw new Error("Enter a coil-to-bottom distance greater than zero.");
  return {
    book,
    cargo,
    tc,
    viscosity: settings.viscosity.filter((row) => row.cS > 0),
    lambda,
    coilToBottomMm: gap,
  };
}

export type CargoComparison = {
  cargo: CargoId;
  tc: number;
  voyageTc: number | null;
  surfaces: (FaceResult | { error: string })[];
  loss: HeatLossResult | null;
  coil: CoilResult | null;
  coilError: string | null;
  voyage: HeatLossResult | null;
  voyageError: string | null;
};

export type Comparison = {
  includeCoil?: boolean;
  faces: FaceInput[];
  medium: CoilInput["medium"];
  cargoes: CargoComparison[];
};

export function compareCargoes(args: {
  book: CurveBook;
  nom: Nomograms;
  faces: FaceInput[];
  coil: CoilInput;
  settings: AllCargoSettings;
  coilGap: string;
  includeCoil?: boolean;
}): Comparison {
  const cargoes = CARGOS.map((cargo): CargoComparison => {
    const settings = args.settings[cargo];
    const entry: CargoComparison = {
      cargo,
      tc: settings.tc.trim() ? num(settings.tc) : NaN,
      voyageTc: settings.voyageTc.trim() ? num(settings.voyageTc) : null,
      surfaces: [],
      loss: null,
      coil: null,
      coilError: null,
      voyage: null,
      voyageError: null,
    };
    try {
      const base = cargoCalculationArgs(args.book, cargo, settings, args.coilGap);
      const faces: FaceResult[] = [];
      const warnings: string[] = [];
      entry.surfaces = args.faces.map((face) => {
        try {
          const result = heatLoss({ ...base, faces: [face] });
          faces.push(result.faces[0]);
          warnings.push(...result.warnings);
          return result.faces[0];
        } catch (error) {
          return { error: message(error) };
        }
      });
      if (faces.length === args.faces.length) {
        entry.loss = { faces, qtot: faces.reduce((sum, face) => sum + face.q, 0), warnings };
        if (args.includeCoil !== false) {
          try {
            const coil = sizeCoil({ book: args.book, nom: args.nom, cargo, tc: base.tc, qtot: entry.loss.qtot, coil: args.coil, viscosity: base.viscosity, lambda: base.lambda });
            if (!Number.isFinite(coil.length) || coil.length < 0 || (coil.external && (coil.external.length === null || !Number.isFinite(coil.external.length)))) {
              throw new Error("The heating coil length could not be calculated with these inputs.");
            }
            entry.coil = coil;
          } catch (error) {
            entry.coilError = message(error);
          }
        }
        }
      if (entry.voyageTc !== null) {
        try {
          if (!Number.isFinite(entry.voyageTc)) throw new Error("Enter a valid voyage temperature.");
          entry.voyage = heatLoss({ ...base, tc: entry.voyageTc, faces: args.faces });
        } catch (error) {
          entry.voyageError = message(error);
        }
      }
    } catch (error) {
      entry.surfaces = args.faces.map(() => ({ error: message(error) }));
    }
    return entry;
  });
  return { faces: args.faces, medium: args.coil.medium, cargoes, includeCoil: args.includeCoil !== false };
}
