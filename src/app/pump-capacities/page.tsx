import type { Metadata } from "next";
import { PumpCapacitiesCalculator } from "@/components/pump-capacities/PumpCapacitiesCalculator";
import { fontClasses } from "@/fonts/calculator";

export const metadata: Metadata = {
  title: "Pump Capacities | ARTI Engineering",
  description: "Bilge and fire-fighting pump capacities according to Bureau Veritas NR467.",
};

export default function PumpCapacitiesPage() {
  return (
    <div className={fontClasses}>
      <PumpCapacitiesCalculator />
    </div>
  );
}
