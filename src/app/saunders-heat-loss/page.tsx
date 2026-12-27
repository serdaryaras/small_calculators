import type { Metadata } from "next";
import { SaundersCalculator } from "@/components/saunders/SaundersCalculator";
import { fontClasses } from "@/fonts/calculator";

export const metadata: Metadata = {
  title: "Tank Heat Loss — Saunders | ARTI Engineering",
  description:
    "Cargo tank heat loss, heating power and NS. 34 steam heating coil calculation using the Saunders method.",
};

export default function SaundersHeatLossPage() {
  return (
    <div className={fontClasses}>
      <SaundersCalculator />
    </div>
  );
}
