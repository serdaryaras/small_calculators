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
          substitution = [`0,70 × ${n(input.dwt)}`];
          explanation =
            "Konteyner gemilerinde taşıma kapasitesi olarak DWT'nin %70'i alınır. IMO, bu gemi tipinde tam yükün her zaman taşınmamasını bu oranla hesaba katar.";
        } else if (type === "cruise") {
          substitution = [`GT = ${n(input.gt)}`];
          explanation =
            "Kruvaziyer gemilerde taşıma kapasitesi kargo ağırlığıyla ölçülmediği için DWT yerine gros tonaj (GT) kullanılır.";
        } else {
          substitution = [`DWT = ${n(input.dwt)} t`];
          explanation =
            "Geminin taşıyabileceği yük miktarı belirlenir. EEDI, emisyonu taşınan yük ve kat edilen mesafeye bölerek farklı büyüklükteki gemileri karşılaştırılabilir kılar.";
        }
        break;

      case "pme":
        if (type === "cruise") {
          substitution = ["0 kW"];
          explanation =
            "Kruvaziyer gemide sevk, elektrik motorlarıyla sağlanır. Bu güç aşağıdaki şaft motoru adımında hesaplanır; iki kez sayılmaması için ana makine gücü sıfır alınır.";
        } else if (dieselElectric) {
          substitution = [`0,83 × ${n(input.lngMotorOutputKw)} / ${n(input.lngElectricEfficiency, 4)}`];
          explanation =
            "Dizel-elektrik LNG taşıyıcıda sevk motorunun %83'teki gücü elektrik verimine bölünür. Böylece jeneratör makinelerinin üretmesi gereken güç bulunur.";
        } else {
          if (input.limitedPowerKw > 0) {
            formula = `${n(load)} × min(ΣMCR, sınırlı güç)`;
            substitution = [
              `${n(load)} × min(${n(d.totalMcr)}, ${n(input.limitedPowerKw)}) = ${n(result.pmeKw, 1)} kW`,
            ];
          } else if (input.ptoRatedKw > 0) {
            const base = load * d.totalMcr;
            formula = `${n(load)} × ΣMCR − PTO düşümü`;
            substitution = [
              `${n(load)} × ${n(d.totalMcr)} − ${n(Math.max(0, base - result.pmeKw), 1)} = ${n(result.pmeKw, 1)} kW`,
            ];
          } else {
            formula = `${n(load)} × ΣMCR`;
            substitution = [`${n(load)} × ${n(d.totalMcr)}`];
          }
          if (d.engines.length > 1) {
            d.engines.forEach((engine, i) => {
              substitution.push(`Ana makine ${i + 1}: ${n(engine.power, 1)} kW`);
            });
          }
          explanation = steam
            ? "Buhar türbinli LNG taşıyıcıda referans hızdaki güç, kurulu gücün %83'ü olarak alınır."
            : "Referans hızda kullanılan sevk gücü, kurulu ana makine gücünün %75'i olarak alınır; makineler sürekli tam güçte çalışmaz.";
          if (input.limitedPowerKw > 0) {
            explanation +=
              " Doğrulanmış bir güç sınırlaması girildiği için bu sınır uygulanır ve ayrıca şaft jeneratörü düşümü yapılmaz.";
          } else if (input.ptoRatedKw > 0) {
            explanation +=
              " Şaft jeneratörünün elektrik üretimi için kullandığı güç sevk gücünden düşülür. Bu düşüm, yardımcı güç PAE değerini aşamaz.";
          }
        }
        break;

      case "pae":
        if (input.paeMode === "manual") {
          substitution = [`${n(input.paeManualKw, 1)} kW`];
          explanation =
            "Yardımcı makinelerin gücü, girilen elektrik güç tablosundan alınır. Bu tablo, geminin gerçek elektrik ihtiyacını standart formülden daha ayrıntılı gösterir.";
        } else {
          const base = d.auxiliaryBase;
          const baseValue = base >= 10000 ? 0.025 * base + 250 : 0.05 * base;
          substitution = [
            `Temel güç = ${n(dieselElectric ? input.lngMotorOutputKw : d.totalMcr)} + ${n(result.ppTiKw, 1)} / 0,75 = ${n(base, 1)} kW`,
            base >= 10000
              ? `0,025 × ${n(base, 1)} + 250 = ${n(baseValue, 1)} kW`
              : `0,05 × ${n(base, 1)} = ${n(baseValue, 1)} kW`,
          ];
          if (type === "lng" && input.lngBog !== "none") {
            substitution.push(`BOG sistemi ek gücü = ${n(result.paeKw - baseValue, 1)} kW`);
          }
          explanation =
            base >= 10000
              ? "Pompalar, havalandırma ve diğer yardımcı sistemlerin elektrik ihtiyacı hesaplanır. Temel güç 10.000 kW veya üzerinde olduğu için %2,5 + 250 kW formülü kullanılır."
              : "Pompalar, havalandırma ve diğer yardımcı sistemlerin elektrik ihtiyacı hesaplanır. Temel güç 10.000 kW'ın altında olduğu için bu gücün %5'i alınır.";
          if (type === "lng" && input.lngBog !== "none") {
            explanation += " LNG'nin buharlaşan gazını işleyen sistemin tükettiği güç de eklenir.";
          }
        }
        break;

      case "pti":
        substitution = [`0,75 × ${n(input.ptiRatedKw)} / ${n(input.generatorEfficiency, 4)}`];
        explanation =
          "Sevke katkı sağlayan elektrik motorunun tükettiği güç hesaplanır. Jeneratör kayıplarını hesaba katmak için güç, jeneratör verimine bölünür.";
        break;

      case "mainCo2":
        substitution = d.engines.map(
          (engine, i) =>
            `Ana makine ${i + 1}: ${n(engine.power, 1)} kW × (${fuelEmissionText(engine.spec)}) = ${n(engine.power * engine.emission, 0)} g/h`,
        );
        substitution.push(
          `${fixed(d.fj)} × ${n(
            d.engines.reduce((sum, e) => sum + e.power * e.emission, 0),
            0,
          )} = ${n(result.emissions.mainEngine, 0)} g/h`,
        );
        if (d.engines.length === 0) substitution = ["0 g/h"];
        explanation =
          "Her ana makinenin gücü, özgül yakıt tüketimi (SFC) ve yakıtın karbon dönüşüm katsayısı (CF) ile çarpılır. fj, gemi tipine özgü güç düzeltmelerini uygular.";
        if (d.engines.some((e) => e.spec.dualFuel) || input.aux.dualFuel) {
          explanation +=
            " Çift yakıtta fDFgas 0,5 veya üzerindeyse gaz ve pilot yakıt, altındaysa sıvı yakıtla ağırlıklı ortalama kullanılır.";
        }
        break;

      case "auxCo2":
        substitution = [
          `${n(result.paeKw, 1)} kW × (${fuelEmissionText(input.aux)}) = ${n(result.emissions.auxiliary, 0)} g/h`,
        ];
        explanation =
          "Yardımcı makinelerin saatlik CO₂ emisyonu, kendi yakıtlarının SFC ve CF değerleriyle hesaplanır. Böylece yalnızca sevk değil, geminin elektrik ihtiyacı da sonuca katılır.";
        break;

      case "ptiCo2":
        substitution = [`${fixed(d.fj)} × ${n(result.ppTiKw, 1)} × (${fuelEmissionText(input.aux)})`];
        explanation =
          "Şaft motoruna elektrik sağlayan makinelerin emisyonu eklenir. Bu elektrik yardımcı yakıtla üretildiği kabul edilir.";
        break;

      case "innovative":
        substitution = [
          `Yardımcı sistem tasarrufu: ${n(input.feff, 3)} × ${n(input.paeEffKw)} × ${n(d.auxEmission, 2)} = ${n(result.emissions.innovativeAux, 0)} g/h`,
          `Sevk tasarrufu: ${n(input.feff, 3)} × ${n(input.peffKw)} × ${n(result.ppTiKw > 0 ? (d.mainSpecific + d.auxEmission) / 2 : d.mainSpecific, 2)} = ${n(result.emissions.innovativeMain, 0)} g/h`,
        ];
        explanation =
          "Rüzgâr desteği, atık ısı geri kazanımı veya güneş enerjisiyle önlenen emisyonlar hesaplanır. Kullanılabilirlik faktörü feff, teknolojinin ne sıklıkla devrede olduğunu gösterir.";
        break;

      case "numerator": {
        const additions = [
          result.emissions.mainEngine,
          result.emissions.auxiliary,
          ...(result.emissions.shaftMotor > 0 ? [result.emissions.shaftMotor] : []),
        ];
        const deductions = result.emissions.innovativeAux + result.emissions.innovativeMain;
        formula = "Ana makine + yardımcı makine + şaft motoru − tasarruf";
        substitution = [
          `${additions.map((v) => n(v, 0)).join(" + ")}${deductions > 0 ? ` − ${n(deductions, 0)}` : ""} = ${n(result.numerator, 0)} g/h`,
        ];
        explanation =
          "Tüm makinelerin saatlik emisyonları toplanır ve yenilikçi teknolojilerin sağladığı tasarruf çıkarılır. Elde edilen değer EEDI kesrinin payıdır.";
        break;
      }

      case "denominator":
        substitution = [
          `${fixed(d.fi)} × ${fixed(d.fc)} × ${fixed(d.fl)} × ${n(result.capacity)} × ${n(input.vref)} × ${fixed(d.fm)}`,
        ];
        explanation =
          "Kapasite referans hızla çarpılarak bir saatte yapılan taşıma işi bulunur. fi, fc, fl ve fm özel gemi özelliklerini düzeltir; hava koşulları katsayısı fw, kurala göre 1 alınır.";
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
      label: "Ulaşılan EEDI",
      formula: "Pay / Payda",
      substitution: [`${n(result.numerator, 0)} / ${n(result.denominator, 0)}`],
      value: formatNumber(result.attained, 3),
      unit: result.unit,
      explanation:
        "Toplam emisyon taşıma işine bölünür. Daha düşük EEDI, aynı taşıma işinin daha az CO₂ ile yapıldığını gösterir.",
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
      "a ve c, MARPOL Annex VI'da gemi tipine göre verilen referans hattı katsayılarıdır. b, formülde kullanılan gemi büyüklüğüdür.";
    if (r.b !== size) {
      coefficientNote += ` Bu gemi tipinde referans hesabı için büyüklük ${n(r.b)} ${r.bLabel} ile sınırlandırılır; bu nedenle b, girilen ${n(size)} ${r.bLabel} değerinden küçüktür.`;
    }
    if (type === "roroVehicle") {
      coefficientNote +=
        " Araç taşıyıcılarda DWT/GT oranı 0,30'un altındaysa a katsayısı bu orana göre değiştirilir.";
    }
    limits.push({
      id: "coefficients",
      label: "Referans hattı katsayıları",
      formula: `a = ${n(r.a, 2)};  b (${r.bLabel}) = ${n(r.b, 2)};  c = ${n(r.c, 3)}`,
      substitution: [],
      value: "",
      explanation: coefficientNote,
    });
    limits.push({
      id: "reference",
      label: "Referans değer",
      formula: "a × b^(−c)",
      substitution: [`${n(r.a, 2)} × ${n(r.b, 2)}^(−${n(r.c, 3)})`],
      value: formatNumber(r.value, 3),
      unit: result.unit,
      explanation:
        "Aynı tip ve büyüklükteki gemiler için ortalama başlangıç EEDI değeri bulunur. Üstel ifade, büyük gemilerin birim taşıma başına genellikle daha az emisyon üretmesini yansıtır.",
    });

    let reductionFormula = "Gemi tipi ve büyüklüğüne göre Faz 3 oranı";
    const reductionSub: string[] = [];
    if (band && Array.isArray(band.x)) {
      reductionFormula = "X = X₁ + (X₂ − X₁) × (büyüklük − alt sınır) / (üst sınır − alt sınır)";
      reductionSub.push(
        `${n(band.x[0])} + (${n(band.x[1])} − ${n(band.x[0])}) × (${n(size)} − ${n(band.min)}) / (${n(band.max)} − ${n(band.min)})`,
      );
    }
    limits.push({
      id: "reduction",
      label: "Azaltma oranı X, Faz 3",
      formula: reductionFormula,
      substitution: reductionSub,
      value: req.reductionPct === null ? "Uygulanmaz" : `%${n(req.reductionPct, 2)}`,
      explanation:
        req.reductionPct === null
          ? "Gemi, bu tip için Faz 3 sınırının başladığı büyüklüğün altında. Bu nedenle yalnızca ulaşılan EEDI gösterilir."
          : band && Array.isArray(band.x)
            ? "Gemi geçiş aralığında olduğu için azaltma oranı, aralığın alt ve üst sınırları arasında doğrusal olarak hesaplanır."
            : "Faz 3'te referans değere göre yapılması gereken azaltma seçilir. Oran, gemi tipine ve büyüklük aralığına bağlıdır.",
    });
    limits.push({
      id: "required",
      label: "Gerekli EEDI",
      formula: "(1 − X / 100) × referans değer",
      substitution:
        req.reductionPct === null ? [] : [`(1 − ${n(req.reductionPct, 2)} / 100) × ${n(r.value, 3)}`],
      value: req.value === null ? "Sınır yok" : formatNumber(req.value, 3),
      unit: req.value === null ? undefined : result.unit,
      explanation: "Referans değerden Faz 3 azaltması uygulanarak izin verilen en yüksek EEDI bulunur.",
      strong: true,
    });
    if (result.marginPct !== null && result.attained !== null && req.value !== null) {
      limits.push({
        id: "compliance",
        label: "Uygunluk kontrolü",
        formula: "(Gerekli EEDI − Ulaşılan EEDI) / Gerekli EEDI × 100",
        substitution: [
          `(${n(req.value, 3)} − ${n(result.attained, 3)}) / ${n(req.value, 3)} × 100`,
          `Yuvarlanmış karşılaştırma: ${formatNumber(result.attained, 2)} ${result.compliant ? "≤" : ">"} ${formatNumber(req.value, 2)}`,
        ],
        value: result.compliant ? "Uygun" : "Uygun değil",
        explanation:
          "Ulaşılan ve gerekli EEDI, iki ondalık basamağa yuvarlanarak karşılaştırılır. Ulaşılan değer sınıra eşit veya sınırın altındaysa gemi uygundur. Pozitif marj, sınırın altında kalan paydır.",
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
        formula = "min(1; max(f0 × DWT^e / ΣMCR; alt sınır))";
        if (table && input.iceClass !== "none") {
          const [k, e] = table.min[input.iceClass];
          substitution = [
            `f0 = ${n(table.f0[0], 3)} × ${n(input.dwt)}^${n(table.f0[1], 4)} / ${n(d.totalMcr)} = ${fixed((table.f0[0] * input.dwt ** table.f0[1]) / d.totalMcr)}`,
            `Alt sınır = ${n(k, 4)} × ${n(input.dwt)}^${n(e, 4)} = ${fixed(k * input.dwt ** e)}`,
          ];
        }
        explanation =
          "Buz sınıfı gemilerin buzda ilerlemek için taşıdığı ek ana makine gücünün etkisini azaltır. Sonuç 1'i aşamaz. (MEPC.364(79) Tablo 1)";
        break;
      }
      case "fj-shuttle":
        formula = "fj = 0,77";
        explanation =
          "Yedekli sevk sistemine sahip 80.000–160.000 DWT mekik tankerlerde, bu ek sistemin güç etkisini düzeltmek için sabit katsayı kullanılır.";
        break;
      case "fj-gc":
        formula = "min(1; 0,174 / (Fn∇^2,3 × Cb^0,3))";
        substitution = [f.note];
        explanation =
          "Genel kargo gemilerinde hız ve gövde formunun güç ihtiyacına etkisi düzeltilir. Froude sayısı en fazla 0,6, sonuç en fazla 1 alınır.";
        break;
      case "fj-roro":
        formula =
          type === "roroCargo"
            ? "min(1; 1 / (FnL² × (Lpp/Bs)^0,5 × (Bs/ds)^0,75 × Lpp/∇^(1/3)))"
            : "min(1; 1 / (FnL^2,5 × (Lpp/Bs)^0,75 × (Bs/ds)^0,75 × Lpp/∇^(1/3)))";
        substitution = [f.note];
        explanation =
          "Ro-ro gemilerinde hız ve ana boyutların sevk gücüne etkisi düzeltilir. Üsler gemi tipine göre değişir; sonuç 1'i aşamaz.";
        break;
      case "fi-ice":
        formula = "a + b / DWT";
        if (input.iceClass !== "none") {
          const [a, b] = ICE_CAPACITY_FACTORS[input.iceClass];
          substitution = [`${n(a, 4)} + ${n(b, 2)} / ${n(input.dwt)}`];
        }
        explanation =
          "Buz takviyesinin ağırlığı nedeniyle azalan taşıma kapasitesi düzeltilir. Katsayılar buz sınıfına göre seçilir. (MEPC.364(79) Tablo 2)";
        break;
      case "fi-cb":
        formula = "max(1; referans Cb / Cb)";
        substitution = [`${f.note}; Cb = ${n(input.cb, 4)}`];
        explanation =
          "Buz sınıfı gemilerde daha ince gövde formu nedeniyle azalan kapasite düzeltilir. Geminin blok katsayısı referans değerden büyükse katsayı 1 kalır.";
        break;
      case "fi-csr":
        formula = "1 + 0,08 × LWT / DWT";
        substitution = [`1 + 0,08 × ${n(input.lightweight)} / ${n(input.dwt)}`];
        explanation =
          "Ortak Yapısal Kurallara (CSR) göre inşa edilen gemilerde artan yapı ağırlığının taşıma kapasitesine etkisi düzeltilir.";
        break;
      case "fi-vse":
        formula = "Referans DWT / güçlendirilmiş DWT";
        substitution = [`${n(input.dwtReferenceDesign)} / ${n(input.dwt)}`];
        explanation =
          "Gönüllü yapısal güçlendirme nedeniyle kaybedilen taşıma kapasitesi, güçlendirilmemiş tasarımın DWT değeriyle karşılaştırılarak düzeltilir.";
        break;
      case "fc":
        if (type === "tanker") formula = "R^(−0,7) − 0,014;  R = DWT / kargo hacmi";
        else if (type === "gas") formula = "R^(−0,56);  R = DWT / kargo hacmi";
        else if (type === "bulk") formula = "R^(−0,15);  R = DWT / kargo hacmi";
        else formula = "((DWT / GT) / 0,25)^(−0,8)";
        substitution = [f.note];
        explanation =
          type === "ropax"
            ? "Ro-ro yolcu gemisinde DWT/GT oranı 0,25'in altındaysa, yolcu ve araç alanlarının kapladığı hacim düzeltilir."
            : "Düşük yoğunluklu yük taşıyan gemilerde ağırlık yerine hacmin sınırlayıcı olması düzeltilir. Böylece bu gemiler yalnızca ağırlık üzerinden dezavantajlı değerlendirilmez.";
        break;
      case "fl-crane":
        formula = "1 + Σ(0,0519 × SWL × erişim + 32,11) / DWT";
        substitution = [
          `1 + (${input.cranes.map((c) => `0,0519 × ${n(c.swl)} × ${n(c.reach)} + 32,11`).join(" + ")}) / ${n(input.dwt)}`,
        ];
        explanation =
          "Genel kargo gemisindeki vinçlerin ağırlığı taşıma kapasitesini azaltır. Her vincin kaldırma kapasitesi ve erişimi bu düzeltmeye katılır.";
        break;
      case "fl-side":
      case "fl-roro":
        formula = "Girilen düzeltme faktörü";
        substitution = [fixed(f.value)];
        explanation =
          f.key === "fl-side"
            ? "Yandan yükleme donanımının taşıma kapasitesine etkisi, girilen katsayıyla düzeltilir."
            : "Ro-ro rampasının taşıma kapasitesine etkisi, girilen katsayıyla düzeltilir.";
        break;
      case "fm":
        formula = "fm = 1,05";
        explanation =
          "IA ve IA Super buz sınıfındaki gemiler için payda %5 artırılır. Bu, yüksek buz sınıfının getirdiği ek tasarım gereksinimlerini hesaba katar. (MEPC.364(79) 2.2.19)";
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
