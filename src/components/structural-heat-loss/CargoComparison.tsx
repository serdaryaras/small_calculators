"use client";

import {
  CARGO_IDS,
  cargoDefaults,
  STEEL_SOURCE,
  steelValue,
  type Source,
  type TankConditions,
} from "@/lib/structural-heat-loss/cargo";
import type {
  compareAllCargoes,
  ComparisonMode,
} from "@/lib/structural-heat-loss/shared";

function fmt(n: number | null | undefined, digits = 2) {
  return n == null || !Number.isFinite(n)
    ? "—"
    : n.toLocaleString("en-US", { maximumFractionDigits: digits });
}

function SourceLink({ source }: { source: Source | null }) {
  if (!source) return <span>Entered by user</span>;
  if (!source.url) return <span>{source.label}</span>;
  return (
    <a href={source.url} target="_blank" rel="noreferrer" className="structural-source">
      {source.label}
    </a>
  );
}

export function CargoProperties({ tank }: { tank: TankConditions }) {
  const defaults = tank.cargo === "custom" ? null : cargoDefaults(tank.cargo);
  const rows: [string, string, Source | null, string][] = [
    [
      "Steel conductivity",
      `${steelValue(tank)} W/(m·K)`,
      tank.steelMode === "eurocode" ? STEEL_SOURCE : null,
      tank.steelMode === "eurocode"
        ? "Carbon steel, evaluated at the cargo temperature (minimum 20 °C)"
        : "",
    ],
    [
      "Cargo thermal conductivity",
      `${tank.conductivity} W/(m·K)`,
      defaults?.conductivitySource ?? null,
      defaults?.conductivityNote ?? "",
    ],
    [
      "Cargo specific heat",
      `${tank.specificHeat} kJ/(kg·K)`,
      defaults?.specificHeatSource ?? null,
      defaults?.specificHeatNote ?? "",
    ],
    [
      "Cargo density",
      `${tank.density} kg/m³`,
      defaults?.densitySource ?? null,
      defaults?.densityNote ?? "",
    ],
    [
      "Cargo kinematic viscosity",
      `${tank.viscosity} cSt`,
      tank.viscosityChanged ? null : defaults?.viscositySource ?? null,
      tank.viscosityChanged ? "Entered constant viscosity" : defaults?.viscosityReference ?? "",
    ],
  ];
  return (
    <details className="structural-details">
      <summary>Material properties and sources</summary>
      <dl className="structural-result-list">
        {rows.map(([label, value, source, note]) => (
          <div key={label} className="structural-property">
            <dt>
              {label}
              <div className="structural-note">
                <SourceLink source={source} />
                {note ? ` — ${note}` : ""}
              </div>
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="structural-note" style={{ marginTop: 12 }}>
        Sources refer to the default values. Cargo properties are held at their reference
        values, except for the temperature-dependent viscosity of crude oil and heavy fuel oil.
        For the nine TNO 174 M cargoes, the same constant viscosity is used as in the TNO
        calculator.
      </p>
    </details>
  );
}

type Rows = ReturnType<typeof compareAllCargoes>;

export function CargoComparison({
  rows,
  mode,
  onMode,
  selected,
}: {
  rows: Rows;
  mode: ComparisonMode;
  onMode: (mode: ComparisonMode) => void;
  selected: TankConditions["cargo"];
}) {
  const maxStructural = Math.max(...rows.map((r) => r.structural ?? -Infinity));

  return (
    <section className="section-card" data-testid="cargo-comparison">
      <h3 className="section-card__header">Cargo comparison</h3>
      <div>
        <p className="structural-note" style={{ marginBottom: 16 }}>
          Heat loss for all {CARGO_IDS.length} cargoes in the same tank. The highest value is
          shown in bold.
        </p>
        <div className="structural-field" style={{ marginBottom: 16, maxWidth: 420 }}>
          <label htmlFor="structural-comparison-mode">Comparison temperatures</label>
          <select
            id="structural-comparison-mode"
            value={mode}
            onChange={(e) => onMode(e.target.value as ComparisonMode)}
          >
            <option value="reference">TNO reference temperature for each cargo</option>
            <option value="common">Same cargo temperature for all cargoes</option>
          </select>
        </div>

        <div className="structural-table-wrap">
          <table className="structural-table structural-comparison-table">
            <thead>
              <tr>
                <th scope="col">Cargo</th>
                <th scope="col" className="structural-numeric">Cargo (°C)</th>
                <th scope="col" className="structural-numeric">Heat loss (kW)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  data-cargo={r.id}
                  className={r.id === selected ? "structural-selected" : undefined}
                >
                  <td>
                    {r.label}
                    {r.id === selected && <div className="structural-note">Selected cargo</div>}
                  </td>
                  <td className="structural-numeric">{fmt(r.temperature)}</td>
                  <td className="structural-numeric">
                    {r.structural == null ? (
                      <span title={r.structuralError} className="structural-unavailable">
                        Unavailable
                      </span>
                    ) : (
                      <span className={r.structural === maxStructural ? "structural-highest" : undefined}>
                        {fmt(r.structural)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
