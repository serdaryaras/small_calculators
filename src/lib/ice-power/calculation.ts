// Bureau Veritas NR467, Pt F, Ch 8, Sec 1, [3.1]
export type IceClass = "IA_SUPER" | "IA" | "IB" | "IC" | "ID";
export type CalculatedIceClass = Exclude<IceClass, "ID">;
export type PropellerCount = 1 | 2 | 3;
export type PropellerType = "CPP" | "FPP";
export type Draught = "uiwl" | "liwl";

export const SYMBOLS = {
  L: ["L"],
  B: ["B"],
  Dp: ["D", "P"],
  HM: ["H", "M"],
  T: ["T"],
  LBow: ["L", "BOW"],
  LPar: ["L", "PAR"],
  Awf: ["A", "wf"],
  alpha: ["α"],
  phi1: ["φ", "1"],
  phi2: ["φ", "2"],
} as const satisfies Record<string, readonly string[]>;

export type FieldKey = keyof typeof SYMBOLS;
export type DraughtField = "T" | "LBow" | "LPar" | "Awf" | "alpha" | "phi1" | "phi2";

export const ICE_CLASSES: { value: IceClass; label: string }[] = [
  { value: "IA_SUPER", label: "ICE CLASS IA SUPER" },
  { value: "IA", label: "ICE CLASS IA" },
  { value: "IB", label: "ICE CLASS IB" },
  { value: "IC", label: "ICE CLASS IC" },
  { value: "ID", label: "ICE CLASS ID" },
];

export const DEFAULT_ICE_THICKNESS: Record<CalculatedIceClass, number> = {
  IA_SUPER: 1,
  IA: 1,
  IB: 0.8,
  IC: 0.6,
};

export const MINIMUM_POWER: Record<CalculatedIceClass, number> = {
  IA_SUPER: 2800,
  IA: 1000,
  IB: 1000,
  IC: 1000,
};

export const PROPELLER_COEFFICIENTS: Record<PropellerCount, Record<PropellerType, number>> = {
  1: { CPP: 2.03, FPP: 2.26 },
  2: { CPP: 1.44, FPP: 1.6 },
  3: { CPP: 1.18, FPP: 1.31 },
};

export const CONSTANTS = {
  C3: 845,
  C4: 42,
  C5: 825,
  f1: 23,
  f2: 45.8,
  f3: 14.7,
  f4: 29,
  g1: 1530,
  g2: 170,
  g3: 400,
};

export const FIELDS: Record<FieldKey, { unit: string; description: string }> = {
  L: { unit: "m", description: "Length between perpendiculars at UIWL" },
  B: { unit: "m", description: "Maximum breadth at UIWL" },
  Dp: { unit: "m", description: "Propeller diameter" },
  HM: { unit: "m", description: "Brash ice thickness in the channel" },
  T: { unit: "m", description: "Draft" },
  LBow: { unit: "m", description: "Length of the bow" },
  LPar: { unit: "m", description: "Length of the parallel midbody" },
  Awf: { unit: "m²", description: "Waterline area of the bow" },
  alpha: { unit: "°", description: "Waterline angle at B/4" },
  phi1: { unit: "°", description: "Stem angle at the centreline" },
  phi2: { unit: "°", description: "Bow angle at B/4" },
};

export const SHIP_FIELDS: ("L" | "B" | "Dp")[] = ["L", "B", "Dp"];
export const DRAUGHT_FIELDS: DraughtField[] = ["T", "LBow", "LPar", "Awf", "alpha", "phi1", "phi2"];
export const DRAUGHTS: Draught[] = ["uiwl", "liwl"];
export const DRAUGHT_LABELS: Record<Draught, string> = { uiwl: "UIWL", liwl: "LIWL" };

export type IcePowerForm = {
  iceClass: IceClass;
  propellerCount: PropellerCount;
  propellerType: PropellerType;
  bulbousBow: boolean;
  fields: Record<string, string>;
};

export type Ship = {
  L: number;
  B: number;
  Dp: number;
  propellerCount: PropellerCount;
  propellerType: PropellerType;
  bulbousBow: boolean;
};

export type Waterline = Record<DraughtField, number>;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degrees = (radians: number) => (radians * 180) / Math.PI;

export function calculateWaterline(
  iceClass: CalculatedIceClass,
  ship: Ship,
  waterline: Waterline,
  HM: number,
) {
  const { L, B, Dp } = ship;
  const { T, LBow, LPar, Awf, alpha, phi2 } = waterline;
  const phi1 = ship.bulbousBow ? 90 : waterline.phi1;
  const c = CONSTANTS;
  const psi = degrees(Math.atan(Math.tan(radians(phi2)) / Math.sin(radians(alpha))));
  const CPsi = psi <= 45 ? 0 : 0.047 * psi - 2.115;
  const CMuRaw = 0.15 * Math.cos(radians(phi2)) + Math.sin(radians(psi)) * Math.sin(radians(alpha));
  const CMu = Math.max(CMuRaw, 0.45);
  const HF = 0.26 + Math.sqrt(HM * B);
  const ltb3Raw = ((L * T) / (B * B)) ** 3;
  const ltb3 = Math.min(20, Math.max(5, ltb3Raw));
  let C1 = 0;
  let C2 = 0;
  if (iceClass === "IA_SUPER") {
    C1 =
      (c.f1 * B * LPar) / ((2 * T) / B + 1) + (1 + 0.021 * phi1) * (c.f2 * B + c.f3 * LBow + c.f4 * B * LBow);
    C2 = (1 + 0.063 * phi1) * (c.g1 + c.g2 * B) + c.g3 * (1 + (1.2 * T) / B) * ((B * B) / Math.sqrt(L));
  }
  const terms = {
    C1,
    C2,
    brash: c.C3 * (HF + HM) ** 2 * (B + CPsi * HF) * CMu,
    parallel: c.C4 * LPar * HF ** 2,
    bow: c.C5 * ltb3 * (Awf / L),
  };
  const RCH = terms.C1 + terms.C2 + terms.brash + terms.parallel + terms.bow;
  const Kc = PROPELLER_COEFFICIENTS[ship.propellerCount][ship.propellerType];
  const P = (Kc * (RCH / 1000) ** 1.5) / Dp;
  return { phi1, psi, CPsi, CMuRaw, CMu, HM, HF, ltb3Raw, ltb3, C1, C2, terms, RCH, Kc, P };
}

export type WaterlineResult = ReturnType<typeof calculateWaterline>;

export function calculateIcePower(
  iceClass: CalculatedIceClass,
  ship: Ship,
  upper: Waterline,
  lower: Waterline,
  HM: number = DEFAULT_ICE_THICKNESS[iceClass],
) {
  const uiwl = calculateWaterline(iceClass, ship, upper, HM);
  const liwl = calculateWaterline(iceClass, ship, lower, HM);
  const calculated = Math.max(uiwl.P, liwl.P);
  const minimum = MINIMUM_POWER[iceClass];
  const required = Math.max(calculated, minimum);
  const governing: "MINIMUM" | "UIWL" | "LIWL" =
    calculated < minimum ? "MINIMUM" : uiwl.P >= liwl.P ? "UIWL" : "LIWL";
  return { uiwl, liwl, calculated, minimum, required, governing };
}

export type IcePowerResult = ReturnType<typeof calculateIcePower>;

export function formatNumber(value: number, digits = 0) {
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatInput(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 10 });
}

export function defaultIceThickness(iceClass: CalculatedIceClass) {
  return formatNumber(DEFAULT_ICE_THICKNESS[iceClass], 1);
}

export function parseNumber(value: string): number | null {
  const text = value.trim();
  return /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(text) ? Number(text.replace(",", ".")) : null;
}

export function decimalHint(value: string): string | null {
  if (!/^[1-9]\d{0,2},\d{3}$/.test(value.trim())) return null;
  const parsed = parseNumber(value);
  return parsed === null ? null : `Interpreted as ${formatInput(parsed)}. Do not use thousands separators.`;
}

export function validateField(key: FieldKey, value: string): string | null {
  if (value.trim() === "") return "Enter a value.";
  const parsed = parseNumber(value);
  if (parsed === null) return "Enter a valid number (for example: 12.5).";
  if (key === "alpha") {
    return parsed > 0 && parsed < 90 ? null : "Must be between 0° and 90° (exclusive).";
  }
  if (key === "phi1" || key === "phi2") {
    return parsed > 0 && parsed <= 90 ? null : "Must be greater than 0° and no more than 90°.";
  }
  if (parsed <= 0) return "Must be greater than zero.";
  if (parsed > 1_000_000) return "Value is too large; check the unit.";
  return null;
}

export type ValidationError = {
  id: string;
  key: FieldKey;
  draught?: Draught;
  message: string;
};

export type Evaluation =
  | { status: "exempt" }
  | { status: "invalid"; errors: ValidationError[] }
  | { status: "ok"; result: IcePowerResult };

export function evaluateIcePower(form: IcePowerForm): Evaluation {
  if (form.iceClass === "ID") return { status: "exempt" };
  const errors: ValidationError[] = [];
  const check = (id: string, key: FieldKey, draught?: Draught) => {
    const message = validateField(key, form.fields[id]);
    if (message) errors.push({ id, key, draught, message });
  };
  check("HM", "HM");
  SHIP_FIELDS.forEach((key) => check(key, key));
  for (const key of DRAUGHT_FIELDS) {
    if (key === "phi1" && form.bulbousBow) continue;
    DRAUGHTS.forEach((draught) => check(`${draught}.${key}`, key, draught));
  }
  if (errors.length > 0) return { status: "invalid", errors };

  const read = (id: string) => parseNumber(form.fields[id]) ?? NaN;
  const waterline = (draught: Draught): Waterline => ({
    T: read(`${draught}.T`),
    LBow: read(`${draught}.LBow`),
    LPar: read(`${draught}.LPar`),
    Awf: read(`${draught}.Awf`),
    alpha: read(`${draught}.alpha`),
    phi1: form.bulbousBow ? 90 : read(`${draught}.phi1`),
    phi2: read(`${draught}.phi2`),
  });
  const result = calculateIcePower(
    form.iceClass,
    {
      L: read("L"),
      B: read("B"),
      Dp: read("Dp"),
      propellerCount: form.propellerCount,
      propellerType: form.propellerType,
      bulbousBow: form.bulbousBow,
    },
    waterline("uiwl"),
    waterline("liwl"),
    read("HM"),
  );
  if (!Number.isFinite(result.uiwl.P) || !Number.isFinite(result.liwl.P)) {
    return {
      status: "invalid",
      errors: [{ id: "L", key: "L", message: "A result cannot be calculated with these dimensions; check the values." }],
    };
  }
  return { status: "ok", result };
}

export const EXAMPLE_FORM: IcePowerForm = {
  iceClass: "IA_SUPER",
  propellerCount: 1,
  propellerType: "CPP",
  bulbousBow: true,
  fields: {
    L: "150",
    B: "25",
    Dp: "5",
    HM: defaultIceThickness("IA_SUPER"),
    "uiwl.T": "9",
    "uiwl.LBow": "45",
    "uiwl.LPar": "70",
    "uiwl.Awf": "500",
    "uiwl.alpha": "24",
    "uiwl.phi1": "90",
    "uiwl.phi2": "30",
    "liwl.T": "9",
    "liwl.LBow": "45",
    "liwl.LPar": "70",
    "liwl.Awf": "500",
    "liwl.alpha": "24",
    "liwl.phi1": "90",
    "liwl.phi2": "30",
  },
};
