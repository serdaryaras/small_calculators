"use client";

import { useId } from "react";
import {
  ICE_CLASSES,
  LNG_BOG,
  LNG_PROPULSION,
  SHIP_TYPES,
  changeShipType,
  fuelSpec,
  inputVisibility,
  phaseDescription,
  type EediInput,
  type FuelSpec,
} from "@/lib/eedi/phase3";
import { Advanced, FuelFields, NumberField, Section, SelectField, Toggle } from "./Fields";

type NumericKey = {
  [K in keyof EediInput]: EediInput[K] extends number ? K : never;
}[keyof EediInput];

export function EediForm({ input, onChange }: { input: EediInput; onChange: (input: EediInput) => void }) {
  const nameId = useId();
  const v = inputVisibility(input);
  const update = (patch: Partial<EediInput>) => onChange({ ...input, ...patch });

  const num = (
    key: NumericKey,
    label: string,
    testId: string,
    options: { unit?: string; hint?: string; large?: boolean; optional?: boolean; full?: boolean } = {},
  ) => (
    <NumberField
      key={key}
      label={label}
      value={input[key]}
      onChange={(value) => update({ [key]: value })}
      testId={testId}
      {...options}
    />
  );

  const updateEngine = (index: number, patch: Partial<FuelSpec> & { mcrKw?: number }) =>
    update({
      mainEngines: input.mainEngines.map((engine, i) => (i === index ? { ...engine, ...patch } : engine)),
    });

  const updateCrane = (index: number, patch: Partial<{ swl: number; reach: number }>) =>
    update({ cranes: input.cranes.map((crane, i) => (i === index ? { ...crane, ...patch } : crane)) });

  const activeFactors = [
    input.iceClass !== "none",
    v.tanker && input.shuttleTanker,
    v.tanker && input.chemicalTanker,
    v.gas && input.gasCarrierLng,
    input.shipType === "bulk" && input.cargoCubicM3 > 0,
    v.csr && input.csr,
    v.dwt && input.dwtReferenceDesign > 0,
    v.generalCargo && input.cranes.length > 0,
    v.generalCargo && input.fSideloader !== 1,
    v.generalCargo && input.fRoroRamp !== 1,
  ].filter(Boolean).length;

  const activePower = [
    v.engineList && input.ptoRatedKw > 0,
    v.engineList && input.limitedPowerKw > 0,
    input.ptiRatedKw > 0,
  ].filter(Boolean).length;

  const factorSummary = [
    "Buz sınıfı",
    v.tanker && "mekik ve kimyasal tanker",
    v.gas && "LNG kargosu",
    input.shipType === "bulk" && "ambar hacmi",
    v.csr && "CSR",
    v.dwt && "yapısal güçlendirme",
    v.generalCargo && "vinçler ve rampalar",
  ]
    .filter(Boolean)
    .join(", ");

  const dimensionsEnabled = v.generalCargo ? input.applyFjGeneralCargo : input.applyFjRoro;

  return (
    <form aria-label="Gemi verileri" onSubmit={(event) => event.preventDefault()}>
      <Section title="Gemi">
        <div className="eedi-grid">
          <div className="eedi-field eedi-full">
            <label htmlFor={nameId}>Gemi / proje adı</label>
            <input
              id={nameId}
              className="eedi-control eedi-text"
              data-testid="input-ship-name"
              autoComplete="off"
              value={input.shipName}
              onChange={(event) => update({ shipName: event.target.value })}
            />
          </div>
          <SelectField
            full
            label="Gemi tipi"
            value={input.shipType}
            options={SHIP_TYPES}
            onChange={(type) => onChange(changeShipType(input, type))}
            testId="select-ship-type"
          />
          <p className="eedi-full eedi-hint" data-testid="text-phase">
            {phaseDescription(input.shipType, input.dwt)}
          </p>
          {v.dwt && num("dwt", "DWT (dedveyt)", "input-dwt", { unit: "t", large: true })}
          {v.gt && num("gt", "GT (gros tonaj)", "input-gt", { large: true })}
          {num("vref", "Referans hız (Vref)", "input-vref", { unit: "kn" })}
        </div>
      </Section>

      {v.lng && (
        <Section title="LNG sevk sistemi">
          <div className="eedi-grid">
            <SelectField
              full
              label="Sevk tipi"
              value={input.lngPropulsion}
              options={LNG_PROPULSION}
              onChange={(lngPropulsion) => update({ lngPropulsion })}
              testId="select-lng-propulsion"
            />
            {v.dieselElectric && (
              <>
                {num("lngMotorOutputKw", "Motor çıkışı MPP", "input-lng-motor-output", {
                  unit: "kW",
                  large: true,
                })}
                {num("lngElectricEfficiency", "Elektrik verimi η", "input-lng-efficiency")}
              </>
            )}
            {input.paeMode === "formula" ? (
              <SelectField
                full
                label="Buharlaşan gaz (BOG) sistemi"
                value={input.lngBog}
                options={LNG_BOG}
                onChange={(lngBog) => update({ lngBog })}
                testId="select-lng-bog"
              />
            ) : (
              <p className="eedi-full eedi-hint">
                PAE manuel girildiği için BOG sisteminin gücünü de bu değere ekleyin.
              </p>
            )}
            {input.paeMode === "formula" && input.lngBog === "reliquefaction" && (
              <>
                {num("lngTankM3", "LNG tank kapasitesi", "input-lng-tank", {
                  unit: "m³",
                  large: true,
                  optional: true,
                })}
                {num("lngBorPctDay", "Buharlaşma oranı (BOR)", "input-lng-bor", { unit: "%/gün" })}
                {num("lngRreliq", "Yeniden sıvılaştırılan BOG oranı", "input-lng-rreliq", {
                  full: true,
                  hint: "0 ile 1 arasında",
                })}
              </>
            )}
          </div>
        </Section>
      )}

      {v.cruise && (
        <Section title="Sevk motorları">
          <div className="eedi-grid">
            {num("ptiRatedKw", "Toplam anma gücü", "input-pti", { unit: "kW", large: true })}
            {num("generatorEfficiency", "Jeneratör verimi ηGen", "input-generator-efficiency")}
          </div>
        </Section>
      )}

      {v.dieselElectric && (
        <Section title="Jeneratör makineleri (sevk)">
          <FuelFields
            spec={input.mainEngines[0] ?? input.aux}
            onChange={(patch) => {
              if (input.mainEngines.length === 0) {
                update({ mainEngines: [{ ...input.aux, ...patch, mcrKw: 0 }] });
              } else {
                updateEngine(0, patch);
              }
            }}
            point="%75 MCR"
            testId="main-0"
          />
        </Section>
      )}

      {v.engineList && (
        <Section title={input.mainEngines.length > 1 ? "Ana makineler" : "Ana makine"}>
          <div className="eedi-engines">
            {input.mainEngines.map((engine, index) => (
              <div key={index} data-testid={`group-engine-${index}`}>
                {input.mainEngines.length > 1 && (
                  <div className="eedi-item-heading">
                    <h3>Makine {index + 1}</h3>
                    <button
                      type="button"
                      className="eedi-remove"
                      aria-label={`Makine ${index + 1} kaldır`}
                      data-testid={`button-remove-engine-${index}`}
                      onClick={() => update({ mainEngines: input.mainEngines.filter((_, i) => i !== index) })}
                    >
                      Kaldır
                    </button>
                  </div>
                )}
                <NumberField
                  large
                  label="MCR (kurulu güç)"
                  unit="kW"
                  value={engine.mcrKw}
                  onChange={(mcrKw) => updateEngine(index, { mcrKw })}
                  testId={`input-mcr-${index}`}
                />
                <FuelFields
                  spec={engine}
                  onChange={(patch) => updateEngine(index, patch)}
                  point="%75 MCR"
                  testId={`main-${index}`}
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            className="eedi-button eedi-mt-lg"
            data-testid="button-add-engine"
            onClick={() => {
              const last = input.mainEngines[input.mainEngines.length - 1];
              update({
                mainEngines: [
                  ...input.mainEngines,
                  last ? { ...last } : { ...fuelSpec(input.aux.sfc), mcrKw: NaN },
                ],
              });
            }}
          >
            + Makine ekle
          </button>
        </Section>
      )}

      <Section title="Yardımcı makine ve PAE">
        <FuelFields
          spec={input.aux}
          onChange={(patch) => update({ aux: { ...input.aux, ...patch } })}
          point={v.cruise ? "%75 MCR" : "%50 MCR"}
          testId="aux"
        />
        <fieldset className="eedi-radio eedi-mt-lg">
          <legend>Yardımcı güç PAE</legend>
          <div>
            {(
              [
                ["formula", "Formülle"],
                ["manual", "Güç tablosundan"],
              ] as const
            ).map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name={`${nameId}-pae`}
                  checked={input.paeMode === value}
                  onChange={() => update({ paeMode: value })}
                  data-testid={`radio-pae-mode-${value}`}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <p className="eedi-hint">
            {input.paeMode === "formula"
              ? "MEPC.364(79) madde 2.2.5.6"
              : "Elektrik güç tablosundaki değer (EPT-EEDI)"}
          </p>
        </fieldset>
        {input.paeMode === "manual" && (
          <div className="eedi-mt-lg">
            {num("paeManualKw", "PAE", "input-pae-manual", { unit: "kW", large: true })}
          </div>
        )}
      </Section>

      {v.dimensions && (
        <Section title="Ana boyutlar">
          <Toggle
            label={v.generalCargo ? "Genel kargo fj faktörünü uygula" : "Ro-ro fj faktörünü uygula"}
            checked={dimensionsEnabled}
            onChange={(checked) =>
              update(v.generalCargo ? { applyFjGeneralCargo: checked } : { applyFjRoro: checked })
            }
            testId="toggle-fj-dimensions"
          />
          {dimensionsEnabled && (
            <div className="eedi-grid eedi-mt">
              {num("lpp", "Lpp", "input-lpp", { unit: "m" })}
              {num("bs", "Genişlik Bs", "input-bs", { unit: "m" })}
              {num("ds", "Draft ds", "input-ds", { unit: "m" })}
              {num("displacementM3", "Deplasman hacmi", "input-displacement", {
                unit: "m³",
                large: true,
              })}
            </div>
          )}
        </Section>
      )}

      <Advanced
        title="Düzeltme faktörleri"
        summary={factorSummary}
        active={activeFactors}
        testId="button-section-factors"
      >
        <SelectField
          full={!v.cb}
          label="Buz sınıfı"
          value={input.iceClass}
          options={ICE_CLASSES}
          onChange={(iceClass) => update({ iceClass })}
          testId="select-ice-class"
        />
        {v.cb && num("cb", "Blok katsayısı Cb", "input-cb")}
        {v.tanker && (
          <div className="eedi-full">
            <Toggle
              label="Mekik tanker"
              hint="Yedekli sevk sistemine sahip 80.000–160.000 DWT tankerler"
              checked={input.shuttleTanker}
              onChange={(shuttleTanker) => update({ shuttleTanker })}
              testId="toggle-shuttle"
            />
            <Toggle
              label="Kimyasal tanker"
              checked={input.chemicalTanker}
              onChange={(chemicalTanker) => update({ chemicalTanker })}
              testId="toggle-chemical"
            />
          </div>
        )}
        {v.gas && (
          <div className="eedi-full">
            <Toggle
              label="LNG taşıyan gaz taşıyıcı"
              hint="Doğrudan dizel sevk"
              checked={input.gasCarrierLng}
              onChange={(gasCarrierLng) => update({ gasCarrierLng })}
              testId="toggle-gas-lng"
            />
          </div>
        )}
        {v.cubic &&
          num(
            "cargoCubicM3",
            input.shipType === "bulk" ? "Kargo ambarı kapasitesi" : "Kargo tankı kapasitesi",
            "input-cargo-cubic",
            {
              unit: "m³",
              large: true,
              optional: true,
              full: true,
              hint:
                input.shipType === "bulk"
                  ? "DWT / kapasite oranı 0,55'in altındaysa fc uygulanır."
                  : "fc faktörü için gereklidir.",
            },
          )}
        {v.csr && (
          <div className="eedi-full">
            <Toggle
              label="Ortak Yapısal Kurallar (CSR)"
              checked={input.csr}
              onChange={(csr) => update({ csr })}
              testId="toggle-csr"
            />
          </div>
        )}
        {v.csr &&
          input.csr &&
          num("lightweight", "Boş gemi ağırlığı (LWT)", "input-lightweight", {
            unit: "t",
            large: true,
            optional: true,
            full: true,
          })}
        {v.dwt &&
          num("dwtReferenceDesign", "Referans tasarım DWT", "input-dwt-reference", {
            unit: "t",
            large: true,
            optional: true,
            full: true,
            hint: "Gönüllü yapısal güçlendirme varsa, güçlendirilmemiş tasarımın DWT değeri",
          })}
        {v.generalCargo && (
          <>
            <div className="eedi-full">
              <h3 className="eedi-subheading">Gemi vinçleri</h3>
              {input.cranes.length === 0 && <p className="eedi-hint">Vinç yok; vinçler için fl = 1.</p>}
              {input.cranes.map((crane, index) => (
                <div className="eedi-crane" key={index}>
                  <NumberField
                    label={`Vinç ${index + 1} SWL`}
                    unit="t"
                    value={crane.swl}
                    onChange={(swl) => updateCrane(index, { swl })}
                    testId={`input-crane-swl-${index}`}
                  />
                  <NumberField
                    label="Erişim"
                    unit="m"
                    value={crane.reach}
                    onChange={(reach) => updateCrane(index, { reach })}
                    testId={`input-crane-reach-${index}`}
                  />
                  <button
                    type="button"
                    className="eedi-remove"
                    aria-label={`Vinç ${index + 1} kaldır`}
                    data-testid={`button-remove-crane-${index}`}
                    onClick={() => update({ cranes: input.cranes.filter((_, i) => i !== index) })}
                  >
                    Kaldır
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="eedi-button eedi-mt"
                data-testid="button-add-crane"
                onClick={() =>
                  update({
                    cranes: [
                      ...input.cranes,
                      { ...(input.cranes[input.cranes.length - 1] ?? { swl: 40, reach: 25 }) },
                    ],
                  })
                }
              >
                + Vinç ekle
              </button>
            </div>
            {num("fSideloader", "Yandan yükleyici faktörü", "input-f-sideloader", {
              hint: "Yoksa 1",
            })}
            {num("fRoroRamp", "Ro-ro rampası faktörü", "input-f-roro-ramp", { hint: "Yoksa 1" })}
          </>
        )}
      </Advanced>

      {!v.cruise && (
        <Advanced
          title={v.engineList ? "Şaft jeneratörü, şaft motoru, güç sınırlaması" : "Şaft motoru"}
          summary={
            v.engineList ? "PTO, PTI ve doğrulanmış sevk gücü sınırı" : "PTI anma gücü ve jeneratör verimi"
          }
          active={activePower}
          testId="button-section-power"
        >
          {v.engineList && (
            <>
              {num("ptoRatedKw", "Şaft jeneratörü (PTO) anma elektrik çıkışı", "input-pto", {
                unit: "kW",
                large: true,
                optional: true,
                full: true,
                hint:
                  input.limitedPowerKw > 0
                    ? "Güç sınırlaması girildiği için PTO düşümü kullanılmıyor."
                    : undefined,
              })}
              {num("limitedPowerKw", "Sınırlandırılmış sevk gücü", "input-limited-power", {
                unit: "kW",
                large: true,
                optional: true,
                full: true,
                hint: "Doğrulanmış teknik sınırlama varsa girin (PTO seçenek 2)",
              })}
            </>
          )}
          {num("ptiRatedKw", "Şaft motoru (PTI) anma güç tüketimi", "input-pti", {
            unit: "kW",
            large: true,
            optional: true,
            full: true,
          })}
          {input.ptiRatedKw > 0 &&
            num("generatorEfficiency", "Jeneratör verimi ηGen", "input-generator-efficiency", {
              full: true,
            })}
        </Advanced>
      )}

      <Advanced
        title="Yenilikçi enerji verimliliği"
        summary="Rüzgâr destekli sevk, atık ısı, güneş enerjisi vb."
        active={[input.peffKw > 0, input.paeEffKw > 0].filter(Boolean).length}
        testId="button-section-innovative"
      >
        {num("peffKw", "Ana makine güç azaltımı Peff", "input-peff", {
          unit: "kW",
          large: true,
          optional: true,
        })}
        {num("paeEffKw", "Yardımcı güç azaltımı PAEeff", "input-pae-eff", {
          unit: "kW",
          large: true,
          optional: true,
        })}
        {num("feff", "Kullanılabilirlik faktörü feff", "input-feff", { full: true })}
      </Advanced>
    </form>
  );
}
