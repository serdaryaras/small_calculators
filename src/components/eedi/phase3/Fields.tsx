"use client";

import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { FUELS, formatNumber, parseNumber, type FuelSpec, type FuelType } from "@/lib/eedi/phase3";

export const InvalidFieldsContext = createContext<(id: string, invalid: boolean) => void>(() => {});

export function NumberField({
  label,
  value,
  onChange,
  testId,
  unit,
  hint,
  large = false,
  optional = false,
  full = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  testId: string;
  unit?: string;
  hint?: string;
  large?: boolean;
  optional?: boolean;
  full?: boolean;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalidText, setInvalidText] = useState(false);
  const reportInvalid = useContext(InvalidFieldsContext);
  useEffect(() => () => reportInvalid(id, false), [id, reportInvalid]);
  const empty = !Number.isFinite(value) || (optional && value === 0);
  const shown = draft ?? (empty ? "" : formatNumber(value, 6, 0, large));
  const invalid = invalidText || (!optional && !Number.isFinite(value));

  return (
    <div className={`eedi-field${full ? " eedi-full" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <div className="eedi-control" data-invalid={invalid}>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          data-testid={testId}
          value={shown}
          placeholder={optional ? "0" : ""}
          aria-invalid={invalid}
          aria-describedby={hint || invalid ? `${id}-hint` : undefined}
          onFocus={(event) => {
            const element = event.currentTarget;
            if (!invalidText) setDraft(empty ? "" : formatNumber(value, 6, 0, false));
            element.select();
          }}
          onBlur={() => {
            if (!invalidText) setDraft(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
          onChange={(event) => {
            const text = event.target.value;
            setDraft(text);
            const parsed = parseNumber(text, large);
            const bad = text.trim() !== "" && !Number.isFinite(parsed);
            setInvalidText(bad);
            reportInvalid(id, bad);
            onChange(Number.isFinite(parsed) ? parsed : optional ? 0 : NaN);
          }}
        />
        {unit && <span className="eedi-unit">{unit}</span>}
      </div>
      {(hint || invalid) && (
        <p id={`${id}-hint`} className={invalid ? "eedi-hint eedi-error-text" : "eedi-hint"}>
          {invalid ? "Enter a valid number (for example: 12.5)." : hint}
        </p>
      )}
    </div>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  testId,
  full = false,
}: {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
  testId: string;
  full?: boolean;
}) {
  const id = useId();
  return (
    <div className={`eedi-field${full ? " eedi-full" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="eedi-control eedi-select"
        data-testid={testId}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {(Object.keys(options) as T[]).map((key) => (
          <option key={key} value={key}>
            {options[key]}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  testId,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  testId: string;
  hint?: string;
}) {
  return (
    <label className="eedi-toggle">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        data-testid={testId}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="eedi-switch" aria-hidden="true" />
      <span>
        <span className="eedi-toggle-label">{label}</span>
        {hint && <span className="eedi-hint eedi-block">{hint}</span>}
      </span>
    </label>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="eedi-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function Advanced({
  title,
  summary,
  active,
  testId,
  children,
}: {
  title: string;
  summary: string;
  active: number;
  testId: string;
  children: ReactNode;
}) {
  return (
    <details className="eedi-advanced">
      <summary data-testid={testId}>
        <span className="eedi-advanced-title">
          <strong>{title}</strong>
          <span>{summary}</span>
        </span>
        {active > 0 && <span className="eedi-badge">{active} active</span>}
        <span className="eedi-chevron" aria-hidden="true">
          ⌄
        </span>
      </summary>
      <div className="eedi-grid eedi-advanced-body">{children}</div>
    </details>
  );
}

const fuelOptions = Object.fromEntries(
  Object.entries(FUELS).map(([key, fuel]) => [key, fuel.label]),
) as Record<FuelType, string>;

export function FuelFields({
  spec,
  onChange,
  point,
  testId,
}: {
  spec: FuelSpec;
  onChange: (patch: Partial<FuelSpec>) => void;
  point: string;
  testId: string;
}) {
  return (
    <div>
      <Toggle
        label="Dual fuel"
        checked={spec.dualFuel}
        onChange={(dualFuel) => onChange({ dualFuel })}
        testId={`toggle-dual-${testId}`}
      />
      {spec.dualFuel ? (
        <div className="eedi-grid eedi-mt">
          <SelectField
            label="Gas fuel"
            value={spec.gasFuel}
            options={fuelOptions}
            onChange={(gasFuel) => onChange({ gasFuel })}
            testId={`select-gas-fuel-${testId}`}
          />
          <NumberField
            label="Gas SFC"
            unit="g/kWh"
            value={spec.gasSfc}
            onChange={(gasSfc) => onChange({ gasSfc })}
            testId={`input-gas-sfc-${testId}`}
          />
          <SelectField
            label="Pilot fuel"
            value={spec.pilotFuel}
            options={fuelOptions}
            onChange={(pilotFuel) => onChange({ pilotFuel })}
            testId={`select-pilot-fuel-${testId}`}
          />
          <NumberField
            label="Pilot fuel SFC"
            unit="g/kWh"
            optional
            value={spec.pilotSfc}
            onChange={(pilotSfc) => onChange({ pilotSfc })}
            testId={`input-pilot-sfc-${testId}`}
          />
          <NumberField
            full
            label="Gas fuel availability factor fDFgas"
            value={spec.fdfGas}
            onChange={(fdfGas) => onChange({ fdfGas })}
            testId={`input-fdfgas-${testId}`}
            hint="Between 0 and 1. At 0.5 or above, gas is the primary fuel; below 0.5, liquid fuel is also taken into account."
          />
          {!(spec.fdfGas >= 0.5) && (
            <>
              <SelectField
                label="Liquid fuel"
                value={spec.liquidFuel}
                options={fuelOptions}
                onChange={(liquidFuel) => onChange({ liquidFuel })}
                testId={`select-liquid-fuel-${testId}`}
              />
              <NumberField
                label="Liquid fuel SFC"
                unit="g/kWh"
                value={spec.liquidSfc}
                onChange={(liquidSfc) => onChange({ liquidSfc })}
                testId={`input-liquid-sfc-${testId}`}
              />
            </>
          )}
        </div>
      ) : (
        <div className="eedi-grid eedi-mt">
          <SelectField
            label="Fuel"
            value={spec.fuel}
            options={fuelOptions}
            onChange={(fuel) => onChange({ fuel })}
            testId={`select-fuel-${testId}`}
          />
          <NumberField
            label={`SFC (${point})`}
            unit="g/kWh"
            value={spec.sfc}
            onChange={(sfc) => onChange({ sfc })}
            testId={`input-sfc-${testId}`}
          />
        </div>
      )}
    </div>
  );
}
