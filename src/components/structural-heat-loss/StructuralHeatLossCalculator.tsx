"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import logo from "@/components/ice-power/arti-logo.png";
import { ArrowLeft, Printer, RotateCcw } from "@/components/ice-power/controls";
import {
  HEATING_FIELDS,
  SURFACE_TYPES,
  createSurface,
  defaultHeating,
  BOUNDARY_LABELS,
  type SurfaceBoundary,
  type FieldDef,
  type Surface,
  type SurfaceType,
} from "@/lib/structural-heat-loss/calculation";
import {
  CARGO_IDS,
  cargoDefaults,
  defaultTank,
  selectCargo,
  steelValue,
  type CargoChoice,
  type TankConditions,
} from "@/lib/structural-heat-loss/cargo";
import {
  SHARED_SURFACE_FIELDS,
  allowedSurfaceTypes,
  createPrismaticSurfaces,
  tankVolume,
  calculateTank,
  compareAllCargoes,
} from "@/lib/structural-heat-loss/shared";
import { CargoComparison, CargoProperties } from "./CargoComparison";
import { CARGO_TEMPERATURES } from "@/lib/structural-heat-loss/tno/comparison";
import "./structural-heat-loss.css";

function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  if (n !== 0 && Math.abs(n) < 0.0001) return n.toExponential(3);
  return n.toLocaleString("en-US", { maximumFractionDigits: digits });
}

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="structural-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function shiftDecimal(value: string, places: number): string {
  if (value.trim() === "" || !Number.isFinite(Number(value))) return value;
  const [mantissa, exponent = "0"] = String(Number(value)).split("e");
  return String(Number(`${mantissa}e${Number(exponent) + places}`));
}

// Store lengths in millimeters and keep the displayed unit stable while editing.
function LengthField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState<{ text: string; meters: boolean } | null>(null);
  const meters = draft ? draft.meters : value.trim() !== "" && Number(value) > 5000;
  const displayed = draft ? draft.text : meters ? shiftDecimal(value, -3) : value;

  useEffect(() => {
    const finish = () => setDraft(null);
    window.addEventListener("beforeprint", finish);
    return () => window.removeEventListener("beforeprint", finish);
  }, []);

  return (
    <div className="structural-field">
      <label htmlFor={id}>{meters ? label.replace(/\(mm\)$/, "(m)") : label}</label>
      <input
        id={id}
        type="number"
        step="any"
        value={displayed}
        onFocus={() => setDraft({ text: displayed, meters })}
        onChange={(e) => {
          const text = e.target.value;
          setDraft({ text, meters });
          onChange(meters ? shiftDecimal(text, 3) : text);
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  );
}

function SurfaceField(props: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return props.label.endsWith("(mm)") ? <LengthField {...props} /> : <NumberField {...props} />;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section-card">
      <h3 className="section-card__header">{title}</h3>
      <div>{children}</div>
    </section>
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


export function StructuralHeatLossCalculator() {
  const [surfaces, setSurfaces] = useState<Surface[]>(createPrismaticSurfaces);
  const [heating, setHeating] = useState(defaultHeating);
  const [tank, setTank] = useState<TankConditions>(defaultTank);
  const [open, setOpen] = useState<Record<number, boolean>>({ 1: true });
  const [resetCount, setResetCount] = useState(0);

  const calculation = useMemo(
    () => calculateTank(surfaces, heating, tank),
    [surfaces, heating, tank],
  );
  const comparison = useMemo(
    () => compareAllCargoes(surfaces, heating, tank),
    [surfaces, heating, tank],
  );
  const valid = calculation.errors.length === 0;

  useEffect(() => {
    const changed: HTMLDetailsElement[] = [];
    const before = () => {
      document
        .querySelectorAll<HTMLDetailsElement>(".structural-app details:not([open])")
        .forEach((element) => {
          changed.push(element);
          element.open = true;
        });
    };
    const after = () => {
      changed.splice(0).forEach((element) => {
        element.open = false;
      });
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  function updateSurface(id: number, update: (surface: Surface) => Surface) {
    setSurfaces((prev) => {
      const current = prev.find((s) => s.id === id);
      if (!current) return prev;
      const next = update(current);
      return prev.map((s) => {
        if (s.id === id) return next;
        if (id === 1 && s.id === 2) {
          return { ...next, id: 2, name: s.name, values: { ...next.values } };
        }
        return s;
      });
    });
  }

  function reset() {
    setSurfaces(createPrismaticSurfaces());
    setHeating(defaultHeating());
    setTank(defaultTank());
    setOpen({ 1: true });
    setResetCount((count) => count + 1);
  }

  const heatingFields = HEATING_FIELDS.filter(
    (field: FieldDef) =>
      !["final", "initial", "specificHeat", "density"].includes(field.key) &&
      !(field.key === "volume" && tank.volumeMode === "tank") &&
      (heating.mode === "heat" ||
        !["volume", "duration", "initial"].includes(field.key)),
  );

  return (
    <div className="structural-app" lang="en">
      <header className="structural-header">
        <div className="structural-header-inner">
          <div className="structural-brand">
            <img src={logo.src} alt="ARTI Engineering" className="structural-logo" />
            <div>
              <h1>Structural Tank Heat Loss</h1>
              <p>Tank surfaces, structural members and steam heating coils</p>
            </div>
          </div>
          <nav aria-label="Navigation" className="structural-actions no-print">
            <Link href="/" className="structural-home">
              <ArrowLeft />
              Home
            </Link>
            <button type="button" className="structural-button" onClick={reset}>
              <RotateCcw />
              Reset
            </button>
            <button
              type="button"
              className="structural-button structural-button-primary"
              disabled={!valid}
              onClick={() => window.print()}
            >
              <Printer />
              Print
            </button>
          </nav>
        </div>
      </header>

      <div className="structural-content">
        <h1 className="structural-print-title">Structural Tank Heat Loss</h1>
        <p className="structural-intro">
          Calculate heat loss through the six surfaces of a prismatic tank. All surfaces are
          added together automatically.
        </p>
        <div className="structural-rules">
          <strong>Method based on Nacettin Candan&apos;s lecture notes.</strong> One cargo and
          one set of thermal conditions apply to the whole tank. Surface areas are calculated
          from the tank dimensions.
        </div>

        <div className="structural-layout">
          <div className="structural-inputs">
            <section className="calculator-phase">
              <div className="calculator-phase__body">
                <Section title="Prismatic tank dimensions">
                  <div className="structural-panel-body" style={{ padding: 0 }}>
                    <NumberField
                      id="structural-tank-length"
                      label="Tank length L (m)"
                      value={tank.length}
                      onChange={(value) => setTank((prev) => ({ ...prev, length: value }))}
                    />
                    <NumberField
                      id="structural-tank-breadth"
                      label="Tank breadth B (m)"
                      value={tank.breadth}
                      onChange={(value) => setTank((prev) => ({ ...prev, breadth: value }))}
                    />
                    <NumberField
                      id="structural-tank-height"
                      label="Tank height H (m)"
                      value={tank.height}
                      onChange={(value) => setTank((prev) => ({ ...prev, height: value }))}
                    />
                    <div className="structural-field">
                      <span className="structural-field-label">Tank volume (m³)</span>
                      <output id="structural-tank-volume" className="structural-output">
                        {tankVolume(tank) > 0 ? fmt(tankVolume(tank)) : "—"}
                      </output>
                    </div>
                  </div>
                </Section>

                <Section title="Tank cargo and thermal conditions">
                  <div className="structural-panel-body" style={{ padding: 0 }}>
                    <div className="structural-field">
                      <label htmlFor="structural-cargo">Cargo</label>
                      <select
                        id="structural-cargo"
                        value={tank.cargo}
                        onChange={(e) =>
                          setTank((prev) => selectCargo(prev, e.target.value as CargoChoice))
                        }
                      >
                        {CARGO_IDS.map((id) => (
                          <option key={id} value={id}>
                            {cargoDefaults(id).label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="structural-field">
                      <span className="structural-field-label">Cargo temperature (°C)</span>
                      <output id="structural-common-temperature" className="structural-output">
                        {tank.temperature}
                      </output>
                    </div>
                    <NumberField
                      id="structural-sea"
                      label="Sea water temperature (°C)"
                      value={tank.sea}
                      onChange={(value) => setTank((prev) => ({ ...prev, sea: value }))}
                    />
                    <NumberField
                      id="structural-air"
                      label="Open air temperature (°C)"
                      value={tank.air}
                      onChange={(value) => setTank((prev) => ({ ...prev, air: value }))}
                    />
                  </div>
                </Section>

                <Section title="Tank surfaces">
                  {surfaces.map((s, index) => {
                    const r = calculation.results[index];
                    return (
                      <details
                        className="structural-panel"
                        key={s.id}
                        open={!!open[s.id]}
                        onToggle={(e) => {
                          const isOpen = e.currentTarget.open;
                          setOpen((prev) =>
                            !!prev[s.id] === isOpen ? prev : { ...prev, [s.id]: isOpen },
                          );
                        }}
                        data-surface-panel={s.id}
                      >
                        <summary>
                          <span className="structural-panel-title">
                            {index + 1}. {s.name.trim() || SURFACE_TYPES[s.type].label}
                          </span>
                          <span className="structural-panel-value">
                            {SURFACE_TYPES[s.type].label} · {r.errors.length ? "Check inputs" : `${fmt(r.heat)} kW`}
                          </span>
                        </summary>
                        <div className="structural-panel-body">
                          {s.id === 2 ? (
                            <p className="structural-note structural-full">
                              Uses the same settings as the port side. Edit the port side to
                              change both surfaces.
                            </p>
                          ) : (
                          <>
                          {allowedSurfaceTypes(s.id).length > 1 && (
                          <div className="structural-field">
                            <label htmlFor={`structural-${s.id}-type`}>Surface type</label>
                            <select
                              id={`structural-${s.id}-type`}
                              value={s.type}
                              onChange={(e) => {
                                const type = e.target.value as SurfaceType;
                                updateSurface(s.id, (prev) => {
                                  const next = createSurface(prev.id, type);
                                  next.name = prev.name;
                                  next.boundary = prev.boundary;
                                  next.adjacentTemperature = prev.adjacentTemperature;
                                  next.cofferdamTemperature = prev.cofferdamTemperature;
                                  return next;
                                });
                              }}
                            >
                              {allowedSurfaceTypes(s.id).map((type) => (
                                <option key={type} value={type}>
                                  {SURFACE_TYPES[type].label}
                                </option>
                              ))}
                            </select>
                          </div>
                          )}
                          <div className="structural-field">
                            <label htmlFor={`structural-${s.id}-boundary`}>Adjacent environment</label>
                            <select
                              id={`structural-${s.id}-boundary`}
                              value={s.boundary ?? "sea"}
                              onChange={(e) => {
                                const boundary = e.target.value as SurfaceBoundary;
                                updateSurface(s.id, (prev) => ({ ...prev, boundary }));
                              }}
                            >
                              {(s.id === 5
                                ? (["air", "cofferdam"] as SurfaceBoundary[])
                                : (Object.keys(BOUNDARY_LABELS) as SurfaceBoundary[])
                              ).map((boundary) => (
                                <option key={boundary} value={boundary}>
                                  {BOUNDARY_LABELS[boundary]}
                                </option>
                              ))}
                            </select>
                          </div>
                          {s.boundary === "cofferdam" && (
                            <NumberField
                              id={`structural-${s.id}-cofferdam`}
                              label={
                                s.id === 3
                                  ? "Forward cofferdam temperature (°C)"
                                  : s.id === 4
                                    ? "Aft cofferdam temperature (°C)"
                                    : s.id === 5
                                      ? "Deck cofferdam temperature (°C)"
                                      : "Cofferdam temperature (°C)"
                              }
                              value={s.cofferdamTemperature ?? ""}
                              onChange={(value) =>
                                updateSurface(s.id, (prev) => ({
                                  ...prev,
                                  cofferdamTemperature: value,
                                }))
                              }
                            />
                          )}
                          {s.boundary === "adjacent" && (
                            <NumberField
                              id={`structural-${s.id}-adjacent`}
                              label="Adjacent tank temperature (°C)"
                              value={s.adjacentTemperature ?? ""}
                              onChange={(value) =>
                                updateSurface(s.id, (prev) => ({
                                  ...prev,
                                  adjacentTemperature: value,
                                }))
                              }
                            />
                          )}
                          {SURFACE_TYPES[s.type].fields.filter(
                            (field) =>
                              !SHARED_SURFACE_FIELDS.has(field.key) &&
                              !(field.key === "speed" && s.boundary === "cofferdam"),
                          ).map((field) => (
                            <SurfaceField
                              key={`${s.type}-${field.key}-${resetCount}`}
                              id={`structural-${s.id}-${field.key}`}
                              label={field.label}
                              value={s.values[field.key]}
                              onChange={(value) =>
                                updateSurface(s.id, (prev) => ({
                                  ...prev,
                                  values: { ...prev.values, [field.key]: value },
                                }))
                              }
                            />
                          ))}
                          </>
                          )}
                        </div>
                      </details>
                    );
                  })}

                </Section>

                <Section title="Cargo heating and steam coil">
                  <label className="structural-check">
                    <input
                      id="structural-heating-enabled"
                      type="checkbox"
                      checked={heating.enabled}
                      onChange={(e) =>
                        setHeating((prev) => ({ ...prev, enabled: e.target.checked }))
                      }
                    />
                    Include heating power and coil calculation
                  </label>
                  {heating.enabled && (
                    <>
                      <div className="structural-field">
                        <label htmlFor="structural-heating-mode">Operating condition</label>
                        <select
                          id="structural-heating-mode"
                          value={heating.mode}
                          onChange={(e) =>
                            setHeating((prev) => ({
                              ...prev,
                              mode: e.target.value as "heat" | "maintain",
                            }))
                          }
                        >
                          <option value="heat">Raise cargo temperature</option>
                          <option value="maintain">Maintain cargo temperature</option>
                        </select>
                      </div>
                      {heating.mode === "heat" && (
                        <div className="structural-field">
                          <label htmlFor="structural-volume-mode">Cargo volume</label>
                          <select
                            id="structural-volume-mode"
                            value={tank.volumeMode}
                            onChange={(e) => {
                              const mode = e.target.value as TankConditions["volumeMode"];
                              if (mode === "manual" && tankVolume(tank) > 0) {
                                setHeating((prev) => ({
                                  ...prev,
                                  values: { ...prev.values, volume: String(tankVolume(tank)) },
                                }));
                              }
                              setTank((prev) => ({ ...prev, volumeMode: mode }));
                            }}
                          >
                            <option value="tank">
                              Full tank volume ({tankVolume(tank) > 0 ? fmt(tankVolume(tank)) : "—"}) m³
                            </option>
                            <option value="manual">Enter cargo volume</option>
                          </select>
                        </div>
                      )}
                      {heating.mode === "heat" && (
                        <p className="structural-note" id="structural-heating-temperatures">
                          {String(CARGO_TEMPERATURES[tank.cargo].voyage) === tank.temperature
                            ? `Voyage and unloading temperatures are both ${tank.temperature} °C. The heating power covers heat loss only.`
                            : `Heating from ${CARGO_TEMPERATURES[tank.cargo].voyage} °C (voyage) to ${tank.temperature} °C (unloading), using TNO reference temperatures.`}
                        </p>
                      )}
                      <div className="structural-panel-body" style={{ padding: 0 }}>
                        {heatingFields.map((field) => (
                          <SurfaceField
                            key={`${field.key}-${resetCount}`}
                            id={`structural-heating-${field.key}`}
                            label={
                              heating.mode === "maintain" && field.key === "final"
                                ? "Maintained cargo temperature (°C)"
                                : field.label
                            }
                            value={heating.values[field.key]}
                            onChange={(value) =>
                              setHeating((prev) => ({
                                ...prev,
                                values: { ...prev.values, [field.key]: value },
                              }))
                            }
                          />
                        ))}
                      </div>
                    </>
                  )}
                </Section>
                <details className="structural-details" id="structural-advanced" style={{ marginTop: 0 }}>
                  <summary>Advanced material properties</summary>
                  <div style={{ display: "flex", flexDirection: "column", gap: 20, paddingTop: 16 }}>
                  <div className="structural-panel-body" style={{ padding: 0 }}>
                    <div className="structural-field">
                      <label htmlFor="structural-steel-mode">Steel</label>
                      <select
                        id="structural-steel-mode"
                        value={tank.steelMode}
                        onChange={(e) => {
                          const mode = e.target.value as TankConditions["steelMode"];
                          setTank((prev) => ({
                            ...prev,
                            steelMode: mode,
                            steel: mode === "custom" ? steelValue(prev) : prev.steel,
                          }));
                        }}
                      >
                        <option value="eurocode">Carbon steel — EN 1993-1-2</option>
                        <option value="custom">Enter steel conductivity</option>
                      </select>
                    </div>
                    {tank.steelMode === "custom" ? (
                      <NumberField
                        id="structural-steel"
                        label="Steel conductivity (W/(m·K))"
                        value={tank.steel}
                        onChange={(value) => setTank((prev) => ({ ...prev, steel: value }))}
                      />
                    ) : (
                      <div className="structural-field">
                        <span className="structural-field-label">Steel conductivity (W/(m·K))</span>
                        <output id="structural-steel-value" className="structural-output">
                          {steelValue(tank)}
                        </output>
                      </div>
                    )}
                  </div>
                  <CargoProperties tank={tank} />
                  </div>
                </details>

              </div>
            </section>
          </div>

          <aside className="structural-aside" aria-label="Heat loss summary">
            <div className="structural-summary" aria-live="polite">
              <h2>Total heat loss</h2>
              {valid ? (
                <>
                  <p className="structural-summary-main">
                    <span data-testid="summary-loss">{fmt(calculation.totalLoss)}</span>
                    <small>kW</small>
                  </p>
                  <p className="structural-summary-note">Live result · updates as you type</p>
                  <dl>
                    <div>
                      <dt>Surfaces</dt>
                      <dd>{surfaces.length}</dd>
                    </div>
                    <div>
                      <dt>Total area</dt>
                      <dd>{fmt(calculation.totalArea)} <small>m²</small></dd>
                    </div>
                    {calculation.heat && (
                      <>
                        <div>
                          <dt>Cargo heating</dt>
                          <dd>{fmt(calculation.heat.heating)} <small>kW</small></dd>
                        </div>
                        <div>
                          <dt>Total heating power</dt>
                          <dd>{fmt(calculation.heat.total)} <small>kW</small></dd>
                        </div>
                        <div>
                          <dt>Coil length</dt>
                          <dd>{fmt(calculation.heat.coilLength)} <small>m</small></dd>
                        </div>
                      </>
                    )}
                  </dl>
                </>
              ) : (
                <p className="structural-summary-empty">Correct the input values to calculate.</p>
              )}
            </div>
          </aside>
        </div>

        <section className="calculator-phase" aria-label="Calculation results">
          <div className="calculator-phase__header">
            <h2 className="calculator-phase__title">Results</h2>
          </div>
          {!valid ? (
            <div className="structural-error" role="alert">
              <strong>Cannot calculate — fix the following:</strong>
              <ul>
                {calculation.errors.map((error, i) => (
                  <li key={i}>{error}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="calculator-phase__body">
              <Section title="Heat loss by surface">
                <p className="structural-formula">
                  Q = Σ k<sub>D</sub> A (T<sub>cargo</sub> − T<sub>external</sub>) / 1000
                </p>
                <div className="structural-table-wrap">
                  <table className="structural-table" data-testid="surface-results">
                    <thead>
                      <tr>
                        <th scope="col">Surface</th>
                        <th scope="col" className="structural-numeric">Area (m²)</th>
                        <th scope="col" className="structural-numeric structural-secondary">kD (W/(m²·K))</th>
                        <th scope="col" className="structural-numeric structural-secondary">ΔT (K)</th>
                        <th scope="col" className="structural-numeric">Heat loss (kW)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {calculation.results.map((r) => (
                        <tr key={r.id} data-surface={r.id}>
                          <td>
                            {r.name}
                            {r.name !== SURFACE_TYPES[r.type].label && (
                              <div className="structural-note">{SURFACE_TYPES[r.type].label}</div>
                            )}
                          </td>
                          <td className="structural-numeric">{fmt(r.area)}</td>
                          <td className="structural-numeric structural-secondary">{fmt(r.coefficient, 3)}</td>
                          <td className="structural-numeric structural-secondary">{fmt(r.delta)}</td>
                          <td className="structural-numeric" data-testid={`loss-${r.id}`}>
                            {fmt(r.heat, 3)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tbody>
                      <tr style={{ fontWeight: 600 }}>
                        <td>Total</td>
                        <td className="structural-numeric">{fmt(calculation.totalArea)}</td>
                        <td className="structural-secondary" />
                        <td className="structural-secondary" />
                        <td className="structural-numeric" data-testid="total-loss">
                          {fmt(calculation.totalLoss, 3)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Section>

              {calculation.heat && (
                <Section title="Heating power and steam coil">
                  <dl className="structural-result-list">
                    <Row id="heating-power" label="Power to raise cargo temperature" value={`${fmt(calculation.heat.heating)} kW`} />
                    <Row id="total-power" label="Total heating power" value={`${fmt(calculation.heat.total)} kW`} />
                    <Row id="lmtd" label="Logarithmic mean temperature difference" value={`${fmt(calculation.heat.lmtd)} K`} />
                    <Row id="coil-area" label="Coil surface area" value={`${fmt(calculation.heat.coilArea)} m²`} />
                    <Row id="coil-length" label="Coil length" value={`${fmt(calculation.heat.coilLength)} m`} />
                    <Row id="steam-load" label="Steam consumption" value={`${fmt(calculation.heat.steam)} kg/h`} />
                  </dl>
                  <p className="structural-note" style={{ marginTop: 12 }}>
                    Steam consumption uses 2,000 kJ/kg, as in the heating capacity workbook.
                  </p>
                </Section>
              )}

              {calculation.results.length > 0 && (
                <Section title="Surface calculation details">
                  <p className="structural-formula">
                    (1 − e<sup>−B</sup>) / B² = λ<sub>steel</sub> / α × t / w² × c
                  </p>
                  <p className="structural-note">
                    For single sides, B is solved automatically for horizontal stiffeners
                    (c = 1/1.5) and vertical stiffeners (c = 1/2).
                  </p>
                  {calculation.results.map((r) => (
                    <details className="structural-details" key={r.id} data-details={r.id}>
                      <summary>
                        {r.name}
                        {r.name !== SURFACE_TYPES[r.type].label
                          ? ` — ${SURFACE_TYPES[r.type].label}`
                          : ""}
                      </summary>
                      <dl className="structural-result-list">
                        {r.details.map((d) => (
                          <Row
                            key={d.label}
                            label={d.label}
                            value={`${fmt(d.value, d.digits ?? 4)}${d.unit ? ` ${d.unit}` : ""}`}
                          />
                        ))}
                        <Row label="Overall heat-transfer coefficient" value={`${fmt(r.coefficient, 4)} W/(m²·K)`} />
                      </dl>
                    </details>
                  ))}
                </Section>
              )}
            </div>
          )}
          <div style={{ marginTop: 36 }}>
            <CargoComparison
              rows={comparison}
              selected={tank.cargo}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
