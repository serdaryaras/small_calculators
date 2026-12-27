import type { Metadata } from "next";
import { fontClasses } from "@/fonts/calculator";
import { EediCalculator } from "@/components/eedi/EediCalculator";

export const metadata: Metadata = {
  title: "ARTI EEDI Hesabı | Faz 3",
  description:
    "Geminin ulaşılan EEDI değerini adım adım hesaplayın ve MARPOL Annex VI Faz 3 gerekli EEDI sınırıyla karşılaştırın.",
};

export default function EediPage() {
  return (
    <div className={fontClasses}>
      <EediCalculator />
    </div>
  );
}
