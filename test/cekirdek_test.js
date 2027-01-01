// Kuralların ve hesapların denemesi: node test/cekirdek_test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../app/src/main/assets/cekirdek.js');

let gecen = 0;
function dene(ad, f) {
  try {
    f();
    gecen++;
    console.log('  TAMAM ' + ad);
  } catch (e) {
    console.log('  HATA  ' + ad + '\n        ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n        ') : e));
    process.exitCode = 1;
  }
}

let sira = 0;
/** Bir çalışma kaydı: gün, dakika, ek alanlar (sinama: [dk, doğru, toplam, gün?]) */
function kayit(gun, dk, ek) {
  ek = Object.assign({}, ek || {});
  const s = ek.sinama;
  delete ek.sinama;
  const k = Object.assign({ id: 'k' + (++sira), gun, sureSn: Math.round(dk * 60), olusturma: sira }, ek);
  if (s) k.sinamalar = [{ id: 's' + sira, gun: s[3] || gun, sureSn: s[0] * 60, dogru: s[1], toplam: s[2] }];
  return C.kayitDuzelt(k, gun);
}
/** haftaBas'tan başlayan 7 günün her biri için dakika listesi (null: çalışılmadı) */
function haftaVerisi(haftaBas, dakikalar, ek) {
  const v = C.bosVeri(haftaBas);
  dakikalar.forEach((dk, i) => {
    if (dk == null) return;
    v.kayitlar.push(kayit(C.gunKaydir(haftaBas, i), dk, typeof ek === 'function' ? ek(i) : ek));
  });
  return v;
}

const BAS = '2026-12-12'; // Cumartesi
const BUGUN = '2026-12-19'; // değerlendirme günü (7 gün sonra)

console.log('Tarih');
dene('gün anahtarı, kaydırma, fark (ay ve yıl geçişi)', () => {
  assert.strictEqual(C.gunAnahtari(new Date(2026, 11, 19, 23, 59)), '2026-12-19');
  assert.strictEqual(C.gunKaydir('2026-12-31', 1), '2027-01-01');
  assert.strictEqual(C.gunKaydir('2026-03-01', -1), '2026-02-28');
  assert.strictEqual(C.gunFarki('2026-12-30', '2027-01-02'), 3);
  assert.strictEqual(C.gunFarki(BAS, BUGUN), 7);
  assert.ok(C.gecerliGun('2026-02-28') && !C.gecerliGun('2026-02-30') && !C.gecerliGun('19.12.2026'));
});
dene('haftanın günü ve tarih yazıları', () => {
  assert.strictEqual(C.haftaGunu('2026-12-19'), 5); // Cumartesi
  assert.strictEqual(C.haftaGunu('2026-12-14'), 0); // Pazartesi
  assert.strictEqual(C.tarihYazisi('2026-12-19', { gunAdi: true }), '19 Aralık Cumartesi');
  assert.strictEqual(C.tarihYazisi('2026-12-19', { bugun: '2026-12-19', goreli: true }), 'Bugün');
  assert.strictEqual(C.tarihYazisi('2026-12-18', { bugun: '2026-12-19', goreli: true }), 'Dün');
  assert.strictEqual(C.tarihYazisi('2026-12-17', { bugun: '2026-12-19', goreli: true }), '17 Aralık');
  assert.strictEqual(C.tarihYazisi('2026-12-30', { bugun: '2027-01-02' }), '30 Aralık 2026');
  assert.strictEqual(C.aralikYazisi('2026-12-12', '2026-12-18'), '12–18 Aralık');
  assert.strictEqual(C.aralikYazisi('2026-12-29', '2027-01-04'), '29 Aralık – 4 Ocak');
});

console.log('Yazılar');
dene('süre yazısı (uzun ve kısa)', () => {
  assert.strictEqual(C.sureYazisi(0), '0 dakika');
  assert.strictEqual(C.sureYazisi(40), '40 saniye');
  assert.strictEqual(C.sureYazisi(300), '5 dakika');
  assert.strictEqual(C.sureYazisi(3600), '1 saat');
  assert.strictEqual(C.sureYazisi(5400), '1 saat 30 dakika');
  assert.strictEqual(C.sureYazisi(59 * 60 + 40), '1 saat');
  assert.strictEqual(C.sureYazisi(5400, true), '1 sa 30 dk');
  assert.strictEqual(C.sureYazisi(45 * 60, true), '45 dk');
  assert.strictEqual(C.dkYazisi(90), '1 saat 30 dakika');
});
dene('"-lık/-lik" ve "-ı/-e" ekleri', () => {
  assert.strictEqual(C.sureLik(3600), '1 saatlik');
  assert.strictEqual(C.sureLik(45 * 60), '45 dakikalık');
  assert.strictEqual(C.sureLik(5400), '1 saat 30 dakikalık');
  assert.strictEqual(C.sureLik(40), '40 saniyelik');
  assert.strictEqual(C.sureEk(600, 'i'), '10 dakikayı');
  assert.strictEqual(C.sureEk(3600, 'i'), '1 saati');
  assert.strictEqual(C.sureEk(600, 'e'), '10 dakikaya');
  assert.strictEqual(C.sureEk(7200, 'e'), '2 saate');
});
dene('sayaç, gün eki, yüzde, ondalık, sınandı', () => {
  assert.strictEqual(C.sayacYazisi(0), '00:00');
  assert.strictEqual(C.sayacYazisi(65000), '01:05');
  assert.strictEqual(C.sayacYazisi(3725000), '1:02:05');
  assert.strictEqual(C.gununde(6), "6'sında");
  assert.strictEqual(C.gununde(3), "3'ünde");
  assert.strictEqual(C.gununde(7), 'hepsinde');
  assert.strictEqual(C.gununde(0), 'hiçbirinde');
  assert.strictEqual(C.yuzde(28, 30), 93);
  assert.strictEqual(C.yuzde(1, 0), null);
  assert.strictEqual(C.ondalik(1.5), '1,5');
  assert.strictEqual(C.ondalik(36.666, 0), '37');
  assert.strictEqual(C.sinandiYazisi(0), 'Sınanmadı');
  assert.strictEqual(C.sinandiYazisi(2), '2 kez sınandı');
});

console.log('Ayarlar ve veri');
dene('varsayılan ayarlar konuşulduğu gibi', () => {
  const a = C.ayarDuzelt();
  assert.strictEqual(a.sure.baslangicDk, 5);
  assert.strictEqual(a.sure.artisAltDk, 5);
  assert.strictEqual(a.sure.artisUstDk, 10);
  assert.strictEqual(a.sure.esikDk, 30);
  assert.strictEqual(a.sure.artirGun, 5);
  assert.strictEqual(a.sure.inGun, 2);
  assert.strictEqual(a.miktar.birim, 'soru');
  assert.strictEqual(a.miktar.baslangic, 30);
  assert.strictEqual(a.miktar.artisYuzde, 10);
  assert.strictEqual(a.miktar.platoHafta, 2);
  assert.deepStrictEqual(a.basari, { alt: 75, ust: 90 });
  assert.strictEqual(a.tekSeferde, true);
});
dene('bozuk ayarlar düzelir ve sınırlanır', () => {
  const a = C.ayarDuzelt({ sure: { artirGun: 3, inGun: 5, baslangicDk: -4, zorlukHesaba: 0 }, basari: { alt: 80, ust: 60 }, miktar: { birim: '  sayfa ' }, tema: 'mor' });
  assert.strictEqual(a.sure.artirGun, 3);
  assert.strictEqual(a.sure.inGun, 2, 'inmek için gün artırmak için günden az olmalı');
  assert.strictEqual(a.sure.baslangicDk, 1);
  assert.strictEqual(a.sure.zorlukHesaba, false);
  assert.strictEqual(a.basari.ust, 80);
  assert.strictEqual(a.miktar.birim, 'sayfa');
  assert.strictEqual(a.tema, 'sistem');
});
dene('boş veri: hedef 5 dakika ve saatte 30 soru, hafta bugünden', () => {
  const v = C.bosVeri(BUGUN);
  assert.deepStrictEqual(v.hedef, { sureDk: 5, miktar: 30, haftaBas: BUGUN, miktarArtmayan: 0 });
  assert.deepStrictEqual(v.hedefGecmis, [{ bas: BUGUN, sureDk: 5, miktar: 30, birim: 'soru' }]);
});
dene('veri düzeltme: bozuk kayıtlar, olmayan ders, doğru > toplam, oturum', () => {
  const v = C.veriDuzelt({
    dersler: [{ id: 'a', ad: ' Coğrafya ' }, { id: 'a', ad: 'Tekrar' }, { id: 'b', ad: '' }],
    kayitlar: [
      { id: 'x', dersId: 'a', gun: '2026-12-10', sureSn: '600', miktar: '12', birim: 'soru', sinamalar: [{ gun: 'bozuk', dogru: 40, toplam: 30 }] },
      { id: 'y', dersId: 'yok', gun: '2026-13-01', sureSn: -5, zorluk: 'çok' },
    ],
    hedef: { sureDk: 15, miktar: 33, haftaBas: '2030-01-01' },
    oturum: { tur: 'calisma', baslangic: 1000, molalar: [{ bas: 2000, son: 3000 }, { bas: 'x' }] },
  }, BUGUN);
  assert.deepStrictEqual(v.dersler.map(d => d.ad), ['Coğrafya']);
  assert.strictEqual(v.kayitlar[0].sureSn, 600);
  assert.strictEqual(v.kayitlar[0].miktar, 12);
  assert.strictEqual(v.kayitlar[0].sinamalar[0].gun, '2026-12-10');
  assert.strictEqual(v.kayitlar[0].sinamalar[0].dogru, 30);
  assert.strictEqual(v.kayitlar[1].dersId, null);
  assert.strictEqual(v.kayitlar[1].gun, BUGUN);
  assert.strictEqual(v.kayitlar[1].sureSn, 0);
  assert.strictEqual(v.kayitlar[1].zorluk, null);
  assert.strictEqual(v.hedef.sureDk, 15);
  assert.strictEqual(v.hedef.haftaBas, BUGUN, 'gelecekteki hafta başı bugüne çekilir');
  assert.strictEqual(v.oturum.molalar.length, 1);
  assert.strictEqual(C.veriDuzelt({ oturum: { tur: 'baska', baslangic: 1 } }, BUGUN).oturum, null);
});

console.log('Sayaç');
dene('molalar düşülür, moladayken süre durur', () => {
  const o = { tur: 'calisma', baslangic: 0, molalar: [{ bas: 10 * 60000, son: 15 * 60000 }] };
  assert.strictEqual(C.oturumSuresi(o, 25 * 60000), 20 * 60000);
  o.molalar.push({ bas: 25 * 60000, son: null });
  assert.ok(C.moladaMi(o));
  assert.strictEqual(C.oturumSuresi(o, 40 * 60000), 20 * 60000);
  assert.strictEqual(C.molaSuresi(o, 40 * 60000), 15 * 60000);
  o.molalar[1].son = 30 * 60000;
  assert.ok(!C.moladaMi(o));
  assert.strictEqual(C.oturumSuresi(o, 40 * 60000), 30 * 60000);
});

console.log('Günlük toplamlar');
dene('sınama süresi ayara göre günlük süreye sayılır; sınama kendi gününe yazılır', () => {
  const v = C.bosVeri(BAS);
  v.kayitlar.push(kayit('2026-12-12', 20, { sinama: [10, 8, 10] }));
  v.kayitlar.push(kayit('2026-12-12', 5, { sinama: [6, 5, 6, '2026-12-14'] }));
  const t = C.gunToplamlari(v.kayitlar);
  assert.strictEqual(t['2026-12-12'].calismaSn, 25 * 60);
  assert.strictEqual(t['2026-12-12'].sinamaSn, 10 * 60);
  assert.strictEqual(t['2026-12-14'].sinamaSn, 6 * 60);
  assert.strictEqual(C.sayilanSn(t['2026-12-12'], v.ayar), 35 * 60);
  v.ayar.sure.sinamaSayilsin = false;
  assert.strictEqual(C.sayilanSn(t['2026-12-12'], v.ayar), 25 * 60);
});
dene('o günün hedefi hedef geçmişinden okunur', () => {
  const g = [{ bas: '2026-12-01', sureDk: 5 }, { bas: '2026-12-08', sureDk: 10 }, { bas: '2026-12-15', sureDk: 15 }];
  assert.strictEqual(C.gununHedefi(g, '2026-12-10').sureDk, 10);
  assert.strictEqual(C.gununHedefi(g, '2026-12-15').sureDk, 15);
  assert.strictEqual(C.gununHedefi(g, '2026-11-20').sureDk, 5);
});

console.log('Kartın özü');
dene('örnek: 1 saat, 30 sayfa, yarım saat sınandı, 28/30 → "1 saatlik çalışmada 28 doğru"', () => {
  const k = kayit('2026-12-19', 60, { miktar: 30, birim: 'sayfa', sinama: [30, 28, 30] });
  const o = C.kayitOzeti(k);
  assert.strictEqual(o.sinamaSayisi, 1);
  assert.strictEqual(o.saatlikMiktar, 30);
  assert.deepStrictEqual(o.ilk, { dogru: 28, toplam: 30, yuzde: 93, sureSn: 1800, gun: '2026-12-19' });
  assert.strictEqual(o.son, null);
  assert.strictEqual(o.ozu.dogru, 28);
  assert.strictEqual(o.ozu.saatlik, 28);
  assert.strictEqual(C.ozuYazisi(k, o.ozu.dogru), '1 saatlik çalışmada 28 doğru');
  assert.strictEqual(C.sinandiYazisi(o.sinamaSayisi), '1 kez sınandı');
  assert.strictEqual(C.miktarYazisi(k.miktar, k.birim), '30 sayfa');
});
dene('iki sınama: ilk ve son ayrı; sonucu yazılmamış sınama sayılır ama özüne girmez', () => {
  const k = kayit('2026-12-10', 45, { miktar: 20, birim: 'soru' });
  k.sinamalar = [
    C.sinamaDuzelt({ id: 'b', gun: '2026-12-14', sureSn: 600, dogru: 15, toplam: 20 }),
    C.sinamaDuzelt({ id: 'a', gun: '2026-12-10', sureSn: 900, dogru: 18, toplam: 20 }),
    C.sinamaDuzelt({ id: 'c', gun: '2026-12-16', sureSn: 300 }),
  ];
  const o = C.kayitOzeti(k);
  assert.strictEqual(o.sinamaSayisi, 3);
  assert.strictEqual(o.ilk.dogru, 18, 'en erken sınama ilk sayılır');
  assert.strictEqual(o.son.dogru, 15);
  assert.strictEqual(o.ozu.saatlik, 24);
  assert.strictEqual(C.ozuYazisi(k, 18), '45 dakikalık çalışmada 18 doğru');
  assert.strictEqual(C.ilkSinama(k).id, 'a');
});
dene('dersin özeti: süre, başarı, saatte doğru', () => {
  const ks = [
    kayit('2026-12-10', 60, { dersId: 'd', sinama: [10, 20, 25] }),
    kayit('2026-12-11', 30, { dersId: 'd' }),
    kayit('2026-12-12', 30, { dersId: 'baska', sinama: [5, 1, 10] }),
  ];
  const o = C.dersOzeti(ks, 'd');
  assert.strictEqual(o.kayitSayisi, 2);
  assert.strictEqual(o.toplamSn, 90 * 60);
  assert.strictEqual(o.sonGun, '2026-12-11');
  assert.strictEqual(o.basari, 80);
  assert.strictEqual(o.saatlikDogru, 20);
});

dene('istatistik: dün, geçen hafta ortalaması, ay ve ders ayrımı', () => {
  const v = C.bosVeri('2026-12-19');
  const k = (gun, dk, dersId, miktar) => ({ id: gun + dersId, dersId, gun, sureSn: dk * 60, miktar, birim: 'soru', sinamalar: [] });
  v.kayitlar = [k('2026-11-10', 30, 'a', 5), k('2026-12-07', 70, 'a', 20), k('2026-12-13', 70, 'b', 10), k('2026-12-18', 20, 'a', 4), k('2026-12-19', 45, 'a', 15)];
  const s = C.istatistik(v, '2026-12-19', null);
  assert.strictEqual(s.bugun.sn, 45 * 60);
  assert.strictEqual(s.dun.sn, 20 * 60);
  assert.strictEqual(s.gecenHafta.sn, 140 * 60);
  assert.strictEqual(s.ortGun, 7);
  assert.strictEqual(s.buHafta.sn, 65 * 60);
  assert.strictEqual(s.buAy.sn, 205 * 60);
  assert.strictEqual(s.gecenAy.sn, 30 * 60);
  assert.strictEqual(s.buHafta.miktar.soru, 19);
  assert.strictEqual(s.bugun.hiz.soru, 20);
  assert.strictEqual(C.istatistik(v, '2026-12-19', 'b').gecenHafta.sn, 70 * 60);
  assert.deepStrictEqual(C.fark(45, 20), { fark: 25, yuzde: 125 });
  assert.strictEqual(C.fark(5, 0).yuzde, null);
});

console.log('Süre hedefi');
dene('artış: 30 dakikaya kadar +5 (eşiği geçmez), sonra +10', () => {
  const a = C.ayarDuzelt();
  assert.strictEqual(C.sureArtisi(5, a), 10);
  assert.strictEqual(C.sureArtisi(25, a), 30);
  assert.strictEqual(C.sureArtisi(27, a), 30);
  assert.strictEqual(C.sureArtisi(30, a), 40);
  assert.strictEqual(C.sureArtisi(40, a), 50);
});
dene('iniş: bir basamak, başlangıcın altına inmez', () => {
  const a = C.ayarDuzelt();
  assert.strictEqual(C.sureInisi(10, a), 5);
  assert.strictEqual(C.sureInisi(5, a), 5);
  assert.strictEqual(C.sureInisi(30, a), 25);
  assert.strictEqual(C.sureInisi(40, a), 30);
  assert.strictEqual(C.sureInisi(35, a), 30);
  assert.strictEqual(C.sureInisi(3, a), 3, 'elle başlangıcın altına indirilmişse daha da inmez');
});
dene('7 günün en az 5\'inde tamamlandıysa artır', () => {
  const v = haftaVerisi(BAS, [6, 5, 8, null, 5, 7, 2]);
  const d = C.haftaDegerlendir(v, BUGUN);
  assert.ok(d.hazir);
  assert.strictEqual(d.sure.tamamGun, 5);
  assert.strictEqual(d.sure.karar, 'artir');
  assert.strictEqual(d.sure.oneriDk, 10);
  assert.strictEqual(d.onerilen, 'sure');
});
dene('3–4 gün aynı kal, 0–2 gün bir basamak in', () => {
  const v4 = haftaVerisi(BAS, [6, 5, 8, 1, 5, null, null]);
  v4.hedef.sureDk = 5;
  let d = C.haftaDegerlendir(v4, BUGUN);
  assert.strictEqual(d.sure.tamamGun, 4);
  assert.strictEqual(d.sure.karar, 'kal');
  const v2 = haftaVerisi(BAS, [20, 25, 3, null, null, null, null]);
  v2.hedef.sureDk = 20;
  d = C.haftaDegerlendir(v2, BUGUN);
  assert.strictEqual(d.sure.tamamGun, 2);
  assert.strictEqual(d.sure.karar, 'in');
  assert.strictEqual(d.sure.oneriDk, 15);
  assert.strictEqual(d.onerilen, 'in');
  const v0 = haftaVerisi(BAS, [null, null, null, null, null, null, null]);
  d = C.haftaDegerlendir(v0, BUGUN);
  assert.strictEqual(d.sure.karar, 'kal');
  assert.strictEqual(d.sure.sebep, 'en-alt', '5 dakikanın altına inilmez');
});
dene('tamamlanan günlerde "zor" çoğunluktaysa artırma; ayar kapalıysa artır', () => {
  const v = haftaVerisi(BAS, [6, 6, 6, 6, 6, null, null], i => ({ zorluk: i < 3 ? 'zor' : 'orta' }));
  let d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.sure.tamamGun, 5);
  assert.strictEqual(d.sure.karar, 'kal');
  assert.strictEqual(d.sure.sebep, 'zor');
  v.ayar.sure.zorlukHesaba = false;
  d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.sure.karar, 'artir');
});
dene('5 gün ulaşılan süre (kanıt) ve uyarı', () => {
  const v = haftaVerisi(BAS, [40, 38, 45, 39, 50, null, 10]);
  const d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.sure.kanitDk, 38);
  assert.strictEqual(d.sure.oneriDk, 10);
  assert.strictEqual(C.sureUyarisi(d, 35, v.ayar), null, 'gerçekten ulaşılan süreye kadar uyarı yok');
  assert.ok(/38 dakika/.test(C.sureUyarisi(d, 60, v.ayar)));
  const v2 = haftaVerisi(BAS, [5, 5, 5, 5, 5, null, null]);
  const d2 = C.haftaDegerlendir(v2, BUGUN);
  assert.strictEqual(d2.sure.kanitDk, 5);
  assert.ok(/önerilenden \(10 dakika\)/.test(C.sureUyarisi(d2, 30, v2.ayar)));
  assert.strictEqual(C.sureUyarisi(d2, 10, v2.ayar), null);
});
dene('vakti gelmeden de hesaplanır (hazir: false)', () => {
  const v = haftaVerisi(BAS, [6, 6, 6, null, null, null, null]);
  const d = C.haftaDegerlendir(v, '2026-12-15');
  assert.strictEqual(d.hazir, false);
  assert.strictEqual(C.haftaninGunu(v.hedef, '2026-12-15'), 4);
});

console.log('Miktar hedefi');
const soru = (n, s) => () => ({ miktar: n, birim: 'soru', sinama: s });
dene('5 gün saatte 30 soru ve başarı bantta → %10 artır (30 → 33)', () => {
  // her gün 10 dakikada 6 soru = saatte 36 soru; başarı 17/20 = %85
  const v = haftaVerisi(BAS, [10, 10, 10, 10, 10, null, null], soru(6, [5, 17, 20]));
  const d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.miktar.olculenGun, 5);
  assert.strictEqual(d.miktar.tamamGun, 5);
  assert.strictEqual(Math.round(d.basari.yuzde), 85);
  assert.strictEqual(d.miktar.karar, 'artir');
  assert.strictEqual(d.miktar.oneri, 33);
  assert.strictEqual(d.miktar.kolay, false);
});
dene('başarı %75\'in altındaysa ya da ölçülmediyse artırma; %90\'ın üstünde "kolay"', () => {
  let v = haftaVerisi(BAS, [10, 10, 10, 10, 10, null, null], soru(6, [5, 14, 20]));
  let d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.miktar.karar, 'kal');
  assert.strictEqual(d.miktar.sebep, 'basari-dusuk');
  v = haftaVerisi(BAS, [10, 10, 10, 10, 10, null, null], soru(6));
  d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.miktar.sebep, 'basari-yok');
  v = haftaVerisi(BAS, [10, 10, 10, 10, 10, null, null], soru(6, [5, 19, 20]));
  d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.miktar.karar, 'artir');
  assert.strictEqual(d.miktar.kolay, true);
});
dene('4 gün tuttuysa aynı kal; başka birim sayılmaz (veri yok)', () => {
  let v = haftaVerisi(BAS, [10, 10, 10, 10, 10, null, null], i => ({ miktar: i === 0 ? 4 : 6, birim: 'soru', sinama: [5, 17, 20] }));
  let d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.miktar.tamamGun, 4);
  assert.strictEqual(d.miktar.karar, 'kal');
  assert.strictEqual(d.miktar.sebep, 'gun');
  v = haftaVerisi(BAS, [10, 10, 10, 10, 10, null, null], () => ({ miktar: 6, birim: 'sayfa' }));
  d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.miktar.karar, 'veri-yok');
  v.ayar.miktar.birim = 'Sayfa';
  d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.miktar.olculenGun, 5, 'birim büyük/küçük harfe bakmaz');
});
dene('plato: ölçüldüğü hâlde üst üste 2 değerlendirmede artmadı', () => {
  const v = haftaVerisi(BAS, [10, 10, 10, null, null, null, null], soru(6, [5, 17, 20]));
  let d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.miktar.karar, 'kal');
  assert.strictEqual(d.miktar.plato, false);
  v.hedef.miktarArtmayan = 1;
  d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.miktar.plato, true);
  assert.strictEqual(d.miktar.artmayan, 2);
});
dene('miktar uyarısı: 5 gün ulaşılan oranın üstü', () => {
  const v = haftaVerisi(BAS, [10, 10, 10, 10, 10, null, null], soru(7, [5, 17, 20])); // saatte 42
  const d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(Math.round(d.miktar.kanitOran), 42);
  assert.strictEqual(C.miktarUyarisi(d, 40, v.ayar), null);
  assert.ok(/42/.test(C.miktarUyarisi(d, 50, v.ayar)));
});

console.log('Bir seferde tek şey ve değerlendirmeyi uygulama');
dene('ikisi de artabiliyorsa sırayla öneri: önce süre, sonra miktar', () => {
  const v = haftaVerisi(BAS, [10, 10, 10, 10, 10, null, null], soru(6, [5, 17, 20]));
  let d = C.haftaDegerlendir(v, BUGUN);
  assert.ok(d.ikisi);
  assert.strictEqual(d.onerilen, 'sure');
  assert.deepStrictEqual(C.ilkDegerler(d), { sureDk: 10, miktar: 30 });
  v.degerlendirmeler.push({ gun: BAS, artan: 'sure' });
  d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.onerilen, 'miktar');
  assert.deepStrictEqual(C.ilkDegerler(d), { sureDk: 5, miktar: 33 });
  v.ayar.tekSeferde = false;
  d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.onerilen, 'ikisi');
  assert.deepStrictEqual(C.ilkDegerler(d), { sureDk: 10, miktar: 33 });
});
dene('süre inerken miktar artırılmaz', () => {
  const v = haftaVerisi(BAS, [3, 3, 3, 3, 3, null, null], soru(2, [5, 17, 20])); // saatte 40 soru ama 10 dk hedef tutmadı
  v.hedef.sureDk = 10;
  const d = C.haftaDegerlendir(v, BUGUN);
  assert.strictEqual(d.sure.karar, 'in');
  assert.strictEqual(d.miktar.karar, 'artir');
  assert.strictEqual(d.onerilen, 'in');
  assert.deepStrictEqual(C.ilkDegerler(d), { sureDk: 5, miktar: 30 });
});
dene('uygulama: hedefler değişir, hafta bugünden başlar, geçmiş ve sayaç güncellenir', () => {
  const v = haftaVerisi(BAS, [10, 10, 10, 10, 10, null, null], soru(6, [5, 17, 20]));
  const d = C.haftaDegerlendir(v, BUGUN);
  C.degerlendirmeyiUygula(v, BUGUN, d, 10, 30);
  assert.deepStrictEqual(v.hedef, { sureDk: 10, miktar: 30, haftaBas: BUGUN, miktarArtmayan: 0 });
  assert.strictEqual(v.degerlendirmeler.length, 1);
  assert.strictEqual(v.degerlendirmeler[0].artan, 'sure');
  assert.strictEqual(v.degerlendirmeler[0].miktar.basari, 85);
  assert.deepStrictEqual(v.hedefGecmis[v.hedefGecmis.length - 1], { bas: BUGUN, sureDk: 10, miktar: 30, birim: 'soru' });
  assert.ok(!C.haftaHazirMi(v.hedef, BUGUN));
  // miktar ölçülüp artmadıysa "artmayan" bir artar; artınca sıfırlanır
  const v2 = haftaVerisi(BAS, [10, 10, 10, null, null, null, null], soru(6, [5, 17, 20]));
  C.degerlendirmeyiUygula(v2, BUGUN, C.haftaDegerlendir(v2, BUGUN), 5, 30);
  assert.strictEqual(v2.hedef.miktarArtmayan, 1);
  v2.hedef.haftaBas = BAS;
  C.degerlendirmeyiUygula(v2, BUGUN, C.haftaDegerlendir(v2, BUGUN), 5, 33);
  assert.strictEqual(v2.hedef.miktarArtmayan, 0);
  assert.strictEqual(v2.degerlendirmeler[1].artan, 'miktar');
});
dene('elle hedef değişikliği haftayı yeniden başlatır; aynı gün geçmişin üstüne yazar', () => {
  const v = C.bosVeri(BAS);
  C.hedefDegistir(v, BUGUN, { sureDk: 20 });
  assert.strictEqual(v.hedef.haftaBas, BUGUN);
  assert.strictEqual(v.hedefGecmis.length, 2);
  C.hedefDegistir(v, BUGUN, { miktar: 40, birim: 'sayfa' });
  assert.strictEqual(v.hedefGecmis.length, 2);
  assert.deepStrictEqual(v.hedefGecmis[1], { bas: BUGUN, sureDk: 20, miktar: 40, birim: 'sayfa' });
  assert.strictEqual(v.ayar.miktar.birim, 'sayfa');
});

console.log('Takvim ve örnek veri');
dene('ay ızgarası Pazartesi başlar (Aralık 2026: 1\'i Salı)', () => {
  const h = C.ayIzgarasi(2026, 11);
  assert.strictEqual(h[0], null);
  assert.strictEqual(h[1], '2026-12-01');
  assert.strictEqual(h.length % 7, 0);
  assert.strictEqual(h.filter(Boolean).length, 31);
  assert.strictEqual(C.ayIzgarasi(2027, 1).filter(Boolean).length, 28);
});
dene('örnek veri: değerlendirme hazır, önce süre (5 → 10), miktar 33 olabilir, başarı %85', () => {
  const v = C.ornekVeri(BUGUN);
  const d = C.haftaDegerlendir(v, BUGUN);
  assert.ok(d.hazir);
  assert.strictEqual(d.sure.tamamGun, 7);
  assert.strictEqual(d.onerilen, 'sure');
  assert.strictEqual(d.sure.oneriDk, 10);
  assert.strictEqual(d.miktar.oneri, 33);
  assert.strictEqual(Math.round(d.basari.yuzde), 85);
});

console.log('Sürüm');
dene('app/build.gradle sürümü Yenilikler\'in en üstündeki sürümle aynı', () => {
  const kok = path.join(__dirname, '..');
  const gradle = fs.readFileSync(path.join(kok, 'app', 'build.gradle'), 'utf8');
  const surum = (gradle.match(/def surumAdi = '([^']+)'/) || [])[1];
  const uyg = fs.readFileSync(path.join(kok, 'app', 'src', 'main', 'assets', 'uygulama.js'), 'utf8');
  const yenilik = (uyg.match(/const YENILIKLER = \[\s*\{\s*v: '([^']+)'/) || [])[1];
  const readme = fs.readFileSync(path.join(kok, 'README.md'), 'utf8');
  assert.ok(surum, 'build.gradle içinde surumAdi yok');
  assert.strictEqual(yenilik, surum);
  assert.ok(readme.includes('**' + surum + '**'), 'README Yenilikler bölümünde ' + surum + ' yok');
});

console.log('\n' + gecen + ' deneme geçti' + (process.exitCode ? ', HATA VAR' : ''));
