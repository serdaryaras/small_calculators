# v0.4 hesap doğrulaması

47 otomatik kontrol geçer. Yazılım/birim/enerji dengesi kontrolleri ile kaynak örneklerinin yeniden hesabı aşağıda ayrılır; bu dosya bağımsız gemi tasarım onayı değildir.

| Kaynak | Kaynak sonucu | Hesap | Değerlendirme |
|---|---:|---:|---|
| Nacettin.pdf s.4, tek dip, h=0,15 m | 8,8 W/m²K | 8,8 W/m²K | Eşit |
| Aynı örnek, h=0,06 m | 22 W/m²K | 22 W/m²K | Eşit |
| Nacettin.pdf s.5, boş çift dip | yaklaşık 0,175 W/m²K | 0,172549 W/m²K | Kaynaktaki yuvarlatılmış sonuçtan yaklaşık %1,4 farklı |
| Aynı örnek, iç dip sıcaklığı | yaklaşık 40 °C | 40,078 °C | Yakın |
| Nacettin.pdf s.12, faz tabakası; duvar 10/20/25/30 °C | 0,10/0,075/0,05/0 m | Aynı | Tabloya göre λkatı/λsıvı=2 ile |
| Nacettin.pdf s.15, farklı eleman yüksekliği | yaklaşık 11,1 kW | 11,1 kW civarı | Katmanlı direnç kontrolü |
| Nacettin.pdf s.16, yağ 100 cSt/50 °C; T=50, duvar=5, ℓ=0,85 m | 21,5 W/m²K | 21,522 W/m²K | Yağa özel açılım ve ν50 bağıntısının kod kontrolü |
| Nacettin.pdf s.20 | Akışkan ve metal yolları paralel | Parafin yalnız akışkan yolunda; kanatlar ayrıca toplanır | Yöntem kontrolü |

Yağa özel 21,5 örneğinin doğrulanması, genel Nu bağıntısındaki C₁'in o örnekten ters çözülmüş olduğu anlamına gelmez. Notlardaki referans yağın ρ, cp, β ve λ değerlerinin aynı seti verilmediğinden C₁ benzersiz ters çözülemez. Genel C₁=0,652 ve C₂=0,129 TNO 86 M (1966), basılı s.8'de doğrudan doğrulandı. Notların hacim/duvar sıcaklıkları ve viskozite oranı korunur; TNO'nun film sıcaklığı esaslı tam modeliyle özdeşlik iddia edilmez.

Diğer kontroller: SI dönüşümleri; laminer ℓ^-1/4 ölçeklemesi; türbülanslı dalda ℓ'nin sadeleşmesi; veri sınırı ve faz sınırı reddi; karşı taraftaki elemanın akış uzunluğuna karışmaması; kök çözümleri; düşey balast hacminde iki yüzeyin eşit ısı akısı; çift güvertede iki boşluk ve dış sınır enerji dengeleri; farklı sıcaklıklı komşu kargo; eski proje aktarımı; eksik verinin sıfır kayba dönüştürülmemesi; ısıtma enerjisi integrasyonu.

Testlerdeki sentetik malzeme/emisivite değerleri yalnız analitik kontrol içindir. Kargo kataloğuna veya başlangıç projesine aktarılmaz.

Işınım sınırı ayrıca kontrol edilir: εboya=0,90 için iki çelik yüzey εeş=0,8181818; εkargo≤1 için εeş≤0,90. Üst sınır etiketinin korunması, kaynaklı gerçek değerin bunu değiştirmesi ve ısı kazançlı karışık sınırların ayrıca işaretlenmesi test edilir.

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
