> v0.6.1: Gliserolün katı iletkenliği kaynaklı 290 K referansı ile tamamlandı. Ayrıntı: VERI_KAYNAKLARI.md. Diğer ürünlerin katı iletkenlik eksikleri ayrıca geçerlidir.

# Faz ve kristalleşme sıcaklıkları — 28 Aralık 2026

Parafin oluşum başlangıcı (WAT), kristalleşme başlangıcı, donma/erime, titre ve akma noktası farklı verilerdir. Birbirlerinin yerine geçirilmezler. Sıvı özellik tablosunun en düşük sıcaklığı da faz başlangıcı değildir. Kaynak kayıtları `src/phase-data.mjs` içindedir; hesap ve arayüz aynı kayıtları kullanır.

| Kargo | İnternette doğrulanan bilgi | Hesapta kullanım |
|---|---|---|
| Glycerol, saf | NOAA CHRIS GCR, s.1 §9.4: donma 17,9 °C | 17,9 °C; parafin değil, katılaşma |
| Diethanolamine, saf | Nouryon PDS, s.1: giriş 28 °C; özellik tablosu 27 °C | Kaynağın yüksek değeri 28 °C; kaynaktaki fark açıkça gösterilir |
| Propylene glycol, saf | ILO/WHO ICSC 0321: erime −59 °C | −59 °C altındaki sıvı hesabı geçersiz; parafin değildir |
| Fatty acids — NOAA OLA oleik asit referansı | NOAA OLA, s.1 §§7.1,9.4: ticari %79–83 kalite, donma 14 °C | 14 °C; genel fatty acids karışımına genellenmez |
| Palm oil | MPOB Bulletin 106, s.35: ham palm yağı katılaşması 25–40,5 °C | Aralıktan keyfî tek sayı seçilmez. RBD palm yağında 22,6 °C DSC başlangıcı ayrı ürünün deney sonucudur |
| Tallow | Codex 211-1999, Ek §2.3: titre 40–49 °C | Titre, yükün kristalleşme başlangıcı olarak kullanılmaz |
| Creosote | Barrettine Traditional Creosote TDS, s.4 SSS 2: bazı bileşenlerde tipik 15–18 °C altında kristalleşme | Belirli üretici ürününün tipik aralığı genel kreozotun tek başlangıcı yapılmaz |
| Molasses — %77,7 kuru maddeli pancar melası | Novoselov vd. 2022: ısıl/reolojik ölçümler mevcut; faz başlangıcı ölçümü yok | Başlangıç doğrulanmadı. Kuru madde oranından tek başına hesaplanamaz |
| HFO — NIST SRM 1619b | NIST SDS, 16 Haziran 2026, s.3 §9: melting/freezing point “not available”; WAT yok | Başlangıç doğrulanmadı. Yoğunluk ve viskoziteden WAT türetilmedi |
| Crude oil — ARABIAN (1996), AD00038 | NOAA OilLib v6: akma noktası 258 K = −15,15 °C; WAT alanı yok | Akma noktası WAT yapılmadı; WAT doğrulanmadı |

Kaynaklar:

- NOAA GCR: https://cameochemicals.noaa.gov/chris/GCR.pdf
- Nouryon DEA: https://www.nouryon.com/globalassets/inriver/resources/pds-diethanolamine-dea-en.pdf
- ILO/WHO PG: https://inchem.org/documents/icsc/icsc/eics0321.htm
- NOAA OLA: https://cameochemicals.noaa.gov/chris/OLA.pdf
- MPOB: https://palmoilis.mpob.gov.my/publications/POEB/poeb106-data.pdf
- Zaliha vd., Journal of Oleo Science 67(6),737–744 (2018): https://doi.org/10.5650/jos.ess17168
- FAO/Codex: https://www.fao.org/4/Y2774E/y2774e05.htm
- Barrettine: https://www.barrettinepro.co.uk/uploads/assets/Documents/TDS%27s/Traditional%20Creosote%20TDS.pdf
- Novoselov vd.: https://www.mdpi.com/2306-5354/9/1/18
- NIST: https://tsapps.nist.gov/srmext/msds/1619b-MSDS.pdf
- NOAA OilLib: https://github.com/NOAA-ORR-ERD/OilLibrary/blob/master/oil_library/OilLib

## Hesap sınırları

Duvar sıcaklığı doğrulanmış faz başlangıcından düşükse notlardaki katı tabaka hesabı için tabakanın ısıl iletkenliği de gerekir. Bu araştırma katı iletkenliklerini tamamlamaz. Yalnız sıcaklık verisi eklenmesi tüm yüklerin toplam ısı kaybının artık hesaplanabildiği anlamına gelmez.

NOAA OLA önceki sürümde yanlışlıkla “saf” adlandırılmıştı. Kaynak §7.1 ticari %79–83 kalite verdiği için ad ve kaynak açıklaması düzeltildi; sayısal ısıl özellik tabloları aynı NOAA tablosudur. Genel fatty acids karışımının yerine geçmez.

Melasın ısıl özelliklerinin ölçüldüğü aralık, kristalleşme olmadığına dair faz deneyi değildir. Önceki sınırlı “faz değişimi yok” kaydı kaldırıldı; faz başlangıcı bilinmiyor olarak işaretlendi.

34 kontrol geçmiştir. Ek kontroller kaynaklı noktaların tablo sınırından bağımsızlığını; aralıkların, titre ve akma noktasının tek başlangıç sıcaklığına dönüşmemesini; eski boş faz kaydının doğrulanmış veriyi gizlememesini doğrular.
