import type { Metadata } from "next";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
import { EediCalculator } from "@/components/eedi/EediCalculator";

const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--eedi-font-sans",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--eedi-font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ARTI EEDI Hesabı | Faz 3",
  description:
    "Geminin ulaşılan EEDI değerini adım adım hesaplayın ve MARPOL Annex VI Faz 3 gerekli EEDI sınırıyla karşılaştırın.",
};

export default function EediPage() {
  return (
    <div className={`${archivo.variable} ${mono.variable}`}>
      <EediCalculator />
    </div>
  );
}
