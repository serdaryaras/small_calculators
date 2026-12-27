import type { Metadata } from "next";
import { fontClasses } from "@/fonts/calculator";
import { EediCalculator } from "@/components/eedi/EediCalculator";

export const metadata: Metadata = {
  title: "ARTI EEDI Calculator | Phase 3",
  description:
    "Calculate the ship's attained EEDI step by step and compare it with the MARPOL Annex VI Phase 3 required EEDI limit.",
};

export default function EediPage() {
  return (
    <div className={fontClasses}>
      <EediCalculator />
    </div>
  );
}
