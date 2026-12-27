"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import logo from "@/components/ice-power/arti-logo.png";
import { EXAMPLE_INPUT, calculateEedi, formatNumber } from "@/lib/eedi/phase3";
import { explainedCalculation, type ExplainedRow } from "@/lib/eedi/explanations";
import { EediForm } from "./phase3/EediForm";
import { InvalidFieldsContext } from "./phase3/Fields";
import { LimitChart } from "./phase3/LimitChart";
import "./phase3/eedi.css";

const DISCLAIMER =
  "Sonuçlar ön tasarım içindir; İdare veya klas kuruluşu tarafından yapılan doğrulamanın yerini almaz. Dayanak: MEPC.364(79), MEPC.410(84), MARPOL Annex VI Kural 22 ve 24.";

function CalculationTable({
  title,
  rows,
  testId,
  empty,
}: {
  title: string;
  rows: ExplainedRow[];
  testId: string;
  empty?: string;
}) {
  return (
    <section className="eedi-card" data-testid={testId}>
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="eedi-hint">{empty}</p>
      ) : (
        <div className="eedi-calculations">
          <div className="eedi-calc-head" aria-hidden="true">
            <span>Hesap</span>
            <span>Sonuç</span>
            <span>Neden böyle hesaplanır?</span>
          </div>
          {rows.map((row) => (
            <div
              key={row.id}
              className={`eedi-calc-row${row.strong ? " eedi-calc-strong" : ""}`}
              data-testid={`row-${row.id}`}
            >
              <div className="eedi-calc-main">
                <h3>{row.label}</h3>
                <p className="eedi-formula">{row.formula}</p>
                {row.substitution.length > 0 && (
                  <details className="eedi-substitution">
                    <summary>Sayısal hesabı göster</summary>
                    <div>
                      {row.substitution.map((line, index) => (
                        <p key={index}>{line}</p>
                      ))}
                    </div>
                  </details>
                )}
              </div>
              <div className="eedi-calc-value">
                <span className="eedi-num">{row.value}</span>
                {row.unit && <span className="eedi-calc-unit">{row.unit}</span>}
              </div>
              <p className="eedi-explanation">{row.explanation}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function EediCalculator() {
  const [input, setInput] = useState(EXAMPLE_INPUT);
  const [formKey, setFormKey] = useState(0);
  const [invalidFields, setInvalidFields] = useState<Set<string>>(() => new Set());
  const [pdfState, setPdfState] = useState<"idle" | "busy" | "error">("idle");
  const [resultSeen, setResultSeen] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const calculationsRef = useRef<HTMLDivElement>(null);

  const reportInvalid = useCallback((id: string, invalid: boolean) => {
    setInvalidFields((previous) => {
      if (previous.has(id) === invalid) return previous;
      const next = new Set(previous);
      if (invalid) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const result = useMemo(() => {
    const calculated = calculateEedi(input);
    if (invalidFields.size === 0) return calculated;
    return {
      ...calculated,
      errors: [
        "Girilen alanlardan biri geçersiz bir sayı içeriyor. İşaretli alanı düzeltin.",
        ...calculated.errors,
      ],
      attained: null,
      required: null,
      compliant: null,
      marginPct: null,
      steps: [],
    };
  }, [input, invalidFields]);

  const explained = useMemo(() => explainedCalculation(input, result), [input, result]);
  const invalid = result.errors.length > 0;

  useEffect(() => {
    if (!resultRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setResultSeen(entry.isIntersecting || entry.boundingClientRect.top < 0),
      { rootMargin: "0px 0px -35% 0px" },
    );
    observer.observe(resultRef.current);
    return () => observer.disconnect();
  }, []);

  const reset = () => {
    setInput(EXAMPLE_INPUT);
    setInvalidFields(new Set());
    setFormKey((key) => key + 1);
    setPdfState("idle");
  };

  const download = async () => {
    setPdfState("busy");
    try {
      const { downloadEediPdf } = await import("@/lib/eedi/phase3-pdf");
      await downloadEediPdf(input, result);
      setPdfState("idle");
    } catch (error) {
      console.error(error);
      setPdfState("error");
    }
  };

  const setAllDetails = (open: boolean) => {
    calculationsRef.current
      ?.querySelectorAll<HTMLDetailsElement>("details.eedi-substitution")
      .forEach((element) => {
        element.open = open;
      });
  };

  const status = invalid ? "error" : result.compliant === null ? "none" : result.compliant ? "pass" : "fail";
  const statusLabel = {
    error: "Eksik veya geçersiz veri",
    none: "Sınır uygulanmıyor",
    pass: "Uygun",
    fail: "Uygun değil",
  }[status];
  const margin =
    result.marginPct === null
      ? invalid
        ? "Sonuç için işaretli verileri düzeltin."
        : "Yalnızca ulaşılan EEDI gösteriliyor."
      : `Sınırın %${formatNumber(Math.abs(result.marginPct), 1)} ${result.marginPct >= 0 ? "altında" : "üstünde"}`;

  return (
    <div className="eedi-app" lang="tr">
      <header className="eedi-header">
        <div className="eedi-header-inner">
          <div className="eedi-brand">
            <img src={logo.src} alt="ARTI Engineering" className="eedi-logo" data-testid="img-logo" />
            <div>
              <h1>Enerji Verimliliği Tasarım İndeksi (EEDI)</h1>
              <p className="eedi-reference">EEDI Faz 3 · MEPC.364(79)</p>
            </div>
          </div>
          <div className="eedi-actions">
            <nav aria-label="Gezinme" className="eedi-nav">
              <Link href="/">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m12 19-7-7 7-7" />
                  <path d="M19 12H5" />
                </svg>
                Ana sayfa
              </Link>
            </nav>
            <button
              type="button"
              className="eedi-button eedi-button-quiet"
              onClick={reset}
              data-testid="button-reset"
              aria-label="Örneğe dön"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              <span>Örneğe dön</span>
            </button>
            <button
              type="button"
              className="eedi-button eedi-button-primary"
              onClick={download}
              disabled={invalid || pdfState === "busy"}
              data-testid="button-pdf"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
                <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                <path d="M10 9H8" />
                <path d="M16 13H8" />
                <path d="M16 17H8" />
              </svg>
              {pdfState === "busy" ? "Hazırlanıyor…" : "PDF raporu"}
            </button>
          </div>
        </div>
      </header>

      <div className="eedi-content">
        <p className="eedi-print-title">Enerji Verimliliği Tasarım İndeksi (EEDI)</p>
        <p className="eedi-intro">
          EEDI, geminin taşıma kapasitesi ve hızına göre oluşturduğu CO₂ miktarını gösterir. Hesaplanan
          değer, geminin Faz 3 sınırıyla karşılaştırılır.
        </p>
        {pdfState === "error" && (
          <p role="alert" className="eedi-error-text">
            PDF oluşturulamadı. Lütfen tekrar deneyin.
          </p>
        )}

        <div className="eedi-layout">
          <div className="eedi-form-card">
            <InvalidFieldsContext.Provider value={reportInvalid}>
              <EediForm key={formKey} input={input} onChange={setInput} />
            </InvalidFieldsContext.Provider>
          </div>

          <div className="eedi-results" ref={resultRef}>
            <div className="eedi-summary">
              <div className="eedi-summary-top">
                <p>Ulaşılan EEDI</p>
                <p className="eedi-attained" data-testid="text-attained">
                  {formatNumber(result.attained)}
                </p>
                <p className="eedi-summary-unit">{result.unit}</p>
              </div>
              <div className={`eedi-status eedi-status-${status}`} role="status">
                <strong data-testid="status-compliance">{statusLabel}</strong>
                <span data-testid="text-margin">{margin}</span>
              </div>
              <dl className="eedi-summary-grid">
                <div>
                  <dt>Gerekli EEDI</dt>
                  <dd data-testid="text-required">{formatNumber(result.required?.value)}</dd>
                </div>
                <div>
                  <dt>{result.marginPct !== null && result.marginPct < 0 ? "Aşım" : "Marj"}</dt>
                  <dd>
                    {result.marginPct === null ? "—" : `%${formatNumber(Math.abs(result.marginPct), 1)}`}
                  </dd>
                </div>
              </dl>
              <section aria-label="Sınır grafiği" className="eedi-chart-wrap">
                <LimitChart input={input} result={result} />
              </section>
            </div>

            {result.errors.length > 0 && (
              <div className="eedi-message eedi-message-error" data-testid="list-errors" role="alert">
                <h3>Düzeltilmesi gerekenler</h3>
                <ul>
                  {result.errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            )}
            {result.warnings.length > 0 && (
              <div className="eedi-message" data-testid="list-warnings">
                <h3>Uyarılar</h3>
                <ul>
                  {result.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="eedi-breakdown" ref={calculationsRef}>
          {invalid ? (
            <section className="eedi-card">
              <h2>Adım adım hesap</h2>
              <p className="eedi-hint">Girdiler düzeltildiğinde hesap adımları burada görünür.</p>
            </section>
          ) : (
            <>
              <div className="eedi-breakdown-toolbar">
                <div>
                  <h2>Hesap dökümü</h2>
                  <p className="eedi-hint">
                    Her adımın yanında açıklaması bulunur. Sayıların formüle nasıl yerleştirildiğini görmek
                    için ilgili adımı açabilirsiniz.
                  </p>
                </div>
                <div className="eedi-detail-buttons">
                  <button type="button" className="eedi-button" onClick={() => setAllDetails(true)}>
                    Tüm sayısal hesapları aç
                  </button>
                  <button type="button" className="eedi-button" onClick={() => setAllDetails(false)}>
                    Tümünü kapat
                  </button>
                </div>
              </div>
              <CalculationTable title="Adım adım hesap" rows={explained.steps} testId="section-steps" />
              <CalculationTable
                title="Referans hattı ve sınır"
                rows={explained.limits}
                testId="section-limits"
              />
              <CalculationTable
                title="Düzeltme faktörleri"
                rows={explained.factors}
                testId="section-factors"
                empty="Bu gemi için etkin düzeltme faktörü yok; fj, fi, fc, fl ve fm değerleri 1'dir."
              />
            </>
          )}
        </div>

        <footer className="eedi-footer">{DISCLAIMER}</footer>
      </div>

      {!resultSeen && (
        <button
          type="button"
          className="eedi-mobile-result"
          data-testid="button-show-results"
          aria-label="Sonuçlara git"
          onClick={() =>
            resultRef.current?.scrollIntoView({
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
              block: "start",
            })
          }
        >
          <span className="eedi-num">{formatNumber(result.attained)}</span>
          <span>
            <strong>{statusLabel}</strong>
            <small>
              {invalid
                ? "Ayrıntıları gör"
                : result.required?.value == null
                  ? "Ulaşılan EEDI"
                  : `Gerekli EEDI ${formatNumber(result.required.value)}`}
            </small>
          </span>
          <span aria-hidden="true">↓</span>
        </button>
      )}
    </div>
  );
}
