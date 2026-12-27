"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
// Transparent version of the shared src/components/LOGO.jpg, with its white background removed.
import artiLogo from "./arti-logo.png";

const ARTI_LOGO_SRC = artiLogo.src;
import {
  CONSTANTS,
  DRAUGHTS,
  DRAUGHT_FIELDS,
  DRAUGHT_LABELS,
  EXAMPLE_FORM,
  FIELDS,
  ICE_CLASSES,
  PROPELLER_COEFFICIENTS,
  SHIP_FIELDS,
  SYMBOLS,
  decimalHint,
  defaultIceThickness,
  evaluateIcePower,
  formatInput,
  formatNumber,
  parseNumber,
  type FieldKey,
  type IceClass,
  type IcePowerForm,
  type IcePowerResult,
  type Evaluation,
  type PropellerCount,
  type PropellerType,
  type WaterlineResult,
} from "@/lib/ice-power/calculation";
import {
  ArrowLeft,
  Button,
  FileText,
  Input,
  Printer,
  RotateCcw,
  Switch,
  Textarea,
  ToastAction,
  ToastProvider,
  cn,
  useToast,
} from "./controls";
import "./ice-power.css";

type ReportInfo = {
  ship: string;
  hull: string;
  project: string;
  company: string;
  preparedBy: string;
  checkedBy: string;
  revision: string;
  notes: string;
};

type BreakdownSection = {
  title: string;
  rows: {
    id: string;
    symbol: ReactNode;
    name: string;
    unit?: string;
    formula: ReactNode;
    value: (data: WaterlineResult) => string;
    note?: (data: WaterlineResult) => string | null;
    strong?: boolean;
  }[];
};

function SymbolText({ b, s }: { b: string; s?: string }) {
  return (
    <span className="sym">
      {b}
      {s && <sub>{s}</sub>}
    </span>
  );
}

function FieldSymbol({ name }: { name: FieldKey }) {
  const [base, subscript] = SYMBOLS[name];
  return <SymbolText b={base} s={subscript} />;
}

const ratioSymbol = (
    <>
      (<SymbolText b="L" />·<SymbolText b="T" />
      {" / "}
      <SymbolText b="B" />
      ²)³
    </>
  ),
  psiSymbol = <SymbolText b="ψ" />,
  cPsiSymbol = <SymbolText b="C" s="ψ" />,
  cMuSymbol = <SymbolText b="C" s="μ" />,
  hfSymbol = <SymbolText b="H" s="F" />,
  hmSymbol = <SymbolText b="H" s="M" />,
  bSymbol = <SymbolText b="B" />,
  tSymbol = <SymbolText b="T" />,
  lSymbol = <SymbolText b="L" />,
  dpSymbol = <SymbolText b="D" s="P" />,
  lBowSymbol = <SymbolText b="L" s="BOW" />,
  lParSymbol = <SymbolText b="L" s="PAR" />,
  awfSymbol = <SymbolText b="A" s="wf" />,
  rchSymbol = <SymbolText b="R" s="CH" />,
  kcSymbol = <SymbolText b="K" s="C" />,
  alphaSymbol = <SymbolText b="α" />,
  phi1Symbol = <SymbolText b="φ" s="1" />,
  phi2Symbol = <SymbolText b="φ" s="2" />,
  constantC = (s: string) => <SymbolText b="C" s={s} />,
  constantF = (s2: string) => <SymbolText b="f" s={s2} />,
  constantG = (s3: string) => <SymbolText b="g" s={s3} />;

function breakdownSections(iceClass: IceClass): BreakdownSection[] {
  const defaultNote = iceClass === "IA_SUPER" ? undefined : () => "IA SUPER only; set to 0";
  return [
    {
      title: "Intermediate values",
      rows: [
        {
          id: "psi",
          symbol: psiSymbol,
          name: "Bow surface angle",
          unit: "°",
          formula: (
            <>
              {"arctan(tan "}
              {phi2Symbol}
              {" / sin "}
              {alphaSymbol})
            </>
          ),
          value: (data) => formatNumber(data.psi, 2),
        },
        {
          id: "cpsi",
          symbol: cPsiSymbol,
          name: "Angle coefficient",
          formula: (
            <>
              0.047·{psiSymbol}
              {" − 2.115; "}
              {psiSymbol}
              {" ≤ 45°: 0"}
            </>
          ),
          value: (data2) => formatNumber(data2.CPsi, 4),
          note: (data3) => (data3.psi <= 45 ? "ψ ≤ 45°; set to 0" : null),
        },
        {
          id: "cmu",
          symbol: cMuSymbol,
          name: "Friction coefficient",
          formula: (
            <>
              {"0.15·cos "}
              {phi2Symbol}
              {" + sin "}
              {psiSymbol}
              {"·sin "}
              {alphaSymbol}; minimum 0.45
            </>
          ),
          value: (data4) => formatNumber(data4.CMu, 4),
          note: (data5) =>
            data5.CMuRaw < 0.45
              ? `Calculated ${formatNumber(data5.CMuRaw, 4)}; lower limit of 0.45 applied`
              : null,
        },
        {
          id: "hf",
          symbol: hfSymbol,
          name: "Thickness of the displaced ice layer",
          unit: "m",
          formula: (
            <>
              0.26 + ({hmSymbol}·{bSymbol})<sup>0.5</sup>
            </>
          ),
          value: (data6) => formatNumber(data6.HF, 3),
        },
        {
          id: "ltb",
          symbol: ratioSymbol,
          name: "Dimension ratio, value used",
          formula: (
            <>
              {"5 ≤ "}
              {ratioSymbol}
              {" ≤ 20"}
            </>
          ),
          value: (data7) => formatNumber(data7.ltb3, 3),
          note: (data8) =>
            data8.ltb3Raw < 5
              ? `Raw value ${formatNumber(data8.ltb3Raw, 3)}; lower limit of 5 applied`
              : data8.ltb3Raw > 20
                ? `Raw value ${formatNumber(data8.ltb3Raw, 3)}; upper limit of 20 applied`
                : `Raw value ${formatNumber(data8.ltb3Raw, 3)}; within limits`,
        },
      ],
    },
    {
      title: "Channel resistance: five terms and total",
      rows: [
        {
          id: "c1",
          symbol: constantC("1"),
          name: "Term 1",
          unit: "N",
          formula: (
            <>
              {constantF("1")}·{bSymbol}·{lParSymbol}
              {" / (2"}
              {tSymbol}/{bSymbol}
              {" + 1) + (1 + 0.021·"}
              {phi1Symbol})·({constantF("2")}·{bSymbol}
              {" + "}
              {constantF("3")}·{lBowSymbol}
              {" + "}
              {constantF("4")}·{bSymbol}·{lBowSymbol})
            </>
          ),
          value: (data9) => formatNumber(data9.terms.C1),
          note: defaultNote,
        },
        {
          id: "c2",
          symbol: constantC("2"),
          name: "Term 2",
          unit: "N",
          formula: (
            <>
              (1 + 0.063·{phi1Symbol})·({constantG("1")}
              {" + "}
              {constantG("2")}·{bSymbol}
              {") + "}
              {constantG("3")}·(1 + 1.2{tSymbol}/{bSymbol})·{bSymbol}² / √{lSymbol}
            </>
          ),
          value: (data10) => formatNumber(data10.terms.C2),
          note: defaultNote,
        },
        {
          id: "brash",
          symbol: "Term 3",
          name: "Brash ice",
          unit: "N",
          formula: (
            <>
              {constantC("3")}·({hfSymbol}
              {" + "}
              {hmSymbol})²·({bSymbol}
              {" + "}
              {cPsiSymbol}·{hfSymbol})·{cMuSymbol}
            </>
          ),
          value: (data11) => formatNumber(data11.terms.brash),
        },
        {
          id: "parallel",
          symbol: "Term 4",
          name: "Parallel midbody",
          unit: "N",
          formula: (
            <>
              {constantC("4")}·{lParSymbol}·{hfSymbol}²
            </>
          ),
          value: (data12) => formatNumber(data12.terms.parallel),
        },
        {
          id: "bow",
          symbol: "Term 5",
          name: "Bow waterline area",
          unit: "N",
          formula: (
            <>
              {constantC("5")}·{ratioSymbol}·{awfSymbol}
              {" / "}
              {lSymbol}
            </>
          ),
          value: (data13) => formatNumber(data13.terms.bow),
        },
        {
          id: "rch",
          symbol: rchSymbol,
          name: "Channel resistance",
          unit: "N",
          strong: true,
          formula: <>Sum of the five terms</>,
          value: (data14) => formatNumber(data14.RCH),
        },
      ],
    },
    {
      title: "Engine power",
      rows: [
        {
          id: "kc",
          symbol: kcSymbol,
          name: "Propeller coefficient",
          formula: <>Table 3: number and type of propellers</>,
          value: (data15) => formatNumber(data15.Kc, 2),
        },
        {
          id: "p",
          symbol: <SymbolText b="P" />,
          name: "Calculated power",
          unit: "kW",
          strong: true,
          formula: (
            <>
              {kcSymbol}·({rchSymbol}
              {" / 1000)"}
              <sup>3/2</sup>
              {" / "}
              {dpSymbol}
            </>
          ),
          value: (data16) => formatNumber(data16.P, 1),
        },
      ],
    },
  ];
}

function ConstantsList() {
  return (
    <p className="num text-sm leading-relaxed text-muted-foreground">
      {Object.entries(CONSTANTS).map(([entryKey, entryValue]) => (
        <span key={entryKey} className="mr-5 inline-block whitespace-nowrap">
          <span className="text-base text-foreground">
            <SymbolText b={entryKey[0]} s={entryKey.slice(1)} />
          </span>
          {" = "}
          {formatConstant(entryValue)}
        </span>
      ))}
    </p>
  );
}

const formatConstant = (value: number) => value.toLocaleString("en-US");

function CalculationBreakdown({ result, iceClass }: { result: IcePowerResult; iceClass: IceClass }) {
  const columns = [
    { label: "UIWL", data: result.uiwl, on: result.governing === "UIWL" },
    { label: "LIWL", data: result.liwl, on: result.governing === "LIWL" },
  ];
  return (
    <div className="grid gap-6">
      {breakdownSections(iceClass).map((item) => (
        <section key={item.title}>
          <h3 className="mb-2 text-base font-semibold">{item.title}</h3>
          <div className="overflow-hidden rounded-lg border border-card-border bg-card print:rounded-none">
            <table className="calc-table text-sm" role="table">
              <thead role="rowgroup">
                <tr role="row" className="text-muted-foreground">
                  <th role="columnheader" className="w-[27%] font-medium">
                    Quantity
                  </th>
                  <th role="columnheader" className="font-medium">
                    Formula
                  </th>
                  {columns.map((item2) => (
                    <th
                      key={item2.label}
                      role="columnheader"
                      className={cn("value font-medium", item2.on && "text-[hsl(var(--signal))]")}
                    >
                      {item2.label}
                      {item2.on && ", governing"}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {item.rows.map((row) => (
                  <tr key={row.id} role="row" className={cn(row.strong && "bg-secondary/60 font-semibold")}>
                    <th role="rowheader" scope="row" className="span font-normal">
                      <span className="text-lg leading-tight">{row.symbol}</span>
                      <span className="block text-muted-foreground">{row.name}</span>
                    </th>
                    <td role="cell" className="span formula font-normal">
                      {row.formula}
                    </td>
                    {columns.map((item3) => {
                      const note = row.note?.(item3.data);
                      return (
                        <td
                          key={item3.label}
                          role="cell"
                          data-label={item3.label}
                          className="value"
                          data-testid={`text-${row.id}-${item3.label.toLowerCase()}`}
                        >
                          <span
                            className={cn(
                              "num whitespace-nowrap text-base font-medium",
                              row.strong && "font-semibold",
                              row.strong && item3.on && "text-[hsl(var(--signal))]",
                            )}
                          >
                            {row.value(item3.data)}
                            {row.unit && (
                              <span className="ml-1 text-sm font-normal text-muted-foreground">
                                {row.unit}
                              </span>
                            )}
                          </span>
                          {note && (
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                              {note}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section className="keep">
        <h3 className="mb-2 text-base font-semibold">Constants</h3>
        <ConstantsList />
      </section>
    </div>
  );
}

function RadioGroup<T extends string | number>({
  name,
  legend,
  hideLegend,
  value,
  options,
  onChange,
  className,
}: {
  name: string;
  legend: string;
  hideLegend?: boolean;
  value: T;
  options:
    { value: T; label: string; detail?: string }[] | readonly { value: T; label: string; detail?: string }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={hideLegend ? "sr-only" : "mb-2 text-sm font-medium"}>{legend}</legend>
      <div className={cn("grid gap-px overflow-hidden rounded-md border border-input bg-border", className)}>
        {options.map((item) => (
          <label
            key={item.value}
            data-testid={`radio-${name}-${item.value}`}
            className={cn(
              "relative flex min-h-11 cursor-pointer flex-col items-center justify-center px-2 py-2 text-center text-sm font-semibold transition-colors md:min-h-10",
              "has-[:focus-visible]:z-10 has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-4 has-[:focus-visible]:outline-current",
              item.value === value
                ? "bg-primary text-primary-foreground"
                : "bg-card text-foreground hover:bg-secondary",
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={item.value === value}
              onChange={() => onChange(item.value)}
            />
            {item.label}
            {item.detail && <span className="text-xs font-normal opacity-85">{item.detail}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ArrowHead({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <path className="head" d="M0 0 L-9 -3.4 L-9 3.4 Z" transform={`translate(${x} ${y}) rotate(${angle})`} />
  );
}

function SvgSymbol({ b, s }: { b: string; s: string }) {
  return (
    <>
      {b}
      <tspan dy="5" fontSize="13" fontStyle="normal">
        {s}
      </tspan>
    </>
  );
}

function HullDiagram({ active }: { active: string | null }) {
  const patternId = useId().replace(/:/g, ""),
    renderDimension = (field: string, content: ReactNode) => (
      <g key={field} className={cn("dim", active === field && "on")}>
        {content}
      </g>
    );
  return (
    <figure className="hull keep">
      <svg
        viewBox="0 0 575 366"
        className="block h-auto w-full"
        role="img"
        aria-label="Hull geometry: top view showing B, L BOW, L PAR, A wf and the angle alpha at B/4; side view showing phi 1, phi 2 and T."
        data-testid="img-hull-geometry"
      >
        <defs>
          <pattern
            id={patternId}
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="7" stroke="currentColor" strokeWidth="1.3" opacity="0.6" />
          </pattern>
        </defs>
        <text className="caption" x="28" y="22">
          Top view
        </text>
        <g className={cn("dim", active === "Awf" && "on")}>
          <path
            d="M330 45 C375 45 401 54.7 436 72.5 L490 100 L436 127.5 C401 145.3 375 155 330 155 Z"
            style={{ fill: `url(#${patternId})`, stroke: "none" }}
          />
          <rect x="352" y="67" width="44" height="28" rx="3" fill="hsl(var(--card))" />
          <text x="358" y="86">
            <SvgSymbol b="A" s="wf" />
          </text>
        </g>
        <path className="aux" d="M20 100 H548" />
        <path className="aux" d="M330 45 V155" />
        <path className="aux" d="M436 127.5 H548" />
        <path className="aux" d="M436 127.5 V300" />
        <path
          className="outline"
          d="M30 80 C62 58 92 45 130 45 H330 C375 45 401 54.7 436 72.5 L490 100 L436 127.5 C401 145.3 375 155 330 155 H130 C92 155 62 142 30 120 Z"
        />
        {renderDimension(
          "B",
          <>
            <line x1="205" y1="47" x2="205" y2="153" />
            <ArrowHead x={205} y={46} angle={-90} />
            <ArrowHead x={205} y={154} angle={90} />
            <text x="183" y="92">
              B
            </text>
          </>,
        )}
        {renderDimension(
          "LBow",
          <>
            <line x1="330" y1="12" x2="330" y2="45" />
            <line x1="490" y1="12" x2="490" y2="100" />
            <line x1="330" y1="22" x2="490" y2="22" />
            <ArrowHead x={330} y={22} angle={180} />
            <ArrowHead x={490} y={22} angle={0} />
            <text x="386" y="16">
              <SvgSymbol b="L" s="BOW" />
            </text>
          </>,
        )}
        {renderDimension(
          "LPar",
          <>
            <line x1="130" y1="155" x2="130" y2="220" />
            <line x1="330" y1="155" x2="330" y2="220" />
            <line x1="130" y1="211" x2="330" y2="211" />
            <ArrowHead x={130} y={211} angle={180} />
            <ArrowHead x={330} y={211} angle={0} />
            <text x="205" y="204">
              <SvgSymbol b="L" s="PAR" />
            </text>
          </>,
        )}
        {renderDimension(
          "alpha",
          <>
            <path d="M490 100 L300 196.8" strokeDasharray="7 4" />
            <path d="M310 100 A180 180 0 0 0 329.6 181.7" />
            <ArrowHead x={310} y={100} angle={-90} />
            <ArrowHead x={329.6} y={181.7} angle={63} />
            <text x="291" y="148">
              α
            </text>
          </>,
        )}
        <g className="dim">
          <line x1="528" y1="82" x2="528" y2="146" />
          <ArrowHead x={528} y={100} angle={90} />
          <ArrowHead x={528} y={127.5} angle={-90} />
          <text x="535" y="119" style={{ fontSize: 16 }}>
            B/4
          </text>
        </g>
        <text className="caption" x="28" y="246">
          Side view
        </text>
        <text className="caption" x="430" y="222" textAnchor="end">
          B/4 section
        </text>
        <path className="aux" d="M20 300 H562" />
        <path className="aux" d="M455 350 H562" />
        <path className="outline" d="M30 255 H511 L470 343 Q466 350 455 350 H130 C90 350 60 335 30 300 Z" />
        <path
          className="outline"
          style={{ strokeWidth: 1.3 }}
          d="M320 347 C365 344 401 320 436 300 C450 292 467 278 474 255"
        />
        {renderDimension(
          "phi2",
          <>
            <path d="M366 340.4 L488 270" strokeDasharray="7 4" />
            <path d="M480 300 A44 44 0 0 0 474.1 278" />
            <ArrowHead x={474.1} y={278} angle={-120} />
            <line x1="463" y1="312" x2="477" y2="292" />
            <text x="443" y="328">
              <SvgSymbol b="φ" s="2" />
            </text>
          </>,
        )}
        {renderDimension(
          "phi1",
          <>
            <path d="M466 351.5 L520 235.7" strokeDasharray="7 4" />
            <path d="M524 300 A34 34 0 0 0 504.4 269.2" />
            <ArrowHead x={504.4} y={269.2} angle={-155} />
            <text x="525" y="280">
              <SvgSymbol b="φ" s="1" />
            </text>
          </>,
        )}
        {renderDimension(
          "T",
          <>
            <line x1="540" y1="300" x2="540" y2="350" />
            <ArrowHead x={540} y={300} angle={-90} />
            <ArrowHead x={540} y={350} angle={90} />
            <text x="549" y="332">
              T
            </text>
          </>,
        )}
      </svg>
    </figure>
  );
}

function NumberInput({
  id,
  value,
  unit,
  label,
  invalid,
  describedBy,
  disabled,
  onChange,
  onFocus,
  onBlur,
}: {
  id: string;
  value: string;
  unit: string;
  label: string;
  invalid: boolean;
  describedBy?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
}) {
  return (
    <div
      className={cn(
        "flex h-11 items-center rounded-md border bg-card transition-colors md:h-10",
        "focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25",
        invalid ? "border-destructive bg-accent/40" : "border-input hover:border-ring",
        disabled && "border-dashed border-border bg-muted hover:border-border",
      )}
    >
      <input
        id={id}
        data-testid={`input-${id.replace(".", "-")}`}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        disabled={disabled}
        value={value}
        onChange={(nextValue) => onChange(nextValue.target.value)}
        onFocus={(event) => {
          event.target.select();
          onFocus();
        }}
        onBlur={onBlur}
        className="num h-full w-full min-w-0 bg-transparent pl-3 text-right text-base font-medium outline-none disabled:text-muted-foreground"
      />
      <span className="w-9 shrink-0 pl-1.5 text-sm text-muted-foreground" aria-hidden="true">
        {unit}
      </span>
    </div>
  );
}

const ID_STATEMENT = "The rules do not specify a minimum engine power requirement for ICE CLASS ID.";

function governingDescription(result: IcePowerResult) {
  return result.governing === "MINIMUM"
    ? `Class minimum governs (${formatNumber(result.minimum)} kW)`
    : result.uiwl.P === result.liwl.P
      ? "UIWL and LIWL give the same result"
      : `${result.governing} draft governs`;
}

function DraughtPower({
  label,
  power,
  result,
  governs,
}: {
  label: string;
  power: number;
  result: IcePowerResult;
  governs: boolean;
}) {
  const required = result.required;
  return (
    <div data-testid={`text-power-${label.toLowerCase()}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm text-[hsl(var(--panel-muted))]">{label}</span>
        <span className={cn("num text-lg font-medium", governs && "text-[hsl(var(--signal-on-panel))]")}>
          {formatNumber(power, 1)} <span className="text-sm font-normal">kW</span>
        </span>
      </div>
      <div className="relative mt-1.5 h-2 bg-[hsl(var(--panel-line))]" aria-hidden="true">
        <div
          className={cn(
            "h-full origin-left transition-transform duration-300 ease-out",
            governs ? "bg-[hsl(var(--signal-on-panel))]" : "bg-[hsl(var(--panel-muted))]",
          )}
          style={{ transform: `scaleX(${power / required})` }}
        />
        <div
          className="absolute -inset-y-1 w-0.5 -translate-x-full bg-primary-foreground"
          style={{ left: `${(result.minimum / required) * 100}%` }}
        />
      </div>
    </div>
  );
}

function ResultPanel({
  evaluation: evaluation2,
  onJump,
}: {
  evaluation: Evaluation;
  onJump: (id: string) => void;
}) {
  return (
    <section
      id="sonuc"
      aria-label="Result"
      className="scroll-mt-4 rounded-lg bg-[hsl(var(--panel))] p-5 text-primary-foreground sm:p-6"
    >
      <h2 className="text-sm font-medium text-[hsl(var(--panel-muted))]">Required minimum engine power</h2>
      {evaluation2.status === "ok" && (
        <>
          <p className="mt-2 flex items-baseline gap-3" aria-live="polite" data-testid="text-required-power">
            <span className="num text-[clamp(2.75rem,5vw,4rem)] font-semibold leading-none tracking-tight">
              {formatNumber(evaluation2.result.required)}
            </span>
            <span className="text-xl text-[hsl(var(--panel-muted))]">kW</span>
          </p>
          <p className="mt-3 font-medium text-[hsl(var(--signal-on-panel))]" data-testid="text-governing">
            {governingDescription(evaluation2.result)}
          </p>
          <div className="mt-5 grid gap-4 border-t border-[hsl(var(--panel-line))] pt-4">
            <DraughtPower
              label="UIWL"
              power={evaluation2.result.uiwl.P}
              result={evaluation2.result}
              governs={evaluation2.result.governing === "UIWL"}
            />
            <DraughtPower
              label="LIWL"
              power={evaluation2.result.liwl.P}
              result={evaluation2.result}
              governs={evaluation2.result.governing === "LIWL"}
            />
            <p className="flex items-center gap-2 text-sm text-[hsl(var(--panel-muted))]">
              <span className="h-3.5 w-0.5 bg-primary-foreground" aria-hidden="true" />
              {"Class minimum: "}
              {formatNumber(evaluation2.result.minimum)}
              {" kW"}
            </p>
          </div>
        </>
      )}
      {evaluation2.status === "exempt" && (
        <div data-testid="status-exempt" aria-live="polite">
          <p className="wide mt-3 text-3xl font-semibold">No requirement</p>
          <p className="mt-3 text-[hsl(var(--panel-muted))]">
            {ID_STATEMENT}
            {" No calculation is performed for this class."}
          </p>
        </div>
      )}
      {evaluation2.status === "invalid" && (
        <div data-testid="status-invalid" aria-live="polite">
          <p className="wide mt-3 text-2xl font-semibold">Calculation pending</p>
          <p className="mt-2 text-sm text-[hsl(var(--panel-muted))]">
            {"Correct "}
            {evaluation2.errors.length}
            {evaluation2.errors.length === 1 ? " value to see the result:" : " values to see the result:"}
          </p>
          <ul className="mt-3 border-t border-[hsl(var(--panel-line))]">
            {evaluation2.errors.slice(0, 5).map((item) => (
              <li key={item.id} className="border-b border-[hsl(var(--panel-line))]">
                <button
                  type="button"
                  data-testid={`button-jump-${item.id.replace(".", "-")}`}
                  onClick={() => onJump(item.id)}
                  className="flex min-h-11 w-full items-center gap-3 py-2 text-left text-sm underline-offset-4 hover:underline"
                >
                  <span className="shrink-0 text-lg text-[hsl(var(--signal-on-panel))]">
                    <FieldSymbol name={item.key} />
                    {item.draught && <span className="ml-1.5 text-xs">{DRAUGHT_LABELS[item.draught]}</span>}
                  </span>
                  <span>{item.message}</span>
                </button>
              </li>
            ))}
          </ul>
          {evaluation2.errors.length > 5 && (
            <p className="mt-3 text-sm text-[hsl(var(--panel-muted))]">
              {"and "}
              {evaluation2.errors.length - 5}
              {evaluation2.errors.length - 5 === 1 ? " more value" : " more values"}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

const REPORT_FIELDS: { key: Exclude<keyof ReportInfo, "notes">; label: string }[] = [
    { key: "ship", label: "Ship name" },
    { key: "hull", label: "IMO / hull no." },
    { key: "project", label: "Project no." },
    { key: "company", label: "Company" },
    { key: "preparedBy", label: "Prepared by" },
    { key: "checkedBy", label: "Checked by" },
    { key: "revision", label: "Revision" },
  ],
  EMPTY_REPORT: ReportInfo = {
    ship: "",
    hull: "",
    project: "",
    company: "",
    preparedBy: "",
    checkedBy: "",
    revision: "",
    notes: "",
  },
  RULE_REFERENCE = "Bureau Veritas NR467, Pt F, Ch 8, Sec 1, [3.1]",
  REPORT_SHIP_FIELDS: FieldKey[] = [...SHIP_FIELDS, "HM"];

function PrintReport({
  form: form2,
  evaluation: evaluation2,
  printedAt: printedAt2,
  info,
}: {
  form: IcePowerForm;
  evaluation: Evaluation;
  printedAt: Date;
  info: ReportInfo;
}) {
  const label = ICE_CLASSES.find((iceClass) => iceClass.value === form2.iceClass)?.label,
    reportValue = (field: string) => {
      const parsed = parseNumber(form2.fields[field]);
      return parsed === null ? "" : formatInput(parsed);
    };
  return (
    <article data-testid="print-report">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-foreground pb-3">
        <div>
          <h1 className="wide text-2xl font-semibold">Ice-class engine power calculation</h1>
          <p className="mt-1">{RULE_REFERENCE}</p>
          <p suppressHydrationWarning>
            {label}
            {". Report date: "}
            {printedAt2.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" })}
          </p>
        </div>
        <img src={ARTI_LOGO_SRC} alt="ARTI Engineering" className="h-14 w-auto" />
      </header>
      {REPORT_FIELDS.some(({ key }) => info[key].trim()) && (
        <dl className="keep mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 border-b border-border pb-3">
          {REPORT_FIELDS.filter(({ key: key2 }) => info[key2].trim()).map(({ key: key3, label: label2 }) => (
            <div key={key3} className="contents">
              <dt className="text-muted-foreground">{label2}</dt>
              <dd className="break-words font-medium">{info[key3]}</dd>
            </div>
          ))}
        </dl>
      )}
      {evaluation2.status === "exempt" && (
        <p className="mt-6 text-lg">
          {ID_STATEMENT}
          {" No calculation was performed."}
        </p>
      )}
      {evaluation2.status === "invalid" && (
        <p className="mt-6 text-lg">No result was generated because inputs are missing or invalid.</p>
      )}
      {evaluation2.status === "ok" && (
        <>
          <section className="keep mt-5 flex items-end justify-between gap-8">
            <div>
              <h2 className="font-medium">Required minimum engine power</h2>
              <p className="num text-4xl font-semibold">
                {formatNumber(evaluation2.result.required)}
                {" kW"}
              </p>
              <p className="mt-1 font-medium">{governingDescription(evaluation2.result)}</p>
            </div>
            <dl className="num grid grid-cols-[auto_auto] gap-x-5 text-right">
              <dt>UIWL</dt>
              <dd>
                {formatNumber(evaluation2.result.uiwl.P, 1)}
                {" kW"}
              </dd>
              <dt>LIWL</dt>
              <dd>
                {formatNumber(evaluation2.result.liwl.P, 1)}
                {" kW"}
              </dd>
              <dt>Class minimum</dt>
              <dd>
                {formatNumber(evaluation2.result.minimum)}
                {" kW"}
              </dd>
            </dl>
          </section>
          <section className="mt-5">
            <h2 className="mb-1 text-lg font-semibold">Inputs</h2>
            <table className="calc-table border-y border-border">
              <tbody>
                {REPORT_SHIP_FIELDS.map((field) => (
                  <tr key={field}>
                    <th className="font-normal">
                      <FieldSymbol name={field} />
                    </th>
                    <td>{FIELDS[field].description}</td>
                    <td className="value num" colSpan={2}>
                      {reportValue(field)} {FIELDS[field].unit}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td />
                  <td>Propellers</td>
                  <td className="value" colSpan={2}>
                    {form2.propellerCount}
                    {", "}
                    {form2.propellerType === "CPP" ? "CPP or electric/hydraulic propulsion" : "FPP"}
                  </td>
                </tr>
                <tr>
                  <td />
                  <td>Bulbous bow</td>
                  <td className="value" colSpan={2}>
                    {form2.bulbousBow ? "Yes (φ1 = 90°)" : "No"}
                  </td>
                </tr>
              </tbody>
            </table>
            <table className="calc-table mt-3 border-b border-border">
              <thead>
                <tr>
                  <th className="font-medium" colSpan={2}>
                    Draft-dependent values
                  </th>
                  <th className="value font-medium">UIWL</th>
                  <th className="value font-medium">LIWL</th>
                </tr>
              </thead>
              <tbody>
                {DRAUGHT_FIELDS.map((field2) => (
                  <tr key={field2}>
                    <th className="font-normal">
                      <FieldSymbol name={field2} />
                    </th>
                    <td>{FIELDS[field2].description}</td>
                    {DRAUGHTS.map((draught) => (
                      <td key={draught} className="value num">
                        {field2 === "phi1" && form2.bulbousBow ? "90" : reportValue(`${draught}.${field2}`)}{" "}
                        {FIELDS[field2].unit}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="keep mt-5">
            <h2 className="mb-1 text-lg font-semibold">Symbol diagram</h2>
            <div className="max-w-[115mm]">
              <HullDiagram active={null} />
            </div>
          </section>
          <section className="mt-5">
            <h2 className="mb-2 text-lg font-semibold">Calculation breakdown</h2>
            <CalculationBreakdown result={evaluation2.result} iceClass={form2.iceClass} />
          </section>
          <p className="keep mt-5 border-t border-border pt-2">
            The default ice thickness (<FieldSymbol name="HM" />) for each class is taken from NR467 Table 4:
            IA Super and IA 1.0 m, IB 0.8 m, IC 0.6 m.
          </p>
        </>
      )}
      {info.notes.trim() && (
        <section className="keep mt-5">
          <h2 className="mb-1 text-lg font-semibold">Notes</h2>
          <p className="whitespace-pre-wrap break-words">{info.notes}</p>
        </section>
      )}
      <section className="keep mt-8 grid grid-cols-2 gap-10">
        {[
          ["Prepared by", info.preparedBy],
          ["Checked by", info.checkedBy],
        ].map(([entryKey, entryValue]) => (
          <div key={entryKey}>
            <p className="font-medium">{entryKey}</p>
            <p className="min-h-6 break-words">{entryValue}</p>
            <p className="mt-10 border-t border-foreground pt-1 text-muted-foreground">Signature / date</p>
          </div>
        ))}
      </section>
    </article>
  );
}

function ReportView({
  info,
  onInfo,
  onBack,
  form: form2,
  evaluation: evaluation2,
  printedAt: printedAt2,
}: {
  info: ReportInfo;
  onInfo: (info: ReportInfo) => void;
  onBack: () => void;
  form: IcePowerForm;
  evaluation: Evaluation;
  printedAt: Date;
}) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="min-h-[100dvh] print:min-h-0">
      <header className="border-b border-border bg-card print:hidden">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-8">
          <h1 className="wide text-2xl font-semibold">Report</h1>
          <div className="flex flex-wrap items-center gap-2">
            <HomeLink />
            <Button
              variant="outline"
              className="min-h-11 md:min-h-10"
              onClick={onBack}
              data-testid="button-back"
            >
              <ArrowLeft aria-hidden="true" />
              {" Back to calculation"}
            </Button>
            <Button
              className="min-h-11 md:min-h-10"
              onClick={() => window.print()}
              disabled={evaluation2.status === "invalid"}
              data-testid="button-print"
            >
              <Printer aria-hidden="true" />
              {" Print / Save as PDF"}
            </Button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1360px] items-start gap-8 px-4 py-7 sm:px-8 lg:grid-cols-[20rem_minmax(0,1fr)] print:block print:max-w-none print:p-0">
        <section className="grid gap-4 print:hidden">
          <h2 className="wide text-xl font-semibold">Report details</h2>
          <p className="text-sm text-muted-foreground">
            All fields are optional; empty fields do not appear in the report. To create a PDF, select PDF
            as the destination in the print dialog.
          </p>
          {REPORT_FIELDS.map(({ key, label }) => (
            <label key={key} className="grid gap-1.5 text-sm">
              {label}
              <Input
                value={info[key]}
                onChange={(nextValue) => onInfo({ ...info, [key]: nextValue.target.value })}
                data-testid={`input-report-${key}`}
              />
            </label>
          ))}
          <label className="grid gap-1.5 text-sm">
            Notes
            <Textarea
              rows={4}
              value={info.notes}
              onChange={(nextValue2) => onInfo({ ...info, notes: nextValue2.target.value })}
              data-testid="input-report-notes"
            />
          </label>
        </section>
        <div className="min-w-0 overflow-x-auto rounded-lg border border-card-border bg-card p-4 sm:p-8 print:overflow-visible print:rounded-none print:border-0 print:p-0">
          <PrintReport form={form2} evaluation={evaluation2} printedAt={printedAt2} info={info} />
        </div>
      </div>
    </div>
  );
}

const ICE_CLASS_OPTIONS = ICE_CLASSES.map((iceClass) => ({
    value: iceClass.value,
    label: iceClass.label.replace("ICE CLASS ", ""),
  })),
  PROPELLER_COUNT_OPTIONS: { value: PropellerCount; label: string }[] = [
    { value: 1, label: "1" },
    { value: 2, label: "2" },
    { value: 3, label: "3" },
  ],
  PROPELLER_TYPE_OPTIONS: { value: PropellerType; label: string; detail: string }[] = [
    { value: "CPP", label: "CPP", detail: "Controllable pitch or electric/hydraulic propulsion" },
    { value: "FPP", label: "FPP", detail: "Fixed pitch" },
  ],
  sectionTitle = "wide text-xl font-semibold";

function HomeLink({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground hover:text-foreground md:min-h-10", className)}
    >
      <ArrowLeft />
      Home
    </Link>
  );
}

function IcePowerContent() {
  const [form, setForm] = useState(EXAMPLE_FORM),
    [activeField, setActiveField] = useState<string | null>(null),
    [printedAt, setPrintedAt] = useState(() => new Date()),
    [showReport, setShowReport] = useState(false),
    [reportInfo, setReportInfo] = useState(EMPTY_REPORT),
    { toast } = useToast();
  useEffect(() => {
    const beforePrint = () => flushSync(() => setPrintedAt(new Date()));
    window.addEventListener("beforeprint", beforePrint);
    return () => window.removeEventListener("beforeprint", beforePrint);
  }, []);
  const evaluation = useMemo(() => evaluateIcePower(form), [form]),
    errors = new Map(
      evaluation.status === "invalid" ? evaluation.errors.map((error) => [error.id, error.message]) : [],
    ),
    updateForm = (changes: Partial<IcePowerForm>) => setForm((previous) => ({ ...previous, ...changes })),
    updateField = (fieldId: string, fieldValue: string) =>
      setForm((previous2) => ({ ...previous2, fields: { ...previous2.fields, [fieldId]: fieldValue } })),
    changeIceClass = (iceClass: IceClass) =>
      setForm((previous3) => ({
        ...previous3,
        iceClass: iceClass,
        fields:
          iceClass === "ID" ? previous3.fields : { ...previous3.fields, HM: defaultIceThickness(iceClass) },
      })),
    resetForm = () => {
      const previousForm = form;
      setForm(EXAMPLE_FORM);
      toast({
        title: "Example values loaded",
        action: (
          <ToastAction
            altText="Restore previous values"
            data-testid="button-undo-reset"
            onClick={() => setForm(previousForm)}
          >
            Undo
          </ToastAction>
        ),
      });
    },
    jumpToField = (id: string) => {
      const element = document.getElementById(id);
      element?.scrollIntoView({ block: "center" });
      element?.focus({ preventScroll: true });
    },
    renderShipField = (htmlFor: "L" | "B" | "Dp" | "HM") => {
      const error2 = errors.get(htmlFor),
        message = error2 ?? decimalHint(form.fields[htmlFor]),
        { unit, description } = FIELDS[htmlFor];
      return (
        <div key={htmlFor}>
          <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline gap-2 text-sm">
            <span className="text-lg leading-none">
              <FieldSymbol name={htmlFor} />
            </span>
            <span className="text-muted-foreground">{description}</span>
          </label>
          <NumberInput
            id={htmlFor}
            value={form.fields[htmlFor]}
            unit={unit}
            label={`${htmlFor}, ${description} (${unit})`}
            invalid={!!error2}
            describedBy={message ? `${htmlFor}-message` : undefined}
            onChange={(nextValue) => updateField(htmlFor, nextValue)}
            onFocus={() => setActiveField(htmlFor)}
            onBlur={() => setActiveField(null)}
          />
          {message && (
            <p
              id={`${htmlFor}-message`}
              data-testid={`text-message-${htmlFor}`}
              className={`mt-1.5 text-sm ${error2 ? "text-destructive" : "text-muted-foreground"}`}
            >
              {message}
            </p>
          )}
        </div>
      );
    },
    upperDraught = parseNumber(form.fields["uiwl.T"]),
    lowerDraught = parseNumber(form.fields["liwl.T"]),
    draughtWarning = upperDraught !== null && lowerDraught !== null && lowerDraught > upperDraught,
    diagram = (
      <div className="rounded-lg border border-card-border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">Symbol diagram</h2>
        <HullDiagram active={activeField} />
      </div>
    );
  return showReport ? (
    <ReportView
      info={reportInfo}
      onInfo={setReportInfo}
      onBack={() => setShowReport(false)}
      form={form}
      evaluation={evaluation}
      printedAt={printedAt}
    />
  ) : (
    <>
      <div className="min-h-[100dvh] pb-24 lg:pb-12 print:hidden">
        <header className="ice-main-header border-b border-border bg-card">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-5 sm:px-8">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <img
                src={ARTI_LOGO_SRC}
                alt="ARTI Engineering"
                className="h-12 w-auto sm:h-14"
              />
              <div>
                <h1 className="wide text-2xl font-semibold leading-tight sm:text-3xl">
                  Ice-class engine power
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">{RULE_REFERENCE}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <HomeLink className="ice-main-home" />
              <Button
                variant="outline"
                className="min-h-11 md:min-h-10"
                onClick={resetForm}
                data-testid="button-reset"
              >
                <RotateCcw aria-hidden="true" />
                {" Reset to example"}
              </Button>
              <Button
                className="min-h-11 md:min-h-10"
                onClick={() => setShowReport(true)}
                data-testid="button-report"
              >
                <FileText aria-hidden="true" />
                {" Create report"}
              </Button>
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
          <div className="grid gap-8 py-7 lg:grid-cols-[minmax(0,1fr)_minmax(370px,440px)] lg:gap-10">
            <div className="grid min-w-0 content-start gap-9">
              <section>
                <h2 className={`${sectionTitle} mb-3`}>Ice class</h2>
                <RadioGroup
                  name="ice-class"
                  legend="Ice class"
                  hideLegend={true}
                  value={form.iceClass}
                  options={ICE_CLASS_OPTIONS}
                  onChange={changeIceClass}
                  className="grid-cols-[1.7fr_repeat(4,1fr)]"
                />
                {form.iceClass !== "ID" && (
                  <div className="mt-5 grid items-start gap-x-6 gap-y-3 md:grid-cols-[15rem_1fr]">
                    {renderShipField("HM")}
                    <p className="max-w-[52ch] text-sm leading-relaxed text-muted-foreground md:pt-6">
                      The default value is taken from NR467 Table 4. Changing the class restores the default value.
                    </p>
                  </div>
                )}
              </section>
              {form.iceClass === "ID" ? (
                <section
                  className="border-l-4 border-[hsl(var(--signal))] py-1 pl-5"
                  data-testid="text-id-statement"
                >
                  <h2 className={sectionTitle}>No power calculation is required for ICE CLASS ID</h2>
                  <p className="mt-2 max-w-[60ch] leading-relaxed text-muted-foreground">
                    {ID_STATEMENT}
                    {" Your ship values are retained when you select another class."}
                  </p>
                </section>
              ) : (
                <>
                  <section>
                    <h2 className={`${sectionTitle} mb-4`}>Ship and propellers</h2>
                    <div className="grid gap-5 md:grid-cols-3">{SHIP_FIELDS.map(renderShipField)}</div>
                    <div className="mt-6 grid gap-5 md:grid-cols-[11rem_1fr]">
                      <RadioGroup
                        name="propeller-count"
                        legend="Number of propellers"
                        value={form.propellerCount}
                        options={PROPELLER_COUNT_OPTIONS}
                        onChange={(nextValue2) => updateForm({ propellerCount: nextValue2 })}
                        className="grid-cols-3 md:h-[3.75rem]"
                      />
                      <RadioGroup
                        name="propeller-type"
                        legend="Propeller type"
                        value={form.propellerType}
                        options={PROPELLER_TYPE_OPTIONS}
                        onChange={(nextValue3) => updateForm({ propellerType: nextValue3 })}
                        className="grid-cols-[1.7fr_1fr] md:min-h-[3.75rem]"
                      />
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground" data-testid="text-kc-selected">
                      {"Table 3: "}
                      <SymbolText b="K" s="C" />
                      {" = "}
                      <span className="num text-foreground">
                        {formatNumber(PROPELLER_COEFFICIENTS[form.propellerCount][form.propellerType], 2)}
                      </span>
                    </p>
                    <label
                      htmlFor="bulbous-bow"
                      className="mt-5 flex min-h-11 cursor-pointer items-center gap-3"
                    >
                      <Switch
                        id="bulbous-bow"
                        data-testid="switch-bulbous-bow"
                        checked={form.bulbousBow}
                        onCheckedChange={(bulbousBow) => updateForm({ bulbousBow: bulbousBow })}
                      />
                      <span>
                        <span className="font-medium">Bulbous bow</span>
                        <span className="block text-sm text-muted-foreground">
                          {"When enabled, both drafts use "}
                          <FieldSymbol name="phi1" />
                          {" = 90°."}
                        </span>
                      </span>
                    </label>
                  </section>
                  <div className="lg:hidden">{diagram}</div>
                  <section>
                    <h2 className={`${sectionTitle} mb-3`}>Draft-dependent values</h2>
                    <div className="rounded-lg border border-card-border bg-card">
                      <div
                        className="hidden grid-cols-[minmax(0,1fr)_9rem_9rem] gap-x-4 px-5 py-3 text-sm md:grid"
                        aria-hidden="true"
                      >
                        <span />
                        <span>
                          <b className="block font-semibold">UIWL</b>
                          <span className="text-muted-foreground">Maximum draft</span>
                        </span>
                        <span>
                          <b className="block font-semibold">LIWL</b>
                          <span className="text-muted-foreground">Minimum draft</span>
                        </span>
                      </div>
                      {DRAUGHT_FIELDS.map((field) => {
                        const { unit: unit2, description: description2 } = FIELDS[field],
                          disabled = field === "phi1" && form.bulbousBow;
                        return (
                          <div
                            key={field}
                            data-testid={`row-${field}`}
                            className={`grid grid-cols-2 items-center gap-x-4 gap-y-2 border-t border-border px-4 py-3 transition-colors first:border-t-0 md:grid-cols-[minmax(0,1fr)_9rem_9rem] md:px-5 md:py-2 ${activeField === field ? "bg-accent/50" : ""}`}
                          >
                            <div className="col-span-2 flex items-baseline gap-3 md:col-span-1">
                              <span className="w-12 shrink-0 text-xl">
                                <FieldSymbol name={field} />
                              </span>
                              <span className="text-sm">
                                {description2}
                                {disabled && (
                                  <span className="block text-muted-foreground">
                                    90° due to bulbous bow
                                  </span>
                                )}
                              </span>
                            </div>
                            {DRAUGHTS.map((draught) => {
                              const id2 = `${draught}.${field}`,
                                message2 = disabled
                                  ? null
                                  : (errors.get(id2) ?? decimalHint(form.fields[id2]));
                              return (
                                <div key={draught} className="min-w-0">
                                  <span
                                    className="mb-1 block text-xs text-muted-foreground md:hidden"
                                    aria-hidden="true"
                                  >
                                    {DRAUGHT_LABELS[draught]}
                                  </span>
                                  <NumberInput
                                    id={id2}
                                    value={disabled ? "90" : form.fields[id2]}
                                    unit={unit2}
                                    label={`${DRAUGHT_LABELS[draught]}: ${description2} (${unit2})`}
                                    invalid={errors.has(id2)}
                                    describedBy={message2 ? `${id2}-message` : undefined}
                                    disabled={disabled}
                                    onChange={(nextValue4) => updateField(id2, nextValue4)}
                                    onFocus={() => setActiveField(field)}
                                    onBlur={() => setActiveField(null)}
                                  />
                                </div>
                              );
                            })}
                            {!disabled &&
                              DRAUGHTS.map((draught2) => {
                                const fieldId = `${draught2}.${field}`,
                                  error3 = errors.get(fieldId),
                                  message3 = error3 ?? decimalHint(form.fields[fieldId]);
                                return message3 ? (
                                  <p
                                    key={draught2}
                                    id={`${fieldId}-message`}
                                    data-testid={`text-message-${draught2}-${field}`}
                                    className={`col-span-full text-sm md:text-right ${error3 ? "text-destructive" : "text-muted-foreground"}`}
                                  >
                                    {DRAUGHT_LABELS[draught2]}
                                    {": "}
                                    {message3}
                                  </p>
                                ) : null;
                              })}
                          </div>
                        );
                      })}
                    </div>
                    {draughtWarning && (
                      <p
                        className="mt-3 text-sm text-accent-foreground"
                        role="status"
                        data-testid="status-draught-warning"
                      >
                        The LIWL draft is greater than the UIWL draft. Check that the values have not been swapped.
                      </p>
                    )}
                  </section>
                </>
              )}
            </div>
            <aside className="min-w-0">
              <div className="grid gap-5 lg:sticky lg:top-5 lg:max-h-[calc(100dvh-2.5rem)] lg:overflow-y-auto">
                <ResultPanel evaluation={evaluation} onJump={jumpToField} />
                {form.iceClass !== "ID" && <div className="hidden lg:block">{diagram}</div>}
              </div>
            </aside>
          </div>
          {evaluation.status !== "exempt" && (
            <section className="border-t border-border py-9">
              <h2 className="wide mb-5 text-2xl font-semibold">Calculation breakdown</h2>
              {evaluation.status === "ok" ? (
                <CalculationBreakdown result={evaluation.result} iceClass={form.iceClass} />
              ) : (
                <p
                  className="max-w-[60ch] rounded-lg border border-dashed border-input p-6 text-muted-foreground"
                  data-testid="status-breakdown-empty"
                >
                  The breakdown will appear here once the highlighted values are corrected.
                </p>
              )}
            </section>
          )}
        </div>
        <a
          href="#sonuc"
          data-testid="link-mobile-result"
          className="fixed inset-x-0 bottom-0 z-40 flex min-h-16 items-center justify-between gap-4 bg-[hsl(var(--panel))] px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-primary-foreground lg:hidden"
        >
          {evaluation.status === "ok" ? (
            <>
              <span className="num whitespace-nowrap text-2xl font-semibold">
                {formatNumber(evaluation.result.required)}
                {" kW"}
              </span>
              <span className="text-right text-sm text-[hsl(var(--signal-on-panel))]">
                {governingDescription(evaluation.result)}
              </span>
            </>
          ) : evaluation.status === "exempt" ? (
            <span className="font-medium">ICE CLASS ID: no power requirement</span>
          ) : (
            <>
              <span className="font-medium">Calculation pending</span>
              <span className="text-sm text-[hsl(var(--signal-on-panel))]">
                {evaluation.errors.length}
                {evaluation.errors.length === 1 ? " value to correct" : " values to correct"}
              </span>
            </>
          )}
        </a>
      </div>
      <div className="hidden print:block">
        <PrintReport form={form} evaluation={evaluation} printedAt={printedAt} info={reportInfo} />
      </div>
    </>
  );
}

export function IcePowerCalculator() {
  return (
    <div className="ice-power" lang="en">
      <ToastProvider>
        <IcePowerContent />
      </ToastProvider>
    </div>
  );
}
