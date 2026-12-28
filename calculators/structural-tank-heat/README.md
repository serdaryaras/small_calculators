# ARTI — Tank Isı Kaybı v0.6.1

Nacettin.pdf ders notlarına dayalı, altı yüzeyli tanker tankı ısı kaybı aracı. Türkçe arayüz; bağımsız HTML; tarayıcıda yerel kayıt; JSON proje/kargo aktarımı; CSV ve HTML raporu. Çalışma sırasında internet gerekli değildir.

Node.js 22+ ile `npm test`, `npm run build`, `npm run dev`. Yerel adres http://127.0.0.1:4173. `dist/index.html` tek başına çalışır. Vercel build: `npm run build`, output: `dist`.

## v0.4 tamamlamaları

- Hava dolu çift güverte ve düşey balast hacmi; ara su sıcaklığının enerji dengesinden çözümü.
- Kararlı, üstten ısınan çift dip suyu; farklı sıcaklıklı düşey komşu kargo ve kargo kimliği.
- Sıcaklıklardan otomatik parafin/katı tabakası. Metal kanatlar not s.20 uyarınca paraleldir.
- Akış uzunluğu yalnız o tarafta akımı etkileyen elemanlardan bulunur; karşı taraftaki stiffener kargo akımını kesmez.
- Kullanıcının boyalı çelik tanımı için kaynaklı metalik olmayan boya referansı ε=0,90; iki çelik yüzeyde εeş=0,8181818.
- Kargo sıvısı ε bilinmiyorsa malzeme değeri uydurmak yerine ε≤1 sınırıyla ışınım üst sınırı hesaplanır. Sonuç/CSV/rapor bunu belirtir. Isı kazancı olan karışık sınırlarda net tank kaybı için üst sınır iddiası yoktur.
- Oleik asit ve %77,7 kuru maddeli pancar melası açık isimli referanslardır. Her eğrinin sıcaklık aralığı ve veri eksiği korunur.
- DEA μ/λ için sıvı aralığını daha geniş kapsayan DIPPR/Perry 8E bağıntıları.
- Ürüne özgü tablo, kaynak ve faz tanımı girilebilir. Kullanıcı α veya parafin kalınlığı girmez.

## Kaynak ve sınırlar

47 otomatik kontrol ve tarayıcı kontrolleri vardır. **DOGRULAMA.md**, **VERI_KAYNAKLARI.md** ve **EKSIK_VERI_LISTESI.md** okunmalıdır. Bazı karışımların fiziksel verileri ve bazı yatay yüzey bağıntıları hâlâ eksiktir. Eksik yüzey sıfır sayılmaz; bütün liste eksikse en kötü kargo belirlenmez. Yazılım testleri, bütün fiziksel verilerin tamamlandığı veya bağımsız mühendislik doğrulaması yapıldığı anlamına gelmez.

Genel Nu/Gr/Pr ve viskozite düzeltmesi ders notlarından; C₁/C₂ sayısal tamamlaması TNO 86 M s.8'den gelir. Özel yağ açılımının kontrolü genel C₁'in benzersiz ters çözümü değildir. TNO'nun tam film-sıcaklığı modeliyle özdeşlik iddia edilmez.

Altı tam prizmatik yüzey kabulü vardır; kısmi ıslak/kuru perde ayrımı yoktur. Doluluk yalnız opsiyonel ısıtma kütlesini etkiler. Isıtma, doğrusal sıcaklık artışı ve 24 aralıklı Simpson integrasyonuyla bulunur. Çelik ısıl kütlesi dahil değildir. Faz değişimini geçen ısıtma için gizli ısı modeli eklenmemiştir; gerekli veri yoksa sonuç üretilmez.

## Veri üretimi

Python 3.12: `pip install CoolProp==8.2.0 thermo==0.6.1`; sonra `python scripts/generate_properties.py` ve `python scripts/generate_reference_data.py`. Tablolar HTML içinde gömülüdür; kullanıcıda Python gerekmez.

Özel tablo satırı: `{T,rho,cp,lambda,nu,beta}`; birimler °C, kg/m³, kJ/kgK, W/mK, cSt, 1/K. Kaynak ve faz verisi gereklidir. Model dışına ekstrapolasyon yapılmaz.

Faz sıcaklığı araştırması ve her kargo için kullanım sınırları: `FAZ_KAYNAKLARI.md`.

Arayüz v0.5: Structural Tank Heat Loss düzeni, mm giriş/SI kayıt, iskele → sancak otomatik kopyalama, boş çift dipte tam boy döşek yüksekliğinin cidar mesafesinden alınması ve sayısal alanda tüm değeri seçme. Hesap motorunun fiziksel bağıntıları bu arayüz değişikliğinde değiştirilmedi.


## v0.6 — kullanıcı tarafından istenen model değişiklikleri

- Karbon çeliği λ(T): EN 1993-1-2:2005 §3.4.1.3, (3.3a,b), basılı s.26 / PDF s.28. 20≤T<800 °C için 54−0,0333T W/mK; 800–1200 °C: 27,3 W/mK. Referans uygulamadaki gibi kargo sıcaklığında değerlendirilir. T<20 °C için λ(20 °C) referansı kullanıldığı açıkça belirtilir; düşük sıcaklık malzeme ölçümü olarak sunulmaz. Eski proje dosyalarındaki sabit steel alanı hesaba hükmetmez.
- Boş çift dipte %10 hava kabulü kaldırıldı. Hava katkısı λhava(Tortalama)/h. Tortalama, hesaplanan iki cidar sıcaklığının ortalamasıdır. λhava, CoolProp tablosundan alınır. Yapısal iletim ve hava iletimi paraleldir.
- 47 otomatik kontrol: sıcaklığa bağlı çelik, eski sabitin devreden çıkması, hava yolunun bağımsız enerjisi, kapsam açıklamaları ve ışınım kabulünün yanlış kesinlik iddiasına dönüşmemesi dahil. Ders notundaki %10 örneğini kontrol eden sabit sayısal alıştırma tarihsel bir testtir; etkin çift dip modeli değildir.
- Genel “Eksik hesap” etiketi yerine çözülen yüzey sayısı, gruplanmış eksik veri/model gerekçeleri, etkilenen yüzeyler ve kullanım sınırı gösterilir. Isıtmaya ait ayrı eksikler koruma hesabının tamamlanmasından ayrılır.
- Altı yüzey çözüldüğünde sonuç tanımlı model altında ön boyutlandırmada kullanılabilir olarak açıklanır. Kargo ε bilinmiyorsa ε=1 ışınım üst sınırı kabulü görünürdür. Tam hesap, bağımsız deneysel doğrulama veya belirli yüzde hata garantisi değildir.

Kaynak: https://www.phd.eng.br/wp-content/uploads/2015/12/en.1993.1.2.2005.pdf


## v0.6.1 — soğuk gliserol tankının tamamlanması

Saf kristal gliserol için Andersson ve Johari (2016), J. Chem. Phys. 144,064504, Şekil 3(B), s.064504-5 kullanıldı: λ=138·T_K^(-0,95). Yazarların yüksek basınç verilerinden 0,1 MPa için türettiği bağıntının 290 K değeri 0,6318310847 W/mK olarak sabit katı-tabaka referansıdır; doğrudan atmosfer basıncı ölçümü veya her tabaka sıcaklığında ölçülmüş değer olarak sunulmaz. Bağıntının 140–290 K aralığı daha yüksek sıcaklıklara uzatılmadı; tabaka için sabit 290 K referansının kullanıldığı ayrıca belirtilir. Bu referans diğer kargolara aktarılmaz.

Kaynak: https://doi.org/10.1063/1.4941335
Yazarın üniversite arşivi: https://www.diva-portal.org/smash/get/diva2:907346/FULLTEXT02.pdf

47 otomatik kontrol geçti. 55×13×6 m tank; gliserol 40 °C; deniz −5 °C; hava −25 °C; baş/kıç mahal 0 °C; bağıl rüzgâr 13 m/s; çift dip 1,1 m ve hareketsiz sıvı tabakası 0,3 m olan mevcut senaryoda toplam 384,127186 kW, dip kaybı 15,795762 kW bulundu. Dipte model duvar sıcaklığı 17,538681 °C, katı tabaka 10,333735 mm. Sıvıdan faz cephesine, katı tabakadan duvara ve çift dip ara hacmine geçen akılar bağımsız enerji dengeleriyle kontrol edildi. Malzeme referansı kabulü sonuç, karşılaştırma tablosu, CSV ve HTML raporunda korunur. Tüm sonuçların bağımsız deneysel doğrulaması anlamına gelmez.
