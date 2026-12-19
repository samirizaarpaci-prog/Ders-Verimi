#!/usr/bin/env bash
# Ders Verimi'yi Android emülatöründe dener (GitHub'daki "Android APK" iş akışının "dene" adımı çalıştırır):
# deneme paketini kurar, ilk açılışı görüntüler, örnek verilerle sekmeleri ve haftalık değerlendirmeyi açar,
# sayacı başlatıp karanlık ekranı denetler (ekran açık tutuluyor, parlaklık kısık), mola verir, bitirip kart formunu
# görüntüler, sayaç bitince ekranın kendi ayarına döndüğünü, Gece görünümünü ve çökme / sayfa hatası olmadığını denetler.
# Sonuçlar ekran/ klasörüne yazılır; ekran/ozet.txt kısa özettir. Bir şey yanlışsa çıkış kodu 1 olur.
set -u
P=com.sraatolye.dersverimi
mkdir -p ekran
OZET=ekran/ozet.txt
: > "$OZET"
hata=0
yaz() { echo "$*" | tee -a "$OZET"; }
resim() { adb exec-out screencap -p > "ekran/$1.png"; }
ac() { adb shell am start -W -n "$P/.MainActivity" --es deneme "$1" > /dev/null 2>&1; sleep "${2:-3}"; }
# Uygulama penceresinin özellikleri (ekranı açık tutma, parlaklık)
pencere() { adb shell dumpsys window windows | tr -d '\r' | grep -A45 "$P/$P.MainActivity" | head -90; }

APK=$(ls out/Ders-Verimi-*-deneme.apk 2>/dev/null | head -1)
if [ -z "$APK" ]; then yaz "Deneme APK'sı bulunamadı"; exit 1; fi
yaz "APK: $APK"
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard > /dev/null 2>&1
adb shell svc power stayon true
adb shell settings put system screen_off_timeout 600000
if ! adb install -r -g "$APK" >> "$OZET" 2>&1; then yaz "KURULAMADI"; exit 1; fi
adb logcat -c

# 1) İlk açılış: Ders sekmesi, daire ve "Nasıl kullanılır?"
adb shell am start -W -n "$P/.MainActivity" > /dev/null 2>&1
sleep 12
resim 01-ilk-acilis

# 2) Örnek verilerle sekmeler ve haftalık değerlendirme
ac ornek 6
resim 02-ders-ornek
ac degerlendirme 4; resim 03-degerlendirme
ac kapat 2
ac sekme:kayitlar; resim 04-kayitlar
ac kart; resim 05-kart
ac sekme:takvim; resim 06-takvim
ac sekme:ayarlar; resim 07-ayarlar

# 3) Sayaç: ekran kararır, parlaklık kısılır, ekran açık kalır
ac basla 8
resim 08-karanlik
pencere > ekran/pencere-karanlik.txt
if grep -q "KEEP_SCREEN_ON" ekran/pencere-karanlik.txt; then yaz "Sayaçta ekran açık tutuluyor: evet"; else yaz "Sayaçta ekran açık tutuluyor: HAYIR"; hata=1; fi
if grep -Eq "sbrt=0\.0[0-9]*" ekran/pencere-karanlik.txt; then yaz "Sayaçta parlaklık kısık: evet"; else yaz "Sayaçta parlaklık kısık: HAYIR"; hata=1; fi
ac mola 3; resim 09-mola
ac mola 5
ac bitir 4
resim 10-form
pencere > ekran/pencere-sonra.txt
if grep -q "KEEP_SCREEN_ON" ekran/pencere-sonra.txt; then yaz "Sayaç bitince ekran kendi ayarına döndü: HAYIR"; hata=1; else yaz "Sayaç bitince ekran kendi ayarına döndü: evet"; fi
if grep -Eq "sbrt=0\.0" ekran/pencere-sonra.txt; then yaz "Sayaç bitince parlaklık geri geldi: HAYIR"; hata=1; else yaz "Sayaç bitince parlaklık geri geldi: evet"; fi
ac kapat 2

# 4) Gece görünümü
ac gece 2; ac sekme:ders 3; resim 11-ders-gece
ac sekme:kayitlar 3; resim 12-kayitlar-gece
ac sistem 2

# 5) Çökme ve sayfa hataları (yalnızca bu uygulamanınkiler)
adb logcat -d -b crash > ekran/cokme-hepsi.txt
grep -E -A30 "Process: com\.sraatolye\.dersverimi|>>> com\.sraatolye\.dersverimi|Cmdline: com\.sraatolye\.dersverimi" ekran/cokme-hepsi.txt > ekran/cokme.txt
if [ -s ekran/cokme.txt ]; then yaz "ÇÖKME VAR"; hata=1; else yaz "Çökme: yok"; fi
adb logcat -d -s DersSayfa:V > ekran/uygulama-sayfa-log.txt
if grep -q "ERROR:" ekran/uygulama-sayfa-log.txt; then yaz "Sayfa hatası: VAR"; hata=1; else yaz "Sayfa hatası: yok"; fi
PID=$(adb shell pidof $P | tr -d '\r')
if [ -n "$PID" ]; then
  adb logcat -d --pid="$PID" > ekran/uygulama-log.txt
  grep -E "net::ERR|Uncaught" ekran/uygulama-log.txt > ekran/web-hata.txt
  if [ -s ekran/web-hata.txt ]; then yaz "Web hatası: VAR"; hata=1; else yaz "Web hatası: yok"; fi
fi

yaz "Sonuç: $([ $hata -eq 0 ] && echo GEÇTİ || echo BAŞARISIZ)"
exit $hata
