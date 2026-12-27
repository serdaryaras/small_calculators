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
    "Ice class",
    v.tanker && "shuttle and chemical tankers",
    v.gas && "LNG cargo",
    input.shipType === "bulk" && "hold volume",
    v.csr && "CSR",
    v.dwt && "structural enhancement",
    v.generalCargo && "cranes and ramps",
  ]
    .filter(Boolean)
    .join(", ");

  const dimensionsEnabled = v.generalCargo ? input.applyFjGeneralCargo : input.applyFjRoro;

  return (
    <form aria-label="Ship data" onSubmit={(event) => event.preventDefault()}>
      <Section title="Ship">
        <div className="eedi-grid">
          <div className="eedi-field eedi-full">
            <label htmlFor={nameId}>Ship / project name</label>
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
            label="Ship type"
            value={input.shipType}
            options={SHIP_TYPES}
            onChange={(type) => onChange(changeShipType(input, type))}
            testId="select-ship-type"
          />
          <p className="eedi-full eedi-hint" data-testid="text-phase">
            {phaseDescription(input.shipType, input.dwt)}
          </p>
          {v.dwt && num("dwt", "DWT (deadweight)", "input-dwt", { unit: "t", large: true })}
          {v.gt && num("gt", "GT (gross tonnage)", "input-gt", { large: true })}
          {num("vref", "Reference speed (Vref)", "input-vref", { unit: "kn" })}
        </div>
      </Section>

      {v.lng && (
        <Section title="LNG propulsion system">
          <div className="eedi-grid">
            <SelectField
              full
              label="Propulsion type"
              value={input.lngPropulsion}
              options={LNG_PROPULSION}
              onChange={(lngPropulsion) => update({ lngPropulsion })}
              testId="select-lng-propulsion"
            />
            {v.dieselElectric && (
              <>
                {num("lngMotorOutputKw", "Motor output MPP", "input-lng-motor-output", {
                  unit: "kW",
                  large: true,
                })}
                {num("lngElectricEfficiency", "Electrical efficiency η", "input-lng-efficiency")}
              </>
            )}
            {input.paeMode === "formula" ? (
              <SelectField
                full
                label="Boil-off gas (BOG) system"
                value={input.lngBog}
                options={LNG_BOG}
                onChange={(lngBog) => update({ lngBog })}
                testId="select-lng-bog"
              />
            ) : (
              <p className="eedi-full eedi-hint">
                Since PAE is entered manually, include the power of the BOG system in this value.
              </p>
            )}
            {input.paeMode === "formula" && input.lngBog === "reliquefaction" && (
              <>
                {num("lngTankM3", "LNG tank capacity", "input-lng-tank", {
                  unit: "m³",
                  large: true,
                  optional: true,
                })}
                {num("lngBorPctDay", "Boil-off rate (BOR)", "input-lng-bor", { unit: "%/day" })}
                {num("lngRreliq", "Fraction of BOG reliquefied", "input-lng-rreliq", {
                  full: true,
                  hint: "Between 0 and 1",
                })}
              </>
            )}
          </div>
        </Section>
      )}

      {v.cruise && (
        <Section title="Propulsion motors">
          <div className="eedi-grid">
            {num("ptiRatedKw", "Total rated power", "input-pti", { unit: "kW", large: true })}
            {num("generatorEfficiency", "Generator efficiency ηGen", "input-generator-efficiency")}
          </div>
        </Section>
      )}

      {v.dieselElectric && (
        <Section title="Generator engines (propulsion)">
          <FuelFields
            spec={input.mainEngines[0] ?? input.aux}
            onChange={(patch) => {
              if (input.mainEngines.length === 0) {
                update({ mainEngines: [{ ...input.aux, ...patch, mcrKw: 0 }] });
              } else {
                updateEngine(0, patch);
              }
            }}
            point="75% MCR"
            testId="main-0"
          />
        </Section>
      )}

      {v.engineList && (
        <Section title={input.mainEngines.length > 1 ? "Main engines" : "Main engine"}>
          <div className="eedi-engines">
            {input.mainEngines.map((engine, index) => (
              <div key={index} data-testid={`group-engine-${index}`}>
                {input.mainEngines.length > 1 && (
                  <div className="eedi-item-heading">
                    <h3>Engine {index + 1}</h3>
                    <button
                      type="button"
                      className="eedi-remove"
                      aria-label={`Remove engine ${index + 1}`}
                      data-testid={`button-remove-engine-${index}`}
                      onClick={() => update({ mainEngines: input.mainEngines.filter((_, i) => i !== index) })}
                    >
                      Remove
                    </button>
                  </div>
                )}
                <NumberField
                  large
                  label="MCR (installed power)"
                  unit="kW"
                  value={engine.mcrKw}
                  onChange={(mcrKw) => updateEngine(index, { mcrKw })}
                  testId={`input-mcr-${index}`}
                />
                <FuelFields
                  spec={engine}
                  onChange={(patch) => updateEngine(index, patch)}
                  point="75% MCR"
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
            + Add engine
          </button>
        </Section>
      )}

      <Section title="Auxiliary engine and PAE">
        <FuelFields
          spec={input.aux}
          onChange={(patch) => update({ aux: { ...input.aux, ...patch } })}
          point={v.cruise ? "75% MCR" : "50% MCR"}
          testId="aux"
        />
        <fieldset className="eedi-radio eedi-mt-lg">
          <legend>Auxiliary power PAE</legend>
          <div>
            {(
              [
                ["formula", "Formula"],
                ["manual", "Power table"],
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
              ? "MEPC.364(79) paragraph 2.2.5.6"
              : "Value from the electrical power table (EPT-EEDI)"}
          </p>
        </fieldset>
        {input.paeMode === "manual" && (
          <div className="eedi-mt-lg">
            {num("paeManualKw", "PAE", "input-pae-manual", { unit: "kW", large: true })}
          </div>
        )}
      </Section>

      {v.dimensions && (
        <Section title="Main dimensions">
          <Toggle
            label={v.generalCargo ? "Apply general cargo fj factor" : "Apply ro-ro fj factor"}
            checked={dimensionsEnabled}
            onChange={(checked) =>
              update(v.generalCargo ? { applyFjGeneralCargo: checked } : { applyFjRoro: checked })
            }
            testId="toggle-fj-dimensions"
          />
          {dimensionsEnabled && (
            <div className="eedi-grid eedi-mt">
              {num("lpp", "Lpp", "input-lpp", { unit: "m" })}
              {num("bs", "Breadth Bs", "input-bs", { unit: "m" })}
              {num("ds", "Draft ds", "input-ds", { unit: "m" })}
              {num("displacementM3", "Displacement volume", "input-displacement", {
                unit: "m³",
                large: true,
              })}
            </div>
          )}
        </Section>
      )}

      <Advanced
        title="Correction factors"
        summary={factorSummary}
        active={activeFactors}
        testId="button-section-factors"
      >
        <SelectField
          full={!v.cb}
          label="Ice class"
          value={input.iceClass}
          options={ICE_CLASSES}
          onChange={(iceClass) => update({ iceClass })}
          testId="select-ice-class"
        />
        {v.cb && num("cb", "Block coefficient Cb", "input-cb")}
        {v.tanker && (
          <div className="eedi-full">
            <Toggle
              label="Shuttle tanker"
              hint="Tankers of 80,000–160,000 DWT with redundant propulsion"
              checked={input.shuttleTanker}
              onChange={(shuttleTanker) => update({ shuttleTanker })}
              testId="toggle-shuttle"
            />
            <Toggle
              label="Chemical tanker"
              checked={input.chemicalTanker}
              onChange={(chemicalTanker) => update({ chemicalTanker })}
              testId="toggle-chemical"
            />
          </div>
        )}
        {v.gas && (
          <div className="eedi-full">
            <Toggle
              label="Gas carrier carrying LNG"
              hint="Direct diesel propulsion"
              checked={input.gasCarrierLng}
              onChange={(gasCarrierLng) => update({ gasCarrierLng })}
              testId="toggle-gas-lng"
            />
          </div>
        )}
        {v.cubic &&
          num(
            "cargoCubicM3",
            input.shipType === "bulk" ? "Cargo hold capacity" : "Cargo tank capacity",
            "input-cargo-cubic",
            {
              unit: "m³",
              large: true,
              optional: true,
              full: true,
              hint:
                input.shipType === "bulk"
                  ? "fc applies when the DWT / capacity ratio is below 0.55."
                  : "Required for the fc factor.",
            },
          )}
        {v.csr && (
          <div className="eedi-full">
            <Toggle
              label="Common Structural Rules (CSR)"
              checked={input.csr}
              onChange={(csr) => update({ csr })}
              testId="toggle-csr"
            />
          </div>
        )}
        {v.csr &&
          input.csr &&
          num("lightweight", "Lightweight (LWT)", "input-lightweight", {
            unit: "t",
            large: true,
            optional: true,
            full: true,
          })}
        {v.dwt &&
          num("dwtReferenceDesign", "Reference design DWT", "input-dwt-reference", {
            unit: "t",
            large: true,
            optional: true,
            full: true,
            hint: "For voluntary structural enhancement, the DWT of the design without enhancement",
          })}
        {v.generalCargo && (
          <>
            <div className="eedi-full">
              <h3 className="eedi-subheading">Ship cranes</h3>
              {input.cranes.length === 0 && <p className="eedi-hint">No cranes; fl = 1 for cranes.</p>}
              {input.cranes.map((crane, index) => (
                <div className="eedi-crane" key={index}>
                  <NumberField
                    label={`Crane ${index + 1} SWL`}
                    unit="t"
                    value={crane.swl}
                    onChange={(swl) => updateCrane(index, { swl })}
                    testId={`input-crane-swl-${index}`}
                  />
                  <NumberField
                    label="Reach"
                    unit="m"
                    value={crane.reach}
                    onChange={(reach) => updateCrane(index, { reach })}
                    testId={`input-crane-reach-${index}`}
                  />
                  <button
                    type="button"
                    className="eedi-remove"
                    aria-label={`Remove crane ${index + 1}`}
                    data-testid={`button-remove-crane-${index}`}
                    onClick={() => update({ cranes: input.cranes.filter((_, i) => i !== index) })}
                  >
                    Remove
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
                + Add crane
              </button>
            </div>
            {num("fSideloader", "Side loader factor", "input-f-sideloader", {
              hint: "1 if not applicable",
            })}
            {num("fRoroRamp", "Ro-ro ramp factor", "input-f-roro-ramp", { hint: "1 if not applicable" })}
          </>
        )}
      </Advanced>

      {!v.cruise && (
        <Advanced
          title={v.engineList ? "Shaft generator, shaft motor, power limitation" : "Shaft motor"}
          summary={
            v.engineList ? "PTO, PTI and verified propulsion power limit" : "PTI rated power and generator efficiency"
          }
          active={activePower}
          testId="button-section-power"
        >
          {v.engineList && (
            <>
              {num("ptoRatedKw", "Shaft generator (PTO) rated electrical output", "input-pto", {
                unit: "kW",
                large: true,
                optional: true,
                full: true,
                hint:
                  input.limitedPowerKw > 0
                    ? "The PTO deduction is not used because a power limitation has been entered."
                    : undefined,
              })}
              {num("limitedPowerKw", "Limited propulsion power", "input-limited-power", {
                unit: "kW",
                large: true,
                optional: true,
                full: true,
                hint: "Enter a verified technical limitation, if applicable (PTO option 2)",
              })}
            </>
          )}
          {num("ptiRatedKw", "Shaft motor (PTI) rated power consumption", "input-pti", {
            unit: "kW",
            large: true,
            optional: true,
            full: true,
          })}
          {input.ptiRatedKw > 0 &&
            num("generatorEfficiency", "Generator efficiency ηGen", "input-generator-efficiency", {
              full: true,
            })}
        </Advanced>
      )}

      <Advanced
        title="Innovative energy efficiency"
        summary="Wind-assisted propulsion, waste heat, solar energy, etc."
        active={[input.peffKw > 0, input.paeEffKw > 0].filter(Boolean).length}
        testId="button-section-innovative"
      >
        {num("peffKw", "Main engine power reduction Peff", "input-peff", {
          unit: "kW",
          large: true,
          optional: true,
        })}
        {num("paeEffKw", "Auxiliary power reduction PAEeff", "input-pae-eff", {
          unit: "kW",
          large: true,
          optional: true,
        })}
        {num("feff", "Availability factor feff", "input-feff", { full: true })}
      </Advanced>
    </form>
  );
}
