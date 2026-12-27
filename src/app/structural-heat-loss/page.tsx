import type { Metadata } from "next";
import { StructuralHeatLossCalculator } from "@/components/structural-heat-loss/StructuralHeatLossCalculator";
import { fontClasses } from "@/fonts/calculator";

export const metadata: Metadata = {
  title: "Structural Tank Heat Loss | ARTI Engineering",
  description:
    "Heat loss through single and double tank sides, bottoms and decks, including cargo heating power and steam coil sizing.",
};

export default function StructuralHeatLossPage() {
  return (
    <div className={fontClasses}>
      <StructuralHeatLossCalculator />
    </div>
  );
}
