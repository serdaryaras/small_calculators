import {
  FUELS,
  ICE_CAPACITY_FACTORS,
  ICE_POWER_FACTORS,
  REDUCTION_RANGES,
  formatNumber,
  type EediInput,
  type FuelSpec,
  calculateEedi,
} from "./phase3";

export type EediResult = ReturnType<typeof calculateEedi>;

export type ExplainedRow = {
  id: string;
  label: string;
  formula: string;
  substitution: string[];
  value: string;
  unit?: string;
  explanation: string;
  strong?: boolean;
};

const n = (value: number, digits = 2) => formatNumber(value, digits, 0);
const fixed = (value: number, digits = 4) => formatNumber(value, digits, 0);

export function fuelEmissionText(spec: FuelSpec): string {
  if (!spec.dualFuel) {
    return `${n(spec.sfc, 3)} × ${n(FUELS[spec.fuel].cf, 3)}`;
  }
  const gas = `(${n(spec.pilotSfc, 3)} × ${n(FUELS[spec.pilotFuel].cf, 3)} + ${n(spec.gasSfc, 3)} × ${n(FUELS[spec.gasFuel].cf, 3)})`;
  if (spec.fdfGas >= 0.5) return gas;
  return `${n(spec.fdfGas, 3)} × ${gas} + (1 − ${n(spec.fdfGas, 3)}) × ${n(spec.liquidSfc, 3)} × ${n(FUELS[spec.liquidFuel].cf, 3)}`;
}

export function explainedCalculation(input: EediInput, result: EediResult) {
  const d = result.details;
  const type = input.shipType;
  const dieselElectric = type === "lng" && input.lngPropulsion === "dieselElectric";
  const steam = type === "lng" && input.lngPropulsion === "steam";
  const load = steam ? 0.83 : 0.75;

  const steps: ExplainedRow[] = result.steps.map((step) => {
    let explanation = "";
    let substitution: string[] = [];
    let formula = step.formula;

    switch (step.id) {
      case "capacity":
        if (type === "container") {
          substitution = [`0.70 × ${n(input.dwt)}`];
          explanation =
            "Container ships use 70% of DWT as their transport capacity. The IMO uses this ratio to account for the fact that these ships do not always carry a full load.";
        } else if (type === "cruise") {
          substitution = [`GT = ${n(input.gt)}`];
          explanation =
            "Gross tonnage (GT) is used instead of DWT for cruise passenger ships because their transport capacity is not measured by cargo weight.";
        } else {
          substitution = [`DWT = ${n(input.dwt)} t`];
          explanation =
            "This determines the amount of cargo the ship can carry. The EEDI divides emissions by the cargo carried and the distance travelled, making ships of different sizes comparable.";
        }
        break;

      case "pme":
        if (type === "cruise") {
          substitution = ["0 kW"];
          explanation =
            "Cruise passenger ships are propelled by electric motors. This power is calculated in the shaft motor step below; main engine power is set to zero to avoid counting it twice.";
        } else if (dieselElectric) {
          substitution = [`0.83 × ${n(input.lngMotorOutputKw)} / ${n(input.lngElectricEfficiency, 4)}`];
          explanation =
            "For diesel-electric LNG carriers, the propulsion motor power at 83% is divided by the electrical efficiency. This gives the power that the generator engines must produce.";
        } else {
          if (input.limitedPowerKw > 0) {
            formula = `${n(load)} × min(ΣMCR, limited power)`;
            substitution = [
              `${n(load)} × min(${n(d.totalMcr)}, ${n(input.limitedPowerKw)}) = ${n(result.pmeKw, 1)} kW`,
            ];
          } else if (input.ptoRatedKw > 0) {
            const base = load * d.totalMcr;
            formula = `${n(load)} × ΣMCR − PTO deduction`;
            substitution = [
              `${n(load)} × ${n(d.totalMcr)} − ${n(Math.max(0, base - result.pmeKw), 1)} = ${n(result.pmeKw, 1)} kW`,
            ];
          } else {
            formula = `${n(load)} × ΣMCR`;
            substitution = [`${n(load)} × ${n(d.totalMcr)}`];
          }
          if (d.engines.length > 1) {
            d.engines.forEach((engine, i) => {
              substitution.push(`Main engine ${i + 1}: ${n(engine.power, 1)} kW`);
            });
          }
          explanation = steam
            ? "For LNG carriers with steam turbines, the power at the reference speed is taken as 83% of the installed power."
            : "The propulsion power used at the reference speed is taken as 75% of the installed main engine power, since engines do not continuously operate at full power.";
          if (input.limitedPowerKw > 0) {
            explanation +=
              " The verified power limitation entered is applied, and no separate shaft generator deduction is made.";
          } else if (input.ptoRatedKw > 0) {
            explanation +=
              " The power used by the shaft generator to produce electricity is deducted from the propulsion power. This deduction cannot exceed the auxiliary power PAE.";
          }
        }
        break;

      case "pae":
        if (input.paeMode === "manual") {
          substitution = [`${n(input.paeManualKw, 1)} kW`];
          explanation =
            "Auxiliary engine power is taken from the electrical power table entered. This table shows the ship's actual electrical demand in more detail than the standard formula.";
        } else {
          const base = d.auxiliaryBase;
          const baseValue = base >= 10000 ? 0.025 * base + 250 : 0.05 * base;
          substitution = [
            `Base power = ${n(dieselElectric ? input.lngMotorOutputKw : d.totalMcr)} + ${n(result.ppTiKw, 1)} / 0.75 = ${n(base, 1)} kW`,
            base >= 10000
              ? `0.025 × ${n(base, 1)} + 250 = ${n(baseValue, 1)} kW`
              : `0.05 × ${n(base, 1)} = ${n(baseValue, 1)} kW`,
          ];
          if (type === "lng" && input.lngBog !== "none") {
            substitution.push(`Additional BOG system power = ${n(result.paeKw - baseValue, 1)} kW`);
          }
          explanation =
            base >= 10000
              ? "This calculates the electrical demand of pumps, ventilation and other auxiliary systems. Since the base power is 10,000 kW or more, the formula 2.5% + 250 kW is used."
              : "This calculates the electrical demand of pumps, ventilation and other auxiliary systems. Since the base power is below 10,000 kW, 5% of this power is used.";
          if (type === "lng" && input.lngBog !== "none") {
            explanation += " The power consumed by the system that handles LNG boil-off gas is also added.";
          }
        }
        break;

      case "pti":
        substitution = [`0.75 × ${n(input.ptiRatedKw)} / ${n(input.generatorEfficiency, 4)}`];
        explanation =
          "This calculates the power consumed by the electric motor that contributes to propulsion. The power is divided by the generator efficiency to account for generator losses.";
        break;

      case "mainCo2":
        substitution = d.engines.map(
          (engine, i) =>
            `Main engine ${i + 1}: ${n(engine.power, 1)} kW × (${fuelEmissionText(engine.spec)}) = ${n(engine.power * engine.emission, 0)} g/h`,
        );
        substitution.push(
          `${fixed(d.fj)} × ${n(
            d.engines.reduce((sum, e) => sum + e.power * e.emission, 0),
            0,
          )} = ${n(result.emissions.mainEngine, 0)} g/h`,
        );
        if (d.engines.length === 0) substitution = ["0 g/h"];
        explanation =
          "The power of each main engine is multiplied by its specific fuel consumption (SFC) and the fuel's carbon conversion factor (CF). fj applies power corrections specific to the ship type.";
        if (d.engines.some((e) => e.spec.dualFuel) || input.aux.dualFuel) {
          explanation +=
            " For dual fuel, gas and pilot fuel are used when fDFgas is 0.5 or above; below 0.5, a weighted average with liquid fuel is used.";
        }
        break;

      case "auxCo2":
        substitution = [
          `${n(result.paeKw, 1)} kW × (${fuelEmissionText(input.aux)}) = ${n(result.emissions.auxiliary, 0)} g/h`,
        ];
        explanation =
          "The hourly CO₂ emissions of the auxiliary engines are calculated using the SFC and CF values of their fuel. This includes the ship's electrical demand as well as propulsion in the result.";
        break;

      case "ptiCo2":
        substitution = [`${fixed(d.fj)} × ${n(result.ppTiKw, 1)} × (${fuelEmissionText(input.aux)})`];
        explanation =
          "Emissions from the engines that supply electricity to the shaft motor are added. This electricity is assumed to be generated using the auxiliary fuel.";
        break;

      case "innovative":
        substitution = [
          `Auxiliary system savings: ${n(input.feff, 3)} × ${n(input.paeEffKw)} × ${n(d.auxEmission, 2)} = ${n(result.emissions.innovativeAux, 0)} g/h`,
          `Propulsion savings: ${n(input.feff, 3)} × ${n(input.peffKw)} × ${n(result.ppTiKw > 0 ? (d.mainSpecific + d.auxEmission) / 2 : d.mainSpecific, 2)} = ${n(result.emissions.innovativeMain, 0)} g/h`,
        ];
        explanation =
          "This calculates the emissions avoided through wind assistance, waste heat recovery or solar energy. The availability factor feff indicates how often the technology is in operation.";
        break;

      case "numerator": {
        const additions = [
          result.emissions.mainEngine,
          result.emissions.auxiliary,
          ...(result.emissions.shaftMotor > 0 ? [result.emissions.shaftMotor] : []),
        ];
        const deductions = result.emissions.innovativeAux + result.emissions.innovativeMain;
        formula = "Main engine + auxiliary engine + shaft motor − savings";
        substitution = [
          `${additions.map((v) => n(v, 0)).join(" + ")}${deductions > 0 ? ` − ${n(deductions, 0)}` : ""} = ${n(result.numerator, 0)} g/h`,
        ];
        explanation =
          "The hourly emissions of all engines are added together, and the savings from innovative technologies are subtracted. The resulting value is the numerator of the EEDI fraction.";
        break;
      }

      case "denominator":
        substitution = [
          `${fixed(d.fi)} × ${fixed(d.fc)} × ${fixed(d.fl)} × ${n(result.capacity)} × ${n(input.vref)} × ${fixed(d.fm)}`,
        ];
        explanation =
          "Capacity is multiplied by the reference speed to find the transport work in one hour. fi, fc, fl and fm correct for specific ship characteristics; the weather factor fw is taken as 1 according to the guidelines.";
        break;
    }

    return {
      id: step.id,
      label: step.label,
      formula,
      substitution,
      value: formatNumber(step.value, step.unit === "kW" ? 1 : 0),
      unit: step.unit,
      explanation,
    };
  });

  if (result.attained !== null) {
    steps.push({
      id: "attained",
      label: "Attained EEDI",
      formula: "Numerator / Denominator",
      substitution: [`${n(result.numerator, 0)} / ${n(result.denominator, 0)}`],
      value: formatNumber(result.attained, 3),
      unit: result.unit,
      explanation:
        "Total emissions are divided by transport work. A lower EEDI means that the same transport work is done with less CO₂.",
      strong: true,
    });
  }

  const limits: ExplainedRow[] = [];
  const req = result.required;
  if (req) {
    const r = req.reference;
    const size = type === "cruise" ? input.gt : input.dwt;
    const band = REDUCTION_RANGES[type].find((b) => size >= b.min && size < b.max);
    let coefficientNote =
      "a and c are the reference line coefficients given for each ship type in MARPOL Annex VI. b is the ship size used in the formula.";
    if (r.b !== size) {
      coefficientNote += ` For this ship type, the size used in the reference calculation is limited to ${n(r.b)} ${r.bLabel}; therefore, b is smaller than the entered value of ${n(size)} ${r.bLabel}.`;
    }
    if (type === "roroVehicle") {
      coefficientNote +=
        " For vehicle carriers, if the DWT/GT ratio is below 0.30, coefficient a is adjusted according to this ratio.";
    }
    limits.push({
      id: "coefficients",
      label: "Reference line coefficients",
      formula: `a = ${n(r.a, 2)};  b (${r.bLabel}) = ${n(r.b, 2)};  c = ${n(r.c, 3)}`,
      substitution: [],
      value: "",
      explanation: coefficientNote,
    });
    limits.push({
      id: "reference",
      label: "Reference value",
      formula: "a × b^(−c)",
      substitution: [`${n(r.a, 2)} × ${n(r.b, 2)}^(−${n(r.c, 3)})`],
      value: formatNumber(r.value, 3),
      unit: result.unit,
      explanation:
        "This gives the average baseline EEDI for ships of the same type and size. The exponential expression reflects the fact that larger ships generally produce fewer emissions per unit of transport.",
    });

    let reductionFormula = "Phase 3 rate based on ship type and size";
    const reductionSub: string[] = [];
    if (band && Array.isArray(band.x)) {
      reductionFormula = "X = X₁ + (X₂ − X₁) × (size − lower limit) / (upper limit − lower limit)";
      reductionSub.push(
        `${n(band.x[0])} + (${n(band.x[1])} − ${n(band.x[0])}) × (${n(size)} − ${n(band.min)}) / (${n(band.max)} − ${n(band.min)})`,
      );
    }
    limits.push({
      id: "reduction",
      label: "Reduction factor X, Phase 3",
      formula: reductionFormula,
      substitution: reductionSub,
      value: req.reductionPct === null ? "Not applicable" : `${n(req.reductionPct, 2)}%`,
      explanation:
        req.reductionPct === null
          ? "The ship is below the size at which the Phase 3 limit begins for this type. Therefore, only the attained EEDI is shown."
          : band && Array.isArray(band.x)
            ? "Since the ship is in the transition range, the reduction factor is calculated linearly between the lower and upper limits of the range."
            : "This selects the reduction required in Phase 3 relative to the reference value. The rate depends on the ship type and size range.",
    });
    limits.push({
      id: "required",
      label: "Required EEDI",
      formula: "(1 − X / 100) × reference value",
      substitution:
        req.reductionPct === null ? [] : [`(1 − ${n(req.reductionPct, 2)} / 100) × ${n(r.value, 3)}`],
      value: req.value === null ? "No limit" : formatNumber(req.value, 3),
      unit: req.value === null ? undefined : result.unit,
      explanation: "The Phase 3 reduction is applied to the reference value to find the maximum permitted EEDI.",
      strong: true,
    });
    if (result.marginPct !== null && result.attained !== null && req.value !== null) {
      limits.push({
        id: "compliance",
        label: "Compliance check",
        formula: "(Required EEDI − Attained EEDI) / Required EEDI × 100",
        substitution: [
          `(${n(req.value, 3)} − ${n(result.attained, 3)}) / ${n(req.value, 3)} × 100`,
          `Rounded comparison: ${formatNumber(result.attained, 2)} ${result.compliant ? "≤" : ">"} ${formatNumber(req.value, 2)}`,
        ],
        value: result.compliant ? "Compliant" : "Non-compliant",
        explanation:
          "The attained and required EEDI are rounded to two decimal places and compared. The ship is compliant if the attained value is equal to or below the limit. A positive margin is the amount by which the attained value is below the limit.",
      });
    }
  }

  const factors: ExplainedRow[] = result.factors.map((f) => {
    let formula = "";
    let substitution: string[] = [];
    let explanation = "";
    switch (f.key) {
      case "fj-ice": {
        const table = (ICE_POWER_FACTORS as Partial<Record<typeof type, (typeof ICE_POWER_FACTORS)["bulk"]>>)[
          type
        ];
        formula = "min(1, max(f0 × DWT^e / ΣMCR, lower limit))";
        if (table && input.iceClass !== "none") {
          const [k, e] = table.min[input.iceClass];
          substitution = [
            `f0 = ${n(table.f0[0], 3)} × ${n(input.dwt)}^${n(table.f0[1], 4)} / ${n(d.totalMcr)} = ${fixed((table.f0[0] * input.dwt ** table.f0[1]) / d.totalMcr)}`,
            `Lower limit = ${n(k, 4)} × ${n(input.dwt)}^${n(e, 4)} = ${fixed(k * input.dwt ** e)}`,
          ];
        }
        explanation =
          "This reduces the effect of the additional main engine power that ice-class ships carry to navigate in ice. The result cannot exceed 1. (MEPC.364(79) Table 1)";
        break;
      }
      case "fj-shuttle":
        formula = "fj = 0.77";
        explanation =
          "For shuttle tankers of 80,000–160,000 DWT with redundant propulsion, a fixed coefficient corrects for the power effect of this additional system.";
        break;
      case "fj-gc":
        formula = "min(1, 0.174 / (Fn∇^2.3 × Cb^0.3))";
        substitution = [f.note];
        explanation =
          "This corrects for the effect of speed and hull form on the power demand of general cargo ships. The Froude number is limited to 0.6, and the result is limited to 1.";
        break;
      case "fj-roro":
        formula =
          type === "roroCargo"
            ? "min(1, 1 / (FnL² × (Lpp/Bs)^0.5 × (Bs/ds)^0.75 × Lpp/∇^(1/3)))"
            : "min(1, 1 / (FnL^2.5 × (Lpp/Bs)^0.75 × (Bs/ds)^0.75 × Lpp/∇^(1/3)))";
        substitution = [f.note];
        explanation =
          "This corrects for the effect of speed and main dimensions on the propulsion power of ro-ro ships. The exponents vary by ship type; the result cannot exceed 1.";
        break;
      case "fi-ice":
        formula = "a + b / DWT";
        if (input.iceClass !== "none") {
          const [a, b] = ICE_CAPACITY_FACTORS[input.iceClass];
          substitution = [`${n(a, 4)} + ${n(b, 2)} / ${n(input.dwt)}`];
        }
        explanation =
          "This corrects for the transport capacity lost due to the weight of ice strengthening. The coefficients are selected according to the ice class. (MEPC.364(79) Table 2)";
        break;
      case "fi-cb":
        formula = "max(1, reference Cb / Cb)";
        substitution = [`${f.note}; Cb = ${n(input.cb, 4)}`];
        explanation =
          "This corrects for the reduced capacity of ice-class ships due to their finer hull form. If the ship's block coefficient is greater than the reference value, the factor remains 1.";
        break;
      case "fi-csr":
        formula = "1 + 0.08 × LWT / DWT";
        substitution = [`1 + 0.08 × ${n(input.lightweight)} / ${n(input.dwt)}`];
        explanation =
          "This corrects for the effect of increased structural weight on the transport capacity of ships built to the Common Structural Rules (CSR).";
        break;
      case "fi-vse":
        formula = "Reference DWT / enhanced DWT";
        substitution = [`${n(input.dwtReferenceDesign)} / ${n(input.dwt)}`];
        explanation =
          "The transport capacity lost due to voluntary structural enhancement is corrected by comparing with the DWT of the design without enhancement.";
        break;
      case "fc":
        if (type === "tanker") formula = "R^(−0.7) − 0.014;  R = DWT / cargo volume";
        else if (type === "gas") formula = "R^(−0.56);  R = DWT / cargo volume";
        else if (type === "bulk") formula = "R^(−0.15);  R = DWT / cargo volume";
        else formula = "((DWT / GT) / 0.25)^(−0.8)";
        substitution = [f.note];
        explanation =
          type === "ropax"
            ? "For ro-ro passenger ships, if the DWT/GT ratio is below 0.25, a correction accounts for the volume occupied by passenger and vehicle spaces."
            : "This corrects for ships carrying low-density cargo, where volume is the limiting factor rather than weight. As a result, these ships are not disadvantaged by an assessment based solely on weight.";
        break;
      case "fl-crane":
        formula = "1 + Σ(0.0519 × SWL × reach + 32.11) / DWT";
        substitution = [
          `1 + (${input.cranes.map((c) => `0.0519 × ${n(c.swl)} × ${n(c.reach)} + 32.11`).join(" + ")}) / ${n(input.dwt)}`,
        ];
        explanation =
          "The weight of cranes on a general cargo ship reduces its transport capacity. The lifting capacity and reach of each crane are included in this correction.";
        break;
      case "fl-side":
      case "fl-roro":
        formula = "Entered correction factor";
        substitution = [fixed(f.value)];
        explanation =
          f.key === "fl-side"
            ? "The effect of side loading equipment on transport capacity is corrected using the entered factor."
            : "The effect of the ro-ro ramp on transport capacity is corrected using the entered factor.";
        break;
      case "fm":
        formula = "fm = 1.05";
        explanation =
          "For ships of ice class IA and IA Super, the denominator is increased by 5%. This accounts for the additional design requirements of a higher ice class. (MEPC.364(79) 2.2.19)";
        break;
    }
    return {
      id: `factor-${f.key}`,
      label: f.label,
      formula,
      substitution,
      value: formatNumber(f.value, 4),
      explanation,
    };
  });

  return { steps, limits, factors };
}
