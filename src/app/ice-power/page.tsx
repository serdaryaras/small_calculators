import type { Metadata } from "next";
import { fontClasses } from "@/fonts/calculator";
import { IcePowerCalculator } from "@/components/ice-power/IcePowerCalculator";

export const metadata: Metadata = {
  title: "Buz Sınıfı Güç Hesabı | BV NR467",
  description:
    "Bureau Veritas NR467 Pt F, Ch 8, Sec 1, [3.1] kuralına göre buz sınıfı gemiler için gerekli en küçük makine gücü hesabı: UIWL ve LIWL draftları, ara değerler ve yazdırılabilir rapor.",
};

export default function IcePowerPage() {
  return (
    <div className={`ice-power-fonts ${fontClasses}`}>
      <IcePowerCalculator />
    </div>
  );
}
