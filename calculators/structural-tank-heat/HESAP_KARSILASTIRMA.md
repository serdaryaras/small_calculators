> Bu karşılaştırma v0.5 kod incelemesinin kaydıdır. v0.6 kullanıcı talebiyle çeliği sıcaklığa bağlı EN bağıntısına, boş çift dip hava katkısını λhava/h hesabına geçirmiştir. Bu iki satır artık fark değildir. Hava λ değeri burada sıcaklığa bağlıdır. Durum metinleri de veri ve kullanım sınırını açıklayacak şekilde yenilenmiştir.

# İki hesap motorunun kod karşılaştırması

İnceleme: 28 Aralık 2026. Referans: `serdaryaras/small_calculators`, `main` dalından bu oturumda okunan Structural Tank Heat Loss kodu. Karşılaştırılan yerel sürüm: v0.5.0. Bu bir kod incelemesidir; aynı girdilerle bütün senaryolar için sayısal eşdeğerlik doğrulaması değildir.

Arayüzün referansa benzetilmesi hesap motorunun onunla değiştirilmesi anlamına gelmez. Bu arayüz değişikliğinde mevcut fiziksel bağıntılar değiştirilmedi. İskele–sancak geometrisi kullanıcı talebiyle eşitlendi; boş çift dip modelinde tam boy döşek yüksekliği, modelin gerektirdiği gibi çift dip mesafesinden alınır.

| Konu | GitHub Structural Tank Heat Loss | Bu araç |
|---|---|---|
| Ortak esas | Altı prizmatik yüzey, Q=UAΔT, seri/paralel yollar | Aynı esaslar |
| Kanat denklemi | (1−exp(−B))/B² kökü; yatay 1,5, düşey 2 | Aynı denklem ve katsayılar; elemanın bulunduğu taraf ayrıca dikkate alınır |
| Düşey tek cidarda taşınım | Tüm kargolarda 1,53 katsayılı yağ bağıntısı; cargoViscosity işlevi kargoya göre viskozite sağlar | Gr, Pr ve Nu üzerinden genel laminer/türbülanslı dallar; C1=0,652, C2=0,129, Ra=10^9 geçişi; duvar viskozitesi düzeltmesi |
| Viskozite değerlendirme sıcaklığı | Tek cidarda kargo ve dış ortam sıcaklığı | Kargo ve hesaplanan iç yüzey / faz cephesi sıcaklığı |
| Kargo özellikleri | λ, cp, ρ çoğunlukla referans sıcaklıkta sabit. Dokuz TNO kargosunda ν sabit; HFO ve crude için ν(T) | Kaynak aralıklarında sıcaklığa bağlı tablolar ve enterpolasyon; aralık dışına ekstrapolasyon yok |
| Çelik iletkenliği | Varsayılan λ=54−0,0333T, 20–800 °C sınırı; elle girme de var | Not örneklerinin sabit λ=48 W/mK değeri |
| Boş yan koferdam | 0,108 katsayılı özel hava bağıntısı ve çelik köprüsü; açık ışınım terimi yok | İç film, ara hacim ve dış film seri; hacimde yapı, hava ve ışınım paralel; duvarlar iteratif |
| Boş çift dip | İçte λsıvı/δ; ara hacimde (λçelikΣ(t/s)+λhava)/h | İç sıvı/çelik/varsa katı katmanlar; ara hacimde notların %10 hava kabulü: 1,1 λçelikΣ(t/s)/h |
| Tek dip | Yükseklikleri belirli sırada olan üç katmana özel formül | Eleman yükseklikleriyle oluşan katmanların genel seri/paralel hesabı; doğrulanmış faz verisi varsa katı tabaka |
| Güverte | Yapısal katsayılar + 3,64 Vkn^0,75; aynı toplamda toplanır | Gaz boşluğu iç yolu, varsa çift güverte ve dış hava seri. İç ışınım dahil; dışta 6 Vm/s^0,75 |
| Faz/parafin | Oluşum sıcaklığı ve katı tabaka hesabı yok | Ürün fazı ve duvar sıcaklığına göre notların tabaka hesabı; başlangıç / katı λ eksikse sonuç durur |
| Komşu hacim | Ortam seçimi dış sıcaklığı belirler; balast dolu çift cidar için ayrı su modeli yok | Tek cidar / çift cidar / mahal ayrımı; hava, su, komşu kargo yolları; desteklenmeyen yatay durum açık hata |
| Sıcaklık yükseltme | Sabit cp·m·ΔT/süre + mevcut tank kaybı | Doğrusal ısınma boyunca cp(T) ve Qkayıp(T) yeniden hesaplanıp Simpson integrasyonu kullanılır |
| Serpantin | Girilen U ve boru çapıyla LMTD, alan, uzunluk; 2000 kJ/kg ile buhar sarfı | Henüz bu çıktılar yok; opsiyonel ısınma enerjisi/ortalama/tepe güç var |
| Isı kazancı | Prizmatik uygulamada ignoreHeatGain=true: sıcak komşudan kazanç sıfırlanır | Desteklenen hesap yolunda negatif kayıp, ısı kazancı olarak korunur |

### Kaynak dosyalar

- Tek cidar / koferdam / dip / güverte / ısıtma: https://github.com/serdaryaras/small_calculators/blob/main/src/lib/structural-heat-loss/calculation.ts
- Sabit kargo özellikleri, çelik ve viskozite seçimi: https://github.com/serdaryaras/small_calculators/blob/main/src/lib/structural-heat-loss/cargo.ts
- Ortamların uygulanması ve ısı kazancının dışlanması: https://github.com/serdaryaras/small_calculators/blob/main/src/lib/structural-heat-loss/shared.ts
- Yerel karşılıklar: `src/engine.mjs`, `src/material-data.mjs`, `src/phase-data.mjs`.

Genel doğal taşınım katsayıları notlardaki eksik sayısal sabitler için TNO 86 M (1966), s.8 ile tamamlanmıştır. Kaynakların bu birleşimi bütün kargolar için bağımsız deneysel doğrulama sayılmaz. Geçen 39 yazılım/hesap kontrolü de bu iki motorun eşdeğerliğini veya her kargoda fiziksel doğruluğunu kanıtlamaz.
