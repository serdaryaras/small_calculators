import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import logo from "@/components/ice-power/arti-logo.png";
import { SHIP_TYPES, formatNumber, inputSummary, phaseDescription, type EediInput } from "./phase3";
import { explainedCalculation, type EediResult, type ExplainedRow } from "./explanations";

export const EEDI_DISCLAIMER =
  "Results are for preliminary design and do not replace verification by the Administration or a classification society. References: MEPC.364(79), MEPC.410(84), MARPOL Annex VI Regulations 22 and 24.";

async function dataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load report file: ${url}`);
  const blob = await response.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function complianceLabel(result: EediResult): string {
  if (result.errors.length > 0) return "Missing or invalid data";
  if (result.compliant === null) return "No limit applies";
  return result.compliant ? "Compliant" : "Non-compliant";
}

export async function downloadEediPdf(input: EediInput, result: EediResult) {
  const [regular, bold, logoData] = await Promise.all([
    dataUrl("/eedi/report-regular.ttf"),
    dataUrl("/eedi/report-bold.ttf"),
    dataUrl(logo.src),
  ]);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  doc.addFileToVFS("report-regular.ttf", regular.split(",")[1]);
  doc.addFont("report-regular.ttf", "Report", "normal");
  doc.addFileToVFS("report-bold.ttf", bold.split(",")[1]);
  doc.addFont("report-bold.ttf", "Report", "bold");
  doc.setFont("Report", "normal");

  const logoHeight = 12;
  doc.addImage(
    logoData,
    "PNG",
    210 - 14 - (logoHeight * logo.width) / logo.height,
    12,
    (logoHeight * logo.width) / logo.height,
    logoHeight,
  );
  doc.setFont("Report", "bold");
  doc.setFontSize(16);
  doc.setTextColor(20, 32, 75);
  doc.text("EEDI Phase 3 Calculation Report", 14, 20);
  doc.setFont("Report", "normal");
  doc.setFontSize(10);
  doc.setTextColor(40, 45, 60);
  const name = input.shipName.trim() || "Unnamed ship";
  const nameLines: string[] = doc.splitTextToSize(`${name} — ${SHIP_TYPES[input.shipType]}`, 182);
  doc.text(nameLines, 14, 31);
  const dateY = 31 + nameLines.length * 5;
  doc.setFontSize(8.5);
  doc.text(phaseDescription(input.shipType, input.dwt), 14, dateY);
  doc.text(
    `Report date: ${new Date().toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" })}`,
    14,
    dateY + 5,
  );

  let y = dateY + 11;
  const table = (title: string, head: string[], body: string[][], widths?: number[]) => {
    if (y > 265) {
      doc.addPage();
      y = 18;
    }
    doc.setFont("Report", "bold");
    doc.setFontSize(12);
    doc.setTextColor(20, 32, 75);
    doc.text(title, 14, y + 4);
    autoTable(doc, {
      startY: y + 7,
      head: [head],
      body,
      margin: { left: 14, right: 14, top: 16, bottom: 16 },
      styles: {
        font: "Report",
        fontStyle: "normal",
        fontSize: 8,
        cellPadding: 2,
        textColor: [30, 38, 55],
        lineColor: [210, 218, 228],
        lineWidth: 0.1,
        valign: "top",
        overflow: "linebreak",
      },
      headStyles: { fillColor: [22, 35, 95], textColor: [255, 255, 255], font: "Report", fontStyle: "bold" },
      columnStyles: widths
        ? Object.fromEntries(widths.map((width, i) => [i, { cellWidth: width }]))
        : undefined,
      rowPageBreak: "avoid",
    });
    y = ((doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 7;
  };

  table(
    "Result",
    ["Attained EEDI", "Required EEDI", "Compliance", "Margin"],
    [
      [
        `${formatNumber(result.attained, 3)} ${result.unit}`,
        result.required?.value == null
          ? "No limit"
          : `${formatNumber(result.required.value, 3)} ${result.unit}`,
        complianceLabel(result),
        result.marginPct === null
          ? "—"
          : `${formatNumber(Math.abs(result.marginPct), 1)}% ${result.marginPct >= 0 ? "below the limit" : "above the limit"}`,
      ],
    ],
  );

  if (result.warnings.length > 0) {
    table(
      "Warnings",
      ["Explanation"],
      result.warnings.map((warning) => [warning]),
    );
  }

  table("Inputs", ["Input", "Value"], inputSummary(input), [60, 122]);

  const explained = explainedCalculation(input, result);
  const rows = (items: ExplainedRow[]) =>
    items.map((item) => [
      [
        item.label,
        item.formula,
        ...item.substitution,
        `Result: ${item.value}${item.unit ? ` ${item.unit}` : ""}`,
      ]
        .filter(Boolean)
        .join("\n"),
      item.explanation,
    ]);

  table("Step-by-step calculation", ["Calculation and result", "Explanation"], rows(explained.steps), [94, 88]);
  table("Reference line and limit", ["Calculation and result", "Explanation"], rows(explained.limits), [94, 88]);
  if (explained.factors.length > 0) {
    table("Correction factors", ["Calculation and result", "Explanation"], rows(explained.factors), [94, 88]);
  } else {
    table(
      "Correction factors",
      ["Explanation"],
      [["No correction factors are active for this ship; fj, fi, fc, fl and fm are 1."]],
    );
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("Report", "normal");
    doc.setFontSize(7);
    doc.setTextColor(90, 95, 110);
    doc.text(doc.splitTextToSize(EEDI_DISCLAIMER, 168), 14, 285);
    doc.text(`${page} / ${pages}`, 196, 290, { align: "right" });
  }

  const filename =
    name
      .replace(/ı/g, "i")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50) || "ship";
  doc.save(`EEDI-Report-${filename}.pdf`);
}
