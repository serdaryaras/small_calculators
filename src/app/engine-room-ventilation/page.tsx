import type { Metadata } from "next";
import { VentilationCalculator } from "@/components/engine-room-ventilation/VentilationCalculator";
import { fontClasses } from "@/fonts/calculator";

export const metadata: Metadata = {
  title: "Engine Room Ventilation — ISO 8861 | ARTI Engineering",
  description:
    "Engine room combustion air and heat evacuation calculation according to ISO 8861:1998, with step-by-step calculations and references.",
};

export default function EngineRoomVentilationPage() {
  return (
    <div className={fontClasses}>
      <VentilationCalculator />
    </div>
  );
}
