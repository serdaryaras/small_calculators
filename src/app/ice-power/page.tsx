import type { Metadata } from "next";
import { fontClasses } from "@/fonts/calculator";
import { IcePowerCalculator } from "@/components/ice-power/IcePowerCalculator";

export const metadata: Metadata = {
  title: "Ice-Class Engine Power | BV NR467",
  description:
    "Calculate the minimum engine power required for ice-class ships according to Bureau Veritas NR467 Pt F, Ch 8, Sec 1, [3.1]: UIWL and LIWL drafts, intermediate values and a printable report.",
};

export default function IcePowerPage() {
  return (
    <div className={`ice-power-fonts ${fontClasses}`}>
      <IcePowerCalculator />
    </div>
  );
}
