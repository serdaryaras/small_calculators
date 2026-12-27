"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import logo from "@/components/ice-power/arti-logo.png";
import { ArrowLeft, Printer, RotateCcw } from "@/components/ice-power/controls";
import {
  CATEGORIES,
  ceilCapacity,
  EXHAUST_CURVES,
  TANK_TABLE,
  TANK_TEMPERATURES,
  calculateVentilation,
  createItem,
  defaultInput,
  fieldId,
  fmt,
  itemName,
  visibleFields,
  type Item,
  type Kind,
  type Status,
  type Step,
  type VentilationInput,
} from "@/lib/engine-room-ventilation/calculation";
import { VentilationCharts } from "./VentilationCharts";
import "./ventilation.css";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section-card">
      <h3 className="section-card__header">{title}</h3>
      <div>{children}</div>
    </section>
  );
}

function Formula({ text }: { text: string }) {
  return (
    <>
      {text.split(/(_[a-z]+(?:,i)?)/g).map((part, i) =>
        part.startsWith("_") ? <sub key={i}>{part.slice(1)}</sub> : <span key={i}>{part}</span>,
      )}
    </>
  );
}

function Reference({ value }: { value: string }) {
  const supplementary = value === "Supplementary calculation" || value === "Unit conversion";
  return supplementary ? (
    <span className="ventilation-reference">{value}</span>
  ) : (
    <a className="ventilation-reference" href="#ventilation-references">
      ISO 8861:1998 · {value}
    </a>
  );
}

const STATUS: Record<Status, string> = {
  active: "In operation",
  standby: "Standby / not operating — excluded",
  casing: "Within casing or funnel — excluded",
};

function Steps({ title, steps, testId }: { title: string; steps: Step[]; testId: string }) {
  return (
    <Section title={title}>
      <div className="ventilation-table-wrap">
        <table className="ventilation-table ventilation-steps" data-testid={testId}>
          <thead>
            <tr>
              <th scope="col">Calculation and numerical substitution</th>
              <th scope="col" className="ventilation-numeric">Result</th>
              <th scope="col">Reference</th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.id} data-step={s.id}>
                <td>
                  <strong>{s.label}</strong>
                  <div className="ventilation-equation"><Formula text={s.formula} /></div>
                  <div className="ventilation-substitution">
                    {s.substitution === fmt(s.value) ? `= ${fmt(s.value)} ${s.unit}` : `= ${s.substitution} = ${fmt(s.value)} ${s.unit}`}
                  </div>
                  <div className="ventilation-note">{s.explanation}</div>
                </td>
                <td className="ventilation-numeric">
                  {fmt(s.value)} <span className="ventilation-unit">{s.unit}</span>
                </td>
                <td><Reference value={s.reference} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

export function VentilationCalculator() {
  const [input, setInput] = useState<VentilationInput>(defaultInput);
  const calculation = useMemo(() => calculateVentilation(input), [input]);
  const r = calculation.ok ? calculation.result : null;
  const invalid = new Set(calculation.ok ? [] : calculation.invalid);

  function set<K extends keyof VentilationInput>(key: K, value: VentilationInput[K]) {
    setInput((prev) => ({ ...prev, [key]: value }));
  }

  function update(id: string, patch: Partial<Item>) {
    setInput((prev) => ({
      ...prev,
      items: prev.items.map((item) => item.id === id ? { ...item, ...patch } : item),
    }));
  }

  function add(kind: Kind) {
    setInput((prev) => {
      const next = prev.items.reduce((max, item) => {
        const match = /^item-(\d+)$/.exec(item.id);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 0) + 1;
      const item = createItem(kind, `item-${next}`);
      const base = item.name;
      let suffix = 2;
      while (prev.items.some((existing) => existing.name === item.name)) {
        item.name = `${base} ${suffix++}`;
      }
      return { ...prev, items: [...prev.items, item] };
    });
  }

  function remove(id: string) {
    setInput((prev) => ({ ...prev, items: prev.items.filter((item) => item.id !== id) }));
  }

  const supplementary = (id: string) => r?.steps.find((s) => s.id === id);

  return (
    <div className="ventilation-app" lang="en">
      <header className="ventilation-header">
        <div className="ventilation-header-inner">
          <div className="ventilation-brand">
            <img src={logo.src} alt="ARTI Engineering" className="ventilation-logo" />
            <div>
              <h1>Engine Room Ventilation — ISO 8861</h1>
              <p>Combustion air and heat evacuation for diesel-engined ships</p>
            </div>
          </div>
          <nav aria-label="Navigation" className="ventilation-actions no-print">
            <Link href="/" className="ventilation-home"><ArrowLeft />Home</Link>
            <button type="button" className="ventilation-button" onClick={() => setInput(defaultInput())}>
              <RotateCcw />Reset
            </button>
            <button type="button" className="ventilation-button ventilation-button-primary" disabled={!r} onClick={() => window.print()}>
              <Printer />Print
            </button>
          </nav>
        </div>
      </header>

      <div className="ventilation-content">
        <h1 className="ventilation-print-title">Engine Room Ventilation — ISO 8861</h1>
        <p className="ventilation-intro">
          Calculate the minimum supply airflow for an engine room from combustion air requirements
          and heat emissions. <span className="ventilation-screen-only-intro">The initial values are an example; replace them with project data.</span>
        </p>
        <div className="ventilation-rules">
          <strong>ISO 8861:1998 — Shipbuilding — Engine-room ventilation in diesel-engined ships</strong>
          {" "}· Design conditions: outside air 35 °C, temperature rise 12.5 K, air density 1.13 kg/m³.
          Use manufacturer data wherever available; ISO guidance values apply when manufacturer data are unavailable (5.1).
          {r && <> <a href="#ventilation-graphs" className="no-print">View heat emission graphs</a></>}
        </div>

        <div className="ventilation-layout">
          <div className="ventilation-inputs">
            <div className="calculator-phase__body ventilation-screen-inputs">
              <Section title="Project and calculation settings">
                <div className="ventilation-field">
                  <label htmlFor="vent-project">Project / vessel</label>
                  <input id="vent-project" type="text" value={input.project} onChange={(e) => set("project", e.target.value)} />
                </div>
                <div className="ventilation-field">
                  <label htmlFor="vent-space">Space</label>
                  <input id="vent-space" type="text" value={input.space} onChange={(e) => set("space", e.target.value)} />
                </div>
                <div className="ventilation-field">
                  <label htmlFor="vent-factor-mode">Combustion air heat-removal factor k</label>
                  <p>ISO 8861:1998, 5.3. The usual value is 0.4; reconsider it for special arrangements.</p>
                  <select id="vent-factor-mode" value={input.factorMode} onChange={(e) => set("factorMode", e.target.value as VentilationInput["factorMode"])}>
                    <option value="default">ISO 8861 — 0.4</option>
                    <option value="custom">Special arrangement — enter factor</option>
                  </select>
                </div>
                {input.factorMode === "custom" && (
                  <div className="ventilation-field">
                    <label htmlFor="vent-factor">Factor k (0–1)</label>
                    <input id="vent-factor" type="number" step="any" min="0" max="1" value={input.factor}
                      aria-invalid={invalid.has("vent-factor")} onChange={(e) => set("factor", e.target.value)} />
                  </div>
                )}
                <div className="ventilation-field">
                  <label htmlFor="vent-volume">Space volume (m³) — optional</label>
                  <p>Used only to report air changes per hour.</p>
                  <input id="vent-volume" type="number" step="any" value={input.volume}
                    aria-invalid={invalid.has("vent-volume")} onChange={(e) => set("volume", e.target.value)} />
                </div>
                <div className="ventilation-field">
                  <label htmlFor="vent-fans">Operating supply fans — optional</label>
                  <p>Equal airflow per fan. Exclude standby fans.</p>
                  <input id="vent-fans" type="number" step="1" min="1" value={input.fans}
                    aria-invalid={invalid.has("vent-fans")} onChange={(e) => set("fans", e.target.value)} />
                </div>
                <p className="ventilation-note ventilation-full">
                  Base the calculation on simultaneous maximum ratings under normal sea conditions.
                  Calculate separated spaces, such as auxiliary engine rooms, boiler rooms and separator rooms,
                  individually. Check other operating conditions, including harbour operation, separately.
                  {" "}<Reference value="4; 5.1" />
                </p>
              </Section>

              {CATEGORIES.map((category) => {
                const items = input.items.filter((item) => item.kind === category.kind);
                return (
                  <Section key={category.kind} title={category.title}>
                    <p className="ventilation-note ventilation-full">
                      {category.description} <Reference value={category.clause} />
                    </p>
                    {items.length === 0 && <p className="ventilation-note ventilation-full">No items in this category.</p>}
                    {items.map((item) => (
                      <fieldset key={item.id} className={`ventilation-surface ventilation-item${item.status !== "active" ? " ventilation-excluded" : ""}`} data-testid={`item-${item.id}`}>
                        <legend className="ventilation-sr">{itemName(item)}</legend>
                        <div className="ventilation-field">
                          <label htmlFor={fieldId(item, "name")}>Item name</label>
                          <input id={fieldId(item, "name")} type="text" value={item.name}
                            onChange={(e) => update(item.id, { name: e.target.value })} />
                        </div>
                        <div className="ventilation-field">
                          <label htmlFor={fieldId(item, "status")}>Operating status</label>
                          <select id={fieldId(item, "status")} value={item.status}
                            onChange={(e) => update(item.id, { status: e.target.value as Status })}>
                            {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                          </select>
                        </div>
                        {item.status === "active" ? visibleFields(item).map((f) => {
                          const id = fieldId(item, f.key);
                          const description = typeof f.description === "function" ? f.description(item.v) : f.description;
                          const change = (value: string) => update(item.id, { v: { ...item.v, [f.key]: value } });
                          return (
                            <div className="ventilation-field" key={f.key}>
                              <label htmlFor={id}>{f.label}</label>
                              {description && <p id={`${id}-description`}>{description}</p>}
                              {f.options ? (
                                <select id={id} value={item.v[f.key]} aria-describedby={description ? `${id}-description` : undefined}
                                  aria-invalid={invalid.has(id)} onChange={(e) => change(e.target.value)}>
                                  {f.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </select>
                              ) : (
                                <input id={id} type="number" step={f.integer ? "1" : "any"} min={f.min ?? 0} max={f.max}
                                  value={item.v[f.key]} aria-describedby={description ? `${id}-description` : undefined}
                                  aria-invalid={invalid.has(id)} onChange={(e) => change(e.target.value)} />
                              )}
                            </div>
                          );
                        }) : (
                          <p className="ventilation-note ventilation-full">
                            Excluded from combustion air and heat emission totals.{" "}
                            <Reference value={item.status === "casing" ? "5.1; 6.7" : "5.1; 6.2; 6.5"} />
                          </p>
                        )}
                        <div className="ventilation-item-footer no-print">
                          <button type="button" className="ventilation-button ventilation-delete" onClick={() => remove(item.id)}
                            aria-label={`Remove ${itemName(item)}`}>Remove</button>
                        </div>
                      </fieldset>
                    ))}
                    <div className="ventilation-add-compartment no-print">
                      <button type="button" className="ventilation-button" onClick={() => add(category.kind)} aria-label={`Add item to ${category.title}`}>
                        + Add item
                      </button>
                    </div>
                  </Section>
                );
              })}
            </div>

            <div className="ventilation-print-inputs">
              <Section title="Input data">
                <p className="ventilation-note">
                  Project / vessel: {input.project || "—"} · Space: {input.space || "—"} ·
                  Combustion air heat-removal factor: {input.factorMode === "default" ? "0.4 (ISO 8861)" : `${input.factor} (user-defined)`}
                </p>
                <table className="ventilation-table">
                  <thead><tr><th>Item</th><th>Status and input values</th></tr></thead>
                  <tbody>
                    {input.items.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{itemName(item)}</strong><div>{CATEGORIES.find((c) => c.kind === item.kind)!.title}</div></td>
                        <td>
                          <strong>{STATUS[item.status]}</strong>
                          {item.status === "active" && (
                            <div>
                              {visibleFields(item).map((f) => {
                                const value = f.options?.find(([v]) => v === item.v[f.key])?.[1] ?? item.v[f.key];
                                return `${f.label}: ${value}`;
                              }).join(" · ")}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Section>
            </div>
          </div>

          <aside className="ventilation-aside" aria-label="Ventilation summary">
            <div className="ventilation-summary" aria-live="polite">
              <h2>Required total airflow</h2>
              {r ? (
                <>
                  <p className="ventilation-summary-main">
                    <span data-testid="summary-airflow">{fmt(ceilCapacity(r.total * 3600))}</span>
                    <small>m³/h</small>
                  </p>
                  <p className="ventilation-summary-note">
                    {r.governing === "combined" ? "Governed by combustion and heat evacuation — 5.1 a)" :
                      r.governing === "minimum" ? "Governed by combustion air + 50% — 5.1 b)" :
                        "Both criteria — 5.1"}
                  </p>
                  <dl>
                    <div><dt>Required airflow</dt><dd>{fmt(r.total)} <small>m³/s</small></dd></div>
                    <div><dt>Combustion air qc</dt><dd>{fmt(r.qc)} <small>m³/s</small></dd></div>
                    <div><dt>Heat evacuation air qh</dt><dd>{fmt(r.qh)} <small>m³/s</small></dd></div>
                    <div><dt>Total heat emission</dt><dd>{fmt(r.totalHeat)} <small>kW</small></dd></div>
                    <div><dt>Criterion a: qc + qh</dt><dd>{fmt(r.combined)} <small>m³/s</small></dd></div>
                    <div><dt>Criterion b: 1.5 × qc</dt><dd>{fmt(r.minimum)} <small>m³/s</small></dd></div>
                    {supplementary("ach") && <div><dt>Air changes</dt><dd>{fmt(supplementary("ach")!.value)} <small>1/h</small></dd></div>}
                    {supplementary("fans") && <div><dt>Airflow per supply fan</dt><dd>{fmt(supplementary("fans")!.value)} <small>m³/h</small></dd></div>}
                  </dl>
                </>
              ) : <p className="ventilation-summary-empty">Correct the input values to calculate.</p>}
            </div>
            {!calculation.ok && (
              <div className="ventilation-error" role="alert">
                <strong>Cannot calculate — fix the following:</strong>
                <ul>{calculation.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
              </div>
            )}
          </aside>
        </div>

        {r && (
          <section className="calculator-phase ventilation-output" aria-label="Calculation results">
            <div className="calculator-phase__header">
              <h2 className="calculator-phase__title">Results</h2>
              <p className="ventilation-note">Displayed values are rounded. Calculations use unrounded values.</p>
            </div>
            <div className="calculator-phase__body">
              {r.warnings.length > 0 && (
                <ul className="ventilation-warnings">
                  {r.warnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              )}
              <Section title="Summary by equipment">
                <div className="ventilation-table-wrap">
                  <table className="ventilation-table" data-testid="equipment-summary">
                    <thead>
                      <tr>
                        <th scope="col">Item</th>
                        <th scope="col" className="ventilation-numeric">Combustion air (m³/s)</th>
                        <th scope="col" className="ventilation-numeric">Heat emission (kW)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            {item.name}
                            {item.status !== "active" && <div className="ventilation-note">{STATUS[item.status]}</div>}
                          </td>
                          <td className="ventilation-numeric">{fmt(item.combustion)}</td>
                          <td className="ventilation-numeric">{fmt(item.heat)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td>Total</td>
                        <td className="ventilation-numeric">{fmt(r.qc)}</td>
                        <td className="ventilation-numeric">{fmt(r.totalHeat)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Section>
              <VentilationCharts items={input.items} result={r} />
              <Steps title="Total airflow" steps={r.steps.filter((s) => s.group === "total" && !s.id.startsWith("heat-"))} testId="total-steps" />
              <Steps title="Combustion air by equipment" steps={r.steps.filter((s) => s.group === "combustion")} testId="combustion-steps" />
              <Steps title="Heat emission by equipment" steps={r.steps.filter((s) => s.group === "heat")} testId="heat-steps" />
              <Steps title="Heat emission by category" steps={r.steps.filter((s) => s.group === "total" && s.id.startsWith("heat-") && s.id !== "heat-total")} testId="category-steps" />
              <Steps title="Supplementary results and design guidance" steps={r.steps.filter((s) => s.group === "supplementary")} testId="supplementary-steps" />
            </div>
          </section>
        )}

        <section className="calculator-phase ventilation-output" id="ventilation-references" aria-label="References and assumptions">
          <div className="calculator-phase__header">
            <h2 className="calculator-phase__title">References and assumptions</h2>
          </div>
          <div className="calculator-phase__body">
            <Section title="Standard">
              <div className="ventilation-stack">
                <p className="ventilation-note">
                  <a href="https://www.iso.org/standard/25519.html" target="_blank" rel="noreferrer">ISO 8861:1998</a>
                  {" "}— Shipbuilding — Engine-room ventilation in diesel-engined ships — Design requirements and basis of calculations.
                  The same text is published as{" "}
                  <a href="https://law.resource.org/pub/in/bis/S13/is.14909.2001.pdf" target="_blank" rel="noreferrer">IS 14909:2001</a>,
                  an identical adoption by the Bureau of Indian Standards.
                </p>
                <div className="ventilation-table-wrap">
                  <table className="ventilation-table">
                    <thead><tr><th scope="col">Clause</th><th scope="col">Application in this calculator</th></tr></thead>
                    <tbody>
                      {[
                        ["1, 4", "Scope and design conditions for engine rooms in diesel-engined ships."],
                        ["5.1", "Required airflow is the larger of combustion plus heat evacuation airflow and 1.5 times combustion airflow. Equipment within the casing and funnel is excluded."],
                        ["5.2.1–5.2.4", "Combustion air for main engines, diesel generator engines, boilers and thermal fluid heaters."],
                        ["5.3", "Heat evacuation airflow, including the credit for heat removed by combustion air."],
                        ["6.1–6.9", "Heat emission from each equipment category; standby generator engines and generators are excluded."],
                        ["6.8, Table 1", "Heat emission from hot tank surfaces."],
                        ["7.1–7.3", "Guidance data for diesel engines, boilers and exhaust pipes."],
                        ["Annex A, A.1–A.3", "Informative guidance on air distribution, exhaust and fire dampers."],
                      ].map(([clause, description]) => (
                        <tr key={clause}><td>{clause}</td><td>{description}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Section>

            <Section title="Hot tank heat emission — Table 1">
              <div className="ventilation-table-wrap">
                <table className="ventilation-table">
                  <thead>
                    <tr>
                      <th scope="col">Heat emission (kW/m²)</th>
                      {TANK_TEMPERATURES.map((t) => <th key={t} scope="col" className="ventilation-numeric">{t} °C</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(TANK_TABLE).map(([insulation, row]) => (
                      <tr key={insulation}>
                        <td>{insulation === "0" ? "Uninsulated" : `${insulation} mm insulation`}</td>
                        {row.map((value, i) => <td key={i} className="ventilation-numeric">{value}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            <Section title="Graphical data and calculator assumptions">
              <ul className="ventilation-list">
                <li>
                  <strong>Diesel engines — 7.1:</strong> the calculator uses the equations printed on the graphs:
                  2-stroke, 0.141 × P^0.76; 4-stroke, 0.396 × P^0.70, with P in kW and heat emission in kW.
                </li>
                <li>
                  <strong>Boilers — 7.2:</strong> the graph is approximated by digitized points, separately for the steam
                  capacity axis (0.2–30 kg/s) and the thermal capacity axis (500–75,000 kW). The calculator interpolates
                  logarithmically along the capacity axis. Outside these ranges, enter a heat loss percentage or known heat emission.
                </li>
                <li>
                  <strong>Exhaust pipes — 7.3:</strong> the curves for approximately 70 mm insulation are approximated by
                  φ′ = a × D^b, where D is diameter in mm and φ′ is in kW/m:
                  <ul>
                    {EXHAUST_CURVES.map((c) => (
                      <li key={c.delta}>Δt = {c.delta} K: a = {c.coefficient}, b = {c.exponent}</li>
                    ))}
                  </ul>
                  The supported diameter range is 60–2,000 mm. Intermediate temperatures, including the 320 K guidance
                  value for 4-stroke engines, are linearly interpolated between curves.
                </li>
                <li>
                  <strong>Hot tanks — 6.8:</strong> temperatures between the values in Table 1 are linearly interpolated.
                  For other temperatures or insulation thicknesses, enter known heat emission.
                </li>
                <li>
                  <strong>Thermal boiler fuel consumption — 5.2.4:</strong> the published note gives 0.11 kg/(s·kW).
                  Used literally, this value is physically implausible. The calculator therefore defaults to interpreting
                  0.11 as kg/kWh and divides by 3,600. Alternatives are manufacturer data, a value derived from the steam
                  conversion in 6.4, or the literal printed value.
                </li>
                <li>
                  <strong>Location factor — 6.3 and 6.7:</strong> B1 = 0.1 applies to boilers and exhaust gas boilers
                  directly below an exposed casing. For other locations in the engine room, the calculator uses B1 = 1,
                  retaining the full heat emission.
                </li>
                <li>
                  All graph approximations and interpolations are calculator implementations. Use manufacturer data
                  or enter values read directly from the standard when required. This calculation covers airflow;
                  applicable statutory and classification society requirements remain separate (clause 1).
                </li>
              </ul>
            </Section>

            <Section title="Design guidance — Annex A (informative)">
              <ul className="ventilation-list">
                <li>A.1: Deliver approximately 50% of the ventilation air at the top of the main engine, close to the turbocharger inlet, while preventing seawater entry.</li>
                <li>A.2: Maintain a slight positive pressure, normally not exceeding 50 Pa. Provide a separate fan-operated exhaust for the purifier room.</li>
                <li>A.3: Provide fire dampers and weather-tight closing appliances in accordance with SOLAS Chapter II-2 and the International Load Line Convention, 1966.</li>
              </ul>
            </Section>
          </div>
        </section>
      </div>
    </div>
  );
}
