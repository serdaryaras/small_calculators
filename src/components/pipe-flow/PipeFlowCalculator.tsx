"use client";

import { useMemo, useRef, useState } from "react";
import { ParameterField, ParameterSection, SectionToneProvider } from "@/components/ParameterField";
import { ToolLayout } from "@/components/ToolLayout";
import {
  fmtDiameter,
  fmtFlow,
  fmtVelocity,
  solvePipeFlow,
  type PipeFlowResult,
  type PipeFlowField,
} from "@/lib/pipe-flow/calculation";
import { PIPE_FLOW_PARAMS as P } from "@/lib/pipe-flow/parameters";

const inputClass =
  "w-full rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-3 py-2 text-sm tabular-nums outline-none focus:border-[var(--accent)]";

const readOnlyClass =
  "w-full rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/5 px-3 py-2 text-sm font-semibold tabular-nums text-[var(--accent)]";

type SavedCalculation = Extract<PipeFlowResult, { ok: true }> & { id: number };

const SOLVE_OPTIONS: { id: PipeFlowField; label: string }[] = [
  { id: "flowM3H", label: "Q (flow rate)" },
  { id: "diameterMm", label: "d (diameter)" },
  { id: "velocityMs", label: "v (velocity)" },
];

function FlowInput({
  name,
  description,
  value,
  onChange,
  unit,
  readOnly,
  readOnlyDisplay,
  onCommit,
}: {
  name: string;
  description: string;
  value: string;
  onChange: (v: string) => void;
  unit: string;
  readOnly?: boolean;
  readOnlyDisplay?: string;
  onCommit?: () => void;
}) {
  return (
    <ParameterField
      name={`${name} (${unit})`}
      description={description}
      value={
        readOnly ? (
          <div className={readOnlyClass}>{readOnlyDisplay ?? "—"}</div>
        ) : (
          <input
            type="number"
            className={inputClass}
            value={value}
            min={0}
            step="any"
            placeholder="—"
            onChange={(e) => onChange(e.target.value)}
            onBlur={onCommit}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCommit?.();
            }}
          />
        )
      }
    />
  );
}

export function PipeFlowCalculator() {
  const [solveFor, setSolveFor] = useState<PipeFlowField>("velocityMs");
  const [flowStr, setFlowStr] = useState("");
  const [diameterStr, setDiameterStr] = useState("");
  const [velocityStr, setVelocityStr] = useState("");

  const result = useMemo(
    () => solvePipeFlow(solveFor, flowStr, diameterStr, velocityStr),
    [solveFor, flowStr, diameterStr, velocityStr],
  );

  const [history, setHistory] = useState<SavedCalculation[]>([]);
  const historyRef = useRef<SavedCalculation[]>([]);
  const editing = useRef(false);

  const saveCurrent = () => {
    if (!result.ok) return;
    const previous = historyRef.current[historyRef.current.length - 1];
    if (
      previous &&
      previous.flowM3H === result.flowM3H &&
      previous.diameterMm === result.diameterMm &&
      previous.velocityMs === result.velocityMs
    ) {
      return;
    }
    const next = [
      ...historyRef.current,
      { ...result, id: historyRef.current.length + 1 },
    ];
    historyRef.current = next;
    setHistory(next);
  };

  const commitCurrent = () => {
    saveCurrent();
    editing.current = false;
  };

  const changeInput = (setter: (v: string) => void, value: string) => {
    // Save once per edit so intermediate keystrokes do not fill the history.
    if (!editing.current) {
      saveCurrent();
      editing.current = true;
    }
    setter(value);
  };

  const changeSolveFor = (next: PipeFlowField) => {
    commitCurrent();
    setSolveFor(next);
  };

  const reset = () => {
    setFlowStr("");
    setDiameterStr("");
    setVelocityStr("");
    historyRef.current = [];
    editing.current = false;
    setHistory([]);
  };

  const solvedDisplay = result.ok
    ? {
        flowM3H: `${fmtFlow(result.flowM3H)} m³/h`,
        diameterMm: `${fmtDiameter(result.diameterMm)} mm`,
        velocityMs: `${fmtVelocity(result.velocityMs)} m/s`,
      }
    : null;

  return (
    <ToolLayout
      title="Pipe Flow (Q = A·V)"
      description="Volumetric flow rate from pipe cross-section and mean velocity."
    >
      <div className="mb-6 rounded-lg border border-[var(--accent)]/30 bg-[var(--background)] px-4 py-3 text-sm">
        <strong>Q = A · v</strong> with{" "}
        <span className="tabular-nums">A = π(d/2000)²</span> m²,{" "}
        <span className="tabular-nums">Q</span> in m³/h,{" "}
        <span className="tabular-nums">d</span> in mm,{" "}
        <span className="tabular-nums">v</span> in m/s →{" "}
        <span className="tabular-nums">Q = π(d/2000)² · v · 3600</span>.
      </div>

      <SectionToneProvider>
        <ParameterSection title="Inputs" tone={0}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--card-border)] px-4 py-3">
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Calculate</legend>
              <span className="mr-1 self-center text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                Calculate
              </span>
              {SOLVE_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm ${
                    solveFor === opt.id
                      ? "border-[var(--accent)] bg-[var(--accent)]/10 font-semibold text-[var(--accent)]"
                      : "border-[var(--card-border)] hover:border-[var(--accent)]/50"
                  }`}
                >
                  <input
                    type="radio"
                    name="solve-for"
                    className="sr-only"
                    checked={solveFor === opt.id}
                    onChange={() => changeSolveFor(opt.id)}
                  />
                  {opt.label}
                </label>
              ))}
            </fieldset>
            <button
              type="button"
              onClick={reset}
              className="rounded-lg border border-[var(--card-border)] px-3 py-1.5 text-sm font-medium hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Reset
            </button>
          </div>

          <FlowInput
            name={P.flowM3H.name}
            description={P.flowM3H.description}
            unit={P.flowM3H.unit}
            value={flowStr}
            onChange={(value) => changeInput(setFlowStr, value)}
            onCommit={commitCurrent}
            readOnly={solveFor === "flowM3H"}
            readOnlyDisplay={solvedDisplay?.flowM3H}
          />
          <FlowInput
            name={P.diameterMm.name}
            description={P.diameterMm.description}
            unit={P.diameterMm.unit}
            value={diameterStr}
            onChange={(value) => changeInput(setDiameterStr, value)}
            onCommit={commitCurrent}
            readOnly={solveFor === "diameterMm"}
            readOnlyDisplay={solvedDisplay?.diameterMm}
          />
          <FlowInput
            name={P.velocityMs.name}
            description={P.velocityMs.description}
            unit={P.velocityMs.unit}
            value={velocityStr}
            onChange={(value) => changeInput(setVelocityStr, value)}
            onCommit={commitCurrent}
            readOnly={solveFor === "velocityMs"}
            readOnlyDisplay={solvedDisplay?.velocityMs}
          />
        </ParameterSection>
      </SectionToneProvider>

      <div className="mt-6 rounded-lg bg-[var(--background)] px-4 py-4">
        {result.ok ? (
          <>
            <p className="text-sm text-[var(--muted)]">
              Result — all values consistent with Q = A·v
            </p>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-[var(--muted)]">Q</dt>
                <dd className="text-lg font-semibold tabular-nums text-[var(--accent)]">
                  {fmtFlow(result.flowM3H)} m³/h
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">d</dt>
                <dd className="text-lg font-semibold tabular-nums text-[var(--accent)]">
                  {fmtDiameter(result.diameterMm)} mm
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">v</dt>
                <dd className="text-lg font-semibold tabular-nums text-[var(--accent)]">
                  {fmtVelocity(result.velocityMs)} m/s
                </dd>
              </div>
            </dl>
          </>
        ) : (
          <>
            <p className="text-sm text-[var(--muted)]">Result</p>
            <p className="mt-1 text-sm text-[var(--muted)]">{result.message}</p>
          </>
        )}

        {history.length > 0 && (
          <div className="mt-4 border-t border-[var(--card-border)] pt-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold">Calculation history</h2>
              <p className="text-xs text-[var(--muted)]">Use Reset to clear all calculations.</p>
            </div>
            <table className="w-full table-fixed text-left text-xs tabular-nums sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--card-border)] text-[var(--muted)]">
                  <th scope="col" className="w-8 py-2 pr-1 font-medium sm:w-10">#</th>
                  <th scope="col" className="px-1 py-2 font-medium">Q (m³/h)</th>
                  <th scope="col" className="px-1 py-2 font-medium">d (mm)</th>
                  <th scope="col" className="px-1 py-2 font-medium">v (m/s)</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().map((entry) => (
                  <tr key={entry.id} className="border-b border-[var(--card-border)] last:border-b-0">
                    <td className="py-2 pr-1 text-[var(--muted)]">{entry.id}</td>
                    <td className={`break-words px-1 py-2 ${entry.solved === "flowM3H" ? "font-semibold text-[var(--accent)]" : ""}`}>
                      {fmtFlow(entry.flowM3H)}
                    </td>
                    <td className={`break-words px-1 py-2 ${entry.solved === "diameterMm" ? "font-semibold text-[var(--accent)]" : ""}`}>
                      {fmtDiameter(entry.diameterMm)}
                    </td>
                    <td className={`break-words px-1 py-2 ${entry.solved === "velocityMs" ? "font-semibold text-[var(--accent)]" : ""}`}>
                      {fmtVelocity(entry.velocityMs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
