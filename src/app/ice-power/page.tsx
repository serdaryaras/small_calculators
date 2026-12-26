import type { Metadata } from "next";
import { Archivo, Spline_Sans_Mono, STIX_Two_Text } from "next/font/google";
import { IcePowerCalculator } from "@/components/ice-power/IcePowerCalculator";

const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--ice-font-sans",
  display: "swap",
});
const mono = Spline_Sans_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--ice-font-mono",
  display: "swap",
});
const serif = STIX_Two_Text({
  subsets: ["latin", "latin-ext", "greek"],
  style: ["normal", "italic"],
  variable: "--ice-font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Buz Sınıfı Güç Hesabı | BV NR467",
  description:
    "Bureau Veritas NR467 Pt F, Ch 8, Sec 1, [3.1] kuralına göre buz sınıfı gemiler için gerekli en küçük makine gücü hesabı: UIWL ve LIWL draftları, ara değerler ve yazdırılabilir rapor.",
};

export default function IcePowerPage() {
  return (
    <div className={`ice-power-fonts ${archivo.variable} ${mono.variable} ${serif.variable}`}>
      <IcePowerCalculator />
    </div>
  );
}
