"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import logo from "@/components/ice-power/arti-logo.png";
import { ArrowLeft, Printer, RotateCcw } from "@/components/ice-power/controls";
import {
  BOUNDARY_LABELS,
  SURFACES,
  calculateSaunders,
  defaultCoefficient,
  defaultInput,
  toF,
  type Boundary,
  type SaundersInput,
  type SurfaceId,
} from "@/lib/saunders/calculation";
import "./saunders.css";

function fmt(n: number, digits = 1): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: digits });
}

function temperature(c: number): string {
  return `${fmt(c)} °C (${fmt(toF(c))} °F)`;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section-card">
      <h3 className="section-card__header">{title}</h3>
      <div>{children}</div>
    </section>
  );
}

function NumberField({
  id,
  label,
  description,
  value,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  description?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="saunders-field">
      <label htmlFor={`saunders-${id}`}>{label}</label>
      {description && <p id={`saunders-${id}-description`}>{description}</p>}
      <input
        id={`saunders-${id}`}
        type="number"
        step="any"
        value={value}
        disabled={disabled}
        aria-describedby={description ? `saunders-${id}-description` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function SelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="saunders-field">
      <label htmlFor={`saunders-${id}`}>{label}</label>
      <select
        id={`saunders-${id}`}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function Row({ label, value, id }: { label: string; value: ReactNode; id?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd data-testid={id}>{value}</dd>
    </div>
  );
}

type StringKey = {
  [K in keyof SaundersInput]: SaundersInput[K] extends string ? K : never;
}[keyof SaundersInput];

export function SaundersCalculator() {
  const [input, setInput] = useState<SaundersInput>(defaultInput);
  const calculation = useMemo(() => calculateSaunders(input), [input]);
  const r = calculation.ok ? calculation.result : null;

  function set<K extends keyof SaundersInput>(key: K, value: SaundersInput[K]) {
    setInput((prev) => ({ ...prev, [key]: value }));
  }

  function number(
    key: StringKey,
    label: string,
    description?: string,
  ) {
    return (
      <NumberField
        id={key}
        label={label}
        description={description}
        value={input[key] as string}
        onChange={(value) => set(key, value as SaundersInput[typeof key])}
      />
    );
  }

  function changeSurface(
    id: SurfaceId,
    patch: Partial<SaundersInput["surfaces"][SurfaceId]>,
  ) {
    setInput((prev) => ({
      ...prev,
      surfaces: {
        ...prev.surfaces,
        [id]: { ...prev.surfaces[id], ...patch },
      },
    }));
  }

  function changeOil(oil: SaundersInput["oil"]) {
    setInput((prev) => {
      if (oil === "custom" && prev.oil === "bachequero" && r) {
        const o = r.filmOil;
        return {
          ...prev,
          oil,
          density: String(Number(o.density.toFixed(2))),
          specificHeat: String(Number(o.specificHeat.toFixed(4))),
          conductivity: String(Number(o.conductivity.toFixed(4))),
          viscosity: String(Number(o.viscosity.toFixed(3))),
          expansion: String(Number(o.expansion.toFixed(7))),
        };
      }
      return { ...prev, oil };
    });
  }

  const L = Number(input.length);
  const B = Number(input.breadth);
  const H = Number(input.height);
  const area = (id: SurfaceId) =>
    id === "deck" || id === "bottom"
      ? L * B
      : id === "port" || id === "starboard"
        ? L * H
        : B * H;

  return (
    <div className="saunders-app" lang="en">
      <header className="saunders-header">
        <div className="saunders-header-inner">
          <div className="saunders-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo.src} alt="ARTI Engineering" className="saunders-logo" />
            <div>
              <h1>Tank Heat Loss — Saunders</h1>
              <p>Cargo tank heat loss, heating power and NS. 34 heating coils</p>
            </div>
          </div>
          <nav aria-label="Navigation" className="saunders-actions no-print">
            <Link href="/" className="saunders-home">
              <ArrowLeft />
              Home
            </Link>
            <button
              type="button"
              className="saunders-button"
              onClick={() => setInput(defaultInput())}
            >
              <RotateCcw />
              Reset
            </button>
            <button
              type="button"
              className="saunders-button saunders-button-primary"
              disabled={!r}
              onClick={() => window.print()}
            >
              <Printer />
              Print
            </button>
          </nav>
        </div>
      </header>

      <div className="saunders-content">
        <h1 className="saunders-print-title">Tank Heat Loss — Saunders</h1>
        <p className="saunders-intro">
          Calculate heat loss through each tank surface, the power needed to maintain or raise
          the cargo temperature, and the required steam heating coil.
        </p>
        <div className="saunders-rules">
          <strong>R. J. Saunders — Heat Losses from Oil-tanker Cargoes</strong> · Appendix:
          heating rate from BSRA Report NS. 34. Default coefficients cover the most severe
          conditions for heavy crude oils; coefficients can be edited to use average values.
        </div>

        <div className="saunders-layout">
          <div className="saunders-inputs">
            <section className="calculator-phase">
              <div className="calculator-phase__body">
                <Section title="Tank and ambient conditions">
                  {number("length", "Tank length L (m)")}
                  {number("breadth", "Tank breadth B (m)")}
                  {number("height", "Tank height H (m)")}
                  {number(
                    "fill",
                    "Cargo fill (%)",
                    "Determines cargo volume. Heat loss is calculated over the full tank surfaces.",
                  )}
                  {number(
                    "cargoTemperature",
                    input.mode === "heat"
                      ? "Target cargo temperature (°C)"
                      : "Cargo temperature (°C)",
                  )}
                  {number("airTemperature", "Air temperature (°C)")}
                  {number("seaTemperature", "Sea temperature (°C)")}
                </Section>

                <Section title="Tank surfaces">
                  <p className="saunders-note saunders-full">
                    An empty adjacent tank is assumed to be at the mean of the cargo and sea
                    temperatures. For a bottom above an empty double-bottom tank, the empty-tank
                    coefficient is applied by analogy.
                  </p>
                  {SURFACES.map(({ id, name }) => {
                    const s = input.surfaces[id];
                    const a = area(id);
                    return (
                      <div className="saunders-surface" key={id}>
                        <div className="saunders-surface-heading">
                          <span>{name}</span>
                          <span>{a > 0 && Number.isFinite(a) ? `${fmt(a, 2)} m²` : "—"}</span>
                        </div>
                        <SelectField<Boundary>
                          id={`${id}-boundary`}
                          label={`${name} — adjacent space`}
                          value={s.boundary}
                          options={(Object.keys(BOUNDARY_LABELS) as Boundary[]).map((value) => ({
                            value,
                            label: BOUNDARY_LABELS[value],
                          }))}
                          onChange={(boundary) =>
                            changeSurface(id, {
                              boundary,
                              coefficient: defaultCoefficient(id, boundary),
                            })
                          }
                        />
                        <NumberField
                          id={`${id}-coefficient`}
                          label={`${name} — U (W/(m²·K))`}
                          value={s.boundary === "same" ? "0" : s.coefficient}
                          disabled={s.boundary === "same"}
                          onChange={(coefficient) => changeSurface(id, { coefficient })}
                        />
                        {s.boundary === "custom" && (
                          <NumberField
                            id={`${id}-temperature`}
                            label={`${name} — adjacent temperature (°C)`}
                            value={s.customTemperature}
                            onChange={(customTemperature) =>
                              changeSurface(id, { customTemperature })
                            }
                          />
                        )}
                      </div>
                    );
                  })}
                </Section>

                <Section title="Cargo heating and oil properties">
                  <SelectField
                    id="mode"
                    label="Operating condition"
                    value={input.mode}
                    onChange={(v) => set("mode", v)}
                    options={[
                      { value: "maintain", label: "Maintain cargo temperature" },
                      { value: "heat", label: "Raise cargo temperature" },
                    ]}
                  />
                  <SelectField
                    id="oil"
                    label="Oil properties"
                    value={input.oil}
                    onChange={changeOil}
                    options={[
                      { value: "bachequero", label: "Bachequero crude — Saunders, test 2" },
                      { value: "custom", label: "Enter oil properties" },
                    ]}
                  />
                  {input.mode === "heat" && (
                    <>
                      {number("initialTemperature", "Initial cargo temperature (°C)")}
                      {number("heatingTime", "Heating time (h)")}
                      <p className="saunders-note saunders-full">
                        During heating, heat losses and coil performance are evaluated at the
                        mean of the initial and target temperatures, as in Saunders Table I.
                      </p>
                    </>
                  )}
                  {input.oil === "custom" ? (
                    <>
                      {number("density", "Oil density (kg/m³)")}
                      {number("specificHeat", "Oil specific heat (kJ/(kg·K))")}
                      {input.coilMethod === "properties" && (
                        <>
                          {number("conductivity", "Oil thermal conductivity (W/(m·K))")}
                          {number(
                            "viscosity",
                            "Oil kinematic viscosity (cSt)",
                            "Evaluate coil properties at the mean film temperature.",
                          )}
                          {number("expansion", "Volumetric expansion coefficient (1/K)")}
                        </>
                      )}
                    </>
                  ) : (
                    <p className="saunders-note saunders-full">
                      Temperature-dependent properties from Saunders, p. 414. Cargo mass and
                      heating power use the mean bulk temperature; coil properties use the mean
                      film temperature.
                    </p>
                  )}
                </Section>

                <Section title="Heating coil — NS. 34">
                  {number(
                    "steamPressure",
                    "Steam pressure (lb/in² gauge)",
                    "Saturated steam. Saunders Fig. 18 covers 60–200 lb/in².",
                  )}
                  <SelectField
                    id="coilMethod"
                    label="Coil calculation method"
                    value={input.coilMethod}
                    onChange={(v) => set("coilMethod", v)}
                    options={[
                      { value: "properties", label: "Calculate from oil properties" },
                      { value: "chart", label: "Use chart factors A and B" },
                    ]}
                  />
                  {input.coilMethod === "chart" && (
                    <>
                      {number(
                        "factorA",
                        "Factor A",
                        "Read from Fig. 17 at the mean film temperature.",
                      )}
                      <SelectField
                        id="factorBMode"
                        label="Factor B"
                        value={input.factorBMode}
                        onChange={(v) => set("factorBMode", v)}
                        options={[
                          { value: "calculate", label: "Calculate from temperature difference" },
                          { value: "manual", label: "Enter value from Fig. 18" },
                        ]}
                      />
                      {input.factorBMode === "manual" &&
                        number("factorB", "Factor B value", "Read from Fig. 18.")}
                    </>
                  )}
                  {number("pipeDiameter", "Coil pipe outside diameter (mm)")}
                  {number(
                    "parallelCoils",
                    "Number of parallel coils",
                    "Divides the total coil length into equal lengths.",
                  )}
                  <div className="saunders-field saunders-full">
                    <label className="saunders-check">
                      <input
                        id="saunders-condensate"
                        type="checkbox"
                        checked={input.condensate}
                        onChange={(e) => set("condensate", e.target.checked)}
                      />
                      Include condensate-cooling section
                    </label>
                  </div>
                  {input.condensate && (
                    <>
                      {number("condensateTemperature", "Condensate discharge temperature (°C)")}
                      {number(
                        "condensateCoefficient",
                        "Condensate U (W/(m²·K))",
                        "Select from Saunders Fig. 14 for the condensate flow. Default: 9.5 Btu/(ft²·h·°F).",
                      )}
                    </>
                  )}
                </Section>
              </div>
            </section>
          </div>

          <aside className="saunders-aside" aria-label="Heating power summary">
            <div className="saunders-summary" aria-live="polite">
              <h2>Required heating power</h2>
              {r ? (
                <>
                  <p className="saunders-summary-main">
                    <span data-testid="summary-power">{fmt(r.requiredPower)}</span>
                    <small>kW</small>
                  </p>
                  <p className="saunders-summary-note">Live result · updates as you type</p>
                  <dl>
                    <div>
                      <dt>Tank heat loss</dt>
                      <dd>{fmt(r.heatLoss)} <small>kW</small></dd>
                    </div>
                    <div>
                      <dt>Cargo heating</dt>
                      <dd>{fmt(r.heatingPower)} <small>kW</small></dd>
                    </div>
                    <div>
                      <dt>Total coil area</dt>
                      <dd>{fmt(r.totalCoilArea, 2)} <small>m²</small></dd>
                    </div>
                    <div>
                      <dt>Total coil length</dt>
                      <dd>{fmt(r.totalCoilLength)} <small>m</small></dd>
                    </div>
                    <div>
                      <dt>Steam consumption</dt>
                      <dd>{fmt(r.steamFlow, 0)} <small>kg/h</small></dd>
                    </div>
                  </dl>
                </>
              ) : (
                <p className="saunders-summary-empty">Correct the input values to calculate.</p>
              )}
            </div>
          </aside>
        </div>

        <section className="calculator-phase" aria-label="Calculation results">
          <div className="calculator-phase__header">
            <h2 className="calculator-phase__title">Results</h2>
          </div>
          {!calculation.ok ? (
            <div className="saunders-error" role="alert">
              <strong>Cannot calculate — fix the following:</strong>
              <ul>
                {calculation.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="calculator-phase__body">
              {calculation.result.warnings.length > 0 && (
                <ul className="saunders-warnings">
                  {calculation.result.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
              <Section title="Heat loss by surface">
                <p className="saunders-formula">
                  Q = Σ Uⱼ Aⱼ (T<sub>cargo</sub> − T<sub>j</sub>)
                </p>
                <div className="saunders-table-wrap">
                  <table className="saunders-table" data-testid="surface-results">
                    <thead>
                      <tr>
                        <th scope="col">Surface</th>
                        <th scope="col" className="saunders-numeric">Area (m²)</th>
                        <th scope="col" className="saunders-numeric saunders-secondary">U (W/(m²·K))</th>
                        <th scope="col" className="saunders-numeric saunders-secondary">Adjacent (°C)</th>
                        <th scope="col" className="saunders-numeric saunders-secondary">ΔT (K)</th>
                        <th scope="col" className="saunders-numeric">Heat loss (kW)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {calculation.result.surfaces.map((s) => (
                        <tr key={s.id} data-surface={s.id}>
                          <td>
                            {s.name}
                            <div className="saunders-note">{BOUNDARY_LABELS[s.boundary]}</div>
                          </td>
                          <td className="saunders-numeric">{fmt(s.area, 2)}</td>
                          <td className="saunders-numeric saunders-secondary">{fmt(s.coefficient, 3)}</td>
                          <td className="saunders-numeric saunders-secondary">{fmt(s.externalTemperature, 2)}</td>
                          <td className="saunders-numeric saunders-secondary">{fmt(s.delta, 2)}</td>
                          <td className="saunders-numeric">{fmt(s.heatKw, 2)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tbody>
                      <tr>
                        <td>Total</td>
                        <td className="saunders-numeric">{fmt(calculation.result.totalArea, 2)}</td>
                        <td className="saunders-secondary" />
                        <td className="saunders-secondary" />
                        <td className="saunders-secondary" />
                        <td className="saunders-numeric" data-testid="heat-loss">
                          {fmt(calculation.result.heatLoss, 2)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Section>

              <div className="saunders-results">
                <Section title="Heating power">
                  <p className="saunders-formula">
                    Q<sub>required</sub> = Q<sub>loss</sub> + m c (T₂ − T₁) / t
                  </p>
                  <dl className="saunders-result-list">
                    <Row label="Tank heat loss" value={`${fmt(calculation.result.heatLoss, 2)} kW`} />
                    <Row
                      label="Heat loss in kcal/h"
                      value={`${fmt((calculation.result.heatLoss * 3600) / 4.1868, 0)} kcal/h`}
                    />
                    <Row label="Cargo volume" value={`${fmt(calculation.result.cargoVolume, 2)} m³`} />
                    <Row label="Cargo mass" value={`${fmt(calculation.result.mass / 1000, 2)} t`} />
                    <Row label="Bulk oil density" value={`${fmt(calculation.result.bulkOil.density, 2)} kg/m³`} />
                    <Row
                      label="Bulk oil specific heat"
                      value={`${fmt(calculation.result.bulkOil.specificHeat, 3)} kJ/(kg·K)`}
                    />
                    <Row label="Mean cargo temperature" value={temperature(calculation.result.bulkTemperature)} />
                    <Row
                      label="Empty adjacent tank temperature"
                      value={`${fmt(calculation.result.emptyTemperature, 2)} °C`}
                    />
                    {input.mode === "heat" && (
                      <Row
                        label="Energy to raise cargo temperature"
                        value={`${fmt(calculation.result.heatingEnergy / 3600, 1)} kWh`}
                      />
                    )}
                    <Row
                      id="heating-power"
                      label="Power to raise cargo temperature"
                      value={`${fmt(calculation.result.heatingPower, 2)} kW`}
                    />
                    <Row
                      id="required-power"
                      label="Required heating power"
                      value={`${fmt(calculation.result.requiredPower, 2)} kW`}
                    />
                    <Row
                      label="Required power per cargo volume"
                      value={`${fmt((calculation.result.requiredPower * 1000) / calculation.result.cargoVolume, 1)} W/m³`}
                    />
                  </dl>
                </Section>

                <Section title="Heating coil — NS. 34">
                  <p className="saunders-formula">
                    H = 0.23 (a g ρ c k² / ν)<sup>1/3</sup> θ<sup>4/3</sup> = A × B
                  </p>
                  <dl className="saunders-result-list">
                    <Row
                      label="Steam pressure (gauge)"
                      value={`${fmt(Number(input.steamPressure), 2)} lb/in² (${fmt(Number(input.steamPressure) * 0.0689476, 2)} bar)`}
                    />
                    <Row label="Steam / coil temperature" value={temperature(calculation.result.steamTemperature)} />
                    <Row label="Mean film temperature" value={temperature(calculation.result.filmTemperature)} />
                    {input.coilMethod === "properties" && (
                      <>
                        <Row label="Film density" value={`${fmt(calculation.result.filmOil.density, 2)} kg/m³`} />
                        <Row
                          label="Film specific heat"
                          value={`${fmt(calculation.result.filmOil.specificHeat, 3)} kJ/(kg·K)`}
                        />
                        <Row
                          label="Film thermal conductivity"
                          value={`${fmt(calculation.result.filmOil.conductivity, 4)} W/(m·K)`}
                        />
                        <Row
                          label="Film kinematic viscosity"
                          value={`${fmt(calculation.result.filmOil.viscosity, 2)} cSt`}
                        />
                        <Row
                          label="Film expansion coefficient"
                          value={`${calculation.result.filmOil.expansion.toExponential(3)} 1/K`}
                        />
                      </>
                    )}
                    <Row id="factor-a" label="Factor A" value={fmt(calculation.result.factorA, 3)} />
                    <Row id="factor-b" label="Factor B" value={fmt(calculation.result.factorB, 1)} />
                    <Row
                      id="coil-flux"
                      label="Coil heat flux H"
                      value={`${fmt(calculation.result.flux, 0)} W/m² (${fmt(calculation.result.fluxBritish, 0)} Btu/(ft²·h))`}
                    />
                    <Row
                      id="steam-area"
                      label="Steam-condensing area"
                      value={`${fmt(calculation.result.steamArea, 2)} m²`}
                    />
                    <Row label="Steam-condensing length" value={`${fmt(calculation.result.steamLength, 1)} m`} />
                    {input.condensate && (
                      <>
                        <Row label="Heat from condensate" value={`${fmt(calculation.result.condensateHeat, 2)} kW`} />
                        <Row
                          id="condensate-area"
                          label="Condensate-cooling area"
                          value={`${fmt(calculation.result.condensateArea, 2)} m²`}
                        />
                        <Row
                          label="Condensate-cooling length"
                          value={`${fmt(calculation.result.condensateLength, 1)} m`}
                        />
                      </>
                    )}
                    <Row id="total-coil-area" label="Total coil area" value={`${fmt(calculation.result.totalCoilArea, 2)} m²`} />
                    <Row id="total-coil-length" label="Total coil length" value={`${fmt(calculation.result.totalCoilLength, 1)} m`} />
                    <Row label="Length per parallel coil" value={`${fmt(calculation.result.lengthPerCoil, 1)} m`} />
                    <Row label="Estimated steam consumption" value={`${fmt(calculation.result.steamFlow, 1)} kg/h`} />
                  </dl>
                  <p className="saunders-note" style={{ marginTop: 12 }}>
                    {input.condensate
                      ? "The required heat is divided between steam condensation and condensate cooling."
                      : "Coil area covers steam condensation only. Enable the condensate-cooling section if condensate is cooled inside the tank."}{" "}
                    Steam consumption assumes dry saturated steam.
                  </p>
                </Section>
              </div>

              <Section title="Method and limitations">
                <div style={{ display: "grid", gap: 10 }}>
                  <p className="saunders-note">
                    Saunders coefficients in Btu/(ft²·h·°F): deck 1.5, side shell exposed to sea
                    or air 3.3, bottom exposed to sea 1.5, and walls adjacent to empty tanks 0.8.
                    Conversion: 1 Btu/(ft²·h·°F) = 5.678 W/(m²·K).
                  </p>
                  <p className="saunders-note">
                    The coil surface is taken at the steam saturation temperature. Mean film
                    temperature t<sub>f</sub> = (t<sub>s</sub> + t<sub>b</sub>) / 2. Factor A uses
                    oil properties at the film temperature in British units, with g = 4.17 ×
                    10⁸ ft/h². Factor B = (t<sub>s</sub> − t<sub>b</sub>)<sup>4/3</sup>, with
                    temperatures in °F. Coil area = heat transferred / heat flux.
                  </p>
                  <p className="saunders-note">
                    The original tests covered heavy crude oils in single-hull wing tanks at
                    approximately 32–57 °C. No additional allowance is included for insulation,
                    structural heat transfer or safety margin. Calculate wing tanks and centre
                    tanks separately to distribute heating surfaces.
                  </p>
                </div>
              </Section>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
