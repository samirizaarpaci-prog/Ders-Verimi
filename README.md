# Ders Verimi

Ders çalışma süresini, bu sürede çalışılan miktarı ve sınanınca elde edilen başarıyı ölçen; üçünü de basamak basamak
artırmaya yardım eden Android uygulaması. SRA Atölye.

- **Ders:** ortadaki daireye dokununca sayaç başlar ve ekran kararır (siyah zemin, kısık parlaklık, gizli sistem çubukları,
  ekran kapanmaz). Saati görmek için ekrana dokunulur. **Mola** süreyi durdurur; molalar çalışma süresine sayılmaz.
  Bitirmek için **Bitir**'e basılı tutulur (yanlışlıkla durmasın diye). Günlük hedefe ulaşınca telefon bir kez titrer;
  sayaç sürer, istersen devam edersin. Süre **elle de girilebilir** (tarih seçilerek).
- **Kart:** sayaç durunca çıkar: ders, konu, miktar (sayı ve birim: sayfa, soru…), başarı (doğru / toplam) ve
  "Nasıldı? Kolay / Orta / Zor". Hepsi isteğe bağlıdır; sonradan eklenir ya da değiştirilir. Dersin adı yazılınca ders
  yoksa kendiliğinden oluşur. Sayaç açıkken uygulamadan çıkmak sayacı durdurmaz; telefon kapanıp açılsa da kaldığı yerden sürer.
- **Sına:** kart açılınca en üstte **Sına** düğmesi vardır. Ders ve konu bellidir; sayaç sınama olarak başlar (turuncu),
  bitince doğru / toplam yazılır ve sonuç **aynı karta** eklenir. Kartta "Sınanmadı", "1 kez sınandı", "2 kez sınandı" yazar.
  Kartın yazısı: *1 saat çalışıldı · 30 sayfa · 30 dakika sınandı · 28/30 doğru*; ayrıca **özü**:
  *1 saatlik çalışmada 28 doğru* (ilk sınamaya göre; saatte doğru ve başarı yüzdesiyle). Birden çok sınama varsa son sınamanın sonucu da yazar.
  Sınama süresiz de yazılabilir.
- **Kayıtlar:** **Ders oluştur** ve **Yeni kayıt** düğmeleri; dersler (kart sayısı, toplam süre, başarı) ve günlere göre kartlar.
  Bir dersin içinde o dersin toplamları, kartları ve **Yeni kayıt** vardır; buradan açılan sayaç durunca ders kendiliğinden yazılır.
  Dersin adı değiştirilir, ders silinebilir; kart silinince **Geri al** çıkar.
- **Takvim:** ay ızgarası; her günün çalışılan süresi, hedefin tamamlandığı günler, sınama yapılan günler.
  Bir güne dokununca o gün hangi derste ne kadar çalışıldığı ve hangi kartların sınandığı görünür.
- **Haftalık değerlendirme** (7 günde bir; Ders sekmesinde bant çıkar). Hepsi öneridir; başka değer yazılabilir:
  - **Süre:** günlük hedef 5 dakikadan başlar. 7 günün en az 5'inde tamamlandıysa artırmak önerilir (30 dakikaya kadar +5,
    sonra +10 dakika); 3–4 gün aynı kalınır; 0–2 gün bir basamak inilir (başlangıç süresinin altına inilmez).
    Tamamlanan günlerde "zor" işaretli çalışmalar çoğunluktaysa süre artmaz. Elle yazılan süre o hafta 5 gün ulaşılan
    süreyi aşarsa uyarı çıkar (engellenmez).
  - **Miktar:** saatlik miktar (ör. saatte 30 soru; birim Ayarlar'dan seçilir) 7 günün en az 5'inde tuttuysa ve ilk sınamaların
    başarısı en az %75 ise %10 artırmak önerilir (30 → 33). Başarı %90'ı geçerse "sorular kolay olabilir" yazar. Başarı
    düşükse ya da ölçülmediyse miktar artmaz. Ölçüldüğü hâlde üst üste 2 değerlendirmede artmazsa (plato) süreyi artırmak önerilir.
  - **Bir seferde tek şey:** süre ve miktar aynı hafta artabiliyorsa yalnızca biri önerilir (sırayla; ilk sefer süre).
    Diğeri tek dokunuşla eklenebilir. Süre inerken miktar artırılmaz.
- **Ayarlar:** konuşulan bütün sayılar (günlük hedef, başlangıç, eşik, artışlar, gereken günler, miktar birimi ve hedefi,
  artış yüzdesi, plato, başarı bandı), anahtarlar (zorluk, sınama süresi sayılsın, hedef dolunca titret, bir seferde tek şey),
  görünüm (Telefona göre / Gündüz / Gece), **Nasıl çalışır?** (kurallar ve dayandığı bilimsel çalışmalar),
  **Yedeği paylaş** / **Yedekten geri yükle**, **Bütün kayıtları sil**, **Yenilikler**.
- Kayıtlar yalnızca telefonda tutulur. Uygulamanın internet izni yoktur.

## Dayandığı çalışmalar

Haftada kaç dakika artırılacağını doğrudan sınayan bir çalışma yok; sayılar şu çalışmalardan çıkarılmış başlangıç önerileridir:
Lally ve ark. 2010 (alışkanlık oluşumu), Harkin ve ark. 2016 (ilerlemeyi izlemek), Gollwitzer ve Sheeran 2006 (eğer-ise planları),
Ericsson ve ark. 1993 (tam odaklı çalışmanın günlük sınırı), Ariga ve Lleras 2011 (kısa molalar), Roediger ve Karpicke 2006
(kendini sınamak), Dunlosky ve ark. 2013 (etkili öğrenme teknikleri), Cepeda ve ark. 2006 (aralıklı tekrar),
Wilson ve ark. 2019 (%85 kuralı), Rayner ve ark. 2016 (hızlı okuma). Bağlantılar uygulamada: Ayarlar → **Nasıl çalışır?**

## Nasıl çalışır

- Uygulamanın ekranları tek bir sayfadır: `app/src/main/assets/index.html` (+ `stil.css`, `uygulama.js`).
  Kurallar ve hesaplar `app/src/main/assets/cekirdek.js` içindedir: tarih ve süre yazıları, günlük toplamlar, kartın özü,
  haftalık değerlendirme, uyarılar. Veri telefonun içindeki depoda (localStorage) `dersverimi.veri.v1` adıyla tutulur.
- Çalışan sayaç da depoya yazılır (başlangıç anı ve molalar): süre saatten hesaplanır, uygulama kapanıp açılınca kaldığı yerden sürer.
- `MainActivity.java`: sayfayı tam ekran açar (`https://appassets.androidplatform.net/`, dosyalar telefonun içinden gelir),
  geri tuşunu sayfaya iletir (sayaç sürerken durdurmaz), sayaç için ekranı karartır (siyah zemin, parlaklık, sistem çubukları),
  ekranı açık tutar, titreşim yapar, yedeği paylaşır ve Gündüz/Gece görünümünü uygular.

## Telefona kurmak

1. Deponun **Releases** sayfasını aç.
2. En üstteki **Ders-Verimi-1.0.N.apk** dosyasını indirip aç.
3. "Bilinmeyen uygulamalar" uyarısı çıkarsa bu kaynağa izin ver ve **Yükle**'ye bas.

Yeni sürüm eskisinin üstüne kurulur; derslerin ve kartların silinmez.

## Derleme ve denemeler

`main` dalına her yüklemede GitHub kural denemelerini çalıştırır, APK'yı derler, imzasını `apksigner` ile doğrular
(sertifika `keys/parmak-izi.txt` ile aynı olmalı), Android emülatöründe dener ve geçerse **Releases** sayfasına koyar
(Actions → Android APK). Emülatörün ekran görüntüleri ve özeti çalışmanın `emulator-ekran` paketindedir.
Derleme ya da deneme hata verirse kaydı Issues'a yazılır. Paketler `keys/` klasöründeki anahtarla imzalanır (bkz. `keys/README.md`).
Son paketin bir kopyası `apk` dalında, son emülatör denemesinin görüntüleri `deneme-ekran` dalında durur
(bu iki dal her derlemede baştan yazılır; geçmiş tutmaz).

Sürüm adı `app/build.gradle` içindeki `surumAdi` ile elle artırılır; aynı sürüm `uygulama.js` içindeki `YENILIKLER` listesinin
başına ve aşağıdaki Yenilikler'e yazılır. Sürüm kodu derleme sırasından gelir, böylece her paket bir öncekinin üstüne kurulur.

- `node test/cekirdek_test.js` — tarih ve süre yazıları (Türkçe ekler), ayarların varsayılanları ve sınırları, bozuk verinin
  düzelmesi, mola düşülen sayaç süresi, günlük toplamlar, kartın özü, süre kuralı (5 / 3–4 / 0–2 gün, zorluk), miktar kuralı
  (%10, başarı bandı, plato), bir seferde tek şey, uyarılar, değerlendirmeyi uygulama, takvim ızgarası ve sürüm adlarının uyumu.
- `python3 test/ekran_test.py /tmp/ders-ekran` — Playwright ile sayfayı telefon boyutunda açar, sahte bir telefon köprüsü takar,
  saati ilerleterek sayacı başlatır, mola verir, basılı tutarak bitirir, kartı doldurur, Sına ile sınar, ders oluşturup dersin içinden
  kayıt açar, süreyi elle girer, takvime ve ayarlara bakar, haftalık değerlendirmeyi uygular, yedeği paylaşıp geri yükler ve ekran görüntüleri alır.
- `test/emulator.sh` — iş akışında emülatörde çalışır: örnek verilerle sekmelerin görüntüsünü alır; sayaçta ekranın açık tutulduğunu
  ve parlaklığın kısıldığını, sayaç bitince ekranın kendi ayarına döndüğünü ve çökme olmadığını denetler.
- `python3 test/imza_dogrula.py PAKET.apk` — APK imzasını apksigner olmadan doğrular ve parmak izini karşılaştırır.

## Yenilikler

- **1.0.0** — İlk sürüm: daireye dokununca başlayan, ekranı karartan sayaç (mola, basılı tutarak bitirme, hedef dolunca titreşim);
  ders, konu, miktar ve başarı yazılan kart (sonradan değişir; süre elle de girilir); kartı **Sına** ile sınayıp sonucu aynı karta
  yazma ("1 kez sınandı", kartın özü: "1 saatlik çalışmada 28 doğru"); dersler ve kartlar; takvim; 5 dakikadan başlayan süre hedefi
  ve saatlik miktar hedefi için haftalık değerlendirme (öneri; elle yazılabilir; aşırı artışta uyarı); bütün sayıları değişen Ayarlar;
  Nasıl çalışır ve kaynaklar; yedek; Gündüz ve Gece görünümü.
