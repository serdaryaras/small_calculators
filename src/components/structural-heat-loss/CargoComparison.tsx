"use client";

import type { ReactNode } from "react";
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
  TnoResult,
} from "@/lib/structural-heat-loss/shared";
import type { ComparisonMode } from "@/lib/structural-heat-loss/shared";
import type { SurfaceResult } from "@/lib/structural-heat-loss/calculation";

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
  tno,
  surfaces,
  coilToBottom,
  onCoilToBottom,
}: {
  rows: Rows;
  mode: ComparisonMode;
  onMode: (mode: ComparisonMode) => void;
  selected: TankConditions["cargo"];
  tno: TnoResult;
  surfaces: SurfaceResult[];
  coilToBottom: string;
  onCoilToBottom: (value: string) => void;
}) {
  const maxStructural = Math.max(...rows.map((r) => r.structural ?? -Infinity));
  const maxTno = Math.max(...rows.map((r) => r.tno ?? -Infinity));
  const cell = (value: number | null, error?: string, max?: number): ReactNode =>
    value == null ? (
      <span title={error} className="structural-unavailable">
        Unavailable
      </span>
    ) : (
      <span className={max !== undefined && value === max ? "structural-highest" : undefined}>
        {fmt(value)}
      </span>
    );

  return (
    <section className="section-card" data-testid="cargo-comparison">
      <h3 className="section-card__header">Cargo comparison with TNO 174 M</h3>
      <div>
        <p className="structural-note" style={{ marginBottom: 16 }}>
          Both methods use the same surfaces, cargo properties, cargo temperature and external
          temperatures. Compare all {CARGO_IDS.length} cargoes below; the highest heat loss in
          each method is shown in bold.
        </p>
        <div className="structural-panel-body" style={{ padding: 0, marginBottom: 16 }}>
          <div className="structural-field">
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
          <div className="structural-field">
            <label htmlFor="structural-coil-to-bottom">TNO coil-to-bottom distance (mm)</label>
            <input
              id="structural-coil-to-bottom"
              type="number"
              step="any"
              value={coilToBottom}
              onChange={(e) => onCoilToBottom(e.target.value)}
            />
            <p>Used by TNO when bottom viscosity is 1,000 cSt or higher.</p>
          </div>
        </div>

        <div className="structural-table-wrap">
          <table className="structural-table structural-comparison-table">
            <thead>
              <tr>
                <th scope="col">Cargo</th>
                <th scope="col" className="structural-numeric">Cargo (°C)</th>
                <th scope="col" className="structural-numeric">Structural (kW)</th>
                <th scope="col" className="structural-numeric">TNO (kW)</th>
                <th scope="col" className="structural-numeric structural-secondary">Difference (kW)</th>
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
                  <td className="structural-numeric">{cell(r.structural, r.structuralError, maxStructural)}</td>
                  <td className="structural-numeric">{cell(r.tno, r.tnoError, maxTno)}</td>
                  <td className="structural-numeric structural-secondary">
                    {r.structural != null && r.tno != null ? fmt(r.structural - r.tno) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <details className="structural-details">
          <summary>Selected cargo — comparison by surface</summary>
          <div className="structural-table-wrap">
            <table className="structural-table">
              <thead>
                <tr>
                  <th scope="col">Surface</th>
                  <th scope="col" className="structural-numeric">Structural (kW)</th>
                  <th scope="col" className="structural-numeric">TNO (kW)</th>
                </tr>
              </thead>
              <tbody>
                {surfaces.map((s) => {
                  const t = tno.surfaces.find((x) => x.id === s.id);
                  return (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td className="structural-numeric">{s.errors.length ? "—" : fmt(s.heat)}</td>
                      <td className="structural-numeric">
                        {cell(t?.heat ?? null, t?.error)}
                        {t?.error && <div className="structural-note">{t.error}</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>

        <div style={{ display: "grid", gap: 8, marginTop: 16 }}>
          <p className="structural-note">
Difference = structural result − TNO result. TNO uses the adjacent environment selected
            for each surface. For double sides and double bottoms facing sea water, TNO treats
            the intervening space as a cofferdam. All surfaces use inside frames.
          </p>
          <p className="structural-note">
            TNO charts cover only a limited temperature range for each cargo and are not
            extrapolated. If the outside temperature is higher than the cargo temperature, the
            structural calculation assigns zero heat loss, as TNO does for its nine cargoes.
            TNO treats crude oil and heavy fuel oil as approximations.
          </p>
        </div>
      </div>
    </section>
  );
}
