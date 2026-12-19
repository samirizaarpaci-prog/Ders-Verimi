"""Ders Verimi uygulama sayfasının uçtan uca denemesi.

Kullanım: python3 test/ekran_test.py [ekran_goruntusu_klasoru]
Sayfayı telefon boyutunda açar, sahte bir telefon köprüsü (DersAndroid) takar ve saati elle ilerletir:
sayacı başlatır (karanlık ekran), mola verir, basılı tutarak bitirir, kartı doldurur, kartı açıp Sına ile sınar,
ders oluşturur ve dersin içinden yeni kayıt açar, süreyi elle girer, takvime ve ayarlara bakar,
haftalık değerlendirmeyi uygular, yedeği paylaşıp geri yükler, geri tuşunu dener ve her adımda ekran görüntüsü alır.
"""
import datetime
import functools
import re
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app', 'src', 'main', 'assets')
CIKTI = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ders-ekran'
os.makedirs(CIKTI, exist_ok=True)
PORT = 8874
TR = datetime.timezone(datetime.timedelta(hours=3))
ANAHTAR = 'dersverimi.veri.v1'

SAHTE_KOPRU = """
window.__kopru = [];
window.__sistemGece = false;
window.DersAndroid = {
  ekranAcik(a) { window.__kopru.push(['ekranAcik', a]); },
  karanlik(a) { window.__kopru.push(['karanlik', a]); },
  parlaklik(d) { window.__kopru.push(['parlaklik', d]); },
  titret(d) { window.__kopru.push(['titret', d]); },
  paylas(m) { window.__kopru.push(['paylas', m.length]); window.__yedek = m; },
  tema(t) { window.__kopru.push(['tema', t]); },
  sistemGece() { return window.__sistemGece; },
  surum() { return '1.0.0'; },
};
"""


class Sessiz(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def sunucu():
    socketserver.TCPServer.allow_reuse_address = True
    s = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Sessiz, directory=KOK))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def zaman(y, a, g, s=0, d=0):
    return datetime.datetime(y, a, g, s, d, tzinfo=TR)


def main():
    srv = sunucu()
    hatalar = []
    adim = [0]

    with sync_playwright() as pw:
        tarayici = pw.chromium.launch()
        ctx = tarayici.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                   locale='tr-TR', timezone_id='Europe/Istanbul', has_touch=False)
        sayfa = ctx.new_page()
        sayfa.add_init_script(SAHTE_KOPRU)
        sayfa.on('pageerror', lambda e: hatalar.append('pageerror: ' + str(e)))
        sayfa.on('console', lambda m: hatalar.append('console: ' + m.text) if m.type == 'error' else None)
        sayfa.clock.install(time=zaman(2026, 12, 19, 9, 59))
        sayfa.goto(f'http://127.0.0.1:{PORT}/index.html')
        sayfa.clock.pause_at(zaman(2026, 12, 19, 10, 0))  # saat yalnızca ilerletilince akar

        def resim(ad, tam=False):
            sayfa.wait_for_timeout(450)  # geçişler (gerçek zamanla) bitsin
            adim[0] += 1
            sayfa.screenshot(path=os.path.join(CIKTI, f'{adim[0]:02d}-{ad}.png'), full_page=tam)

        def metin(sec):
            return sayfa.locator(sec).first.inner_text()

        def yazi(sec):
            # CSS büyük harf dönüşümü olmadan (innerText dönüşümü uygular)
            return (sayfa.locator(sec).first.text_content() or '').strip()

        def gorunur(sec):
            return sayfa.locator(sec).first.is_visible()

        def kopru(ad):
            return [x for x in sayfa.evaluate('window.__kopru') if x[0] == ad]

        def veri():
            return sayfa.evaluate(f"JSON.parse(localStorage.getItem('{ANAHTAR}'))")

        def ilerle(ms):
            sayfa.clock.run_for(ms)

        def tikla(sec):
            sayfa.locator(sec).first.click()

        def sekme(ad):
            tikla(f'.sekme[data-sekme="{ad}"]')

        def tost():
            return metin('#tost')

        def tost_eylem():
            sayfa.locator('#tost button').click()

        def bitir_basili(ms=1300):
            b = sayfa.locator('#kBitir').bounding_box()
            sayfa.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
            sayfa.mouse.down()
            ilerle(ms)
            sayfa.mouse.up()
            ilerle(500)  # bitişten hemen sonraki dokunuşlar yok sayılır

        def diyalog_yaz(deger, tamam=True):
            sayfa.locator('#d-girdi').fill(str(deger))
            tikla('#diyalog [data-d="1"]' if tamam else '#diyalog [data-d="0"]')

        # ── 1. İlk açılış ──
        assert gorunur('#sayfa-ders'), 'Ders sekmesi açık olmalı'
        assert metin('#sayfa-ders h1') == 'Ders Verimi'
        assert '19 Aralık Cumartesi' in metin('#sayfa-ders .ust-yazi p')
        assert metin('.d-ust') == 'Başla'
        assert metin('.d-alt') == 'Bugün 0 / 5 dk', metin('.d-alt')
        assert 'Nasıl kullanılır?' in metin('#sayfa-ders')
        assert sayfa.locator('#diyalog').is_hidden(), 'yeni kurulumda Yenilikler açılmaz'
        assert [b.inner_text() for b in sayfa.locator('.sekme').all()] == ['Ders', 'Kayıtlar', 'Takvim', 'Ayarlar']
        assert 'Günde 5 dakika' in metin('.hafta-kart') or 'Günde 5 dk' in metin('.hafta-kart'), metin('.hafta-kart')
        assert 'Saatte 30 soru' in metin('.hafta-kart')
        resim('ilk-acilis', tam=True)

        # ── 2. Sayaç: daireye dokununca başlar, ekran kararır ──
        tikla('#daire')
        assert gorunur('#karanlik'), 'karanlık ekran açılmalı'
        assert ['karanlik', True] in sayfa.evaluate('window.__kopru')
        assert ['parlaklik', '0.04'] in sayfa.evaluate('window.__kopru')
        assert ['ekranAcik', True] in sayfa.evaluate('window.__kopru')
        assert yazi('#kTur') == 'Çalışma'
        assert metin('#kSayac') == '00:00'
        assert veri()['oturum']['tur'] == 'calisma', 'çalışan oturum kaydedilmeli'
        ilerle(3 * 60000)
        assert metin('#kSayac') == '03:00', metin('#kSayac')
        assert metin('#kAlt') == 'Bugün 3 / 5 dk', metin('#kAlt')
        assert sayfa.locator('#kHedef').is_hidden()
        resim('karanlik')
        # Ekrana dokununca yazılar bir süre parlar
        sayfa.mouse.click(195, 300)
        assert 'parla' in sayfa.get_attribute('#karanlik', 'class')
        ilerle(4100)
        assert 'parla' not in sayfa.get_attribute('#karanlik', 'class')
        # Kısa basmak bitirmez
        b = sayfa.locator('#kBitir').bounding_box()
        sayfa.mouse.move(b['x'] + 20, b['y'] + 20)
        sayfa.mouse.down()
        ilerle(500)
        sayfa.mouse.up()
        ilerle(1000)
        assert gorunur('#karanlik'), 'kısa basınca sayaç durmamalı'
        # Geri tuşu sayacı durdurmaz, ipucu verir
        assert sayfa.evaluate('window.dvGeri()') == 1
        assert gorunur('#karanlik')
        assert 'basılı tut' in metin('#kIpucu')
        ilerle(3500)

        # ── 3. Mola: süre durur ──
        tikla('#kMola')
        assert yazi('#kTur') == 'Mola'
        assert metin('#kMola') == 'Devam et'
        ilerle(2 * 60000 + 300)  # sayaç 250 ms'de bir yazılır
        assert metin('#kSayac') == '02:00', 'molada mola süresi görünür: ' + metin('#kSayac')
        assert metin('#kAlt').startswith('Çalışma 03:'), metin('#kAlt')
        resim('mola')
        tikla('#kMola')
        assert yazi('#kTur') == 'Çalışma'
        calisma_once = metin('#kSayac')
        assert calisma_once.startswith('03:'), 'mola süreye sayılmamalı: ' + calisma_once

        # ── 4. Günlük hedefe (5 dk) ulaşınca titreşim ve yazı ──
        titresim_once = len(kopru('titret'))
        ilerle(2 * 60000)
        assert gorunur('#kHedef'), 'hedef tamam yazısı görünmeli'
        assert len(kopru('titret')) > titresim_once and kopru('titret')[-1][1] == '0,220,140,220'
        assert veri()['oturum']['hedefUyarildi'] is True
        resim('hedef-tamam')

        # ── 5. Basılı tutarak bitir: kart formu ──
        bitir_basili()
        assert sayfa.locator('#karanlik').is_hidden(), 'sayaç durmalı'
        assert ['karanlik', False] in sayfa.evaluate('window.__kopru')
        assert ['parlaklik', '-1'] in sayfa.evaluate('window.__kopru')
        assert ['ekranAcik', False] in sayfa.evaluate('window.__kopru')
        assert gorunur('#tabaka')
        assert metin('#tabaka h2') == 'Çalışma kaydı'
        assert '5 dakika çalıştın' in metin('.ozet-bant'), metin('.ozet-bant')
        assert '2 dakika mola süreye sayılmadı' in metin('.ozet-bant'), metin('.ozet-bant')
        v = veri()
        assert v['oturum'] is None
        assert len(v['kayitlar']) == 1 and v['kayitlar'][0]['sureSn'] >= 300 and not v['kayitlar'][0]['elle']
        resim('form-bos')

        # Formu doldur
        sayfa.fill('#f-ders', 'Coğrafya')
        sayfa.fill('#f-konu', 'İklim tipleri')
        sayfa.fill('#f-miktar', '10')
        tikla('#f-birim-cipler .cip[data-deger="sayfa"]')
        assert sayfa.input_value('#f-birim') == 'sayfa'
        sayfa.fill('#f-dogru', '8')
        sayfa.fill('#f-toplam', '12')
        assert metin('#f-yuzde') == '%67'
        sayfa.fill('#f-toplam', '10')
        assert metin('#f-yuzde') == '%80'
        tikla('#f-zorluk [data-deger="orta"]')
        resim('form-dolu', tam=True)
        tikla('[data-eylem="form-kaydet"]')
        assert sayfa.locator('#tabaka').is_hidden(), 'kaydedince form kapanmalı'
        assert 'Kart kaydedildi' in tost()
        v = veri()
        k = v['kayitlar'][0]
        assert v['dersler'][0]['ad'] == 'Coğrafya' and k['dersId'] == v['dersler'][0]['id']
        assert k['konu'] == 'İklim tipleri' and k['miktar'] == 10 and k['birim'] == 'sayfa' and k['zorluk'] == 'orta'
        assert len(k['sinamalar']) == 1 and k['sinamalar'][0]['dogru'] == 8 and k['sinamalar'][0]['toplam'] == 10 and k['sinamalar'][0]['elle']
        assert metin('.d-alt') == 'Hedef tamam ✓', metin('.d-alt')
        assert metin('.d-alt2').startswith('Bugün 5 dk'), metin('.d-alt2')
        assert 'İstersen yine de devam et' in metin('.daire-ipucu')
        assert sayfa.get_attribute('#daire', 'data-tamam') == '1'

        # ── 6. Kayıtlar: ders ve kart ──
        sekme('kayitlar')
        assert 'Coğrafya' in metin('.ders-sira')
        assert '1 kart' in metin('.ders-sira')
        kart = sayfa.locator('.kayit-kart').first
        assert 'Coğrafya' in kart.inner_text() and 'İklim tipleri' in kart.inner_text()
        assert '1 kez sınandı' in kart.inner_text()
        assert '5 dakika çalışıldı · 10 sayfa · 8/10 doğru' in kart.inner_text(), kart.inner_text()
        assert '5 dakikalık çalışmada 8 doğru' in kart.inner_text(), kart.inner_text()
        assert metin('.gun-bas') == 'Bugün'
        resim('kayitlar', tam=True)

        # ── 7. Kart ayrıntısı ──
        kart.click()
        assert metin('#tabaka h2') == 'Kart'
        assert metin('#kart-durum') == '1 kez sınandı'
        assert gorunur('[data-eylem="sina"]')
        assert '5 dakikalık çalışmada 8 doğru' in metin('.ozu-kutu')
        assert re.search(r'Saatte 9\d doğru · başarı %80', metin('.ozu-kutu')), metin('.ozu-kutu')
        assert re.search(r'saatte 1\d\d(,\d)? sayfa', metin('.bilgi-kutu')), metin('.bilgi-kutu')
        resim('kart', tam=True)

        # ── 8. Sına: sayaç sınama olarak başlar, sonuç aynı karta yazılır ──
        tikla('[data-eylem="sina"]')
        assert sayfa.locator('#tabaka').is_hidden()
        assert gorunur('#sayfa-ders')
        assert 'Sınama: Coğrafya · İklim tipleri' in metin('.hazirlik.sinama')
        assert metin('.d-ust') == 'Sına'
        assert sayfa.get_attribute('#daire', 'data-tur') == 'sinama'
        resim('sina-hazir')
        tikla('#daire')
        assert yazi('#kTur') == 'Sınama'
        assert metin('#kDers') == 'Coğrafya · İklim tipleri'
        ilerle(6 * 60000)
        resim('karanlik-sinama')
        bitir_basili()
        assert metin('#tabaka h2') == 'Sınama'
        assert '6 dakika sınadın' in metin('.ozet-bant.sinama'), metin('.ozet-bant')
        sayfa.fill('#f-dogru', '9')
        sayfa.fill('#f-toplam', '10')
        assert metin('#f-yuzde') == '%90'
        resim('sinama-form')
        tikla('[data-eylem="sinama-kaydet"]')
        assert 'Sınama karta kaydedildi' in tost()
        tost_eylem()
        assert metin('#tabaka h2') == 'Kart'
        assert metin('#kart-durum') == '2 kez sınandı'
        satirlar = sayfa.locator('.sinama-sira').all()
        assert len(satirlar) == 2
        assert 'süresiz' in satirlar[0].inner_text() and '8/10' in satirlar[0].inner_text()
        assert '6 dakika' in satirlar[1].inner_text() and '9/10' in satirlar[1].inner_text()
        ozu = metin('.ozu-kutu')
        assert '5 dakikalık çalışmada 8 doğru' in ozu, 'özü ilk sınamaya göre'
        assert 'Son sınamada (Bugün): 9/10 doğru' in ozu, ozu
        resim('kart-iki-sinama', tam=True)

        # Sınamayı düzenle (7/10), sonra sil
        satirlar[1].click()
        assert metin('#tabaka h2') == 'Sınamayı düzenle'
        assert sayfa.input_value('#f-dogru') == '9'
        sayfa.fill('#f-dogru', '7')
        sayfa.fill('#f-toplam', '6')
        tikla('[data-eylem="sinama-kaydet"]')
        assert 'toplamdan büyük' in metin('#f-hata')
        sayfa.fill('#f-toplam', '10')
        tikla('[data-eylem="sinama-kaydet"]')
        assert metin('#tabaka h2') == 'Kart'
        assert '7/10' in sayfa.locator('.sinama-sira').nth(1).inner_text()
        sayfa.locator('.sinama-sira').nth(1).click()
        tikla('[data-eylem="sinama-sil"]')
        tikla('#diyalog [data-d="1"]')
        assert metin('#kart-durum') == '1 kez sınandı'

        # Kartı düzenle: başarı alanı yok, konu değişir
        tikla('[data-eylem="kart-duzenle"]')
        assert metin('#tabaka h2') == 'Kartı düzenle'
        assert sayfa.locator('#f-dogru').count() == 0, 'düzenlemede başarı sınamalardan değişir'
        assert sayfa.input_value('#f-ders') == 'Coğrafya'
        assert sayfa.input_value('#f-dk') == '5'
        sayfa.fill('#f-konu', 'İklim ve bitki örtüsü')
        tikla('[data-eylem="form-kaydet"]')
        assert 'Kart güncellendi' in tost()
        assert metin('.kart-bas h3') == 'İklim ve bitki örtüsü'
        assert veri()['kayitlar'][0]['sureSn'] >= 300, 'süre değişmediyse saniyesi korunur'
        tikla('[data-eylem="tabaka-kapat"]')
        assert sayfa.locator('#tabaka').is_hidden()

        # ── 9. Ders oluştur, dersin içinden yeni kayıt ──
        sekme('kayitlar')
        tikla('[data-eylem="ders-olustur"]')
        diyalog_yaz('coğrafya')
        assert 'zaten var' in tost()
        tikla('[data-eylem="ders-olustur"]')
        diyalog_yaz('Tarih')
        assert metin('#sayfa-kayitlar h1') == 'Tarih', 'oluşturulan ders açılmalı'
        assert 'Bu derste kart yok' in metin('#sayfa-kayitlar')
        resim('ders-bos')
        tikla('[data-eylem="ders-yeni-kayit"]')
        assert gorunur('#sayfa-ders')
        assert 'Ders: Tarih' in metin('.hazirlik')
        assert 'Tarih için sayaç hazır' in tost()
        tikla('#daire')
        assert metin('#kDers') == 'Tarih'
        ilerle(12 * 60000)
        bitir_basili()
        assert sayfa.input_value('#f-ders') == 'Tarih', 'ders kendiliğinden yazılmalı'
        sayfa.fill('#f-konu', 'Osmanlı kuruluş')
        sayfa.fill('#f-miktar', '20')
        tikla('#f-birim-cipler .cip[data-deger="soru"]')
        tikla('[data-eylem="form-kaydet"]')
        sekme('kayitlar')
        assert metin('#sayfa-kayitlar h1') == 'Tarih', 'Kayıtlar sekmesi açık kalan derse döner'
        assert '1 kart' in metin('#sayfa-kayitlar .ust-yazi p')
        assert 'Osmanlı kuruluş' in metin('#sayfa-kayitlar .kayit-kart')
        assert 'toplam süre' in metin('.ozet-izgara').lower() and '12 dk' in metin('.ozet-izgara'), metin('.ozet-izgara')
        resim('ders-sayfasi', tam=True)
        assert sayfa.evaluate('window.dvGeri()') == 1
        assert metin('#sayfa-kayitlar h1') == 'Kayıtlar', 'geri tuşu ders listesine dönmeli'

        # ── 10. Elle süre gir ──
        sekme('ders')
        assert sayfa.locator('.hazirlik').count() == 0, 'ön seçim bir kez kullanılır'
        tikla('[data-eylem="elle-gir"]')
        assert metin('#tabaka h2') == 'Elle kayıt'
        tikla('[data-eylem="form-kaydet"]')
        assert metin('#f-hata') == 'Çalışma süresini yaz.'
        sayfa.fill('#f-dk', '25')
        sayfa.fill('#f-gun', '2026-12-20')
        tikla('[data-eylem="form-kaydet"]')
        assert 'bugünden sonra' in metin('#f-hata')
        sayfa.fill('#f-gun', '2026-12-18')
        sayfa.fill('#f-ders', 'Geometri')
        sayfa.fill('#f-miktar', '12,5')
        sayfa.fill('#f-birim', 'soru')
        tikla('[data-eylem="form-kaydet"]')
        assert sayfa.locator('#tabaka').is_hidden()
        g = [k for k in veri()['kayitlar'] if k['gun'] == '2026-12-18'][0]
        assert g['elle'] and g['sureSn'] == 1500 and g['miktar'] == 12.5

        # ── 11. Takvim ──
        sekme('takvim')
        assert 'Aralık 2026' in metin('.ay-bas')
        g19 = sayfa.locator('.gun[data-gun="2026-12-19"]')
        assert 'tamam' in g19.get_attribute('class') and 'sinama-var' in g19.get_attribute('class') and 'secili' in g19.get_attribute('class')
        assert 'tamam' in sayfa.get_attribute('.gun[data-gun="2026-12-18"]', 'class')
        ayrinti = metin('#sayfa-takvim .bolum')
        assert '19 Aralık Cumartesi' in ayrinti and 'Sınama' in ayrinti and 'Tarih · Osmanlı kuruluş' in ayrinti, ayrinti
        resim('takvim', tam=True)
        tikla('.gun[data-gun="2026-12-18"]')
        assert 'Geometri' in metin('#sayfa-takvim .bolum')
        tikla('[data-eylem="ay"][data-fark="-1"]')
        assert 'Kasım 2026' in metin('.ay-bas') and 'Bu ay çalışma yok' in metin('.ay-ozet')
        tikla('[data-eylem="ay"][data-fark="1"]')

        # ── 12. Ayarlar ──
        sekme('ayarlar')
        ayar_metin = metin('#sayfa-ayarlar')
        for parca in ['Günlük hedef', '5 dk', 'Başlangıç süresi', 'Eşik', '30 dk', 'Eşiğe kadar artış', 'Eşikten sonra artış', '10 dk',
                      'Artırmak için gereken gün', '5 gün', 'Basamak inmek için en çok', '2 gün', 'Saatlik hedef', '30 soru', '%10',
                      '2 hafta', '%75', '%90', 'Bir seferde tek şeyi artır']:
            assert parca in ayar_metin, 'Ayarlarda yok: ' + parca
        resim('ayarlar', tam=True)
        # Ayar değiştir: artırmak için gereken gün 2'ye inerse inmek için en çok 1 olur
        sat = sayfa.locator('.ayar-sira:has-text("Artırmak için gereken gün")').first
        for _ in range(3):
            sat.locator('[data-fark="-1"]').click()
        a = veri()['ayar']
        assert a['sure']['artirGun'] == 2 and a['sure']['inGun'] == 1, a['sure']
        for _ in range(3):
            sayfa.locator('.ayar-sira:has-text("Artırmak için gereken gün")').first.locator('[data-fark="1"]').click()
        sayfa.locator('.ayar-sira:has-text("Basamak inmek için en çok")').first.locator('[data-fark="1"]').click()
        a = veri()['ayar']
        assert a['sure']['artirGun'] == 5 and a['sure']['inGun'] == 2
        # Değere dokunup yazmak
        sayfa.locator('.ayar-sira:has-text("Eşiğe kadar artış") .deger').click()
        diyalog_yaz('7')
        assert veri()['ayar']['sure']['artisAltDk'] == 7
        sayfa.locator('.ayar-sira:has-text("Eşiğe kadar artış") .deger').click()
        diyalog_yaz('5')
        # Anahtar
        sayfa.locator('input[data-ayar="tekSeferde"]').click()
        assert veri()['ayar']['tekSeferde'] is False
        sayfa.locator('input[data-ayar="tekSeferde"]').click()
        assert veri()['ayar']['tekSeferde'] is True
        # Günlük hedef elle: hafta bugünden başlar
        sayfa.locator('.ayar-sira:has-text("Günlük hedef") .deger').first.click()
        diyalog_yaz('15')
        assert 'Günlük hedef 15 dakika' in tost()
        v = veri()
        assert v['hedef']['sureDk'] == 15 and v['hedef']['haftaBas'] == '2026-12-19'
        sayfa.locator('.ayar-sira:has-text("Günlük hedef")').first.locator('[data-fark="-1"]').click()
        assert veri()['hedef']['sureDk'] == 10
        sayfa.locator('.ayar-sira:has-text("Günlük hedef") .deger').first.click()
        diyalog_yaz('5')
        # Birim
        sayfa.fill('#ayar-birim', 'sayfa')
        sayfa.dispatch_event('#ayar-birim', 'change')
        assert veri()['ayar']['miktar']['birim'] == 'sayfa'
        assert '30 sayfa' in metin('#sayfa-ayarlar')
        tikla('[data-eylem="ayar-birim-cip"][data-deger="soru"]')
        assert veri()['ayar']['miktar']['birim'] == 'soru'
        # Görünüm
        tikla('[data-eylem="tema"][data-deger="gece"]')
        assert sayfa.get_attribute('body', 'data-tema') == 'gece'
        assert ['tema', 'gece'] in sayfa.evaluate('window.__kopru')
        resim('ayarlar-gece')
        sekme('ders')
        resim('ders-gece', tam=True)
        sekme('kayitlar')
        resim('kayitlar-gece')
        sekme('ayarlar')
        tikla('[data-eylem="tema"][data-deger="sistem"]')
        assert sayfa.get_attribute('body', 'data-tema') == 'gunduz'
        # Nasıl çalışır ve Yenilikler
        tikla('[data-eylem="nasil"]')
        assert metin('#tabaka h2') == 'Nasıl çalışır?'
        n = metin('#tabaka')
        assert 'Kaynaklar' in n and 'Lally' in n and '10.1002/ejsp.674' in n and 'doğrudan sınayan bir çalışma yok' in n
        resim('nasil', tam=True)
        assert sayfa.evaluate('window.dvGeri()') == 1
        assert sayfa.locator('#tabaka').is_hidden()
        tikla('[data-eylem="yenilikler"]')
        assert 'Sürüm 1.0.0' in metin('#diyalog')
        tikla('#diyalog [data-d="1"]')

        # ── 13. Yedek: paylaş, sil, geri yükle ──
        tikla('[data-eylem="yedek-paylas"]')
        yedek = sayfa.evaluate('window.__yedek')
        assert yedek and json.loads(yedek)['uygulama'] == 'Ders Verimi'
        kart_sayisi = len(veri()['kayitlar'])
        tikla('[data-eylem="hepsini-sil"]')
        tikla('#diyalog [data-d="1"]')
        assert veri()['kayitlar'] == [] and veri()['dersler'] == []
        tikla('[data-eylem="yedek-yukle"]')
        sayfa.fill('#d-girdi', 'bozuk')
        tikla('#diyalog [data-d="1"]')
        assert 'yedeği değil' in tost()
        tikla('[data-eylem="yedek-yukle"]')
        sayfa.fill('#d-girdi', yedek)
        tikla('#diyalog [data-d="1"]')
        assert str(kart_sayisi) + ' kart' in metin('#diyalog')
        tikla('#diyalog [data-d="1"]')
        assert len(veri()['kayitlar']) == kart_sayisi
        assert 'Yedek yüklendi' in tost()

        # ── 14. Kart sil ve geri al ──
        sekme('kayitlar')
        sayfa.locator('.kayit-kart').first.click()
        tikla('#tabaka [data-eylem="kart-sil"]')
        tikla('#diyalog [data-d="1"]')
        assert len(veri()['kayitlar']) == kart_sayisi - 1
        assert sayfa.locator('#tabaka').is_hidden()
        assert 'Kart silindi' in tost()
        tost_eylem()
        assert len(veri()['kayitlar']) == kart_sayisi

        # ── 15. Dersin adı ve silme ──
        tikla('.ders-sira:has-text("Tarih")')
        tikla('[data-eylem="ders-adlandir"]')
        diyalog_yaz('Tarih Dersi')
        assert metin('#sayfa-kayitlar h1') == 'Tarih Dersi'
        tikla('[data-eylem="ders-sil"]')
        assert '1 kartı silinir' in metin('#diyalog')
        tikla('#diyalog [data-d="1"]')
        assert metin('#sayfa-kayitlar h1') == 'Kayıtlar'
        assert not any(d['ad'] == 'Tarih Dersi' for d in veri()['dersler'])
        assert len(veri()['kayitlar']) == kart_sayisi - 1

        # ── 16. Çok kısa oturum kaydedilmez; sayfa yenilenince sayaç sürer ──
        sekme('ders')
        tikla('#daire')
        ilerle(4000)
        bitir_basili()
        assert 'çok kısa' in tost()
        assert len(veri()['kayitlar']) == kart_sayisi - 1
        tikla('#daire')
        ilerle(2 * 60000)
        sayfa.reload()
        ilerle(300)
        assert gorunur('#karanlik'), 'sayfa yenilenince sayaç kaldığı yerden sürmeli'
        assert metin('#kSayac').startswith('02:'), metin('#kSayac')
        bitir_basili()
        assert metin('#tabaka h2') == 'Çalışma kaydı'
        tikla('#tabaka [data-eylem="kart-sil"]')
        tikla('#diyalog [data-d="1"]')

        # ── 17. Haftalık değerlendirme (örnek hafta: süre 7 gün tamam, miktar ve başarı bantta) ──
        sayfa.evaluate("window.dvDeneme('ornek')")
        assert gorunur('.bant'), 'değerlendirme bandı görünmeli'
        assert sayfa.locator('.sekme[data-sekme="ders"] .nokta').count() == 1
        resim('degerlendirme-bant', tam=True)
        tikla('.bant')
        assert metin('#tabaka h2') == 'Haftalık değerlendirme'
        d = metin('#tabaka')
        assert '7 günün hepsinde tamamladın' in d, d
        assert 'hedefi 10 dakikaya çıkarabilirsin' in d, d
        assert 'Miktar da artabilir (saatte 33)' in d, d
        assert '%85' in d
        degerler = sayfa.locator('.deg-yeni .deger').all()
        assert degerler[0].inner_text() == '10 dk' and degerler[1].inner_text() == '30 soru'
        resim('degerlendirme', tam=True)
        sure_arti = sayfa.locator('.deg-yeni').first.locator('[data-fark="1"]')
        sure_arti.click()
        assert sayfa.locator('.deg-yeni .deger').first.inner_text() == '15 dk'
        assert sayfa.locator('.deg-not.uyari').count() == 0, '5 gün ulaşılan süreye (17 dk) kadar uyarı yok'
        sayfa.locator('.deg-yeni').first.locator('[data-fark="1"]').click()
        assert sayfa.locator('.deg-yeni .deger').first.inner_text() == '20 dk'
        assert '17 dakika' in metin('.deg-not.uyari'), 'gerçekten ulaşılanı aşınca uyarı'
        resim('degerlendirme-uyari', tam=True)
        sayfa.locator('.deg-yeni').first.locator('[data-fark="-1"]').click()
        sayfa.locator('.deg-yeni').first.locator('[data-fark="-1"]').click()
        tikla('[data-eylem="deg-ikisi"][data-ne="miktar"]')
        assert sayfa.locator('.deg-yeni .deger').nth(1).inner_text() == '33 soru'
        tikla('[data-eylem="deg-uygula"]')
        assert 'Yeni hafta başladı: günde 10 dk, saatte 33 soru' in tost(), tost()
        v = veri()
        assert v['hedef']['sureDk'] == 10 and v['hedef']['miktar'] == 33 and v['hedef']['haftaBas'] == '2026-12-19'
        assert len(v['degerlendirmeler']) == 1 and v['degerlendirmeler'][0]['artan'] == 'ikisi'
        assert sayfa.locator('.bant').count() == 0
        assert 'Günde 10 dk' in metin('.hafta-kart')

        # ── 18. Geri tuşu ve güncelleme sonrası Yenilikler ──
        sekme('takvim')
        assert sayfa.evaluate('window.dvGeri()') == 1
        assert gorunur('#sayfa-ders')
        assert sayfa.evaluate('window.dvGeri()') == 0, 'Ders sekmesinde geri tuşu uygulamayı arka plana alır'
        sayfa.evaluate("localStorage.setItem('dersverimi.yenilik', '0.9.0')")
        sayfa.reload()
        ilerle(300)
        assert 'Ders Verimi güncellendi' in metin('#diyalog')
        resim('yenilikler')
        tikla('#diyalog [data-d="1"]')
        sayfa.reload()
        ilerle(300)
        assert sayfa.locator('#diyalog').is_hidden(), 'Yenilikler bir kez gösterilir'

        tarayici.close()
    srv.shutdown()
    if hatalar:
        print('SAYFA HATALARI:\n' + '\n'.join(hatalar))
        sys.exit(1)
    print(f'Ekran denemesi geçti; {adim[0]} görüntü: {CIKTI}')


if __name__ == '__main__':
    main()
