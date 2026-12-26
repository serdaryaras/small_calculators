// EEDI Phase 3 — MEPC.364(79), MEPC.410(84), MARPOL Annex VI Regulations 22 and 24.

export type ShipType =
  | "bulk"
  | "tanker"
  | "container"
  | "gas"
  | "lng"
  | "generalCargo"
  | "reefer"
  | "combination"
  | "roroVehicle"
  | "roroCargo"
  | "ropax"
  | "cruise";
export type FuelType =
  "mdo" | "lfo" | "hfo" | "propane" | "butane" | "ethane" | "lng" | "methanol" | "ethanol";
export type IceClass = "none" | "IC" | "IB" | "IA" | "IAS";

export type FuelSpec = {
  dualFuel: boolean;
  fuel: FuelType;
  sfc: number;
  gasFuel: FuelType;
  gasSfc: number;
  pilotFuel: FuelType;
  pilotSfc: number;
  liquidFuel: FuelType;
  liquidSfc: number;
  fdfGas: number;
};
export type MainEngine = FuelSpec & { mcrKw: number };
export type Crane = { swl: number; reach: number };

export type EediInput = {
  shipName: string;
  shipType: ShipType;
  dwt: number;
  gt: number;
  vref: number;
  mainEngines: MainEngine[];
  aux: FuelSpec;
  paeMode: "formula" | "manual";
  paeManualKw: number;
  ptoRatedKw: number;
  ptiRatedKw: number;
  generatorEfficiency: number;
  limitedPowerKw: number;
  peffKw: number;
  paeEffKw: number;
  feff: number;
  lngPropulsion: "dieselDirect" | "dieselElectric" | "steam";
  lngMotorOutputKw: number;
  lngElectricEfficiency: number;
  lngBog: "none" | "reliquefaction" | "compressorHigh" | "compressorLow";
  lngTankM3: number;
  lngBorPctDay: number;
  lngRreliq: number;
  iceClass: IceClass;
  cb: number;
  shuttleTanker: boolean;
  lpp: number;
  bs: number;
  ds: number;
  displacementM3: number;
  applyFjGeneralCargo: boolean;
  applyFjRoro: boolean;
  chemicalTanker: boolean;
  gasCarrierLng: boolean;
  cargoCubicM3: number;
  csr: boolean;
  lightweight: number;
  dwtReferenceDesign: number;
  cranes: Crane[];
  fSideloader: number;
  fRoroRamp: number;
};

export type CorrectionFactor = { key: string; label: string; value: number; note: string };
export type CalculationStep = { id: string; label: string; formula: string; value: number; unit: string };

export function formatNumber(
  value: number | null | undefined,
  maximumFractionDigits = 2,
  minimumFractionDigits = maximumFractionDigits,
  useGrouping = true,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const text = new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits,
    minimumFractionDigits,
    useGrouping,
  }).format(value);
  return /^-[\d.,]*$/.test(text) && Number(text.replace(/\./g, "").replace(",", ".")) === 0
    ? text.slice(1)
    : text;
}

/** Accepts Turkish decimal commas and decimal points. */
export function parseNumber(value: string, large = false): number {
  const text = value.trim();
  if (text === "") return NaN;
  const comma = text.lastIndexOf(",");
  const dot = text.lastIndexOf(".");
  let normalized: string;
  if (comma >= 0 && dot >= 0) {
    normalized = comma > dot ? text.replace(/\./g, "").replace(",", ".") : text.replace(/,/g, "");
  } else if (comma >= 0) {
    normalized =
      large && /^[1-9]\d{0,2}(,\d{3})+$/.test(text) && text.split(",").length > 2
        ? text.replace(/,/g, "")
        : text.replace(",", ".");
  } else if (dot >= 0) {
    normalized = large && /^[1-9]\d{0,2}(\.\d{3})+$/.test(text) ? text.replace(/\./g, "") : text;
  } else {
    normalized = text;
  }
  return /^(\d+\.?\d*|\.\d+)$/.test(normalized) ? Number(normalized) : NaN;
}

const SHIP_TYPES = {
    bulk: "Dökme yük gemisi",
    tanker: "Tanker",
    container: "Konteyner gemisi",
    gas: "Gaz taşıyıcı",
    lng: "LNG taşıyıcı",
    generalCargo: "Genel kargo gemisi",
    reefer: "Soğutmalı yük gemisi",
    combination: "Kombine taşıyıcı",
    roroVehicle: "Ro-ro yük gemisi (araç taşıyıcı)",
    roroCargo: "Ro-ro yük gemisi",
    ropax: "Ro-ro yolcu gemisi",
    cruise: "Kruvaziyer gemi (konvansiyonel olmayan sevk)",
  },
  FUELS = {
    mdo: { label: "Dizel / Gaz yağı (MDO/MGO)", cf: 3.206 },
    lfo: { label: "Hafif fuel oil (LFO)", cf: 3.151 },
    hfo: { label: "Ağır fuel oil (HFO)", cf: 3.114 },
    propane: { label: "LPG (Propan)", cf: 3 },
    butane: { label: "LPG (Bütan)", cf: 3.03 },
    ethane: { label: "Etan", cf: 2.927 },
    lng: { label: "LNG", cf: 2.75 },
    methanol: { label: "Metanol", cf: 1.375 },
    ethanol: { label: "Etanol", cf: 1.913 },
  },
  ICE_CLASSES = { none: "Buz sınıfı yok", IC: "IC", IB: "IB", IA: "IA", IAS: "IA Super" },
  fuelSpec = (sfc: number, fuel: FuelType = "mdo"): FuelSpec => ({
    dualFuel: false,
    fuel: fuel,
    sfc: sfc,
    gasFuel: "lng",
    gasSfc: 135,
    pilotFuel: "mdo",
    pilotSfc: 6,
    liquidFuel: "mdo",
    liquidSfc: sfc,
    fdfGas: 1,
  }),
  EXAMPLE_INPUT: EediInput = {
    shipName: "Örnek Kamsarmax",
    shipType: "bulk",
    dwt: 82e3,
    gt: 44e3,
    vref: 14,
    mainEngines: [{ ...fuelSpec(165), mcrKw: 8e3 }],
    aux: fuelSpec(200),
    paeMode: "formula",
    paeManualKw: 0,
    ptoRatedKw: 0,
    ptiRatedKw: 0,
    generatorEfficiency: 0.93,
    limitedPowerKw: 0,
    peffKw: 0,
    paeEffKw: 0,
    feff: 1,
    lngPropulsion: "dieselDirect",
    lngMotorOutputKw: 0,
    lngElectricEfficiency: 0.913,
    lngBog: "none",
    lngTankM3: 0,
    lngBorPctDay: 0.15,
    lngRreliq: 1,
    iceClass: "none",
    cb: 0.85,
    shuttleTanker: false,
    lpp: 225,
    bs: 32.26,
    ds: 14.4,
    displacementM3: 95e3,
    applyFjGeneralCargo: true,
    applyFjRoro: true,
    chemicalTanker: false,
    gasCarrierLng: false,
    cargoCubicM3: 0,
    csr: false,
    lightweight: 0,
    dwtReferenceDesign: 0,
    cranes: [],
    fSideloader: 1,
    fRoroRamp: 1,
  },
  range = (min: number, max: number, reduction: number | [number, number]) => ({
    min: min,
    max: max,
    x: reduction,
  }),
  INF = 1 / 0,
  linearRanges = (lower: number, upper: number) => [range(upper, INF, 30), range(lower, upper, [0, 30])],
  REDUCTION_RANGES = {
    bulk: linearRanges(1e4, 2e4),
    tanker: linearRanges(4e3, 2e4),
    combination: linearRanges(4e3, 2e4),
    gas: [range(1e4, INF, 30), range(2e3, 1e4, [0, 30])],
    container: [
      range(2e5, INF, 50),
      range(12e4, 2e5, 45),
      range(8e4, 12e4, 40),
      range(4e4, 8e4, 35),
      range(15e3, 4e4, 30),
      range(1e4, 15e3, [15, 30]),
    ],
    generalCargo: [range(15e3, INF, 30), range(3e3, 15e3, [0, 30])],
    reefer: [range(5e3, INF, 30), range(3e3, 5e3, [0, 30])],
    lng: [range(1e4, INF, 30)],
    roroVehicle: [range(1e4, INF, 30)],
    roroCargo: [range(2e3, INF, 30), range(1e3, 2e3, [0, 30])],
    ropax: [range(1e3, INF, 30), range(250, 1e3, [0, 30])],
    cruise: [range(85e3, INF, 30), range(25e3, 85e3, [0, 30])],
  },
  minimumSize = (shipType: ShipType) => Math.min(...REDUCTION_RANGES[shipType].map((value1) => value1.min));

function phaseDescription(shipType: ShipType, dwt: number) {
  return `Faz 3 (${shipType === "container" || shipType === "generalCargo" || shipType === "lng" || shipType === "cruise" || (shipType === "gas" && dwt >= 15e3) ? "1 Nisan 2022" : "1 Ocak 2025"} ve sonrası sözleşmeler)`;
}

function referenceLine(input: EediInput) {
  let a = NaN,
    c = NaN,
    b = input.dwt,
    bLabel = "DWT";
  switch (input.shipType) {
    case "bulk":
      a = 961.79;
      c = 0.477;
      b = Math.min(input.dwt, 279e3);
      break;
    case "combination":
      a = 1219;
      c = 0.488;
      break;
    case "container":
      a = 174.22;
      c = 0.201;
      break;
    case "cruise":
      a = 170.84;
      c = 0.214;
      b = input.gt;
      bLabel = "GT";
      break;
    case "gas":
      a = 1120;
      c = 0.456;
      break;
    case "generalCargo":
      a = 107.48;
      c = 0.216;
      break;
    case "lng":
      a = 2253.7;
      c = 0.474;
      break;
    case "reefer":
      a = 227.01;
      c = 0.244;
      break;
    case "roroCargo":
      a = 1686.17;
      c = 0.498;
      b = Math.min(input.dwt, 17e3);
      break;
    case "roroVehicle": {
      const ratio = input.dwt / input.gt;
      a = ratio < 0.3 ? Math.pow(ratio, -0.7) * 780.36 : 1812.63;
      c = 0.471;
      break;
    }
    case "ropax":
      a = 902.59;
      c = 0.381;
      b = Math.min(input.dwt, 1e4);
      break;
    case "tanker":
      a = 1218.8;
      c = 0.488;
      break;
  }
  return { a: a, b: b, c: c, bLabel: bLabel, value: a * Math.pow(b, -c) };
}

function requiredEedi(input: EediInput) {
  const reference = referenceLine(input),
    size = input.shipType === "cruise" ? input.gt : input.dwt,
    band = REDUCTION_RANGES[input.shipType].find((band2) => size >= band2.min && size < band2.max);
  if (!band) return { applicable: false, reference: reference, reductionPct: null, value: null };
  const reduction = band.x,
    reductionPct = Array.isArray(reduction)
      ? reduction[0] + ((reduction[1] - reduction[0]) * (size - band.min)) / (band.max - band.min)
      : reduction;
  return {
    applicable: true,
    reference: reference,
    reductionPct: reductionPct,
    value: (1 - reductionPct / 100) * reference.value,
  };
}

function fuelEmission(spec: FuelSpec) {
  if (!spec.dualFuel) return FUELS[spec.fuel].cf * spec.sfc;
  const gasEmission = FUELS[spec.pilotFuel].cf * spec.pilotSfc + FUELS[spec.gasFuel].cf * spec.gasSfc;
  return spec.fdfGas >= 0.5
    ? gasEmission
    : spec.fdfGas * gasEmission + (1 - spec.fdfGas) * FUELS[spec.liquidFuel].cf * spec.liquidSfc;
}

const ICE_POWER_FACTORS = {
    tanker: {
      f0: [17.444, 0.5766],
      min: { IAS: [0.2488, 0.0903], IA: [0.4541, 0.0524], IB: [0.7783, 0.0145], IC: [0.8741, 0.0079] },
    },
    bulk: {
      f0: [17.207, 0.5705],
      min: { IAS: [0.2515, 0.0851], IA: [0.3918, 0.0556], IB: [0.8075, 0.0071], IC: [0.8573, 0.0087] },
    },
    generalCargo: {
      f0: [1.974, 0.7987],
      min: { IAS: [0.1381, 0.1435], IA: [0.1574, 0.144], IB: [0.3256, 0.0922], IC: [0.4966, 0.0583] },
    },
    reefer: {
      f0: [5.598, 0.696],
      min: { IAS: [0.5254, 0.0357], IA: [0.6325, 0.0278], IB: [0.767, 0.0159], IC: [0.8918, 0.0079] },
    },
  },
  ICE_CAPACITY_FACTORS = { IC: [1.0041, 58.5], IB: [1.0067, 62.7], IA: [1.0099, 95.1], IAS: [1.0151, 228.7] };

function referenceBlockCoefficient(shipType: ShipType, dwt: number) {
  if (shipType === "generalCargo") return 0.8;
  if (shipType !== "bulk" && shipType !== "tanker") return null;
  const band = dwt < 1e4 ? 0 : dwt < 25e3 ? 1 : dwt < 55e3 ? 2 : dwt < 75e3 ? 3 : 4;
  return (shipType === "bulk" ? [0.78, 0.8, 0.82, 0.86, 0.86] : [0.78, 0.78, 0.8, 0.83, 0.83])[band];
}

function calculateEedi(input: EediInput) {
  const errors: string[] = [],
    warnings: string[] = [],
    factors: CorrectionFactor[] = [],
    shipType = input.shipType,
    isLng = shipType === "lng",
    dieselElectric = isLng && input.lngPropulsion === "dieselElectric",
    steam = isLng && input.lngPropulsion === "steam",
    electricPropulsion = shipType === "cruise" || dieselElectric,
    needsGt = shipType === "cruise" || shipType === "roroVehicle" || shipType === "ropax",
    positive = (value: number) => Number.isFinite(value) && value > 0;
  if (shipType !== "cruise" && !positive(input.dwt)) {
    errors.push("DWT sıfırdan büyük olmalı.");
  }
  if (needsGt && !positive(input.gt)) {
    errors.push("GT sıfırdan büyük olmalı.");
  }
  if (!positive(input.vref)) {
    errors.push("Referans hız (Vref) sıfırdan büyük olmalı.");
  }
  if (
    !electricPropulsion &&
    (input.mainEngines.length === 0 || input.mainEngines.some((engine) => !positive(engine.mcrKw)))
  ) {
    errors.push("Geçerli MCR değerine sahip en az bir ana makine girin.");
  }
  const fuelSpecs: FuelSpec[] = [
    ...(dieselElectric
      ? [input.mainEngines[0] ?? input.aux]
      : electricPropulsion
        ? []
        : input.mainEngines),
    input.aux,
  ];
  if (
    fuelSpecs.some((engine2) =>
      engine2.dualFuel
        ? !positive(engine2.gasSfc) ||
          !(engine2.pilotSfc >= 0) ||
          !(engine2.fdfGas >= 0 && engine2.fdfGas <= 1) ||
          (engine2.fdfGas < 0.5 && !positive(engine2.liquidSfc))
        : !positive(engine2.sfc),
    )
  ) {
    errors.push("Özgül yakıt tüketimi (SFC) ve çift yakıt oranı değerlerini kontrol edin.");
  }
  if (input.paeMode === "manual" && !(input.paeManualKw >= 0)) {
    errors.push("PAE değeri geçersiz.");
  }
  if (dieselElectric && (!positive(input.lngMotorOutputKw) || !positive(input.lngElectricEfficiency))) {
    errors.push("Dizel-elektrik LNG taşıyıcı için motor gücünü ve verimi girin.");
  }
  if (input.ptiRatedKw > 0 && !positive(input.generatorEfficiency)) {
    errors.push("Jeneratör verimini girin.");
  }
  if (shipType === "cruise") {
    if (!positive(input.ptiRatedKw)) {
      errors.push("Kruvaziyer gemi için sevk motorlarının anma gücünü girin.");
    }
    if (input.paeMode !== "manual") {
      warnings.push(
        "Kruvaziyer gemilerde PAE değerini elektrik güç tablosundan (EPT-EEDI) girin; SFC, MCR'nin %75'indeki değer olmalı.",
      );
    }
  }
  const optionalValues: [number, string][] = [
    [input.ptoRatedKw, "Şaft jeneratörü (PTO)"],
    [input.ptiRatedKw, "Şaft motoru (PTI)"],
    [input.limitedPowerKw, "Sınırlandırılmış sevk gücü"],
    [input.peffKw, "Peff"],
    [input.paeEffKw, "PAEeff"],
    [input.feff, "feff"],
  ];
  for (const [value, label] of optionalValues) {
    if (!Number.isFinite(value) || value < 0) errors.push(`${label} için sıfır veya pozitif bir sayı girin.`);
  }
  if (isLng && input.paeMode === "formula" && input.lngBog === "reliquefaction") {
    if ([input.lngTankM3, input.lngBorPctDay, input.lngRreliq].some((v) => !Number.isFinite(v) || v < 0)) {
      errors.push("Yeniden sıvılaştırma değerleri için sıfır veya pozitif bir sayı girin.");
    }
  }

  const totalMcr = electricPropulsion
      ? 0
      : input.mainEngines.reduce((sum, engine3) => sum + (engine3.mcrKw || 0), 0),
    capacity = shipType === "cruise" ? input.gt : shipType === "container" ? 0.7 * input.dwt : input.dwt,
    unit = shipType === "cruise" ? "g CO₂ / GT·nm" : "g CO₂ / t·nm",
    ptiPower = input.ptiRatedKw > 0 ? (0.75 * input.ptiRatedKw) / input.generatorEfficiency : 0,
    auxiliaryBase = (dieselElectric ? input.lngMotorOutputKw : totalMcr) + ptiPower / 0.75;
  let pae = 0,
    paeFormula = "Elektrik güç tablosu (manuel)";
  if (input.paeMode === "manual") {
    pae = input.paeManualKw;
  } else {
    pae = auxiliaryBase >= 1e4 ? 0.025 * auxiliaryBase + 250 : 0.05 * auxiliaryBase;
    paeFormula = auxiliaryBase >= 1e4 ? "0.025 × (ΣMCR + ΣPPTI/0.75) + 250" : "0.05 × (ΣMCR + ΣPPTI/0.75)";
    if (isLng && input.lngBog === "reliquefaction") {
      pae += input.lngTankM3 * (input.lngBorPctDay / 100) * 15.142165885765282 * input.lngRreliq;
      paeFormula += " + yeniden sıvılaştırma";
    }
  }
  let enginePowers: number[] = [],
    engines: MainEngine[] = [];
  if (electricPropulsion) {
    if (dieselElectric) {
      engines = [{ ...(input.mainEngines[0] ?? input.aux), mcrKw: input.lngMotorOutputKw }];
      enginePowers = [(0.83 * input.lngMotorOutputKw) / input.lngElectricEfficiency];
    }
  } else {
    engines = input.mainEngines;
    const loadFactor = steam ? 0.83 : 0.75;
    enginePowers = engines.map((engine4) => loadFactor * engine4.mcrKw);
    let totalPower = loadFactor * totalMcr;
    if (input.limitedPowerKw > 0) totalPower = Math.min(totalPower, loadFactor * input.limitedPowerKw);
    else if (input.ptoRatedKw > 0) {
      const ptoDeduction = Math.min(loadFactor * input.ptoRatedKw, steam ? totalPower : pae);
      if (loadFactor * input.ptoRatedKw > ptoDeduction) {
        warnings.push("Şaft jeneratörü düşümü PAE ile sınırlandırıldı (PTO seçenek 1).");
      }
      totalPower = Math.max(0, totalPower - ptoDeduction);
    }
    const powerRatio = totalMcr > 0 ? totalPower / (loadFactor * totalMcr) : 0;
    enginePowers = enginePowers.map((power) => power * powerRatio);
  }
  const pme = enginePowers.reduce((sum2, engine5) => sum2 + engine5, 0);
  if (isLng && input.paeMode === "formula") {
    if (input.lngBog === "compressorHigh") {
      pae +=
        0.33 *
        engines.reduce(
          (sum3, engine6, index) =>
            sum3 + ((engine6.dualFuel ? engine6.gasSfc : engine6.sfc) * enginePowers[index]) / 1e3,
          0,
        );
      paeFormula += " + yüksek basınçlı kompresör";
    } else {
      if (input.lngBog === "compressorLow") {
        pae += 0.02 * pme;
        paeFormula += " + düşük basınçlı kompresör";
      }
    }
  }
  let fj = 1;
  const factor = (key: string, label: string, value2: number, note: string) => (
      factors.push({ key: key, label: label, value: value2, note: note }),
      value2
    ),
    icePower: (typeof ICE_POWER_FACTORS)["bulk"] | undefined = (
      ICE_POWER_FACTORS as Partial<Record<ShipType, (typeof ICE_POWER_FACTORS)["bulk"]>>
    )[shipType];
  if (input.iceClass !== "none" && icePower && totalMcr > 0) {
    const icePowerRatio = (icePower.f0[0] * Math.pow(input.dwt, icePower.f0[1])) / totalMcr,
      [minCoefficient, minExponent] = icePower.min[input.iceClass];
    fj *= factor(
      "fj-ice",
      "fj (buz sınıfı)",
      Math.min(1, Math.max(icePowerRatio, minCoefficient * Math.pow(input.dwt, minExponent))),
      "MEPC.364(79) Table 1",
    );
  }
  if (
    (shipType === "tanker" &&
      input.shuttleTanker &&
      (input.dwt >= 8e4 && input.dwt <= 16e4
        ? (fj *= factor("fj-shuttle", "fj (mekik tanker)", 0.77, "Yedekli sevk sistemi"))
        : warnings.push("Mekik tanker faktörü yalnızca 80.000–160.000 DWT arasında uygulanır.")),
    shipType === "generalCargo" && input.applyFjGeneralCargo)
  )
    if (positive(input.lpp) && positive(input.bs) && positive(input.ds) && positive(input.displacementM3)) {
      const froudeVolumetric = Math.min(
          0.6,
          (0.5144 * input.vref) / Math.sqrt(9.81 * Math.cbrt(input.displacementM3)),
        ),
        blockCoefficient = input.displacementM3 / (input.lpp * input.bs * input.ds);
      fj *= factor(
        "fj-gc",
        "fj (genel kargo)",
        Math.min(1, 0.174 / (Math.pow(froudeVolumetric, 2.3) * Math.pow(blockCoefficient, 0.3))),
        `Fn∇=${formatNumber(froudeVolumetric, 3)}, Cb=${formatNumber(blockCoefficient, 3)}`,
      );
    } else warnings.push("Genel kargo fj faktörü için Lpp, Bs, ds ve deplasman hacmi gerekli; 1 kullanıldı.");
  if ((shipType === "roroCargo" || shipType === "ropax") && input.applyFjRoro)
    if (positive(input.lpp) && positive(input.bs) && positive(input.ds) && positive(input.displacementM3)) {
      const [fnExponent, lengthBeamExponent, beamDraftExponent, lengthDispExponent] =
          shipType === "roroCargo" ? [2, 0.5, 0.75, 1] : [2.5, 0.75, 0.75, 1],
        froudeLength = (0.5144 * input.vref) / Math.sqrt(input.lpp * 9.81),
        roroFactor =
          1 /
          (Math.pow(froudeLength, fnExponent) *
            Math.pow(input.lpp / input.bs, lengthBeamExponent) *
            Math.pow(input.bs / input.ds, beamDraftExponent) *
            Math.pow(input.lpp / Math.cbrt(input.displacementM3), lengthDispExponent));
      fj *= factor("fj-roro", "fj (ro-ro)", Math.min(1, roroFactor), `FnL=${formatNumber(froudeLength, 3)}`);
    } else warnings.push("Ro-ro fj faktörü için Lpp, Bs, ds ve deplasman hacmi gerekli; 1 kullanıldı.");
  let fi = 1;
  if (input.iceClass !== "none" && shipType !== "cruise") {
    const [iceBase, iceCoefficient] = ICE_CAPACITY_FACTORS[input.iceClass];
    fi *= factor(
      "fi-ice",
      "fi (buz takviyesi)",
      iceBase + iceCoefficient / input.dwt,
      "MEPC.364(79) Table 2",
    );
    const referenceCb = referenceBlockCoefficient(shipType, input.dwt);
    if (referenceCb && positive(input.cb)) {
      fi *= factor(
        "fi-cb",
        "fi (Cb iyileştirmesi)",
        Math.max(1, referenceCb / input.cb),
        `Referans Cb = ${formatNumber(referenceCb, 2, 0)}`,
      );
    }
  }
  if (input.csr && (shipType === "bulk" || shipType === "tanker")) {
    if (positive(input.lightweight)) {
      fi *= factor("fi-csr", "fi (CSR)", 1 + (0.08 * input.lightweight) / input.dwt, "1 + 0.08 × LWT/DWT");
    } else {
      warnings.push("CSR faktörü için boş gemi ağırlığını (LWT) girin.");
    }
  }
  if (input.dwtReferenceDesign > 0 && shipType !== "cruise") {
    if (input.dwtReferenceDesign >= input.dwt) {
      fi *= factor(
        "fi-vse",
        "fi (gönüllü yapısal güçlendirme)",
        input.dwtReferenceDesign / input.dwt,
        "Referans DWT / güçlendirilmiş DWT",
      );
    } else {
      warnings.push(
        "Referans tasarım DWT değeri mevcut DWT'den küçük olamaz; yapısal güçlendirme faktörü uygulanmadı.",
      );
    }
  }
  let fc = 1;
  const densityRatio =
    ((shipType === "tanker" && input.chemicalTanker) ||
      (shipType === "gas" && input.gasCarrierLng) ||
      shipType === "bulk") &&
    positive(input.cargoCubicM3)
      ? input.dwt / input.cargoCubicM3
      : null;
  if (
    ((shipType === "tanker" && input.chemicalTanker) || (shipType === "gas" && input.gasCarrierLng)) &&
    densityRatio === null
  ) {
    warnings.push("fc için kargo tankı kapasitesini girin; 1 kullanıldı.");
  }
  if (densityRatio !== null) {
    if (shipType === "tanker" && densityRatio < 0.98) {
      fc = factor(
        "fc",
        "fc (kimyasal tanker)",
        Math.pow(densityRatio, -0.7) - 0.014,
        `R=${formatNumber(densityRatio, 3)}`,
      );
    }
    if (shipType === "gas") {
      fc = factor(
        "fc",
        "fc (LNG taşıyan gaz taşıyıcı)",
        Math.pow(densityRatio, -0.56),
        `R=${formatNumber(densityRatio, 3)}`,
      );
    }
    if (shipType === "bulk" && densityRatio < 0.55) {
      fc = factor(
        "fc",
        "fc (hafif yük taşıyan dökme yük gemisi)",
        Math.pow(densityRatio, -0.15),
        `R=${formatNumber(densityRatio, 3)}`,
      );
    }
  }
  if (shipType === "ropax" && input.dwt / input.gt < 0.25) {
    fc = factor(
      "fc",
      "fc (ro-pax)",
      Math.pow(input.dwt / input.gt / 0.25, -0.8),
      `DWT/GT=${formatNumber(input.dwt / input.gt, 3)}`,
    );
  }
  let fl = 1;
  if (shipType === "generalCargo") {
    if (input.cranes.length > 0) {
      fl *= factor(
        "fl-crane",
        "fl (vinçler)",
        1 +
          input.cranes.reduce((sum4, crane) => sum4 + 0.0519 * crane.swl * crane.reach + 32.11, 0) /
            input.dwt,
        `${input.cranes.length} vinç`,
      );
    }
    if (input.fSideloader !== 1 && positive(input.fSideloader)) {
      fl *= factor("fl-side", "fl (yandan yükleyici)", input.fSideloader, "Manuel giriş");
    }
    if (input.fRoroRamp !== 1 && positive(input.fRoroRamp)) {
      fl *= factor("fl-roro", "fl (ro-ro rampası)", input.fRoroRamp, "Manuel giriş");
    }
  }
  let fm = 1;
  if (input.iceClass === "IA" || input.iceClass === "IAS") {
    fm = factor("fm", "fm (IA / IA Super)", 1.05, "MEPC.364(79) 2.2.19");
  }
  if (fuelSpecs.some((engine7) => engine7.dualFuel && engine7.fdfGas >= 0.5)) {
    warnings.push("fDFgas ≥ 0,5: gaz birincil yakıt olarak kabul edilir (fDFgas = 1).");
  }
  const auxEmission = fuelEmission(input.aux),
    mainCo2 =
      fj * engines.reduce((sum5, engine8, index2) => sum5 + enginePowers[index2] * fuelEmission(engine8), 0),
    auxCo2 = pae * auxEmission,
    ptiCo2 = fj * ptiPower * auxEmission,
    innovativeAux = input.feff * input.paeEffKw * auxEmission,
    mainSpecific =
      pme > 0
        ? engines.reduce((sum6, engine9, index3) => sum6 + enginePowers[index3] * fuelEmission(engine9), 0) /
          pme
        : auxEmission,
    innovativeMain =
      input.feff * input.peffKw * (ptiPower > 0 ? (mainSpecific + auxEmission) / 2 : mainSpecific),
    numerator = mainCo2 + auxCo2 + ptiCo2 - innovativeAux - innovativeMain,
    denominator = fi * fc * fl * capacity * input.vref * fm;
  if (
    !errors.length &&
    !(Number.isFinite(numerator) && Number.isFinite(denominator) && numerator > 0 && denominator > 0)
  ) {
    errors.push("Bu değerlerle geçerli bir sonuç hesaplanamıyor.");
  }
  const valid = errors.length === 0,
    attained = valid ? numerator / denominator : null,
    required = valid ? requiredEedi(input) : null;
  if (required && !required.applicable) {
    warnings.push(
      "Bu gemi tipi ve büyüklüğü için Faz 3 gerekli EEDI sınırı yok; yalnızca ulaşılan EEDI gösteriliyor.",
    );
  }
  const round2 = (value3: number) => Math.round(value3 * 100) / 100,
    limit = required?.value ?? null,
    compliant = attained !== null && limit !== null ? round2(attained) <= round2(limit) : null,
    marginPct = attained !== null && limit !== null ? ((limit - attained) / limit) * 100 : null,
    steps = valid
      ? [
          {
            id: "capacity",
            label: "Kapasite",
            formula: shipType === "container" ? "0.70 × DWT" : shipType === "cruise" ? "GT" : "DWT",
            value: capacity,
            unit: shipType === "cruise" ? "GT" : "t",
          },
          {
            id: "pme",
            label: "Ana makine gücü ΣPME",
            formula: dieselElectric ? "0.83 × MPP / η" : steam ? "0.83 × MCR" : "0.75 × (MCR − PTO)",
            value: pme,
            unit: "kW",
          },
          { id: "pae", label: "Yardımcı güç PAE", formula: paeFormula, value: pae, unit: "kW" },
          ...(ptiPower > 0
            ? [
                {
                  id: "pti",
                  label: "Şaft motoru ΣPPTI",
                  formula: "0.75 × PSM / ηGen",
                  value: ptiPower,
                  unit: "kW",
                },
              ]
            : []),
          {
            id: "mainCo2",
            label: "Ana makine CO₂",
            formula: "Πfj × Σ(PME × CF × SFC)",
            value: mainCo2,
            unit: "g/h",
          },
          {
            id: "auxCo2",
            label: "Yardımcı makine CO₂",
            formula: "PAE × CF × SFC",
            value: auxCo2,
            unit: "g/h",
          },
          ...(ptiCo2 > 0
            ? [
                {
                  id: "ptiCo2",
                  label: "Şaft motoru CO₂",
                  formula: "Πfj × ΣPPTI × CF × SFC",
                  value: ptiCo2,
                  unit: "g/h",
                },
              ]
            : []),
          ...(innovativeAux + innovativeMain > 0
            ? [
                {
                  id: "innovative",
                  label: "Yenilikçi teknoloji düşümü",
                  formula: "Σfeff × (PAEeff, Peff) × CF × SFC",
                  value: -(innovativeAux + innovativeMain),
                  unit: "g/h",
                },
              ]
            : []),
          {
            id: "numerator",
            label: "Pay (toplam CO₂)",
            formula: "Toplam emisyon",
            value: numerator,
            unit: "g/h",
          },
          {
            id: "denominator",
            label: "Payda (taşıma işi)",
            formula: "fi × fc × fl × Kapasite × Vref × fm (fw = 1)",
            value: denominator,
            unit: shipType === "cruise" ? "GT·nm/h" : "t·nm/h",
          },
        ]
      : [];
  return {
    errors: errors,
    warnings: warnings,
    attained: attained,
    required: required,
    compliant: compliant,
    marginPct: marginPct,
    unit: unit,
    capacity: capacity,
    pmeKw: pme,
    paeKw: pae,
    ppTiKw: ptiPower,
    emissions: {
      mainEngine: mainCo2,
      auxiliary: auxCo2,
      shaftMotor: ptiCo2,
      innovativeAux: innovativeAux,
      innovativeMain: innovativeMain,
    },
    numerator: numerator,
    denominator: denominator,
    factors: factors,
    steps: steps as CalculationStep[],
    details: {
      totalMcr,
      auxiliaryBase,
      engines: engines.map((engine, index) => ({
        power: enginePowers[index],
        emission: fuelEmission(engine),
        spec: engine,
      })),
      auxEmission,
      mainSpecific,
      fj,
      fi,
      fc,
      fl,
      fm,
    },
  };
}

const LNG_PROPULSION = {
    dieselDirect: "Doğrudan dizel sevk",
    dieselElectric: "Dizel-elektrik sevk",
    steam: "Buhar türbini",
  },
  LNG_BOG = {
    none: "Ek sistem yok",
    reliquefaction: "Yeniden sıvılaştırma tesisi",
    compressorHigh: "Yüksek basınçlı gaz kompresörü",
    compressorLow: "Düşük basınçlı gaz kompresörü",
  };

function inputVisibility(input: EediInput) {
  const shipType = input.shipType,
    cruise = shipType === "cruise",
    lng = shipType === "lng",
    dieselElectric = lng && input.lngPropulsion === "dieselElectric",
    generalCargo = shipType === "generalCargo",
    roro = shipType === "roroCargo" || shipType === "ropax";
  return {
    cruise: cruise,
    lng: lng,
    dieselElectric: dieselElectric,
    generalCargo: generalCargo,
    roro: roro,
    dwt: !cruise,
    gt: cruise || shipType === "roroVehicle" || shipType === "ropax",
    engineList: !cruise && !dieselElectric,
    dimensions: generalCargo || roro,
    tanker: shipType === "tanker",
    gas: shipType === "gas",
    csr: shipType === "bulk" || shipType === "tanker",
    cubic:
      shipType === "bulk" ||
      (shipType === "tanker" && input.chemicalTanker) ||
      (shipType === "gas" && input.gasCarrierLng),
    cb: input.iceClass !== "none" && (shipType === "bulk" || shipType === "tanker" || generalCargo),
  };
}

function changeShipType(input: EediInput, shipType: ShipType): EediInput {
  if (shipType === input.shipType) return input;
  const next = { ...input, shipType: shipType };
  return (
    shipType === "cruise"
      ? (next.paeMode = "manual")
      : input.shipType === "cruise" && ((next.paeMode = "formula"), (next.ptiRatedKw = 0)),
    next
  );
}

const formatWithUnit = (value2: number, value3: string, value4 = 2) =>
  `${formatNumber(value2, value4, 0)}${value3 ? ` ${value3}` : ""}`;

function fuelDescription(spec: FuelSpec) {
  if (!spec.dualFuel) return `${FUELS[spec.fuel].label}, SFC ${formatWithUnit(spec.sfc, "g/kWh")}`;
  const description = `Çift yakıt: ${FUELS[spec.gasFuel].label} ${formatWithUnit(spec.gasSfc, "g/kWh")}, pilot ${FUELS[spec.pilotFuel].label} ${formatWithUnit(spec.pilotSfc, "g/kWh")}`,
    liquid =
      spec.fdfGas < 0.5
        ? `, sıvı ${FUELS[spec.liquidFuel].label} ${formatWithUnit(spec.liquidSfc, "g/kWh")}`
        : "";
  return `${description}${liquid}, fDFgas ${formatNumber(spec.fdfGas, 3, 0)}`;
}

function inputSummary(input: EediInput) {
  const visible = inputVisibility(input),
    rows: [string, string][] = [],
    add = (condition: boolean, value6: string, value7: string) => {
      if (condition) {
        rows.push([value6, value7]);
      }
    };
  add(visible.dwt, "DWT", formatWithUnit(input.dwt, "t"));
  add(visible.gt, "GT", formatWithUnit(input.gt, ""));
  add(true, "Vref", formatWithUnit(input.vref, "kn"));
  add(visible.lng, "LNG sevk sistemi", LNG_PROPULSION[input.lngPropulsion]);
  if (visible.engineList) {
    input.mainEngines.forEach((engine, index) =>
      add(
        true,
        `Ana makine ${index + 1}`,
        `MCR ${formatWithUnit(engine.mcrKw, "kW")}; ${fuelDescription(engine)}`,
      ),
    );
  }
  if (visible.dieselElectric) {
    add(true, "Sevk motoru çıkışı MPP", formatWithUnit(input.lngMotorOutputKw, "kW"));
    add(true, "Elektrik verimi η", formatNumber(input.lngElectricEfficiency, 4, 0));
    add(
      input.mainEngines.length > 0,
      "Jeneratör makineleri",
      input.mainEngines[0] ? fuelDescription(input.mainEngines[0]) : "",
    );
  }
  add(true, "Yardımcı makine", fuelDescription(input.aux));
  add(
    true,
    "PAE yöntemi",
    input.paeMode === "formula"
      ? "Formül"
      : `Elektrik güç tablosu, ${formatWithUnit(input.paeManualKw, "kW")}`,
  );
  const hasBog = visible.lng && input.paeMode === "formula" && input.lngBog !== "none";
  return (
    add(hasBog, "BOG sistemi", LNG_BOG[input.lngBog]),
    hasBog &&
      input.lngBog === "reliquefaction" &&
      (add(true, "LNG tank kapasitesi", formatWithUnit(input.lngTankM3, "m³")),
      add(true, "BOR", formatWithUnit(input.lngBorPctDay, "%/day", 4)),
      add(true, "Yeniden sıvılaştırma oranı", formatNumber(input.lngRreliq, 3, 0))),
    add(
      input.ptiRatedKw > 0,
      visible.cruise ? "Sevk motoru anma gücü" : "Şaft motoru anma gücü",
      formatWithUnit(input.ptiRatedKw, "kW"),
    ),
    add(input.ptiRatedKw > 0, "Jeneratör verimi", formatNumber(input.generatorEfficiency, 4, 0)),
    add(
      visible.engineList && input.limitedPowerKw > 0,
      "Sınırlandırılmış sevk gücü",
      formatWithUnit(input.limitedPowerKw, "kW"),
    ),
    add(
      visible.engineList && input.ptoRatedKw > 0 && !(input.limitedPowerKw > 0),
      "Şaft jeneratörü anma gücü",
      formatWithUnit(input.ptoRatedKw, "kW"),
    ),
    add(input.peffKw > 0, "Peff", formatWithUnit(input.peffKw, "kW")),
    add(input.paeEffKw > 0, "PAEeff", formatWithUnit(input.paeEffKw, "kW")),
    add(input.peffKw > 0 || input.paeEffKw > 0, "feff", formatNumber(input.feff, 3, 0)),
    add(input.iceClass !== "none", "Buz sınıfı", ICE_CLASSES[input.iceClass]),
    add(visible.cb, "Blok katsayısı Cb", formatNumber(input.cb, 4, 0)),
    ((visible.generalCargo && input.applyFjGeneralCargo) || (visible.roro && input.applyFjRoro)) &&
      (add(
        true,
        "Lpp / Bs / ds",
        `${formatNumber(input.lpp, 2, 0)} / ${formatNumber(input.bs, 2, 0)} / ${formatNumber(input.ds, 2, 0)} m`,
      ),
      add(true, "Deplasman hacmi", formatWithUnit(input.displacementM3, "m³"))),
    add(visible.tanker && input.shuttleTanker, "Mekik tanker", "Evet"),
    add(visible.tanker && input.chemicalTanker, "Kimyasal tanker", "Evet"),
    add(visible.gas && input.gasCarrierLng, "LNG taşıyan gaz taşıyıcı", "Evet"),
    add(
      visible.cubic && input.cargoCubicM3 > 0,
      "Kargo kapasitesi",
      formatWithUnit(input.cargoCubicM3, "m³"),
    ),
    add(visible.csr && input.csr, "CSR, boş gemi ağırlığı", formatWithUnit(input.lightweight, "t")),
    add(
      visible.dwt && input.dwtReferenceDesign > 0,
      "Referans tasarım DWT",
      formatWithUnit(input.dwtReferenceDesign, "t"),
    ),
    visible.generalCargo &&
      (input.cranes.forEach((crane, crane2) =>
        add(
          true,
          `Vinç ${crane2 + 1}`,
          `SWL ${formatWithUnit(crane.swl, "t")}, reach ${formatWithUnit(crane.reach, "m")}`,
        ),
      ),
      add(input.fSideloader !== 1, "Yandan yükleyici faktörü", formatNumber(input.fSideloader, 4, 0)),
      add(input.fRoroRamp !== 1, "Ro-ro rampası faktörü", formatNumber(input.fRoroRamp, 4, 0))),
    rows
  );
}

export {
  SHIP_TYPES,
  FUELS,
  ICE_CLASSES,
  fuelSpec,
  EXAMPLE_INPUT,
  REDUCTION_RANGES,
  minimumSize,
  phaseDescription,
  referenceLine,
  requiredEedi,
  fuelEmission,
  calculateEedi,
  LNG_PROPULSION,
  LNG_BOG,
  inputVisibility,
  changeShipType,
  inputSummary,
  ICE_POWER_FACTORS,
  ICE_CAPACITY_FACTORS,
};
