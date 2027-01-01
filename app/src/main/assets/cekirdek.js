/*
 * Ders Verimi — kurallar ve hesaplar. Ekrana dokunmaz; tarayıcıda window.DV, Node'da require ile kullanılır
 * (node test/cekirdek_test.js).
 *
 * Veri:
 *  ders:  { id, ad, olusturma }
 *  kayit: { id, dersId, konu, gun:'YYYY-MM-DD', baslangic, sureSn, elle, miktar, birim, zorluk,
 *           sinamalar: [{ id, gun, baslangic, sureSn, elle, dogru, toplam }], olusturma, guncelleme }
 *  hedef: { sureDk, miktar, haftaBas, miktarArtmayan }   (şu anki günlük süre ve saatlik miktar hedefi)
 *  hedefGecmis: [{ bas, sureDk, miktar, birim }]         (takvimde o günün hedefi buradan okunur)
 *  degerlendirmeler: [{ gun, bas, son, sure, miktar, artan }]
 *
 * Haftalık değerlendirme (hepsi öneridir; sayılar Ayarlar'dan değişir):
 *  - Süre: 7 günün en az 5'inde günlük hedefe ulaşıldıysa artır (30 dakikaya kadar +5, sonra +10 dakika);
 *    3–4 gün aynı kal; 0–2 gün bir basamak in. Tamamlanan günlerde "zor" işaretli çalışmalar çoğunluktaysa artırma.
 *  - Miktar: saatlik miktar (ör. saatte 30 soru) 7 günün en az 5'inde tuttuysa ve ilk sınamaların başarısı en az %75 ise
 *    %10 artır; %90'ı geçerse sorular kolay olabilir. Başarı %75'in altındaysa ya da ölçülmediyse artırma.
 *    Ölçüldüğü hâlde üst üste 2 değerlendirmede artmadıysa "plato": süreyi artırmak önerilir.
 *  - Bir seferde tek şey: ikisi de artabiliyorsa biri önerilir (sırayla; ilk sefer süre). Süre inerken miktar artırılmaz.
 *  Kullanıcı başka değer yazabilir; yazdığı değer bu hafta gerçekten ulaştığını aşarsa uyarılır (engellenmez).
 */
(function (kok) {
  'use strict';

  // ───────────── Tarih ─────────────

  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  const GUN_KISA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const GUN_IKI = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];

  function iki(n) { return (n < 10 ? '0' : '') + n; }
  function gunAnahtari(d) { return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); }
  function gunTarihi(g) {
    const p = String(g).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function gecerliGun(g) {
    if (typeof g !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(g)) return false;
    return gunAnahtari(gunTarihi(g)) === g;
  }
  function gunKaydir(g, n) {
    const d = gunTarihi(g);
    d.setDate(d.getDate() + n);
    return gunAnahtari(d);
  }
  function gunFarki(a, b) { return Math.round((gunTarihi(b) - gunTarihi(a)) / 86400000); }
  /** 0 Pazartesi … 6 Pazar */
  function haftaGunu(g) { return (gunTarihi(g).getDay() + 6) % 7; }

  /** "19 Aralık", "19 Aralık Cumartesi", "Bugün", "Dün"… s: { bugun, gunAdi, yil, goreli } */
  function tarihYazisi(g, s) {
    s = s || {};
    if (s.goreli && s.bugun) {
      const f = gunFarki(g, s.bugun);
      if (f === 0) return 'Bugün';
      if (f === 1) return 'Dün';
    }
    const d = gunTarihi(g);
    let y = d.getDate() + ' ' + AYLAR[d.getMonth()];
    if (s.yil || (s.bugun && gunTarihi(s.bugun).getFullYear() !== d.getFullYear())) y += ' ' + d.getFullYear();
    if (s.gunAdi) y += ' ' + GUNLER[haftaGunu(g)];
    return y;
  }
  /** "12–18 Aralık", "29 Aralık – 4 Ocak" */
  function aralikYazisi(a, b) {
    const x = gunTarihi(a), y = gunTarihi(b);
    if (x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()) return x.getDate() + '–' + y.getDate() + ' ' + AYLAR[y.getMonth()];
    return tarihYazisi(a) + ' – ' + tarihYazisi(b);
  }

  // ───────────── Sayı ve süre yazıları ─────────────

  function ondalik(x, basamak) {
    const k = Math.pow(10, basamak == null ? 1 : basamak);
    return String(Math.round(x * k) / k).replace('.', ',');
  }

  /** 3600 → "1 saat", 5400 → "1 saat 30 dakika", 300 → "5 dakika", 40 → "40 saniye". kisa: "1 sa 30 dk". */
  function sureYazisi(sn, kisa) {
    sn = Math.max(0, Math.round(Number(sn) || 0));
    if (sn < 60) return sn === 0 ? (kisa ? '0 dk' : '0 dakika') : sn + (kisa ? ' sn' : ' saniye');
    const dk = Math.round(sn / 60);
    const s = Math.floor(dk / 60), d = dk % 60;
    const S = kisa ? ' sa' : ' saat', D = kisa ? ' dk' : ' dakika';
    if (!s) return d + D;
    if (!d) return s + S;
    return s + S + ' ' + d + D;
  }
  /** "1 saatlik", "45 dakikalık", "1 saat 30 dakikalık" */
  function sureLik(sn) {
    const y = sureYazisi(sn);
    return y + (/dakika$/.test(y) ? 'lık' : 'lik');
  }
  /** Süre yazısına ek: 'i' → "10 dakikayı", "1 saati"; 'e' → "10 dakikaya", "1 saate". */
  function sureEk(sn, ek) {
    const y = sureYazisi(sn);
    const son = /dakika$/.test(y) ? 'dakika' : /saat$/.test(y) ? 'saat' : 'saniye';
    const ekler = { dakika: { i: 'yı', e: 'ya' }, saat: { i: 'i', e: 'e' }, saniye: { i: 'yi', e: 'ye' } };
    return y + ekler[son][ek];
  }
  /** Dakika olarak süre: 5 → "5 dakika", 90 → "1 saat 30 dakika" */
  function dkYazisi(dk, kisa) { return sureYazisi(dk * 60, kisa); }
  /** Sayaç: "00:05", "12:34", "1:02:05" */
  function sayacYazisi(ms) {
    const t = Math.max(0, Math.floor(ms / 1000));
    const s = Math.floor(t / 3600), d = Math.floor((t % 3600) / 60), n = t % 60;
    return s ? s + ':' + iki(d) + ':' + iki(n) : iki(d) + ':' + iki(n);
  }
  /** "7 günün 6'sında" için: 0 → "hiçbirinde", 6 → "6'sında", 7 → "hepsinde" (7 gün içinde) */
  function gununde(n) {
    return ['hiçbirinde', "1'inde", "2'sinde", "3'ünde", "4'ünde", "5'inde", "6'sında", 'hepsinde'][n] || (n + ' gününde');
  }
  /** Yüzde (tam sayı) */
  function yuzde(dogru, toplam) { return toplam > 0 ? Math.round((100 * dogru) / toplam) : null; }
  function sinandiYazisi(n) { return n ? n + ' kez sınandı' : 'Sınanmadı'; }

  // ───────────── Metin ─────────────

  function normal(s) { return String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr'); }
  function birimAyni(a, b) { return normal(a) === normal(b); }

  // ───────────── Ayarlar ─────────────

  const VARSAYILAN_AYAR = {
    sure: {
      baslangicDk: 5, // ilk günlük hedef ve inilebilecek en alt seviye
      esikDk: 30, // bu süreye kadar küçük, sonra büyük artış
      artisAltDk: 5,
      artisUstDk: 10,
      artirGun: 5, // 7 günün en az bu kadarında tamamlandıysa artır
      inGun: 2, // en çok bu kadar gün tamamlandıysa bir basamak in
      zorlukHesaba: true,
      sinamaSayilsin: true, // sınama süresi de günlük süreye sayılır
      hedefTitret: true,
    },
    miktar: { birim: 'soru', baslangic: 30, artisYuzde: 10, artirGun: 5, platoHafta: 2 },
    basari: { alt: 75, ust: 90 },
    tekSeferde: true,
    tema: 'sistem',
  };

  /** Ayarların sınırları (Ayarlar sekmesi ve yedekten dönüş bunları kullanır). */
  const AYAR_SINIRLARI = {
    'sure.baslangicDk': [1, 240], 'sure.esikDk': [5, 600], 'sure.artisAltDk': [1, 60], 'sure.artisUstDk': [1, 120],
    'sure.artirGun': [1, 7], 'sure.inGun': [0, 6],
    'miktar.baslangic': [1, 10000], 'miktar.artisYuzde': [1, 100], 'miktar.artirGun': [1, 7], 'miktar.platoHafta': [1, 12],
    'basari.alt': [0, 100], 'basari.ust': [0, 100],
  };

  function kopya(x) { return JSON.parse(JSON.stringify(x)); }
  function ayarOku(ayar, yol) { return yol.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ayar); }
  function ayarYaz(ayar, yol, deger) {
    const p = yol.split('.');
    let o = ayar;
    for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = deger;
  }
  function sinirla(yol, v) {
    const s = AYAR_SINIRLARI[yol];
    v = Math.round(Number(v));
    if (!isFinite(v)) v = ayarOku(VARSAYILAN_AYAR, yol);
    return s ? Math.min(s[1], Math.max(s[0], v)) : v;
  }

  /** Eksik ya da bozuk ayarları varsayılanlarla tamamlar; sayıları sınırlar. */
  function ayarDuzelt(ham) {
    const a = kopya(VARSAYILAN_AYAR);
    ham = ham && typeof ham === 'object' ? ham : {};
    for (const bolum of ['sure', 'miktar', 'basari']) {
      const h = ham[bolum] && typeof ham[bolum] === 'object' ? ham[bolum] : {};
      for (const k of Object.keys(a[bolum])) {
        if (h[k] === undefined) continue;
        const v = a[bolum][k];
        if (typeof v === 'boolean') a[bolum][k] = !!h[k];
        else if (typeof v === 'number') a[bolum][k] = sinirla(bolum + '.' + k, h[k]);
        else if (typeof v === 'string') a[bolum][k] = String(h[k]).trim().slice(0, 30) || v;
      }
    }
    if (a.sure.inGun >= a.sure.artirGun) a.sure.inGun = Math.max(0, a.sure.artirGun - 1);
    if (a.basari.ust < a.basari.alt) a.basari.ust = a.basari.alt;
    if (ham.tekSeferde !== undefined) a.tekSeferde = !!ham.tekSeferde;
    if (['sistem', 'gunduz', 'gece'].includes(ham.tema)) a.tema = ham.tema;
    return a;
  }

  // ───────────── Veri ─────────────

  function bosVeri(bugun, ayar) {
    const a = ayarDuzelt(ayar);
    return {
      surum: 1,
      dersler: [],
      kayitlar: [],
      hedef: { sureDk: a.sure.baslangicDk, miktar: a.miktar.baslangic, haftaBas: bugun, miktarArtmayan: 0 },
      hedefGecmis: [{ bas: bugun, sureDk: a.sure.baslangicDk, miktar: a.miktar.baslangic, birim: a.miktar.birim }],
      degerlendirmeler: [],
      ayar: a,
      oturum: null,
    };
  }

  function sayiMi(x) { return typeof x === 'number' && isFinite(x); }
  function negatifsiz(x) { return sayiMi(Number(x)) && x !== '' && x !== null ? Math.max(0, Number(x)) : null; }

  function sinamaDuzelt(s, kayitGunu) {
    s = s && typeof s === 'object' ? s : {};
    let dogru = negatifsiz(s.dogru), toplam = negatifsiz(s.toplam);
    if (toplam != null) toplam = Math.round(toplam);
    if (dogru != null) dogru = Math.round(dogru);
    if (dogru != null && toplam != null && dogru > toplam) dogru = toplam;
    return {
      id: String(s.id || ('s' + Math.random().toString(36).slice(2, 10))),
      gun: gecerliGun(s.gun) ? s.gun : kayitGunu,
      baslangic: sayiMi(s.baslangic) ? s.baslangic : null,
      sureSn: Math.round(negatifsiz(s.sureSn) || 0),
      elle: !!s.elle,
      dogru,
      toplam,
    };
  }

  function kayitDuzelt(k, bugun) {
    k = k && typeof k === 'object' ? k : {};
    const gun = gecerliGun(k.gun) ? k.gun : bugun;
    const miktar = negatifsiz(k.miktar);
    return {
      id: String(k.id || ('k' + Math.random().toString(36).slice(2, 10))),
      dersId: k.dersId ? String(k.dersId) : null,
      konu: String(k.konu || '').slice(0, 120),
      gun,
      baslangic: sayiMi(k.baslangic) ? k.baslangic : null,
      sureSn: Math.round(negatifsiz(k.sureSn) || 0),
      elle: !!k.elle,
      miktar: miktar,
      birim: String(k.birim || '').trim().slice(0, 30),
      zorluk: ['kolay', 'orta', 'zor'].includes(k.zorluk) ? k.zorluk : null,
      sinamalar: Array.isArray(k.sinamalar) ? k.sinamalar.map(s => sinamaDuzelt(s, gun)) : [],
      olusturma: sayiMi(k.olusturma) ? k.olusturma : 0,
      guncelleme: sayiMi(k.guncelleme) ? k.guncelleme : 0,
    };
  }

  /** Yüklenen ya da yedekten gelen veriyi tamamlar ve düzeltir. */
  function veriDuzelt(ham, bugun) {
    const v = bosVeri(bugun, ham && ham.ayar);
    if (!ham || typeof ham !== 'object') return v;
    const dersler = Array.isArray(ham.dersler) ? ham.dersler : [];
    const gorulen = new Set();
    for (const d of dersler) {
      if (!d || !d.id || !String(d.ad || '').trim() || gorulen.has(String(d.id))) continue;
      gorulen.add(String(d.id));
      v.dersler.push({ id: String(d.id), ad: String(d.ad).trim().slice(0, 60), olusturma: sayiMi(d.olusturma) ? d.olusturma : 0 });
    }
    v.kayitlar = (Array.isArray(ham.kayitlar) ? ham.kayitlar : []).map(k => kayitDuzelt(k, bugun));
    for (const k of v.kayitlar) if (k.dersId && !gorulen.has(k.dersId)) k.dersId = null;
    const h = ham.hedef && typeof ham.hedef === 'object' ? ham.hedef : {};
    v.hedef = {
      sureDk: Math.max(1, Math.round(Number(h.sureDk) || v.hedef.sureDk)),
      miktar: Math.max(1, Math.round(Number(h.miktar) || v.hedef.miktar)),
      haftaBas: gecerliGun(h.haftaBas) && h.haftaBas <= bugun ? h.haftaBas : bugun,
      miktarArtmayan: Math.max(0, Math.round(Number(h.miktarArtmayan) || 0)),
    };
    const gecmis = (Array.isArray(ham.hedefGecmis) ? ham.hedefGecmis : [])
      .filter(x => x && gecerliGun(x.bas) && Number(x.sureDk) > 0)
      .map(x => ({ bas: x.bas, sureDk: Math.round(Number(x.sureDk)), miktar: Math.round(Number(x.miktar) || v.hedef.miktar), birim: String(x.birim || v.ayar.miktar.birim) }));
    gecmis.sort((a, b) => (a.bas < b.bas ? -1 : a.bas > b.bas ? 1 : 0));
    v.hedefGecmis = gecmis.length ? gecmis : [{ bas: v.hedef.haftaBas, sureDk: v.hedef.sureDk, miktar: v.hedef.miktar, birim: v.ayar.miktar.birim }];
    v.degerlendirmeler = (Array.isArray(ham.degerlendirmeler) ? ham.degerlendirmeler : []).filter(x => x && gecerliGun(x.gun));
    const o = ham.oturum;
    v.oturum = o && typeof o === 'object' && sayiMi(o.baslangic) && (o.tur === 'calisma' || o.tur === 'sinama') ? {
      tur: o.tur,
      baslangic: o.baslangic,
      molalar: Array.isArray(o.molalar) ? o.molalar.filter(m => m && sayiMi(m.bas)).map(m => ({ bas: m.bas, son: sayiMi(m.son) ? m.son : null })) : [],
      dersId: o.dersId ? String(o.dersId) : null,
      konu: String(o.konu || ''),
      kayitId: o.kayitId ? String(o.kayitId) : null,
      hedefUyarildi: !!o.hedefUyarildi,
      molaUyarisi: sayiMi(o.molaUyarisi) ? o.molaUyarisi : 0,
    } : null;
    return v;
  }

  // ───────────── Sayaç oturumu ─────────────

  /** Molalar düşülmüş çalışma süresi (ms). */
  function oturumSuresi(o, simdi) {
    if (!o) return 0;
    let mola = 0;
    for (const m of o.molalar || []) mola += Math.max(0, (m.son == null ? simdi : m.son) - m.bas);
    return Math.max(0, simdi - o.baslangic - mola);
  }
  function moladaMi(o) {
    const m = o && o.molalar && o.molalar[o.molalar.length - 1];
    return !!(m && m.son == null);
  }
  /** Şu anki molanın süresi (ms) */
  function molaSuresi(o, simdi) {
    const m = o && o.molalar && o.molalar[o.molalar.length - 1];
    return m && m.son == null ? Math.max(0, simdi - m.bas) : 0;
  }

  // ───────────── Günlük toplamlar ─────────────

  function bosGun() { return { calismaSn: 0, sinamaSn: 0, calismalar: [], sinamalar: [] }; }

  /** gün → { calismaSn, sinamaSn, calismalar: [kayit], sinamalar: [{ kayit, sinama }] } */
  function gunToplamlari(kayitlar) {
    const g = {};
    for (const k of kayitlar) {
      const a = g[k.gun] || (g[k.gun] = bosGun());
      a.calismaSn += k.sureSn || 0;
      a.calismalar.push(k);
      for (const s of k.sinamalar || []) {
        const b = g[s.gun] || (g[s.gun] = bosGun());
        b.sinamaSn += s.sureSn || 0;
        b.sinamalar.push({ kayit: k, sinama: s });
      }
    }
    return g;
  }
  /** Günlük hedefe sayılan süre (sn). */
  function sayilanSn(gunVerisi, ayar) {
    if (!gunVerisi) return 0;
    return gunVerisi.calismaSn + (ayar.sure.sinamaSayilsin ? gunVerisi.sinamaSn : 0);
  }
  /** O gün geçerli olan hedef (hedefGecmis sıralıdır). */
  function gununHedefi(hedefGecmis, gun) {
    let h = null;
    for (const x of hedefGecmis) if (x.bas <= gun) h = x;
    return h || hedefGecmis[0] || null;
  }

  // ───────────── Kart (kayıt) özeti ─────────────

  function siraliSinamalar(k) {
    return (k.sinamalar || []).slice().sort((a, b) => (a.gun < b.gun ? -1 : a.gun > b.gun ? 1 : (a.baslangic || 0) - (b.baslangic || 0)));
  }
  function sonucluMu(s) { return s && s.toplam > 0 && s.dogru != null; }
  function ilkSinama(k) { return siraliSinamalar(k).find(sonucluMu) || null; }

  /**
   * Kartın özü: { sinamaSayisi, saatlikMiktar, ilk, son, ozu, sonOzu }
   * ozu: ilk sınamaya göre { dogru, saatlik } — "1 saatlik çalışmada 28 doğru".
   * sonOzu: birden çok sonuçlu sınama varsa son sınamaya göre.
   */
  function kayitOzeti(k) {
    const s = siraliSinamalar(k);
    const sonuclu = s.filter(sonucluMu);
    const saat = (k.sureSn || 0) / 3600;
    const bilgi = x => x && { dogru: x.dogru, toplam: x.toplam, yuzde: yuzde(x.dogru, x.toplam), sureSn: x.sureSn, gun: x.gun };
    const ilk = sonuclu[0] || null;
    const son = sonuclu.length > 1 ? sonuclu[sonuclu.length - 1] : null;
    return {
      sinamaSayisi: s.length,
      saatlikMiktar: k.miktar > 0 && k.sureSn >= 60 ? k.miktar / saat : null,
      ilk: bilgi(ilk),
      son: bilgi(son),
      ozu: ilk && k.sureSn > 0 ? { dogru: ilk.dogru, saatlik: ilk.dogru / saat } : null,
      sonOzu: son && k.sureSn > 0 ? { dogru: son.dogru, saatlik: son.dogru / saat } : null,
    };
  }
  /** "1 saatlik çalışmada 28 doğru" */
  function ozuYazisi(k, dogru) {
    return sureLik(k.sureSn) + ' çalışmada ' + dogru + ' doğru';
  }
  function miktarYazisi(miktar, birim) {
    if (miktar == null) return '';
    return ondalik(miktar, 2) + (birim ? ' ' + birim : '');
  }

  /** Bir dersin toplamları. */
  function dersOzeti(kayitlar, dersId) {
    let toplamSn = 0, n = 0, son = '', dogru = 0, top = 0, olculenSn = 0;
    for (const k of kayitlar) {
      if (k.dersId !== dersId) continue;
      n++;
      toplamSn += k.sureSn || 0;
      if (k.gun > son) son = k.gun;
      const ilk = ilkSinama(k);
      if (ilk) {
        dogru += ilk.dogru;
        top += ilk.toplam;
        olculenSn += k.sureSn || 0;
      }
    }
    return {
      kayitSayisi: n,
      toplamSn,
      sonGun: son || null,
      basari: top > 0 ? yuzde(dogru, top) : null,
      saatlikDogru: olculenSn >= 60 ? dogru / (olculenSn / 3600) : null,
    };
  }

  // ───────────── Hedefler ve haftalık değerlendirme ─────────────

  /** Artışta sıradaki süre: eşiğe kadar küçük adım (eşiği geçmez), sonra büyük adım. */
  function sureArtisi(dk, ayar) {
    const s = ayar.sure;
    return dk < s.esikDk ? Math.min(s.esikDk, dk + s.artisAltDk) : dk + s.artisUstDk;
  }
  /** Bir basamak iniş: eşiğin üstünde büyük adım (eşiğin altına düşmez), altında küçük adım; başlangıç süresinin altına inmez. */
  function sureInisi(dk, ayar) {
    const s = ayar.sure;
    const yeni = dk > s.esikDk ? Math.max(s.esikDk, dk - s.artisUstDk) : dk - s.artisAltDk;
    return Math.min(dk, Math.max(1, s.baslangicDk, yeni));
  }
  /** Elle ayarlamada süre adımı: 5 dakikanın altında 1'er, üstünde 5'in katlarına. */
  function besliAdim(dk, fark) {
    if (fark > 0) return dk < 5 ? dk + 1 : Math.floor(dk / 5) * 5 + 5;
    return Math.max(1, dk <= 5 ? dk - 1 : Math.ceil(dk / 5) * 5 - 5);
  }
  function miktarArtisi(m, ayar) { return Math.max(m + 1, Math.round(m * (1 + ayar.miktar.artisYuzde / 100))); }

  function haftaHazirMi(hedef, bugun) { return gunFarki(hedef.haftaBas, bugun) >= 7; }
  /** Haftanın kaçıncı günü (1–7); 7'den büyükse değerlendirme vakti gelmiştir. */
  function haftaninGunu(hedef, bugun) { return gunFarki(hedef.haftaBas, bugun) + 1; }

  function ortanca(liste) {
    if (!liste.length) return null;
    const a = liste.slice().sort((x, y) => x - y);
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  /** Son artışa göre sıradaki: süre artmışsa miktar, miktar artmışsa süre; ilk sefer süre. */
  function siradakiArtis(degerlendirmeler) {
    for (let i = degerlendirmeler.length - 1; i >= 0; i--) {
      const a = degerlendirmeler[i].artan;
      if (a === 'sure') return 'miktar';
      if (a === 'miktar') return 'sure';
      if (a === 'ikisi') return 'sure';
    }
    return 'sure';
  }

  /** Bir haftanın (haftaBas'tan 7 gün) günleri: süre, miktar oranı. Değerlendirme ve Ders sekmesi kullanır. */
  function haftaGunleri(veri, bas, toplamlar) {
    const ayar = veri.ayar, h = veri.hedef;
    const t = toplamlar || gunToplamlari(veri.kayitlar);
    const gunler = [];
    for (let i = 0; i < 7; i++) {
      const g = gunKaydir(bas, i);
      const gv = t[g];
      const sn = sayilanSn(gv, ayar);
      let mSn = 0, mMiktar = 0;
      const zorluklar = [];
      if (gv) {
        for (const k of gv.calismalar) {
          if (k.zorluk) zorluklar.push(k.zorluk);
          if (k.miktar > 0 && k.sureSn > 0 && birimAyni(k.birim, ayar.miktar.birim)) {
            mSn += k.sureSn;
            mMiktar += k.miktar;
          }
        }
      }
      const oran = mSn >= 60 ? mMiktar / (mSn / 3600) : null;
      gunler.push({ gun: g, sn, tamam: sn >= h.sureDk * 60, oran, miktarTamam: oran != null && oran >= h.miktar - 1e-9, zorluklar });
    }
    return gunler;
  }

  /** Haftanın başarısı: bu hafta yapılan çalışmaların ilk sonuçlu sınamaları (toplam doğru / toplam soru). */
  function haftaBasarisi(kayitlar, bas, son) {
    let dogru = 0, top = 0, n = 0;
    for (const k of kayitlar) {
      if (k.gun < bas || k.gun > son) continue;
      const ilk = ilkSinama(k);
      if (!ilk) continue;
      dogru += ilk.dogru;
      top += ilk.toplam;
      n++;
    }
    return { yuzde: top > 0 ? (100 * dogru) / top : null, dogru, toplam: top, kayit: n };
  }

  /**
   * Haftalık değerlendirme (hedef.haftaBas'tan başlayan 7 gün). Vakti gelmemişse de hesaplar (Ders sekmesindeki özet için).
   * Döner: { bas, son, hazir, gunler, sure, miktar, basari, onerilen, ikisi }
   */
  function haftaDegerlendir(veri, bugun) {
    const ayar = veri.ayar, h = veri.hedef;
    const bas = h.haftaBas, son = gunKaydir(bas, 6);
    const gunler = haftaGunleri(veri, bas);

    // Süre
    const tamamGun = gunler.filter(x => x.tamam).length;
    let zor = 0, kolayOrta = 0;
    for (const x of gunler) if (x.tamam) for (const z of x.zorluklar) z === 'zor' ? zor++ : kolayOrta++;
    const sureler = gunler.map(x => x.sn).sort((a, b) => b - a);
    const kanitSn = sureler[ayar.sure.artirGun - 1] || 0;
    const calisilan = gunler.filter(x => x.sn > 0);
    const sure = {
      hedefDk: h.sureDk, tamamGun, zor, kolayOrta,
      kanitDk: Math.floor(kanitSn / 60),
      ortalamaDk: calisilan.length ? Math.round(calisilan.reduce((t, x) => t + x.sn, 0) / calisilan.length / 60) : 0,
      calisilanGun: calisilan.length,
      karar: 'kal', sebep: 'orta', oneriDk: h.sureDk,
    };
    if (tamamGun >= ayar.sure.artirGun) {
      if (ayar.sure.zorlukHesaba && zor > kolayOrta) sure.sebep = 'zor';
      else {
        sure.karar = 'artir';
        sure.sebep = 'gun';
        sure.oneriDk = sureArtisi(h.sureDk, ayar);
      }
    } else if (tamamGun <= ayar.sure.inGun) {
      const yeni = sureInisi(h.sureDk, ayar);
      if (yeni < h.sureDk) {
        sure.karar = 'in';
        sure.sebep = 'gun';
        sure.oneriDk = yeni;
      } else sure.sebep = 'en-alt';
    }

    // Başarı
    const basari = haftaBasarisi(veri.kayitlar, bas, son);

    // Miktar
    const olculen = gunler.filter(x => x.oran != null);
    const oranlar = olculen.map(x => x.oran);
    const mTamam = olculen.filter(x => x.miktarTamam).length;
    const azalan = oranlar.slice().sort((a, b) => b - a);
    const miktar = {
      hedef: h.miktar, birim: ayar.miktar.birim,
      olculenGun: olculen.length, tamamGun: mTamam,
      ortanca: ortanca(oranlar),
      kanitOran: azalan[ayar.miktar.artirGun - 1] != null ? azalan[ayar.miktar.artirGun - 1] : null,
      karar: 'kal', sebep: 'gun', oneri: h.miktar, kolay: false, plato: false, artmayan: h.miktarArtmayan || 0,
    };
    if (!olculen.length) {
      miktar.karar = 'veri-yok';
      miktar.sebep = 'veri-yok';
    } else if (mTamam < ayar.miktar.artirGun) miktar.sebep = 'gun';
    else if (basari.yuzde == null) miktar.sebep = 'basari-yok';
    else if (basari.yuzde < ayar.basari.alt) miktar.sebep = 'basari-dusuk';
    else {
      miktar.karar = 'artir';
      miktar.sebep = 'gun';
      miktar.kolay = basari.yuzde > ayar.basari.ust;
      miktar.oneri = miktarArtisi(h.miktar, ayar);
    }
    if (miktar.karar === 'kal') {
      miktar.artmayan = (h.miktarArtmayan || 0) + 1;
      miktar.plato = miktar.artmayan >= ayar.miktar.platoHafta;
    }

    // Hangisi önerilir
    let onerilen = null;
    const ikisi = sure.karar === 'artir' && miktar.karar === 'artir';
    if (sure.karar === 'in') onerilen = 'in';
    else if (ikisi) onerilen = ayar.tekSeferde ? siradakiArtis(veri.degerlendirmeler) : 'ikisi';
    else if (sure.karar === 'artir') onerilen = 'sure';
    else if (miktar.karar === 'artir') onerilen = 'miktar';

    return { bas, son, hazir: haftaHazirMi(h, bugun), gunler, sure, miktar, basari, onerilen, ikisi };
  }

  /** Değerlendirme penceresinde başta yazılı duran yeni değerler. */
  function ilkDegerler(d) {
    const yeniSure = d.onerilen === 'in' || d.onerilen === 'sure' || d.onerilen === 'ikisi' ? d.sure.oneriDk : d.sure.hedefDk;
    const yeniMiktar = d.onerilen === 'miktar' || d.onerilen === 'ikisi' ? d.miktar.oneri : d.miktar.hedef;
    return { sureDk: yeniSure, miktar: yeniMiktar };
  }

  /** Elle yazılan süre bu hafta gerçekten ulaşılanı aşıyorsa uyarı (engel değil). */
  function sureUyarisi(d, yeniDk, ayar) {
    const sinir = Math.max(d.sure.hedefDk, d.sure.oneriDk, d.sure.kanitDk);
    if (yeniDk <= sinir) return null;
    if (d.sure.kanitDk > d.sure.hedefDk) {
      return 'Bu hafta ' + ayar.sure.artirGun + ' gün en az ' + dkYazisi(d.sure.kanitDk) + ' çalıştın; yazdığın ' + dkYazisi(yeniDk) +
        ' bunun üstünde. Bir anda yüklenmek sistemi çökertebilir. Yine de kaydedebilirsin.';
    }
    return 'Yazdığın ' + dkYazisi(yeniDk) + ' önerilenden (' + dkYazisi(d.sure.oneriDk) + ') çok büyük. Bir anda yüklenmek sistemi çökertebilir. Yine de kaydedebilirsin.';
  }
  function miktarUyarisi(d, yeni, ayar) {
    const kanit = d.miktar.kanitOran != null ? Math.floor(d.miktar.kanitOran) : 0;
    const sinir = Math.max(d.miktar.hedef, d.miktar.oneri, kanit);
    if (yeni <= sinir) return null;
    if (kanit > d.miktar.hedef) {
      return 'Bu hafta ' + ayar.miktar.artirGun + ' gün en az saatte ' + kanit + ' ' + d.miktar.birim + ' yaptın; yazdığın ' + yeni +
        ' bunun üstünde. Yine de kaydedebilirsin.';
    }
    return 'Yazdığın saatte ' + yeni + ' ' + d.miktar.birim + ' önerilenden (' + d.miktar.oneri + ') büyük. Yine de kaydedebilirsin.';
  }

  /** Değerlendirmeyi kaydeder ve yeni haftayı bugünden başlatır. */
  function degerlendirmeyiUygula(veri, bugun, d, yeniSureDk, yeniMiktar) {
    const h = veri.hedef;
    yeniSureDk = Math.max(1, Math.round(yeniSureDk));
    yeniMiktar = Math.max(1, Math.round(yeniMiktar));
    const sureArtti = yeniSureDk > h.sureDk, miktarArtti = yeniMiktar > h.miktar;
    veri.degerlendirmeler.push({
      gun: bugun, bas: d.bas, son: d.son,
      sure: { hedefDk: h.sureDk, tamamGun: d.sure.tamamGun, karar: d.sure.karar, oneriDk: d.sure.oneriDk, yeniDk: yeniSureDk },
      miktar: {
        hedef: h.miktar, birim: d.miktar.birim, karar: d.miktar.karar, sebep: d.miktar.sebep, oneri: d.miktar.oneri, yeni: yeniMiktar,
        tamamGun: d.miktar.tamamGun, olculenGun: d.miktar.olculenGun, basari: d.basari.yuzde == null ? null : Math.round(d.basari.yuzde),
      },
      artan: sureArtti && miktarArtti ? 'ikisi' : sureArtti ? 'sure' : miktarArtti ? 'miktar' : '',
    });
    if (miktarArtti) h.miktarArtmayan = 0;
    else if (d.miktar.karar === 'kal') h.miktarArtmayan = (h.miktarArtmayan || 0) + 1;
    h.sureDk = yeniSureDk;
    h.miktar = yeniMiktar;
    h.haftaBas = bugun;
    veri.hedefGecmis.push({ bas: bugun, sureDk: yeniSureDk, miktar: yeniMiktar, birim: veri.ayar.miktar.birim });
  }

  /** Ayarlardan elle hedef değişikliği: hafta bugünden yeniden başlar. */
  function hedefDegistir(veri, bugun, yeni) {
    const h = veri.hedef;
    if (yeni.sureDk != null) h.sureDk = Math.max(1, Math.round(yeni.sureDk));
    if (yeni.miktar != null) h.miktar = Math.max(1, Math.round(yeni.miktar));
    if (yeni.birim != null) veri.ayar.miktar.birim = String(yeni.birim).trim().slice(0, 30) || veri.ayar.miktar.birim;
    h.haftaBas = bugun;
    const son = veri.hedefGecmis[veri.hedefGecmis.length - 1];
    const kayit = { bas: bugun, sureDk: h.sureDk, miktar: h.miktar, birim: veri.ayar.miktar.birim };
    if (son && son.bas === bugun) veri.hedefGecmis[veri.hedefGecmis.length - 1] = kayit;
    else veri.hedefGecmis.push(kayit);
  }

  // ───────────── İstatistik ─────────────

  function ayKaydir(g, n) { const d = gunTarihi(g); return gunAnahtari(new Date(d.getFullYear(), d.getMonth() + n, 1)); }

  /** [bas, son] günleri arasındaki toplamlar. miktar ve hiz birime göre ayrıdır; başarı kartların ilk sınamasından. */
  function donem(kayitlar, ayar, bas, son) {
    const r = { bas, son, sn: 0, miktar: {}, hiz: {}, dogru: 0, toplam: 0, basari: null };
    const olculen = {};
    for (const k of kayitlar) {
      if (k.gun >= bas && k.gun <= son) {
        r.sn += k.sureSn || 0;
        const b = normal(k.birim);
        if (k.miktar > 0 && b) {
          r.miktar[b] = (r.miktar[b] || 0) + k.miktar;
          if (k.sureSn >= 60) {
            const o = olculen[b] || (olculen[b] = { m: 0, sn: 0 });
            o.m += k.miktar;
            o.sn += k.sureSn;
          }
        }
        const ilk = ilkSinama(k);
        if (ilk) { r.dogru += ilk.dogru; r.toplam += ilk.toplam; }
      }
      if (ayar.sure.sinamaSayilsin) for (const x of k.sinamalar || []) if (x.gun >= bas && x.gun <= son) r.sn += x.sureSn || 0;
    }
    for (const b of Object.keys(olculen)) r.hiz[b] = olculen[b].m / (olculen[b].sn / 3600);
    r.basari = r.toplam > 0 ? (100 * r.dogru) / r.toplam : null;
    return r;
  }

  /**
   * Karşılaştırmalar. Hafta Pazartesi başlar. dersId verilirse yalnızca o ders.
   * ortGun: geçen haftanın ortalaması için bölen (kayıtlar geçen hafta içinde başladıysa ilk kayıttan sonraki günler).
   */
  function istatistik(veri, bugun, dersId) {
    const a = veri.ayar;
    const liste = dersId ? veri.kayitlar.filter(k => k.dersId === dersId) : veri.kayitlar;
    const d = (bas, son) => donem(liste, a, bas, son);
    const ilkGun = veri.kayitlar.reduce((x, k) => (!x || k.gun < x ? k.gun : x), null);
    const hBas = gunKaydir(bugun, -haftaGunu(bugun));
    const ghBas = gunKaydir(hBas, -7), ghSon = gunKaydir(hBas, -1);
    const ayBas = bugun.slice(0, 8) + '01';
    const gaBas = ayKaydir(bugun, -1), gaSon = gunKaydir(ayBas, -1);
    let gaAyni = gunKaydir(gaBas, gunFarki(ayBas, bugun));
    if (gaAyni > gaSon) gaAyni = gaSon;
    const ortBas = ilkGun && ilkGun > ghBas ? ilkGun : ghBas;
    const ortGun = ilkGun && ilkGun <= ghSon ? gunFarki(ortBas, ghSon) + 1 : 0;

    const gunler = [];
    for (let i = 13; i >= 0; i--) { const g = gunKaydir(bugun, -i); gunler.push(d(g, g)); }
    const haftalar = [];
    for (let i = 7; i >= 0; i--) { const b = gunKaydir(hBas, -7 * i); haftalar.push(d(b, gunKaydir(b, 6))); }

    return {
      ilkGun, ortGun, gunler, haftalar,
      bugun: d(bugun, bugun),
      dun: d(gunKaydir(bugun, -1), gunKaydir(bugun, -1)),
      buHafta: d(hBas, bugun),
      gecenHafta: d(ghBas, ghSon),
      gecenHaftaAyni: d(ghBas, gunKaydir(bugun, -7)),
      buAy: d(ayBas, bugun),
      gecenAy: d(gaBas, gaSon),
      gecenAyAyni: d(gaBas, gaAyni),
    };
  }

  /** Fark ve yüzde; önceki sıfırsa yüzde yoktur. */
  function fark(simdi, once) {
    return { fark: simdi - once, yuzde: once > 0 ? Math.round((100 * (simdi - once)) / once) : null };
  }

  // ───────────── Takvim ─────────────

  /** Ayın ızgarası: Pazartesi başlar; ay dışındaki hücreler null. */
  function ayIzgarasi(yil, ay) {
    const ilk = gunAnahtari(new Date(yil, ay, 1));
    const gunSayisi = new Date(yil, ay + 1, 0).getDate();
    const hucreler = [];
    for (let i = 0; i < haftaGunu(ilk); i++) hucreler.push(null);
    for (let d = 1; d <= gunSayisi; d++) hucreler.push(gunAnahtari(new Date(yil, ay, d)));
    while (hucreler.length % 7) hucreler.push(null);
    return hucreler;
  }

  // ───────────── Örnek veri (yalnızca deneme paketi ve denemeler için) ─────────────

  function ornekVeri(bugun) {
    const v = bosVeri(gunKaydir(bugun, -7));
    v.dersler = [
      { id: 'd-cog', ad: 'Coğrafya', olusturma: 1 },
      { id: 'd-tar', ad: 'Tarih', olusturma: 2 },
      { id: 'd-geo', ad: 'Geometri', olusturma: 3 },
    ];
    const hafta = [
      // gün farkı, ders, konu, dakika, miktar, birim, zorluk, sınama [dk, doğru, toplam]
      [-7, 'd-cog', 'İklim tipleri', 12, 8, 'soru', 'kolay', [6, 7, 8]],
      [-6, 'd-tar', 'İlk Türk devletleri', 15, 9, 'soru', 'orta', [5, 8, 9]],
      [-5, 'd-cog', 'Yer şekilleri', 9, 6, 'soru', 'kolay', [5, 5, 6]],
      [-4, 'd-geo', 'Üçgende açılar', 20, 12, 'soru', 'orta', null],
      [-3, 'd-tar', 'Osmanlı kuruluş', 6, 3, 'soru', 'zor', null],
      [-2, 'd-cog', 'Nüfus', 11, 7, 'soru', 'kolay', [6, 6, 7]],
      [-1, 'd-cog', 'Göç', 30, 10, 'sayfa', 'orta', [10, 25, 30]],
    ];
    let n = 0;
    for (const [f, ders, konu, dk, miktar, birim, zorluk, sn] of hafta) {
      const gun = gunKaydir(bugun, f);
      const bas = gunTarihi(gun).getTime() + 19 * 3600000;
      v.kayitlar.push(kayitDuzelt({
        id: 'ornek-' + (++n), dersId: ders, konu, gun, baslangic: bas, sureSn: dk * 60, miktar, birim, zorluk,
        sinamalar: sn ? [{ id: 'ornek-s' + n, gun, baslangic: bas + dk * 60000 + 300000, sureSn: sn[0] * 60, dogru: sn[1], toplam: sn[2] }] : [],
        olusturma: bas, guncelleme: bas,
      }, bugun));
    }
    return v;
  }

  const DV = {
    AYLAR, GUNLER, GUN_KISA, GUN_IKI, VARSAYILAN_AYAR, AYAR_SINIRLARI,
    gunAnahtari, gunTarihi, gecerliGun, gunKaydir, gunFarki, haftaGunu, tarihYazisi, aralikYazisi,
    ondalik, sureYazisi, sureLik, sureEk, dkYazisi, sayacYazisi, gununde, yuzde, sinandiYazisi, normal, birimAyni,
    kopya, ayarOku, ayarYaz, sinirla, ayarDuzelt, bosVeri, kayitDuzelt, sinamaDuzelt, veriDuzelt,
    oturumSuresi, moladaMi, molaSuresi,
    gunToplamlari, sayilanSn, gununHedefi, siraliSinamalar, sonucluMu, ilkSinama, kayitOzeti, ozuYazisi, miktarYazisi, dersOzeti,
    sureArtisi, sureInisi, besliAdim, miktarArtisi, haftaHazirMi, haftaninGunu, ortanca, siradakiArtis, haftaGunleri, haftaBasarisi,
    haftaDegerlendir, ilkDegerler, sureUyarisi, miktarUyarisi, degerlendirmeyiUygula, hedefDegistir,
    ayIzgarasi, ornekVeri, donem, istatistik, fark,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DV;
  else kok.DV = DV;
})(typeof window !== 'undefined' ? window : this);
