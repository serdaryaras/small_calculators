"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import logo from "@/components/ice-power/arti-logo.png";
import { ArrowLeft, Printer, RotateCcw } from "@/components/ice-power/controls";
import {
  HEATING_FIELDS,
  SURFACE_TYPES,
  calculateAll,
  createSurface,
  defaultHeating,
  defaultSurfaces,
  type FieldDef,
  type Surface,
  type SurfaceType,
} from "@/lib/structural-heat-loss/calculation";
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

const TYPES = Object.keys(SURFACE_TYPES) as SurfaceType[];

export function StructuralHeatLossCalculator() {
  const [surfaces, setSurfaces] = useState<Surface[]>(defaultSurfaces);
  const [heating, setHeating] = useState(defaultHeating);
  const [nextId, setNextId] = useState(6);
  const [newType, setNewType] = useState<SurfaceType>("singleSide");
  const [commonTemperature, setCommonTemperature] = useState("60");
  const [open, setOpen] = useState<Record<number, boolean>>({ 1: true });

  const calculation = useMemo(() => calculateAll(surfaces, heating), [surfaces, heating]);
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
    setSurfaces((prev) => prev.map((s) => (s.id === id ? update(s) : s)));
  }

  function addSurface() {
    const id = nextId;
    setNextId(id + 1);
    setSurfaces((prev) => [
      ...prev,
      createSurface(id, newType, `${SURFACE_TYPES[newType].label} ${id}`),
    ]);
    setOpen((prev) => ({ ...prev, [id]: true }));
  }

  function reset() {
    setSurfaces(defaultSurfaces());
    setHeating(defaultHeating());
    setNextId(6);
    setNewType("singleSide");
    setCommonTemperature("60");
    setOpen({ 1: true });
  }

  function applyTemperature() {
    setSurfaces((prev) =>
      prev.map((s) => ({
        ...s,
        values: { ...s.values, cargo: commonTemperature },
      })),
    );
  }

  const commonValid =
    commonTemperature.trim() !== "" &&
    Number.isFinite(Number(commonTemperature)) &&
    Number(commonTemperature) > -273.15;

  const heatingFields = HEATING_FIELDS.filter(
    (field: FieldDef) =>
      heating.mode === "heat" ||
      !["specificHeat", "density", "volume", "duration", "initial"].includes(field.key),
  );

  const differentTemperatures =
    heating.enabled &&
    surfaces.some((s) => Number(s.values.cargo) !== Number(heating.values.final));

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
          Calculate heat loss through single and double sides, single and double bottoms, and
          decks. All surfaces are added together automatically.
        </p>
        <div className="structural-rules">
          <strong>Method based on Nacettin Candan&apos;s lecture notes.</strong> The default
          surfaces reproduce the five separate examples in the heating capacity workbook, each
          with its own cargo temperature. Adjust them to represent your tank.
        </div>

        <div className="structural-layout">
          <div className="structural-inputs">
            <section className="calculator-phase">
              <div className="calculator-phase__body">
                <Section title="Tank surfaces">
                  <div className="structural-toolbar no-print">
                    <NumberField
                      id="structural-common-temperature"
                      label="Cargo temperature for all surfaces (°C)"
                      value={commonTemperature}
                      onChange={setCommonTemperature}
                    />
                    <button
                      type="button"
                      className="structural-button"
                      disabled={!commonValid || surfaces.length === 0}
                      onClick={applyTemperature}
                    >
                      Apply to all surfaces
                    </button>
                  </div>

                  {surfaces.length === 0 && (
                    <p className="structural-note">No surfaces. Add a surface below.</p>
                  )}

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
                            {r.errors.length ? "Check inputs" : `${fmt(r.heat)} kW`}
                          </span>
                        </summary>
                        <div className="structural-panel-body">
                          <div className="structural-field">
                            <label htmlFor={`structural-${s.id}-name`}>Surface name</label>
                            <input
                              id={`structural-${s.id}-name`}
                              type="text"
                              value={s.name}
                              onChange={(e) =>
                                updateSurface(s.id, (prev) => ({
                                  ...prev,
                                  name: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <div className="structural-field">
                            <label htmlFor={`structural-${s.id}-type`}>Surface type</label>
                            <select
                              id={`structural-${s.id}-type`}
                              value={s.type}
                              onChange={(e) => {
                                const type = e.target.value as SurfaceType;
                                updateSurface(s.id, (prev) => {
                                  const next = createSurface(prev.id, type);
                                  for (const key of ["length", "width", "cargo", "external", "steel"]) {
                                    if (key in prev.values) next.values[key] = prev.values[key];
                                  }
                                  next.name =
                                    prev.name === SURFACE_TYPES[prev.type].label
                                      ? SURFACE_TYPES[type].label
                                      : prev.name;
                                  return next;
                                });
                              }}
                            >
                              {TYPES.map((type) => (
                                <option key={type} value={type}>
                                  {SURFACE_TYPES[type].label}
                                </option>
                              ))}
                            </select>
                          </div>
                          {SURFACE_TYPES[s.type].fields.map((field) => (
                            <NumberField
                              key={field.key}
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
                          <div className="structural-full no-print">
                            <button
                              type="button"
                              className="structural-button structural-delete"
                              aria-label={`Delete surface ${index + 1}`}
                              onClick={() =>
                                setSurfaces((prev) => prev.filter((item) => item.id !== s.id))
                              }
                            >
                              Delete surface
                            </button>
                          </div>
                        </div>
                      </details>
                    );
                  })}

                  <div className="structural-toolbar no-print">
                    <div className="structural-field">
                      <label htmlFor="structural-new-type">New surface type</label>
                      <select
                        id="structural-new-type"
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as SurfaceType)}
                      >
                        {TYPES.map((type) => (
                          <option key={type} value={type}>
                            {SURFACE_TYPES[type].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      className="structural-button structural-button-primary"
                      onClick={addSurface}
                    >
                      Add surface
                    </button>
                  </div>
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
                      <div className="structural-panel-body" style={{ padding: 0 }}>
                        {heatingFields.map((field) => (
                          <NumberField
                            key={field.key}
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
                  {differentTemperatures && (
                    <p className="structural-note" style={{ marginBottom: 12 }}>
                      Some surface cargo temperatures differ from the final cargo temperature
                      used for heating. Each surface uses its own entered cargo temperature.
                    </p>
                  )}
                  <dl className="structural-result-list">
                    <Row id="heating-power" label="Power to raise cargo temperature" value={`${fmt(calculation.heat.heating)} kW`} />
                    <Row label="Total heat loss" value={`${fmt(calculation.totalLoss)} kW`} />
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
        </section>
      </div>
    </div>
  );
}
