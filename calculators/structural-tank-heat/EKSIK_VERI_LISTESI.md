# Kalan fiziksel veri ve yöntem sınırları — v0.4

Bu liste hesap motorundaki eksik kod ile kaynağı doğrulanamayan fiziksel veriyi ayırır. Aşağıdaki sayılar bulunmuş olsa da ürünün bütün sıcaklık aralığı tamamlanmış sayılmaz. Ürün bilinmediği için referanslar adlarında açıkça belirtilir.

| Kayıt | Doğrulanan / eklenen | Hâlâ gerekli |
|---|---|---|
| Boyalı çelik | Metalik olmayan boya sınıfı ε=0,90; ANSI/ASHRAE/IES 90.1-2013 Addendum ac (2015), Tablo A9.4.2-2, basılı s.30 / PDF s.34 | Bu, belirli gemi boya ürününün ölçümü değildir. Metalik pigmentli boya bu sınıfa girmez. |
| Glycerol | Sıcaklığa bağlı beş özellik ve saf madde faz sınırı | Sıvı yüzeyin toplam hemisferik emisivitesi; duvar erime noktasının altına inerse katı iletkenliği |
| Diethanolamine | μ ve λ için sıvı aralığını kapsayan DIPPR/Perry 8E bağıntıları; diğer özellikler | Sıvı yüzey emisivitesi; soğuk dipte katılaşan tabakanın iletkenliği |
| Propylene glycol | Sıcaklığa bağlı beş özellik | Sıvı yüzeyin toplam hemisferik emisivitesi |
| Saf oleik asit — NOAA OLA | Kaynak eğrilerinden ρ, cp, λ, μ; ν=μ/ρ, β=−(dρ/dT)/ρ. Bütün özelliklerin ortak aralığı 26,67–29,44 °C. Referans koruma sıcaklığı 28 °C. | Daha geniş aralıkta aynı madde verileri, katı iletkenliği ve sıvı emisivitesi. Genel fatty-acid karışımı yerine geçirilemez. |
| Pancar melası — %77,7 kuru madde | Novoselov vd. 2022 denklemleriyle ρ, λ, β; kayıt adı bileşimi açıklar | cp ve düşük kayma hızındaki reoloji; Newtonyen Nu bağıntısının geçerliliği doğrulanmalı. Termal yayınımın denklemindeki birim ölçeği tam doğrulanmadan cp türetilmedi. |
| Palm oil — MPOB referans verisi | 45–75 °C yoğunluk ve cp tablosu; kaynak katılaşma aralığı 25–40,5 °C | Aynı referans için λ ve faz tabakası iletkenliği. Viskozite sütununun kinematik başlığıyla cP birimi çelişkisi çözülmeden ν aktarılmadı. |
| Tallow | Guerrero vd. 2008'in yayımladığı katsayılar incelendi ve referans açıklamasına eklendi | Yuvarlatılmış rasyonel bağıntıların kutupları/düşük sıcaklık geçerliliği ve ürün faz bilgisi. Doğrulanmadan motor verisi yapılmadı. |
| Creosote — NOAA CCT | Kaynak belge incelendi: ρ/cp aralığı yaklaşık 10,6–24,4 °C; viskozite tek sıcaklıkta | Kaynakta λ verilmemiş; ν(T), 35 °C koruma aralığı ve faz/ışınım verileri eksik. Quinoline başka madde olduğu için yerine kullanılmadı. |
| HFO — NIST SRM 1619b | Belirli örneğin ρ15 ve üç ν(T) noktası | Aynı örnekte geçerli cp/λ/β(T), soğuk duvar aralığı, WAT/katı iletkenliği ve emisivite. Cragoe'nun doğrulanan SG aralığı dışına çıkılmadı. |
| Crude — NOAA ARABIAN 1996 | Belirli kayıt kimliği, ρ ve iki ν(T) noktası | Aynı örneğin cp/λ/β(T), soğuk duvar verisi, wax-appearance temperature, katı iletkenliği ve emisivite |

**Sıvı emisivitesi ve hesaplanan sınır:** Gerçek toplam emisivite bilinmeyen kargolarda ε≤1 fiziksel sınırıyla ışınım üst sınırı artık hesaplanır ve sonuçta etiketlenir; bilinmeyen gerçek değer uydurulmaz. Bu eksik veri hesabın üst sınır çıktısını durdurmaz.  Termal kamera için 8–14 µm gibi dar bantlarda kullanılan ayarlar toplam hemisferik emisivite yerine konmadı. Glycerol/su için bulunan bazı yayınlar bu tür görüntüleme ayarlarını bildiriyor; aynı sayıyı tüm ısıl spektruma ve diğer kargolara taşımak doğrulanmış değildir.

**Notlarda bulunmayan geometri:** Alttan ısınan yatay su hacmi ve yatay farklı sıcaklıklı komşu kargo için ek taşınım/durgun tabaka tanımı hâlâ gerekir. Düşey perde bağıntısı bu durumlara otomatik kopyalanmaz. Yatay mahal dış yüzeyi için de notlarda uygun doğal taşınım bağıntısı yoktur. Bunlar kullanıcıya alternatif yöntem seçenekleri olarak sunulmaz; seçilen durumda açık eksik gösterilir.

**Tamamlanan kod:** Hava dolu çift güverte, düşey balast hacmi, üstten ısınan kararlı çift dip suyu, düşey farklı sıcaklıklı komşu kargo, otomatik parafin/faz tabakası ve bunların seri/paralel bağlantıları artık uygulanmıştır. Modelin bütün senaryoları ve kargoları eksiksiz tamamlandı iddiası yoktur.
