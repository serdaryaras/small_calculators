# Malzeme verileri ve bağıntı izlenebilirliği — 28.12.2026

Bu dosya v0.6.1 veri durumunu açıklar. Hesap motoru yazılım kontrollerinden geçmiştir; ders örnekleriyle tam mühendislik doğrulaması tamamlanmış değildir.

## Saf maddeler

Kaynak yazılımlar: **thermo 0.6.1**, **CoolProp 8.2.0**. Basınç 101325 Pa. Çıktılar 1 °C aralıklı çevrimdışı tablolardır. `src/material-data.mjs` seçilen yöntem isimlerini ve yöntemlerin sıcaklık aralıklarını taşır. Tabloda bir özellik mevcut değilse o sıcaklıkta hesap yapılmaz. Viskozite logaritmik, diğer özellikler doğrusal enterpole edilir. Ekstrapolasyon kapalıdır.

| Kargo | CAS | Yoğunluk bağıntısı | cp | Dinamik viskozite | Isı iletkenliği |
|---|---|---|---|---|---|
| Glycerol, saf | 56-81-5 | VDI_PPDS | ZABRANSKY_SPLINE_C | Fit 2023 | Fit 2023 |
| Diethanolamine, saf | 111-42-2 | HEOS_FIT | HEOS_FIT | DIPPR_PERRY_8E | DIPPR_PERRY_8E |
| Propylene glycol, saf | 57-55-6 | DIPPR_PERRY_8E | ZABRANSKY_SPLINE_C | DIPPR_PERRY_8E | Fit 2023 |

β, seçilen sıvı molar hacim bağıntısının sıcaklık türevinden hesaplanır. ν=μ/ρ. Fit/bağıntı çıktıları doğrudan deneysel ölçüm olarak sunulmaz. DEA için sıvı aralığının daha büyük bölümünü kapsayan DIPPR/Perry 8E μ ve λ bağıntıları seçildi; REFPROP fitleri kendi alt sınırlarının altına uzatılmadı.

- https://thermo.readthedocs.io/thermo.chemical.html
- https://thermo.readthedocs.io/thermo.viscosity.html
- https://thermo.readthedocs.io/thermo.thermal_conductivity.html
- https://coolprop.org/fluid_properties/fluids/Water.html
- https://coolprop.org/fluid_properties/fluids/Air.html

Üretim: Python 3.12 ile `pip install CoolProp==8.2.0 thermo==0.6.1`, ardından `python scripts/generate_properties.py` ve `python scripts/generate_reference_data.py`. Üretim betiği kullanıcı cihazında çalışmak zorunda değildir; HTML içinde tablolar gömülüdür.

## HFO

**NIST SRM 1619b, Sulfur in Residual Fuel Oil**, SDS §9, s.3:

- ρ(15 °C)=1010,1 kg/m³.
- ν(40 °C)=322,9 cSt; ν(50 °C)=151,1 cSt; ν(100 °C)=16,17 cSt.
- https://tsapps.nist.gov/srmext/msds/1619b-MSDS.pdf

TNO uygulamasında görünen cp=0,440 kcal/kgK, λ=0,0979 kcal/mhK, β=0,000665/K değerleri tahmin niteliğinde ayrı saklandı. Bunlar sıcaklığa bağlı ölçüm tablosu değildir. Cragoe cp bağıntısının SG=0,75–0,96 geçerlilik aralığı bu ağır örneğin yoğunluğunu kapsamıyor. Otomatik hesaba taşınmadı.

Cragoe: *Thermal Properties of Petroleum Products*, NBS MP97 (1929), cp bölümü basılı s.26: https://doi.org/10.6028/nbs.mp.97

## Crude oil

**NOAA ADIOS OilLibrary, ARABIAN (1996), AD00038**, kaynak Jokuty vd. 1996, Environment Canada EE-157. Ham veri kaydı indirildi ve kayıt kimliğiyle eşleştirildi:

- ρ(289 K)=862 kg/m³.
- ν(313 K)=10 cSt; ν(373 K)=3 cSt.
- Pour point 258 K. Bu değer parafin oluşum/cloud point sıcaklığı değildir.
- https://raw.githubusercontent.com/NOAA-ORR-ERD/OilLibrary/master/oil_library/OilLib

TNO uygulamasındaki cp=0,468 kcal/kgK, λ=0,1153 kcal/mhK, β=0,000826/K tahminleri ayrı saklandı. Soğuk duvar aralığına ekstrapolasyon yapılmadı.

## Diğer karışımlar

Tallow, palm oil, fatty acids, creosote ve molasses için önceki sürümün farklı sıcaklık ve temsilci maddelerden birleştirdiği özellikler kaldırıldı. Tek bir ürün veya bileşime ait ρ(T), cp(T), λ(T), ν(T), β ve faz/parafin verileri tamamlanmadan genel taşınım hesabı çalıştırılmaz. Özellikle melasın su/Brix oranı ve yağ asitlerinin bileşimi sonucu değiştirir. Saf kimyasal kaydı bunların yerine geçirilmez.

## Taşınım katsayıları

Nacettin.pdf s.6 genel Nu/Gr/Pr bağıntıları ve viskozite oranının 0,17 üssü kullanılır. Sayısal C₁=0,652, C₂=0,129 için tamamlayıcı kaynak **TNO 86 M (1966), basılı s.8**:

https://publications.tno.nl/publication/34610183/ZHcXu6/heeden-1966-theoretical.pdf

Bu, notlardaki yağ için 1,53 ve su için 1,9 sayılarından kesin bir ters çözüm olarak sunulmaz. Kontrol: CoolProp 20 °C su özellikleriyle 1,9 ters çözülürse C₂≈0,131315 çıkar; TNO'nun 0,129 değeri yaklaşık %1,8 farklıdır. Eski özellik tabloları/yuvarlama farkı olabileceği bir olasılıktır; doğrulanmış açıklama değildir. Laminer yağ örneğinin aynı referans malzeme özellikleri bilinmediğinden C₁ kesin ters çözülememiştir.

TNO'nun 10⁸–10⁹ geçiş bölgesinde iki dalı da uygulanabilir sayması nedeniyle bu sürüm 10⁹ altında laminer, üstünde türbülanslı dal seçer. İki dalın sayısal sonuçları da görünür. Genel türbülanslı formülde karakteristik uzunluk sadeleşir; notlardaki suya özgü açılımda görünen uzunluk faktörüyle çelişki gizlenmez.

Bu dış kaynaklı C₁/C₂ tamamlama ve geçiş kuralının dersin sayısal örnekleriyle son doğrulaması beklemektedir. Kullanıcının TNO uygulamasındaki farklı ısı kaybı modeli, çerçeve katsayısı veya dış α=6,5 kcal/m²hK değeri ders yöntemine aktarılmamıştır.

## Boyalı çelik ve ışınımın tamamlanması

Kullanıcı geminin boyalı çelik olduğunu belirtti. Metalik olmayan boya sınıfı için ε=0,90 kaynağı: **ANSI/ASHRAE/IES 90.1-2013 Addendum ac (2015), Tablo A9.4.2-2, basılı s.30 / PDF s.34**. Bu, belirli bir deniz boya ürününün laboratuvar ölçümü değildir; açıkça belirtilen malzeme sınıfı referansıdır. Bina hava boşluğu dirençleri veya bina hesap yöntemi kullanılmaz.

https://resourcecenter.ashrae.org/File%20Library/Technical%20Resources/Standards%20and%20Guidelines/Standards%20Addenda/2015_Supplement_to_Standard_90_1_2013.pdf

İki boyalı çelik yüzey: εeş=1/(1/0,9+1/0,9−1)=0,8181818. Kargo serbest yüzeyi boya değildir. Ürüne ait kaynaklı toplam hemisferik ε yoksa fiziksel ε≤1 sınırından εkargo=1 ile **ışınımın üst sınırı** hesaplanır; εeş üst sınırı=0,90. Bu, ölçülmüş kargo emisivitesi olarak saklanmaz. Sonuçlar ve CSV bu temeli açıkça etiketler. Bütün sınırlar kargodan soğuksa ışınım kabulü ısı kaybı bakımından muhafazakârdır; ısı kazanan yüzeylerin de bulunduğu durumda net toplam için tek yönlü üst sınır iddiası yapılmaz.

Dar bant termal kamera ε değerleri toplam hemisferik ε yerine kullanılmadı. Sıvı yüzeylerin gerçek ε değerleri hâlâ ayrıca doğrulanabilir; hesap bunları uydurulmuş malzeme verileriyle doldurmaz.

## Yeni referans ürünler ve aralıkları

**Fatty acids — saf oleik asit, NOAA OLA referansı:** https://cameochemicals.noaa.gov/chris/OLA.pdf , Haziran 1999, s.2 §§9.20–9.23. Ölçüm tablolarının farklı aralıkları korunur. Bütün özelliklerin ortak aralığı 26,67–29,44 °C'dir; yeni referansın koruma girdisi 28 °C'dir. Eski projelerde kullanıcının koruma sıcaklığı değiştirilmez; aralık dışı kullanım hata verir. Bu kayıt tüm yağ asidi karışımlarının temsilcisi değildir. Deney verisi bulunmuşken kaba kritik-özellik tahminleri kullanılmadı.

**Melas — pancar melası, %77,7 kuru madde:** Novoselov vd. (2022), Bioengineering 9(1),18, denklemler (4),(5). https://www.mdpi.com/2306-5354/9/1/18 . ρ, λ, β tabloları eklendi. cp ve doğal taşınıma uygun reoloji henüz tamamlanmış değildir; kaynakta düşük kayma hızında Newtonyen olmayan davranış vardır. Sabit viskozite uydurulmadı.

Palm için MPOB Bulletin 106 s.35'teki ρ/cp tablosu ve Tallow için Guerrero vd. (2008) Tablo 1 ayrı referans açıklamalarına eklendi. Birim çelişkileri, rasyonel bağıntı kutupları veya geçerlilik sorunları çözülmeden bu veriler tam hesap kataloğu sayılmadı.

## Yüzey yolları ve doğrulama

Hava dolu çift güverte, düşey balast hacmi, üstten ısınan kararlı çift dip suyu ve düşey farklı sıcaklıklı komşu kargo uygulanmıştır. Ara su sıcaklığı enerji dengesinden çözülür; suya ışınım veya %10 hava katkısı uygulanmaz. Parafin/katı tabakası sıcaklıklardan otomatik bulunur; not s.20 uyarınca metal kanatlar paralel kalır. Sıvının katı iletkenliği gerekli olduğunda bilinmiyorsa sonuç eksik kalır.

Alttan ısınan yatay su hacmi, yatay mahal dış yüzeyi ve farklı sıcaklıklı yatay komşu kargo için notlarda olmayan bağıntı eklenmedi. Kalan veri listesi **EKSIK_VERI_LISTESI.md**, sayısal kontrol dökümü **DOGRULAMA.md** dosyalarındadır. Eksik yüzey sıfır kayıp sayılmaz. Yazılım testlerinin geçmesi bütün kargo verilerinin tamamlandığı anlamına gelmez.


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
