/*
 * Ders Verimi — ekranlar ve sayaç. Kurallar ve hesaplar cekirdek.js'tedir (window.DV).
 * Bütün veriler telefonda (localStorage) tutulur; uygulamanın internet izni yoktur.
 * Android kabuğu window.DersAndroid köprüsünü verir: karanlık ekran, parlaklık, ekranı açık tutma, titreşim, görünüm, paylaşma.
 */
(function () {
  'use strict';
  const C = window.DV;
  const ANAHTAR = 'dersverimi.veri.v1';
  const YENILIK_ANAHTARI = 'dersverimi.yenilik';
  const A = window.DersAndroid || null;
  const $ = s => document.querySelector(s);
  const BITIR_MS = 1200; // Bitir'e bu kadar basılı tutulunca sayaç durur
  const PARLAKLIK = '0.04'; // karanlık ekranda ekran parlaklığı (0–1)

  // ───────────── Yenilikler ─────────────
  // Yeni sürümde listenin başına bir kayıt eklenir; sürüm app/build.gradle'daki surumAdi ve README ile aynı olmalıdır.
  const YENILIKLER = [
    { v: '1.0.0', items: [
      'İlk sürüm: daireye dokun, sayaç başlasın ve ekran kararsın. Mola verebilirsin; molalar süreye sayılmaz. Bitince <b>Bitir</b>\'e basılı tut.',
      '<b>Kart:</b> sayaç durunca ders, konu, miktar (sayfa, soru…) ve başarıyı (doğru / toplam) yazarsın. Bilgiler sonradan eklenir ya da değiştirilir. İstersen süreyi elle de girersin.',
      '<b>Sına:</b> kartı aç, <b>Sına</b>\'ya dokun; sınamanın süresi ve sonucu aynı karta yazılır ("1 kez sınandı"). Kartın özü: "1 saatlik çalışmada 28 doğru".',
      '<b>Kayıtlar:</b> dersler ve kartlar. Ders oluştur; dersin içinden yeni kayıt açınca ders kendiliğinden yazılır.',
      '<b>Takvim:</b> hangi gün neyi ne kadar çalıştığın ve hangi kartları sınadığın.',
      '<b>Haftalık değerlendirme:</b> günlük süre 5 dakikadan başlar; 7 günde bir süre ve saatlik miktar için öneri gelir. Uymak zorunda değilsin; başka değer yazabilirsin. Bütün sayılar Ayarlar\'dan değişir.',
    ] },
  ];

  // ───────────── Simgeler ─────────────
  const SVG = (ic, k) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (k || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ic + '</svg>';
  const IKON = {
    saat: SVG('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2.5M9.5 2.5h5M12 2.5v3.5"/>'),
    liste: SVG('<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 8.5h8M8 12.5h8M8 16.5h5"/>'),
    takvim: SVG('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    ayar: SVG('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/>'),
    geri: SVG('<path d="M15 5l-7 7 7 7"/>', 2.3),
    kapat: SVG('<path d="M6 6l12 12M18 6L6 18"/>', 2.3),
    arti: SVG('<path d="M12 5v14M5 12h14"/>', 2.3),
    cop: SVG('<path d="M4 7h16M10 7V4.5h4V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>'),
    kalem: SVG('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>'),
    ileri: SVG('<path d="M9 5l7 7-7 7"/>'),
    grafik: SVG('<path d="M4 17l5-5 4 4 7-7"/><path d="M15 9h5v5"/>'),
    soru: SVG('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.6"/><path d="M12 17h.01"/>', 2.2),
    tik: SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.6),
    hedef: SVG('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h.01"/>'),
    logo: SVG('<path d="M12 4a8 8 0 1 1-6.93 4"/><path d="M8 15.5l2.8-2.8 2.1 2.1 3.6-3.6"/><path d="M13.8 11.2h2.7v2.7"/>', 2.2),
  };

  // ───────────── Durum ─────────────
  let veri = null;
  let yeniKurulum = false;
  let sekme = 'ders';
  let kayitlarDers = null; // Kayıtlar sekmesinde açık dersin kimliği
  let hazirlik = null; // sayaç başlamadan önce seçilen: { tur:'calisma', dersId } ya da { tur:'sinama', kayitId }
  let tabakalar = []; // tam ekran sayfalar (üstteki görünür)
  let sonCizilenTabaka = null;
  let takvimAy = null; // { yil, ay }
  let takvimGun = null;
  let sayacZaman = null;
  let parlaZaman = null;
  let bitirZaman = null;
  let tiklamaYasak = 0; // sayaç bitince kısa süre dokunuşlar yok sayılır (parmak kalkınca formdaki bir şeye basmasın)
  let tabanSn = 0; // sayaç başladığında o günün sayılan süresi (sn)

  // ───────────── Yardımcılar ─────────────
  function bugun() { return C.gunAnahtari(new Date()); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function kimlik(on) { return on + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function kopru(ad) {
    const arg = Array.prototype.slice.call(arguments, 1);
    try { if (A && typeof A[ad] === 'function') return A[ad].apply(A, arg); } catch (e) { /* tarayıcıda köprü yok */ }
    return undefined;
  }
  function titret(desen) {
    if (A) kopru('titret', desen);
    else if (navigator.vibrate) {
      try { navigator.vibrate(desen.split(',').slice(1).map(Number)); } catch (e) { /* yok */ }
    }
  }
  function sayiOku(s) {
    const t = String(s == null ? '' : s).trim().replace(',', '.');
    if (t === '') return null;
    const n = Number(t);
    return isFinite(n) ? n : NaN;
  }
  function tamSayi(s) {
    const n = sayiOku(s);
    return n == null || isNaN(n) ? 0 : Math.max(0, Math.floor(n));
  }

  function kaydet() {
    try { localStorage.setItem(ANAHTAR, JSON.stringify(veri)); } catch (e) { tost('Kaydedilemedi: telefonda yer kalmamış olabilir.'); }
  }
  function yukle() {
    let ham = null;
    try { ham = JSON.parse(localStorage.getItem(ANAHTAR) || 'null'); } catch (e) { ham = null; }
    yeniKurulum = !ham;
    veri = ham ? C.veriDuzelt(ham, bugun()) : C.bosVeri(bugun());
    if (yeniKurulum) kaydet();
  }

  function dersBul(id) { return veri.dersler.find(d => d.id === id) || null; }
  function dersAdi(id) { const d = dersBul(id); return d ? d.ad : ''; }
  function dersAdla(ad) { const n = C.normal(ad); return veri.dersler.find(d => C.normal(d.ad) === n) || null; }
  function dersOlustur(ad) {
    const d = { id: kimlik('d'), ad: String(ad).trim().slice(0, 60), olusturma: Date.now() };
    veri.dersler.push(d);
    return d;
  }
  function kayitBul(id) { return veri.kayitlar.find(k => k.id === id) || null; }
  function siraliKayitlar(liste) {
    return liste.slice().sort((a, b) => (a.gun < b.gun ? 1 : a.gun > b.gun ? -1 : (b.baslangic || b.olusturma || 0) - (a.baslangic || a.olusturma || 0)));
  }
  /** Dersin son kullanılan birimi; yoksa miktar hedefinin birimi. */
  function varsayilanBirim(dersId) {
    const k = siraliKayitlar(veri.kayitlar).find(x => (!dersId || x.dersId === dersId) && x.birim);
    return k ? k.birim : veri.ayar.miktar.birim;
  }
  function birimler() {
    const l = [veri.ayar.miktar.birim, 'soru', 'sayfa'];
    for (const k of siraliKayitlar(veri.kayitlar)) if (k.birim) l.push(k.birim);
    const g = new Set(), s = [];
    for (const b of l) { const n = C.normal(b); if (n && !g.has(n)) { g.add(n); s.push(b); } }
    return s.slice(0, 6);
  }
  function sonKonular(dersId) {
    const g = new Set(), s = [];
    if (!dersId) return s;
    for (const k of siraliKayitlar(veri.kayitlar)) {
      if (k.dersId !== dersId) continue;
      const n = C.normal(k.konu);
      if (n && !g.has(n)) { g.add(n); s.push(k.konu); }
      if (s.length >= 6) break;
    }
    return s;
  }
  function siraliDersler() {
    const son = {};
    for (const k of veri.kayitlar) if (k.dersId && (!son[k.dersId] || k.gun > son[k.dersId])) son[k.dersId] = k.gun;
    return veri.dersler.slice().sort((a, b) => {
      const x = son[a.id] || '', y = son[b.id] || '';
      if (x !== y) return x < y ? 1 : -1;
      return a.ad.localeCompare(b.ad, 'tr');
    });
  }
  function bugunSayilanSn() { return C.sayilanSn(C.gunToplamlari(veri.kayitlar)[bugun()], veri.ayar); }
  function degerlendirmeHazir() { return C.haftaHazirMi(veri.hedef, bugun()); }
  function harf(ad) { return esc((String(ad).trim()[0] || '?').toLocaleUpperCase('tr')); }

  // ───────────── Görünüm ─────────────
  function sistemGece() {
    const v = kopru('sistemGece');
    if (typeof v === 'boolean') return v;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function temaUygula() {
    const t = veri.ayar.tema;
    const gece = t === 'gece' || (t === 'sistem' && sistemGece());
    document.body.dataset.tema = gece ? 'gece' : 'gunduz';
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', gece ? '#070C1C' : '#F3F5FA');
  }
  function kilitGuncelle() {
    document.body.classList.toggle('kilitli', !!tabakalar.length || !$('#karanlik').hidden || !$('#diyalog').hidden);
  }

  // ───────────── Çizim ─────────────
  const SEKMELER = [
    { ad: 'ders', yazi: 'Ders', ikon: 'saat' },
    { ad: 'kayitlar', yazi: 'Kayıtlar', ikon: 'liste' },
    { ad: 'takvim', yazi: 'Takvim', ikon: 'takvim' },
    { ad: 'ayarlar', yazi: 'Ayarlar', ikon: 'ayar' },
  ];

  function ciz() {
    temaUygula();
    const hazir = degerlendirmeHazir();
    $('#sekmeler').innerHTML = SEKMELER.map(s =>
      '<button class="sekme" role="tab" data-eylem="sekme" data-sekme="' + s.ad + '" aria-selected="' + (s.ad === sekme) + '">' +
      '<span class="ikon-kap">' + IKON[s.ikon] + (s.ad === 'ders' && hazir ? '<i class="nokta" aria-label="Değerlendirme hazır"></i>' : '') + '</span>' +
      '<span>' + s.yazi + '</span></button>').join('');
    for (const s of SEKMELER) $('#sayfa-' + s.ad).hidden = s.ad !== sekme;
    ({ ders: cizDers, kayitlar: cizKayitlar, takvim: cizTakvim, ayarlar: cizAyarlar })[sekme]();
  }

  function ustBaslik(baslik, alt, logo) {
    return '<header class="ust">' + (logo ? '<div class="logo" aria-hidden="true">' + IKON.logo + '</div>' : '') +
      '<div class="ust-yazi"><h1>' + baslik + '</h1>' + (alt ? '<p>' + alt + '</p>' : '') + '</div></header>';
  }

  // ───────────── Ders sekmesi ─────────────
  function cizDers() {
    const g = bugun();
    if (hazirlik && hazirlik.tur === 'sinama' && !kayitBul(hazirlik.kayitId)) hazirlik = null;
    if (hazirlik && hazirlik.tur === 'calisma' && hazirlik.dersId && !dersBul(hazirlik.dersId)) hazirlik = null;
    const d = C.haftaDegerlendir(veri, g);
    const bugunSn = bugunSayilanSn();
    const hedefSn = veri.hedef.sureDk * 60;
    const tamam = bugunSn >= hedefSn;
    const oran = Math.min(1, bugunSn / hedefSn);
    const sinamaKarti = hazirlik && hazirlik.tur === 'sinama' ? kayitBul(hazirlik.kayitId) : null;
    let h = ustBaslik('Ders Verimi', esc(C.tarihYazisi(g, { gunAdi: true })), true);

    if (d.hazir) {
      h += '<button class="bant" data-eylem="degerlendirme-ac"><span class="ikon">' + IKON.grafik + '</span>' +
        '<span class="metin"><b>Haftalık değerlendirme hazır</b><small>' + esc(C.aralikYazisi(d.bas, d.son)) + ' · öneriye bak, yeni haftayı başlat</small></span>' +
        '<span class="kucuk-btn dolu">Gör</span></button>';
    }
    if (sinamaKarti) {
      const ad = [dersAdi(sinamaKarti.dersId), sinamaKarti.konu].filter(Boolean).join(' · ') || 'Kart';
      h += '<div class="hazirlik sinama"><span>Sınama: <b>' + esc(ad) + '</b></span><button class="ikon-btn" data-eylem="hazirlik-kaldir" aria-label="Sınamadan vazgeç">' + IKON.kapat + '</button></div>';
    } else if (hazirlik && hazirlik.dersId) {
      h += '<div class="hazirlik"><span>Ders: <b>' + esc(dersAdi(hazirlik.dersId)) + '</b></span><button class="ikon-btn" data-eylem="hazirlik-kaldir" aria-label="Dersi kaldır">' + IKON.kapat + '</button></div>';
    }

    const tur = sinamaKarti ? 'sinama' : 'calisma';
    const altYazi = tamam ? 'Hedef tamam ✓' : 'Bugün ' + Math.floor(bugunSn / 60) + ' / ' + veri.hedef.sureDk + ' dk';
    const alt2 = tamam ? 'Bugün ' + C.sureYazisi(bugunSn, true) : '';
    h += '<div class="daire" id="daire" data-eylem="basla" data-tur="' + tur + '" data-tamam="' + (tamam ? 1 : 0) + '" role="button" tabindex="0" aria-label="' + (sinamaKarti ? 'Sınamayı başlat' : 'Çalışmayı başlat') + '">' +
      '<svg class="halka" viewBox="0 0 240 240" aria-hidden="true"><circle class="halka-iz" cx="120" cy="120" r="114"/>' +
      '<circle class="halka-yay" cx="120" cy="120" r="114" pathLength="100" transform="rotate(-90 120 120)" style="stroke-dashoffset:' + (100 - oran * 100).toFixed(2) + (oran > 0 ? '' : ';opacity:0') + '"/></svg>' +
      '<div class="top"></div><div class="daire-yazi"><span class="d-ust">' + (sinamaKarti ? 'Sına' : 'Başla') + '</span>' +
      '<span class="d-alt">' + esc(altYazi) + '</span>' + (alt2 ? '<span class="d-alt2">' + esc(alt2) + '</span>' : '') + '</div></div>';
    h += '<p class="daire-ipucu">' + (tamam ? 'Günlük hedef tamam. İstersen yine de devam et.' : 'Daireye dokun: sayaç başlar, ekran kararır.') + '</p>';
    h += '<div class="dugmeler orta"><button class="btn hafif" data-eylem="elle-gir">' + IKON.kalem + (sinamaKarti ? 'Sonucu elle yaz' : 'Elle süre gir') + '</button></div>';

    h += haftaBolumu(d, g);
    if (!veri.kayitlar.length) {
      h += '<section class="bolum"><div class="bolum-bas"><h2>Nasıl kullanılır?</h2></div><div class="kart"><ol class="adimlar">' +
        '<li><span class="no">1</span><span>Daireye dokun; sayaç başlar, ekran kararır. Saati görmek için ekrana dokun.</span></li>' +
        '<li><span class="no">2</span><span>Bitince <b>Bitir</b>\'e basılı tut. Çıkan kartta ders, konu, miktar ve başarıyı yaz; boş bırakıp sonra da doldurabilirsin.</span></li>' +
        '<li><span class="no">3</span><span>Kartı sonra <b>Sına</b> ile sına; süresi ve sonucu aynı karta yazılır.</span></li>' +
        '<li><span class="no">4</span><span>7 günde bir süre ve miktar için öneri gelir. Uymak zorunda değilsin.</span></li>' +
        '</ol></div></section>';
    }
    $('#sayfa-ders').innerHTML = h;
  }

  function haftaBolumu(d, g) {
    const gunNo = Math.min(7, C.haftaninGunu(veri.hedef, g));
    const ust = d.hazir ? 'değerlendirme hazır' : gunNo + '. gün · ' + C.aralikYazisi(d.bas, d.son);
    let h = '<section class="bolum"><div class="bolum-bas"><h2>Bu hafta</h2><span>' + esc(ust) + '</span></div><div class="kart hafta-kart">';
    h += '<div class="hedef-satir"><span class="etiket">Süre</span><b>Günde ' + esc(C.dkYazisi(veri.hedef.sureDk, true)) + '</b><small>' + d.sure.tamamGun + ' gün tamam</small></div>';
    h += '<div class="gun-noktalari" aria-label="Haftanın günleri">' + d.gunler.map(x => {
      const gelecek = x.gun > g, simdi = x.gun === g;
      const kismi = !x.tamam && x.sn > 0;
      const cls = [x.tamam ? 'tamam' : kismi ? 'kismi' : '', simdi ? 'bugun' : '', gelecek ? 'gelecek' : ''].join(' ');
      const o = kismi ? ' style="--oran:' + Math.round(Math.min(1, x.sn / (veri.hedef.sureDk * 60)) * 100) + '%"' : '';
      return '<div class="' + cls + '"' + o + ' title="' + esc(C.tarihYazisi(x.gun)) + '"><i></i><span>' + C.GUN_IKI[C.haftaGunu(x.gun)] + '</span></div>';
    }).join('') + '</div>';
    const m = d.miktar;
    const mAlt = m.olculenGun ? 'ortanca saatte ' + oranYazisi(m.ortanca) + ' · ' + m.tamamGun + ' gün tuttu' : 'bu hafta ölçülmedi';
    h += '<div class="hedef-satir"><span class="etiket">Miktar</span><b>Saatte ' + veri.hedef.miktar + ' ' + esc(veri.ayar.miktar.birim) + '</b><small>' + esc(mAlt) + '</small></div>';
    const b = d.basari.yuzde;
    let bCls = '', bAlt = 'bant %' + veri.ayar.basari.alt + '–' + veri.ayar.basari.ust;
    if (b != null && b < veri.ayar.basari.alt) { bCls = ' uyari-renk'; bAlt = 'bandın altında'; }
    else if (b != null && b > veri.ayar.basari.ust) { bCls = ' uyari-renk'; bAlt = 'sorular kolay olabilir'; }
    else if (b != null) bCls = ' iyi-renk';
    h += '<div class="hedef-satir' + bCls + '"><span class="etiket">Başarı</span><b>' + (b == null ? '—' : '%' + Math.round(b)) + '</b><small>' + esc(b == null ? 'sınama yok · ' + bAlt : bAlt) + '</small></div>';
    return h + '</div></section>';
  }

  // ───────────── Kayıtlar sekmesi ─────────────
  function kartVeriYazisi(k) {
    const p = [C.sureYazisi(k.sureSn) + ' çalışıldı'];
    if (k.miktar != null) p.push(C.miktarYazisi(k.miktar, k.birim));
    const s = C.siraliSinamalar(k);
    if (s.length === 1) {
      const x = s[0];
      if (x.sureSn > 0) p.push(C.sureYazisi(x.sureSn) + ' sınandı');
      if (C.sonucluMu(x)) p.push(x.dogru + '/' + x.toplam + ' doğru');
      else if (!(x.sureSn > 0)) p.push('sınandı');
    } else if (s.length > 1) {
      const son = s.slice().reverse().find(C.sonucluMu);
      if (son) p.push('son sınama ' + son.dogru + '/' + son.toplam + ' doğru');
    }
    return p.join(' · ');
  }

  function kayitKarti(k, dersGoster) {
    const o = C.kayitOzeti(k);
    const ad = dersAdi(k.dersId);
    const baslik = dersGoster ? (ad || 'Ders yazılmadı') : (k.konu || 'Konu yazılmadı');
    const eksik = dersGoster ? !ad : !k.konu;
    let h = '<button class="kayit-kart" data-eylem="kart-ac" data-id="' + esc(k.id) + '">' +
      '<div class="kk-ust"><b class="' + (eksik ? 'eksik' : '') + '">' + esc(baslik) + '</b>' +
      '<span class="rozet' + (o.sinamaSayisi ? ' sinandi' : '') + '">' + C.sinandiYazisi(o.sinamaSayisi) + '</span></div>';
    if (dersGoster) h += '<div class="kk-konu' + (k.konu ? '' : ' eksik') + '">' + esc(k.konu || 'Konu yazılmadı') + '</div>';
    h += '<div class="kk-veri">' + esc(kartVeriYazisi(k)) + '</div>';
    if (o.ozu) h += '<div class="kk-ozu">' + IKON.hedef + '<span>' + esc(C.ozuYazisi(k, o.ozu.dogru)) + '</span></div>';
    return h + '</button>';
  }

  function gunGruplari(liste, dersGoster) {
    if (!liste.length) return '';
    const g = bugun();
    let h = '', son = null;
    for (const k of siraliKayitlar(liste)) {
      if (k.gun !== son) {
        son = k.gun;
        h += '<h3 class="gun-bas">' + esc(C.tarihYazisi(k.gun, { bugun: g, goreli: true, gunAdi: C.gunFarki(k.gun, g) > 1 })) + '</h3>';
      }
      h += kayitKarti(k, dersGoster);
    }
    return h;
  }

  function cizKayitlar() {
    if (kayitlarDers && !dersBul(kayitlarDers)) kayitlarDers = null;
    if (kayitlarDers) return cizDersSayfasi(kayitlarDers);
    let h = ustBaslik('Kayıtlar', veri.kayitlar.length ? veri.kayitlar.length + ' kart · ' + veri.dersler.length + ' ders' : 'Dersler ve kartlar');
    h += '<div class="dugmeler iki"><button class="btn ikincil" data-eylem="ders-olustur">' + IKON.arti + 'Ders oluştur</button>' +
      '<button class="btn birincil" data-eylem="yeni-kayit">' + IKON.saat + 'Yeni kayıt</button></div>';
    const dersler = siraliDersler();
    h += '<section class="bolum"><div class="bolum-bas"><h2>Dersler</h2><span>' + (dersler.length ? dersler.length + ' ders' : '') + '</span></div>';
    if (!dersler.length) h += '<div class="bos-kutu"><b>Henüz ders yok</b>Ders oluştur\'a dokun ya da ilk kartta dersin adını yaz.</div>';
    else {
      h += '<div class="liste">' + dersler.map(d => {
        const o = C.dersOzeti(veri.kayitlar, d.id);
        const alt = o.kayitSayisi ? [o.kayitSayisi + ' kart', C.sureYazisi(o.toplamSn, true), o.basari != null ? 'başarı %' + o.basari : ''].filter(Boolean).join(' · ') : 'Henüz kart yok';
        return '<button class="ders-sira" data-eylem="ders-ac" data-id="' + esc(d.id) + '"><span class="ders-harf">' + harf(d.ad) + '</span>' +
          '<span class="metin"><b>' + esc(d.ad) + '</b><small>' + esc(alt) + '</small></span>' + IKON.ileri + '</button>';
      }).join('') + '</div>';
    }
    h += '</section><section class="bolum"><div class="bolum-bas"><h2>Kartlar</h2><span>' + (veri.kayitlar.length ? veri.kayitlar.length + ' kart' : '') + '</span></div>';
    h += veri.kayitlar.length ? '<div class="liste">' + gunGruplari(veri.kayitlar, true) + '</div>'
      : '<div class="bos-kutu"><b>Henüz kart yok</b>Ders sekmesinde daireye dokunarak ilk çalışmanı başlat ya da süreyi elle gir.</div>';
    $('#sayfa-kayitlar').innerHTML = h + '</section>';
  }

  function cizDersSayfasi(id) {
    const d = dersBul(id);
    const liste = veri.kayitlar.filter(k => k.dersId === id);
    const o = C.dersOzeti(veri.kayitlar, id);
    let h = '<header class="ust geri"><button class="ikon-btn" data-eylem="ders-kapat" aria-label="Kayıtlara dön">' + IKON.geri + '</button>' +
      '<div class="ust-yazi"><h1>' + esc(d.ad) + '</h1><p>' + (o.kayitSayisi ? o.kayitSayisi + ' kart' : 'Henüz kart yok') + '</p></div>' +
      '<button class="ikon-btn" data-eylem="ders-adlandir" aria-label="Dersin adını değiştir">' + IKON.kalem + '</button>' +
      '<button class="ikon-btn tehlike" data-eylem="ders-sil" aria-label="Dersi sil">' + IKON.cop + '</button></header>';
    h += '<div class="ozet-izgara">' +
      '<div class="ozet-hucre"><span>Toplam süre</span><b>' + esc(C.sureYazisi(o.toplamSn, true)) + '</b><small>çalışma</small></div>' +
      '<div class="ozet-hucre"><span>Son çalışma</span><b>' + esc(o.sonGun ? C.tarihYazisi(o.sonGun, { bugun: bugun(), goreli: true }) : '—') + '</b><small>' + o.kayitSayisi + ' kart</small></div>' +
      '<div class="ozet-hucre"><span>Başarı</span><b>' + (o.basari != null ? '%' + o.basari : '—') + '</b><small>ilk sınamalar</small></div>' +
      '<div class="ozet-hucre"><span>Saatte doğru</span><b>' + (o.saatlikDogru != null ? C.ondalik(o.saatlikDogru, 0) : '—') + '</b><small>çalışma saati başına</small></div></div>';
    h += '<div class="dugmeler"><button class="btn birincil genis" data-eylem="ders-yeni-kayit">' + IKON.saat + 'Yeni kayıt</button></div>';
    h += '<section class="bolum"><div class="bolum-bas"><h2>Kartlar</h2></div>';
    h += liste.length ? '<div class="liste">' + gunGruplari(liste, false) + '</div>'
      : '<div class="bos-kutu"><b>Bu derste kart yok</b>Yeni kayıt\'a dokun; sayaç durunca ders kendiliğinden yazılır.</div>';
    $('#sayfa-kayitlar').innerHTML = h + '</section>';
  }

  // ───────────── Takvim sekmesi ─────────────
  function gunSuresiYazisi(sn) {
    if (sn <= 0) return '';
    const dk = Math.round(sn / 60);
    return dk < 60 ? (dk || '<1') + ' dk' : C.ondalik(dk / 60, 1) + ' sa';
  }

  function cizTakvim() {
    const g = bugun();
    if (!takvimAy) { const t = C.gunTarihi(g); takvimAy = { yil: t.getFullYear(), ay: t.getMonth() }; }
    if (!takvimGun) takvimGun = g;
    const t = C.gunToplamlari(veri.kayitlar);
    const hucreler = C.ayIzgarasi(takvimAy.yil, takvimAy.ay);
    let ayGun = 0, aySn = 0;
    const izgara = hucreler.map(x => {
      if (!x) return '<span class="bosluk"></span>';
      const gv = t[x];
      const sn = C.sayilanSn(gv, veri.ayar);
      const hedef = C.gununHedefi(veri.hedefGecmis, x);
      const tamam = sn > 0 && hedef && sn >= hedef.sureDk * 60;
      if (sn > 0) { ayGun++; aySn += sn; }
      const cls = ['gun', tamam ? 'tamam' : sn > 0 ? 'kismi' : '', gv && gv.sinamalar.length ? 'sinama-var' : '', x === g ? 'bugun' : '', x === takvimGun ? 'secili' : '', x > g ? 'gelecek' : ''].join(' ');
      return '<button class="' + cls + '" data-eylem="gun-sec" data-gun="' + x + '" aria-label="' + esc(C.tarihYazisi(x) + (sn ? ', ' + C.sureYazisi(sn) : '')) + '">' +
        '<span class="g-no">' + C.gunTarihi(x).getDate() + '</span><span class="g-sure">' + gunSuresiYazisi(sn) + '</span></button>';
    }).join('');
    let h = ustBaslik('Takvim', 'Hangi gün neyi ne kadar çalıştın');
    h += '<div class="kart"><div class="ay-bas"><button class="ikon-btn" data-eylem="ay" data-fark="-1" aria-label="Önceki ay">' + IKON.geri + '</button>' +
      '<b>' + C.AYLAR[takvimAy.ay] + ' ' + takvimAy.yil + '</b>' +
      '<button class="ikon-btn" data-eylem="ay" data-fark="1" aria-label="Sonraki ay">' + IKON.ileri + '</button></div>' +
      '<div class="ay-ozet">' + (ayGun ? ayGun + ' gün · ' + esc(C.sureYazisi(aySn)) : 'Bu ay çalışma yok') + '</div>' +
      '<div class="gun-adlari">' + C.GUN_KISA.map(x => '<span>' + x + '</span>').join('') + '</div>' +
      '<div class="izgara">' + izgara + '</div>' +
      '<div class="takvim-aciklama"><span><i class="a-tamam"></i>hedef tamam</span><span><i class="a-kismi"></i>çalışıldı</span><span><i class="a-sinama"></i>sınama</span></div></div>';
    h += gunAyrintisi(takvimGun, t);
    $('#sayfa-takvim').innerHTML = h;
  }

  function gunAyrintisi(gun, t) {
    const gv = t[gun];
    const sn = C.sayilanSn(gv, veri.ayar);
    const hedef = C.gununHedefi(veri.hedefGecmis, gun);
    let ust = sn ? C.sureYazisi(sn, true) : '';
    if (sn && hedef) ust += sn >= hedef.sureDk * 60 ? ' · hedef tamam' : ' · hedef ' + hedef.sureDk + ' dk';
    let h = '<section class="bolum"><div class="bolum-bas"><h2>' + esc(C.tarihYazisi(gun, { gunAdi: true, bugun: bugun() })) + '</h2><span>' + esc(ust) + '</span></div>';
    if (!gv) return h + '<div class="bos-kutu">Bu gün çalışma yok.</div></section>';
    const kalemler = [];
    for (const k of gv.calismalar) kalemler.push({ zaman: k.baslangic || k.olusturma || 0, html: gunKalemi(k, null) });
    for (const x of gv.sinamalar) {
      const z = x.sinama.baslangic || (x.kayit.baslangic ? x.kayit.baslangic + x.kayit.sureSn * 1000 + 1 : (x.kayit.olusturma || 0) + 1);
      kalemler.push({ zaman: z, html: gunKalemi(x.kayit, x.sinama) });
    }
    kalemler.sort((a, b) => a.zaman - b.zaman);
    return h + '<div class="liste">' + kalemler.map(x => x.html).join('') + '</div></section>';
  }

  function gunKalemi(k, s) {
    const ad = [dersAdi(k.dersId), k.konu].filter(Boolean).join(' · ') || 'Ders yazılmadı';
    if (!s) {
      const alt = [k.miktar != null ? C.miktarYazisi(k.miktar, k.birim) : '', C.sinandiYazisi((k.sinamalar || []).length)].filter(Boolean).join(' · ');
      return '<button class="gun-kalem" data-eylem="kart-ac" data-id="' + esc(k.id) + '"><span class="gk-ikon">' + IKON.saat + '</span>' +
        '<span class="metin"><b>' + esc(ad) + '</b><small>Çalışma · ' + esc(alt) + '</small></span><span class="sag">' + esc(C.sureYazisi(k.sureSn, true)) + '</span></button>';
    }
    const sonuc = C.sonucluMu(s) ? s.dogru + '/' + s.toplam + ' doğru' : 'sonuç yazılmadı';
    return '<button class="gun-kalem sinama" data-eylem="kart-ac" data-id="' + esc(k.id) + '"><span class="gk-ikon">' + IKON.soru + '</span>' +
      '<span class="metin"><b>' + esc(ad) + '</b><small>Sınama · ' + esc(sonuc) + '</small></span><span class="sag">' + esc(s.sureSn ? C.sureYazisi(s.sureSn, true) : 'süresiz') + '</span></button>';
  }

  // ───────────── Ayarlar sekmesi ─────────────
  const SURE_AYARLARI = [
    { yol: 'sure.baslangicDk', ad: 'Başlangıç süresi', not: 'İlk hedef. Basamak inerken bunun altına inilmez.', birim: 'dk' },
    { yol: 'sure.esikDk', ad: 'Eşik', not: 'Hedef bu süreye kadar küçük, sonra büyük adımla artar.', birim: 'dk', adim: 5 },
    { yol: 'sure.artisAltDk', ad: 'Eşiğe kadar artış', birim: 'dk' },
    { yol: 'sure.artisUstDk', ad: 'Eşikten sonra artış', birim: 'dk' },
    { yol: 'sure.artirGun', ad: 'Artırmak için gereken gün', not: '7 günün en az bu kadarında günlük hedef tamamlanmalı.', birim: 'gün' },
    { yol: 'sure.inGun', ad: 'Basamak inmek için en çok', not: 'En çok bu kadar gün tamamlandıysa bir basamak inilir; arada aynı kalınır.', birim: 'gün' },
  ];
  const MIKTAR_AYARLARI = [
    { yol: 'miktar.artisYuzde', ad: 'Artış', not: 'Öneri bu oranda artar (30 → 33).', birim: '%', once: true },
    { yol: 'miktar.artirGun', ad: 'Artırmak için gereken gün', not: '7 günün en az bu kadarında saatlik miktar hedefi tutmalı.', birim: 'gün' },
    { yol: 'miktar.platoHafta', ad: 'Plato', not: 'Miktar ölçüldüğü hâlde bu kadar değerlendirme üst üste artmazsa süreyi artırmak önerilir.', birim: 'hafta' },
  ];
  const BASARI_AYARLARI = [
    { yol: 'basari.alt', ad: 'Alt sınır', not: 'İlk sınamaların başarısı bunun altındaysa miktar artırılmaz.', birim: '%', once: true },
    { yol: 'basari.ust', ad: 'Üst sınır', not: 'Bunun üstündeyse sorular kolay olabilir.', birim: '%', once: true },
  ];

  function degerYazisi(v, birim, once) { return once ? birim + v : v + ' ' + birim; }
  function adimci(eylem, yol, yazi, azDis, cokDis) {
    return '<div class="adimci"><button class="a-btn" data-eylem="' + eylem + '" data-yol="' + yol + '" data-fark="-1" aria-label="Azalt"' + (azDis ? ' disabled' : '') + '>−</button>' +
      '<button class="deger" data-eylem="' + eylem + '-yaz" data-yol="' + yol + '">' + esc(yazi) + '</button>' +
      '<button class="a-btn" data-eylem="' + eylem + '" data-yol="' + yol + '" data-fark="1" aria-label="Artır"' + (cokDis ? ' disabled' : '') + '>+</button></div>';
  }
  function sayiSirasi(t) {
    const v = C.ayarOku(veri.ayar, t.yol);
    const s = C.AYAR_SINIRLARI[t.yol];
    return '<div class="ayar-sira"><span class="metin"><b>' + esc(t.ad) + '</b>' + (t.not ? '<small>' + esc(t.not) + '</small>' : '') + '</span>' +
      adimci('ayar', t.yol, degerYazisi(v, t.birim, t.once), v <= s[0], v >= s[1]) + '</div>';
  }
  function anahtarSirasi(yol, ad, not) {
    const v = C.ayarOku(veri.ayar, yol);
    return '<label class="ayar-sira"><span class="metin"><b>' + esc(ad) + '</b>' + (not ? '<small>' + esc(not) + '</small>' : '') + '</span>' +
      '<input type="checkbox" class="anahtar" data-ayar="' + yol + '"' + (v ? ' checked' : '') + '></label>';
  }

  function cizAyarlar() {
    const a = veri.ayar, hd = veri.hedef;
    let h = ustBaslik('Ayarlar', 'Konuştuğumuz sayılar; hepsi değişebilir');
    h += '<section class="bolum"><div class="bolum-bas"><h2>Süre hedefi</h2></div><div class="ayar-kutu">' +
      '<div class="ayar-sira"><span class="metin"><b>Günlük hedef</b><small>Şu anki hedef. Değiştirirsen hafta bugünden yeniden başlar.</small></span>' +
      adimci('hedef', 'sureDk', hd.sureDk + ' dk', hd.sureDk <= 1, false) + '</div>' +
      SURE_AYARLARI.map(sayiSirasi).join('') +
      anahtarSirasi('sure.zorlukHesaba', 'Zorluk puanını hesaba kat', 'Tamamlanan günlerde "zor" işaretli çalışmalar çoğunluktaysa süre artmaz.') +
      anahtarSirasi('sure.sinamaSayilsin', 'Sınama süresi de sayılsın', 'Sınamaya ayırdığın süre de günlük süreye eklenir.') +
      anahtarSirasi('sure.hedefTitret', 'Hedef dolunca titret', 'Sayaç açıkken günlük hedefe ulaşınca telefon bir kez titrer.') +
      '</div><p class="ayar-not">Öneri: ' + esc(C.dkYazisi(a.sure.esikDk)) + 'ya kadar +' + a.sure.artisAltDk + ' dk, sonra +' + a.sure.artisUstDk + ' dk. ' +
      a.sure.artirGun + '–7 gün artır, ' + (a.sure.inGun + 1) + '–' + (a.sure.artirGun - 1) + ' gün aynı kal, 0–' + a.sure.inGun + ' gün bir basamak in.</p></section>';
    const bl = birimler();
    h += '<section class="bolum"><div class="bolum-bas"><h2>Miktar hedefi</h2></div><div class="ayar-kutu">' +
      '<div class="ayar-sira dikey"><span class="metin"><b>Birim</b><small>Yalnızca bu birimle yazılan çalışmalar miktar hedefine sayılır.</small></span>' +
      '<input id="ayar-birim" class="girdi" value="' + esc(a.miktar.birim) + '" maxlength="30" autocomplete="off" enterkeyhint="done">' +
      '<div class="cipler">' + bl.map(b => '<button class="cip" data-eylem="ayar-birim-cip" data-deger="' + esc(b) + '" aria-pressed="' + C.birimAyni(b, a.miktar.birim) + '"><span>' + esc(b) + '</span></button>').join('') + '</div></div>' +
      '<div class="ayar-sira"><span class="metin"><b>Saatlik hedef</b><small>Bir saatte yapılacak miktar. Değiştirirsen hafta bugünden yeniden başlar.</small></span>' +
      adimci('hedef', 'miktar', hd.miktar + ' ' + a.miktar.birim, hd.miktar <= 1, false) + '</div>' +
      MIKTAR_AYARLARI.map(sayiSirasi).join('') + '</div></section>';
    h += '<section class="bolum"><div class="bolum-bas"><h2>Başarı bandı</h2><span>%' + a.basari.alt + '–' + a.basari.ust + '</span></div><div class="ayar-kutu">' +
      BASARI_AYARLARI.map(sayiSirasi).join('') + '</div></section>';
    h += '<section class="bolum"><div class="bolum-bas"><h2>Değerlendirme</h2></div><div class="ayar-kutu">' +
      anahtarSirasi('tekSeferde', 'Bir seferde tek şeyi artır', 'Süre ve miktar aynı hafta artabiliyorsa yalnızca biri önerilir (sırayla).') +
      '<button class="ayar-sira" data-eylem="nasil"><span class="metin"><b>Nasıl çalışır?</b><small>Kurallar ve dayandığı bilimsel çalışmalar</small></span>' + IKON.ileri + '</button></div></section>';
    h += '<section class="bolum"><div class="bolum-bas"><h2>Görünüm</h2></div><div class="segment">' +
      [['sistem', 'Telefona göre'], ['gunduz', 'Gündüz'], ['gece', 'Gece']].map(x =>
        '<button data-eylem="tema" data-deger="' + x[0] + '" aria-pressed="' + (a.tema === x[0]) + '">' + x[1] + '</button>').join('') + '</div></section>';
    h += '<section class="bolum"><div class="bolum-bas"><h2>Kayıtlar</h2></div><div class="ayar-kutu">' +
      '<button class="ayar-sira" data-eylem="yedek-paylas"><span class="metin"><b>Yedeği paylaş</b><small>Bütün kayıtlar bir yazı olarak paylaşılır (ör. kendine WhatsApp\'tan gönder).</small></span>' + IKON.ileri + '</button>' +
      '<button class="ayar-sira" data-eylem="yedek-yukle"><span class="metin"><b>Yedekten geri yükle</b><small>Paylaştığın yedek yazısını yapıştır.</small></span>' + IKON.ileri + '</button>' +
      '<button class="ayar-sira tehlikeli" data-eylem="hepsini-sil"><span class="metin"><b>Bütün kayıtları sil</b><small>Dersler, kartlar ve değerlendirmeler silinir; ayarlar kalır.</small></span></button></div>' +
      '<p class="ayar-not">Kayıtlar yalnızca bu telefonda tutulur. Uygulamanın internet izni yoktur.</p></section>';
    h += '<section class="bolum"><div class="bolum-bas"><h2>Hakkında</h2></div><div class="ayar-kutu">' +
      '<button class="ayar-sira" data-eylem="yenilikler"><span class="metin"><b>Yenilikler</b><small>Bu sürümde neler var</small></span>' + IKON.ileri + '</button></div>' +
      '<p class="hakkinda">Ders Verimi ' + esc(surum()) + ' · SRA Atölye</p></section>';
    $('#sayfa-ayarlar').innerHTML = h;
  }

  /** Saatlik oran: 10 ve üstü tam sayı, altı bir ondalık */
  function oranYazisi(x) { return C.ondalik(x, x >= 10 ? 0 : 1); }

  function surum() { return kopru('surum') || YENILIKLER[0].v; }

  // ───────────── Tam ekran sayfalar ─────────────
  function tabakaAc(t) {
    tostGizle();
    tabakalar.push(t);
    cizTabaka();
  }
  function tabakaKapat() {
    tabakalar.pop();
    cizTabaka();
    ciz();
  }
  function tabakalariKapat() {
    tabakalar = [];
    cizTabaka();
  }
  function ustTabaka() { return tabakalar[tabakalar.length - 1] || null; }

  function cizTabaka() {
    const el = $('#tabaka');
    const t = ustTabaka();
    if (!t) {
      el.classList.remove('acik');
      el.hidden = true;
      el.innerHTML = '';
      sonCizilenTabaka = null;
      kilitGuncelle();
      return;
    }
    const ayni = sonCizilenTabaka === t;
    const eskiKaydirma = ayni && el.querySelector('.t-govde') ? el.querySelector('.t-govde').scrollTop : 0;
    const r = ({ form: formSayfasi, sinamaForm: sinamaFormSayfasi, kart: kartSayfasi, degerlendirme: degerlendirmeSayfasi, nasil: nasilSayfasi })[t.tur](t);
    if (!r) { tabakalar.pop(); cizTabaka(); return; }
    el.innerHTML = '<div class="t-ust"><button class="ikon-btn" data-eylem="tabaka-kapat" aria-label="Geri">' + IKON.geri + '</button><h2>' + r.baslik + '</h2>' + (r.sag || '') + '</div>' +
      '<div class="t-govde">' + r.govde + '</div>' + (r.alt ? '<div class="t-alt">' + r.alt + '</div>' : '');
    el.dataset.tur = t.tur;
    if (el.hidden) {
      el.hidden = false;
      void el.offsetWidth;
    }
    el.classList.add('acik');
    if (eskiKaydirma) el.querySelector('.t-govde').scrollTop = eskiKaydirma;
    sonCizilenTabaka = t;
    kilitGuncelle();
    if (r.sonra) r.sonra();
  }

  // ── Çalışma kartı formu ──
  function sureGirdileri(sn) {
    const dk = Math.round(sn / 60);
    return { saat: Math.floor(dk / 60), dk: dk % 60 };
  }
  function formSayfasi(t) {
    const k = t.kayitId ? kayitBul(t.kayitId) : null;
    if (t.kayitId && !k) return null;
    const v = k || { gun: t.gun || bugun(), sureSn: 0, dersId: t.dersId || null, konu: '', miktar: null, birim: varsayilanBirim(t.dersId), zorluk: null };
    const s = sureGirdileri(v.sureSn);
    if (t.ilk == null) t.ilk = s;
    const ad = dersAdi(v.dersId);
    const dersCipleri = siraliDersler().slice(0, 8);
    const sureAlani = '<div class="alan"><div class="alan-bas">Süre' + (t.sayac ? '<small>sayaçla ölçüldü, düzeltebilirsin</small>' : '') + '</div>' +
      '<div class="girdi-sira"><input id="f-saat" class="girdi sayi" inputmode="numeric" maxlength="2" value="' + s.saat + '" aria-label="Saat"><span class="ek">sa</span>' +
      '<input id="f-dk" class="girdi sayi" inputmode="numeric" maxlength="3" value="' + s.dk + '" aria-label="Dakika"><span class="ek">dk</span></div></div>' +
      '<label class="alan"><div class="alan-bas">Tarih</div><input id="f-gun" class="girdi" type="date" value="' + esc(v.gun) + '" max="' + bugun() + '"></label>';
    let g = '';
    if (t.sayac) {
      g += '<div class="ozet-bant">' + IKON.saat + '<div><b>' + esc(C.sureYazisi(v.sureSn)) + ' çalıştın</b><small>' + esc(C.tarihYazisi(v.gun, { gunAdi: true })) +
        (t.molaSn ? ' · ' + esc(C.sureYazisi(t.molaSn)) + ' mola süreye sayılmadı' : '') + '</small></div></div>';
    }
    if (!t.sayac) g += sureAlani;
    g += '<label class="alan"><div class="alan-bas">Ders</div><input id="f-ders" class="girdi" value="' + esc(ad) + '" placeholder="örnek: Coğrafya" maxlength="60" autocomplete="off" enterkeyhint="next"></label>';
    g += '<div class="cipler" id="f-ders-cipler">' + dersCipleri.map(d => '<button class="cip" data-eylem="f-ders-cip" data-deger="' + esc(d.ad) + '" aria-pressed="' + (d.id === v.dersId) + '"><span>' + esc(d.ad) + '</span></button>').join('') + '</div>';
    g += '<label class="alan"><div class="alan-bas">Konu</div><input id="f-konu" class="girdi" value="' + esc(v.konu) + '" placeholder="örnek: İklim tipleri" maxlength="120" autocomplete="off" enterkeyhint="next"></label>';
    g += '<div class="cipler" id="f-konu-cipler">' + konuCipleri(v.dersId, v.konu) + '</div>';
    g += '<div class="alan"><div class="alan-bas">Miktar<small>isteğe bağlı</small></div>' +
      '<div class="girdi-sira"><input id="f-miktar" class="girdi sayi genis" inputmode="decimal" value="' + (v.miktar != null ? esc(C.ondalik(v.miktar, 2)) : '') + '" placeholder="örnek: 30" aria-label="Miktar">' +
      '<input id="f-birim" class="girdi" value="' + esc(v.birim || '') + '" placeholder="birim" maxlength="30" aria-label="Birim"></div>' +
      '<div class="cipler" id="f-birim-cipler">' + birimler().map(b => '<button class="cip" data-eylem="f-birim-cip" data-deger="' + esc(b) + '" aria-pressed="' + C.birimAyni(b, v.birim) + '"><span>' + esc(b) + '</span></button>').join('') + '</div></div>';
    if (!k || t.yeni) {
      g += '<div class="alan"><div class="alan-bas">Başarı<small>isteğe bağlı</small></div>' +
        '<div class="girdi-sira"><input id="f-dogru" class="girdi sayi genis" inputmode="numeric" placeholder="doğru" aria-label="Doğru sayısı"><span class="ek">/</span>' +
        '<input id="f-toplam" class="girdi sayi genis" inputmode="numeric" placeholder="toplam" aria-label="Toplam soru"><span class="yuzde-rozet" id="f-yuzde"></span></div>' +
        '<p class="form-not">Sonra kartın üstündeki <b>Sına</b> ile süresiyle birlikte de ölçebilirsin.</p></div>';
    }
    g += '<div class="alan"><div class="alan-bas">Nasıldı?<small>isteğe bağlı</small></div><div class="secim3" id="f-zorluk">' +
      [['kolay', 'Kolay'], ['orta', 'Orta'], ['zor', 'Zor']].map(x => '<button data-eylem="f-zorluk" data-deger="' + x[0] + '" aria-pressed="' + (v.zorluk === x[0]) + '">' + x[1] + '</button>').join('') + '</div></div>';
    if (t.sayac) g += sureAlani;
    g += '<p class="form-hata" id="f-hata"></p>';
    const baslik = t.sayac ? 'Çalışma kaydı' : k ? 'Kartı düzenle' : 'Elle kayıt';
    return {
      baslik,
      sag: k ? '<button class="ikon-btn tehlike" data-eylem="kart-sil" data-id="' + esc(k.id) + '" aria-label="Kartı sil">' + IKON.cop + '</button>' : '',
      govde: g,
      alt: '<button class="btn birincil" data-eylem="form-kaydet">Kaydet</button>',
    };
  }
  function konuCipleri(dersId, konu) {
    const secili = C.normal(konu);
    return sonKonular(dersId).map(x => '<button class="cip" data-eylem="f-konu-cip" data-deger="' + esc(x) + '" aria-pressed="' + (C.normal(x) === secili) + '"><span>' + esc(x) + '</span></button>').join('');
  }
  function formDersDegisti() {
    const ad = $('#f-ders').value;
    const d = dersAdla(ad);
    document.querySelectorAll('#f-ders-cipler .cip').forEach(c => c.setAttribute('aria-pressed', String(C.normal(c.dataset.deger) === C.normal(ad) && !!ad.trim())));
    $('#f-konu-cipler').innerHTML = konuCipleri(d ? d.id : null, $('#f-konu').value);
    const b = $('#f-birim');
    if (d && b && !b.dataset.elle) {
      b.value = varsayilanBirim(d.id);
      formBirimDegisti();
    }
  }
  function formBirimDegisti() {
    const b = $('#f-birim').value;
    document.querySelectorAll('#f-birim-cipler .cip').forEach(c => c.setAttribute('aria-pressed', String(C.birimAyni(c.dataset.deger, b))));
  }
  function formYuzde() {
    const y = $('#f-yuzde');
    if (!y) return;
    const d = sayiOku($('#f-dogru').value), t = sayiOku($('#f-toplam').value);
    y.textContent = d != null && t > 0 && d >= 0 && d <= t ? '%' + C.yuzde(d, t) : '';
  }
  function formHata(m, alan) {
    $('#f-hata').textContent = m;
    document.querySelectorAll('#tabaka .girdi.hatali').forEach(x => x.classList.remove('hatali'));
    if (alan && $(alan)) { $(alan).classList.add('hatali'); $(alan).focus(); }
    return false;
  }

  function formKaydet() {
    const t = ustTabaka();
    let k = t.kayitId ? kayitBul(t.kayitId) : null;
    const saat = tamSayi($('#f-saat').value), dk = tamSayi($('#f-dk').value);
    let sureSn = (saat * 60 + dk) * 60;
    if (k && saat === t.ilk.saat && dk === t.ilk.dk) sureSn = k.sureSn; // değiştirilmediyse saniyesi korunur
    if (sureSn <= 0) return formHata('Çalışma süresini yaz.', '#f-dk');
    if (sureSn > 24 * 3600) return formHata('Süre 24 saati geçemez.', '#f-saat');
    const gun = $('#f-gun').value;
    if (!C.gecerliGun(gun)) return formHata('Tarihi seç.', '#f-gun');
    if (gun > bugun()) return formHata('Tarih bugünden sonra olamaz.', '#f-gun');
    const miktar = sayiOku($('#f-miktar').value);
    if (Number.isNaN(miktar) || (miktar != null && miktar < 0)) return formHata('Miktarı sayı olarak yaz.', '#f-miktar');
    let dogru = null, toplam = null;
    if ($('#f-dogru')) {
      dogru = sayiOku($('#f-dogru').value);
      toplam = sayiOku($('#f-toplam').value);
      if (Number.isNaN(dogru) || Number.isNaN(toplam)) return formHata('Başarıyı sayı olarak yaz.', '#f-dogru');
      if ((dogru == null) !== (toplam == null)) return formHata('Doğru sayısını ve toplam soruyu birlikte yaz.', dogru == null ? '#f-dogru' : '#f-toplam');
      if (toplam != null && toplam <= 0) return formHata('Toplam soru sıfırdan büyük olmalı.', '#f-toplam');
      if (dogru != null && dogru > toplam) return formHata('Doğru sayısı toplamdan büyük olamaz.', '#f-dogru');
    }
    const ad = $('#f-ders').value.trim();
    let dersId = null;
    if (ad) dersId = (dersAdla(ad) || dersOlustur(ad)).id;
    const zorlukBtn = document.querySelector('#f-zorluk button[aria-pressed="true"]');
    const simdi = Date.now();
    const yeni = !k;
    if (!k) {
      k = C.kayitDuzelt({ id: kimlik('k'), gun, sureSn, elle: true, olusturma: simdi }, bugun());
      veri.kayitlar.push(k);
    }
    k.dersId = dersId;
    k.konu = $('#f-konu').value.trim().slice(0, 120);
    k.gun = gun;
    k.sureSn = sureSn;
    k.miktar = miktar == null ? null : Math.round(miktar * 100) / 100;
    k.birim = $('#f-birim').value.trim().slice(0, 30);
    k.zorluk = zorlukBtn ? zorlukBtn.dataset.deger : null;
    if (dogru != null) k.sinamalar.push(C.sinamaDuzelt({ id: kimlik('s'), gun, sureSn: 0, elle: true, dogru, toplam }, gun));
    k.guncelleme = simdi;
    kaydet();
    const id = k.id;
    tabakaKapat();
    if (yeni || t.sayac) tost('Kart kaydedildi.', { ad: 'Aç', f: () => kartAc(id) });
    else tost('Kart güncellendi.');
  }

  // ── Sınama formu ──
  function sinamaFormSayfasi(t) {
    const k = kayitBul(t.kayitId);
    if (!k) return null;
    const s = t.sinamaId ? k.sinamalar.find(x => x.id === t.sinamaId) : null;
    if (t.sinamaId && !s) return null;
    const v = s || { gun: bugun(), sureSn: 0, dogru: null, toplam: null };
    const sg = sureGirdileri(v.sureSn);
    if (t.ilk == null) t.ilk = sg;
    const ad = [dersAdi(k.dersId), k.konu].filter(Boolean).join(' · ') || 'Ders yazılmadı';
    let g = '';
    if (t.sayac) {
      g += '<div class="ozet-bant sinama">' + IKON.soru + '<div><b>' + esc(C.sureYazisi(v.sureSn)) + ' sınadın</b><small>' + esc(ad) + '</small></div></div>';
    } else {
      g += '<div class="kart-bas"><div class="ders">' + esc(dersAdi(k.dersId) || 'Ders yazılmadı') + '</div><h3 class="' + (k.konu ? '' : 'eksik') + '">' + esc(k.konu || 'Konu yazılmadı') + '</h3></div>';
    }
    g += '<div class="alan"><div class="alan-bas">Sonuç</div>' +
      '<div class="girdi-sira"><input id="f-dogru" class="girdi sayi genis" inputmode="numeric" value="' + (v.dogru != null ? v.dogru : '') + '" placeholder="doğru" aria-label="Doğru sayısı"><span class="ek">/</span>' +
      '<input id="f-toplam" class="girdi sayi genis" inputmode="numeric" value="' + (v.toplam != null ? v.toplam : '') + '" placeholder="toplam" aria-label="Toplam soru"><span class="yuzde-rozet" id="f-yuzde"></span></div>' +
      '<p class="form-not">Örnek: 30 soruda 25 doğru → 25 / 30.</p></div>';
    g += '<div class="alan"><div class="alan-bas">Sınama süresi' + (t.sayac ? '<small>sayaçla ölçüldü</small>' : '<small>bilmiyorsan 0 bırak</small>') + '</div>' +
      '<div class="girdi-sira"><input id="f-saat" class="girdi sayi" inputmode="numeric" maxlength="2" value="' + sg.saat + '" aria-label="Saat"><span class="ek">sa</span>' +
      '<input id="f-dk" class="girdi sayi" inputmode="numeric" maxlength="3" value="' + sg.dk + '" aria-label="Dakika"><span class="ek">dk</span></div></div>';
    g += '<label class="alan"><div class="alan-bas">Tarih</div><input id="f-gun" class="girdi" type="date" value="' + esc(v.gun) + '" max="' + bugun() + '"></label>';
    g += '<p class="form-hata" id="f-hata"></p>';
    return {
      baslik: s && !t.sayac ? 'Sınamayı düzenle' : 'Sınama',
      sag: s ? '<button class="ikon-btn tehlike" data-eylem="sinama-sil" aria-label="Sınamayı sil">' + IKON.cop + '</button>' : '',
      govde: g,
      alt: '<button class="btn sina" data-eylem="sinama-kaydet">Kaydet</button>',
      sonra: formYuzde,
    };
  }

  function sinamaKaydet() {
    const t = ustTabaka();
    const k = kayitBul(t.kayitId);
    if (!k) { tabakaKapat(); return; }
    const saat = tamSayi($('#f-saat').value), dk = tamSayi($('#f-dk').value);
    const dogru = sayiOku($('#f-dogru').value), toplam = sayiOku($('#f-toplam').value);
    if (Number.isNaN(dogru) || Number.isNaN(toplam)) return formHata('Sonucu sayı olarak yaz.', '#f-dogru');
    if ((dogru == null) !== (toplam == null)) return formHata('Doğru sayısını ve toplam soruyu birlikte yaz.', dogru == null ? '#f-dogru' : '#f-toplam');
    if (toplam != null && toplam <= 0) return formHata('Toplam soru sıfırdan büyük olmalı.', '#f-toplam');
    if (dogru != null && dogru > toplam) return formHata('Doğru sayısı toplamdan büyük olamaz.', '#f-dogru');
    const gun = $('#f-gun').value;
    if (!C.gecerliGun(gun)) return formHata('Tarihi seç.', '#f-gun');
    if (gun > bugun()) return formHata('Tarih bugünden sonra olamaz.', '#f-gun');
    let s = t.sinamaId ? k.sinamalar.find(x => x.id === t.sinamaId) : null;
    let sureSn = (saat * 60 + dk) * 60;
    if (s && saat === t.ilk.saat && dk === t.ilk.dk) sureSn = s.sureSn;
    if (!s) {
      s = C.sinamaDuzelt({ id: kimlik('s'), gun, sureSn, elle: true }, gun);
      k.sinamalar.push(s);
    }
    s.gun = gun;
    s.sureSn = sureSn;
    s.dogru = dogru == null ? null : Math.round(dogru);
    s.toplam = toplam == null ? null : Math.round(toplam);
    k.guncelleme = Date.now();
    kaydet();
    const id = k.id;
    const sayactan = t.sayac;
    tabakaKapat();
    if (sayactan) tost('Sınama karta kaydedildi.', { ad: 'Kartı aç', f: () => kartAc(id) });
    else tost('Sınama kaydedildi.');
  }

  // ── Kart ayrıntısı ──
  function kartAc(id) {
    if (!kayitBul(id)) return;
    tabakaAc({ tur: 'kart', kayitId: id });
  }
  function kartSayfasi(t) {
    const k = kayitBul(t.kayitId);
    if (!k) return null;
    const o = C.kayitOzeti(k);
    const ad = dersAdi(k.dersId);
    const g = bugun();
    let h = '<div class="kart-bas"><div class="ders">' + esc(ad || 'Ders yazılmadı') + '</div>' +
      '<h3 class="' + (k.konu ? '' : 'eksik') + '">' + esc(k.konu || 'Konu yazılmadı') + '</h3>' +
      '<div class="alt"><span>' + esc(C.tarihYazisi(k.gun, { gunAdi: true, bugun: g })) + '</span>' +
      '<span class="rozet' + (o.sinamaSayisi ? ' sinandi' : '') + '" id="kart-durum">' + C.sinandiYazisi(o.sinamaSayisi) + '</span></div></div>';
    h += '<div class="sina-alan"><button class="btn sina genis" data-eylem="sina">' + IKON.soru + 'Sına</button>' +
      '<button class="bag-btn" data-eylem="sinama-elle">Sonucu süresiz yaz</button></div>';
    h += '<p class="kk-veri" style="margin:12px 4px 0">' + esc(kartVeriYazisi(k)) + '</p>';
    h += '<div class="bilgi-kutu"><h4>Çalışma</h4>' +
      '<div class="bilgi-sira"><span>Süre</span><b>' + esc(C.sureYazisi(k.sureSn)) + '<small>' + (k.elle ? 'elle yazıldı' : 'sayaçla ölçüldü') + '</small></b></div>' +
      '<div class="bilgi-sira"><span>Miktar</span><b>' + (k.miktar != null ? esc(C.miktarYazisi(k.miktar, k.birim)) : '—') +
      (o.saatlikMiktar != null ? '<small>saatte ' + esc(oranYazisi(o.saatlikMiktar)) + ' ' + esc(k.birim) + '</small>' : '') + '</b></div>' +
      '<div class="bilgi-sira"><span>Nasıldı</span><b>' + esc({ kolay: 'Kolay', orta: 'Orta', zor: 'Zor' }[k.zorluk] || '—') + '</b></div></div>';
    const ss = C.siraliSinamalar(k);
    h += '<div class="bilgi-kutu"><h4>Sınamalar</h4>';
    if (!ss.length) h += '<div class="bilgi-sira"><span>Henüz sınanmadı.</span></div>';
    ss.forEach((s, i) => {
      const sonuc = C.sonucluMu(s) ? '<span class="sonuc">' + s.dogru + '/' + s.toplam + '<small>%' + C.yuzde(s.dogru, s.toplam) + '</small></span>' : '<span class="sonuc yok">sonuç yok</span>';
      h += '<button class="sinama-sira" data-eylem="sinama-duzenle" data-id="' + esc(s.id) + '"><span class="metin"><b>' + (i + 1) + '. sınama</b>' +
        '<small>' + esc(C.tarihYazisi(s.gun, { bugun: g, goreli: true })) + ' · ' + esc(s.sureSn ? C.sureYazisi(s.sureSn) : 'süresiz') + '</small></span>' + sonuc + IKON.ileri + '</button>';
    });
    h += '</div>';
    if (o.ozu) {
      h += '<div class="ozu-kutu"><span>Özü</span><b>' + esc(C.ozuYazisi(k, o.ozu.dogru)) + '</b>' +
        '<small>Saatte ' + esc(C.ondalik(o.ozu.saatlik, 0)) + ' doğru · başarı %' + o.ilk.yuzde + '</small>' +
        (o.sonOzu ? '<small>Son sınamada (' + esc(C.tarihYazisi(o.son.gun, { bugun: g, goreli: true })) + '): ' + o.son.dogru + '/' + o.son.toplam + ' doğru · saatte ' + esc(C.ondalik(o.sonOzu.saatlik, 0)) + ' doğru</small>' : '') + '</div>';
    } else {
      h += '<div class="ozu-kutu bos"><span>Özü</span><b>Kartı sınayınca burada çalışmanın özü yazar.</b><small>Örnek: 1 saatlik çalışmada 28 doğru.</small></div>';
    }
    return {
      baslik: 'Kart',
      sag: '<button class="ikon-btn" data-eylem="kart-duzenle" aria-label="Düzenle">' + IKON.kalem + '</button>' +
        '<button class="ikon-btn tehlike" data-eylem="kart-sil" data-id="' + esc(k.id) + '" aria-label="Kartı sil">' + IKON.cop + '</button>',
      govde: h,
    };
  }

  async function kartSil(id) {
    const i = veri.kayitlar.findIndex(k => k.id === id);
    if (i < 0) return;
    const ok = await diyalog({ baslik: 'Kart silinsin mi?', metin: 'Çalışma ve sınamaları silinir.', tamam: 'Sil', tehlike: true });
    if (!ok) return;
    const [k] = veri.kayitlar.splice(i, 1);
    kaydet();
    tabakalar = tabakalar.filter(x => x.kayitId !== id);
    cizTabaka();
    ciz();
    tost('Kart silindi.', { ad: 'Geri al', f: () => { veri.kayitlar.splice(Math.min(i, veri.kayitlar.length), 0, k); kaydet(); ciz(); } });
  }

  // ── Haftalık değerlendirme ──
  function kararRozeti(karar) {
    if (karar === 'artir') return '<span class="rozet iyi">Artabilir</span>';
    if (karar === 'in') return '<span class="rozet sinandi">Bir basamak in</span>';
    if (karar === 'veri-yok') return '<span class="rozet">Ölçülmedi</span>';
    return '<span class="rozet vurgu">Aynı kal</span>';
  }
  function degerlendirmeSayfasi(t) {
    const g = bugun();
    const d = C.haftaDegerlendir(veri, g);
    if (!d.hazir) return null;
    const a = veri.ayar;
    if (t.yeniSure == null) {
      const ilk = C.ilkDegerler(d);
      t.yeniSure = ilk.sureDk;
      t.yeniMiktar = ilk.miktar;
    }
    const s = d.sure, m = d.miktar, b = d.basari;
    let h = '<p class="deg-bas">' + esc(C.aralikYazisi(d.bas, d.son)) + ' · Bunlar öneridir; uymak zorunda değilsin, başka değer de yazabilirsin.</p>';

    // Süre
    const enCok = Math.max(s.hedefDk * 60, ...d.gunler.map(x => x.sn), 1);
    h += '<div class="deg-bolum"><h3>' + IKON.saat.replace('<svg', '<svg width="20" height="20"') + 'Süre' + kararRozeti(s.karar) + '</h3>';
    h += '<div class="gun-cubuk">' + d.gunler.map(x => '<div class="' + (x.tamam ? 'tamam' : '') + '" title="' + esc(C.tarihYazisi(x.gun) + ': ' + C.sureYazisi(x.sn)) + '">' +
      '<i style="height:' + Math.max(4, Math.round((x.sn / enCok) * 56)) + 'px"></i><span>' + C.GUN_IKI[C.haftaGunu(x.gun)] + '</span></div>').join('') + '</div>';
    h += '<p>Günlük hedef ' + esc(C.dkYazisi(s.hedefDk)) + '. 7 günün ' + C.gununde(s.tamamGun) + ' tamamladın.</p>';
    if (s.calisilanGun) h += '<p class="ikincil">Çalıştığın günlerde ortalama ' + esc(C.dkYazisi(s.ortalamaDk)) + (s.kanitDk > s.hedefDk ? '; ' + a.sure.artirGun + ' gün en az ' + esc(C.dkYazisi(s.kanitDk)) + ' çalıştın' : '') + '.</p>';
    let sc;
    if (s.karar === 'artir') sc = 'En az ' + a.sure.artirGun + ' gün tamamladın: hedefi ' + C.sureEk(s.oneriDk * 60, 'e') + ' çıkarabilirsin.';
    else if (s.karar === 'in') sc = 'En çok ' + a.sure.inGun + ' gün tamamladın: bir basamak inip ' + C.sureEk(s.oneriDk * 60, 'e') + ' dönmen önerilir. Yük hafifleyince yeniden çıkarsın.';
    else if (s.sebep === 'zor') sc = 'Yeterli gün tamamladın ama çalışmaların çoğu zor geldi: bu hafta aynı kalman önerilir.';
    else if (s.sebep === 'en-alt') sc = 'En alt seviyedesin: aynı kal. Kısa da olsa her gün oturmaya çalış.';
    else sc = (a.sure.inGun + 1) + '–' + (a.sure.artirGun - 1) + ' gün tamamlandı: aynı kalman önerilir.';
    h += '<p>' + esc(sc) + '</p>';
    h += '<div class="deg-yeni"><span class="etiket">Yeni günlük hedef</span>' + adimci('deg', 'sure', t.yeniSure + ' dk', t.yeniSure <= 1, false) + '</div>';
    const su = C.sureUyarisi(d, t.yeniSure, a);
    if (su) h += '<div class="deg-not uyari">' + esc(su) + '</div>';
    if (d.ikisi && a.tekSeferde && d.onerilen === 'miktar' && t.yeniSure === s.hedefDk) {
      h += '<div class="deg-not">Süre de artabilir (' + esc(C.dkYazisi(s.oneriDk)) + '). Bir seferde tek şey için bu hafta miktar önerildi. <button class="bag-btn" data-eylem="deg-ikisi" data-ne="sure">Süreyi de artır</button></div>';
    }
    h += '</div>';

    // Miktar
    h += '<div class="deg-bolum"><h3>' + IKON.grafik.replace('<svg', '<svg width="20" height="20"') + 'Miktar' + kararRozeti(m.karar) + '</h3>';
    let mc;
    if (m.karar === 'veri-yok') mc = 'Bu hafta "' + m.birim + '" birimiyle miktar yazılmadı; miktar hedefi değerlendirilemedi. Birimi Ayarlar\'dan değiştirebilirsin.';
    else {
      h += '<p>Hedef saatte ' + m.hedef + ' ' + esc(m.birim) + '. ' + m.olculenGun + ' günde ölçüldü, ' + m.tamamGun + ' gün tuttu (ortanca saatte ' + esc(oranYazisi(m.ortanca)) + ').</p>';
      if (m.karar === 'artir') mc = 'Başarı da bantta: saatte ' + m.oneri + ' ' + m.birim + ' yapabilirsin.' + (m.kolay ? ' Başarı %' + a.basari.ust + '\'ın üstünde: sorular kolay olabilir, biraz zorlaştır.' : '');
      else if (m.sebep === 'basari-dusuk') mc = 'Başarı bandın altında: miktarı artırma. Konuyu tekrar et ya da süreyi artır.';
      else if (m.sebep === 'basari-yok') mc = 'Hedef tuttu ama bu hafta sınama yok. Miktarı artırmadan önce başarını ölç.';
      else mc = 'Artırmak için ' + a.miktar.artirGun + ' gün gerekir: aynı kalman önerilir.';
    }
    h += '<p>' + esc(mc) + '</p>';
    h += '<div class="deg-yeni"><span class="etiket">Yeni saatlik hedef</span>' + adimci('deg', 'miktar', t.yeniMiktar + ' ' + m.birim, t.yeniMiktar <= 1, false) + '</div>';
    const mu = C.miktarUyarisi(d, t.yeniMiktar, a);
    if (mu) h += '<div class="deg-not uyari">' + esc(mu) + '</div>';
    if (m.plato && s.karar === 'artir') h += '<div class="deg-not">Miktar ' + m.artmayan + ' değerlendirmedir artmadı (plato). Süreyi artırmak iyi bir seçenek.</div>';
    else if (m.plato) h += '<div class="deg-not">Miktar ' + m.artmayan + ' değerlendirmedir artmadı (plato). Süre hedefini tutturabildiğin hafta süreyi artırmayı düşün.</div>';
    if (d.ikisi && a.tekSeferde && d.onerilen === 'sure' && t.yeniMiktar === m.hedef) {
      h += '<div class="deg-not">Miktar da artabilir (saatte ' + m.oneri + '). Bir seferde tek şey için bu hafta süre önerildi. <button class="bag-btn" data-eylem="deg-ikisi" data-ne="miktar">Miktarı da artır</button></div>';
    }
    if (d.onerilen === 'in' && m.karar === 'artir') h += '<div class="deg-not">Süre inerken miktarı artırmak yükü büyütür; bu hafta aynı tutman önerilir.</div>';
    h += '</div>';

    // Başarı
    const by = b.yuzde == null ? null : Math.round(b.yuzde);
    let bc;
    if (by == null) bc = 'Bu hafta çalıştığın kartlar sınanmadı. Kartı açıp Sına\'ya dokun ya da sonucu yaz.';
    else if (by < a.basari.alt) bc = 'Bandın (%' + a.basari.alt + '–' + a.basari.ust + ') altında. Konuyu tekrar etmek ya da süreyi artırmak iyi gelir.';
    else if (by > a.basari.ust) bc = 'Bandın üstünde: sorular kolay olabilir.';
    else bc = 'Bantta (%' + a.basari.alt + '–' + a.basari.ust + '): öğrenme için iyi bir zorluk.';
    h += '<div class="deg-bolum"><h3>' + IKON.hedef.replace('<svg', '<svg width="20" height="20"') + 'Başarı<span class="rozet' + (by != null && by >= a.basari.alt && by <= a.basari.ust ? ' iyi' : '') + '">' + (by == null ? '—' : '%' + by) + '</span></h3>' +
      '<p>' + esc(bc) + '</p>' + (b.kayit ? '<p class="ikincil">' + b.kayit + ' kartın ilk sınaması: ' + b.dogru + '/' + b.toplam + ' doğru.</p>' : '') + '</div>';
    if (d.ikisi && a.tekSeferde) h += '<p class="form-not">Süre ve miktar aynı hafta artabiliyor; bir seferde tek şeyi artırmak için yalnızca biri önerildi.</p>';
    return {
      baslik: 'Haftalık değerlendirme',
      govde: h,
      alt: '<button class="btn birincil" data-eylem="deg-uygula">Yeni haftaya başla</button>',
    };
  }

  function degerlendirmeUygula() {
    const t = ustTabaka();
    const g = bugun();
    const d = C.haftaDegerlendir(veri, g);
    if (!d.hazir) { tabakaKapat(); return; }
    C.degerlendirmeyiUygula(veri, g, d, t.yeniSure, t.yeniMiktar);
    kaydet();
    tabakaKapat();
    tost('Yeni hafta başladı: günde ' + C.dkYazisi(veri.hedef.sureDk, true) + ', saatte ' + veri.hedef.miktar + ' ' + veri.ayar.miktar.birim + '.');
  }

  // ── Nasıl çalışır ──
  function nasilSayfasi() {
    const a = veri.ayar;
    const kaynak = (yazi, doi) => '<li class="kaynak">' + yazi + ' <a href="https://doi.org/' + doi + '">doi.org/' + doi + '</a></li>';
    const h = '<div class="metin-sayfa">' +
      '<p>Ders Verimi üç şeyi ölçer: ne kadar süre çalıştığını, bu sürede ne kadar çalıştığını (sayfa, soru…) ve kendini sınadığında ne kadar başarılı olduğunu. Hedef üçünü birlikte, yavaş yavaş artırmak.</p>' +
      '<h3>Süre hedefi</h3><ul>' +
      '<li>Günlük hedef ' + C.dkYazisi(a.sure.baslangicDk) + 'yla başlar. Bir anda büyük yük binince birkaç gün sonra sistem çöker; süre basamak basamak artar.</li>' +
      '<li>7 günde bir değerlendirme gelir: hedef en az ' + a.sure.artirGun + ' gün tamamlandıysa artırmak önerilir (' + C.dkYazisi(a.sure.esikDk) + 'ya kadar +' + a.sure.artisAltDk + ' dk, sonra +' + a.sure.artisUstDk + ' dk). ' +
      (a.sure.inGun + 1) + '–' + (a.sure.artirGun - 1) + ' gün tamamlandıysa aynı kalınır, en çok ' + a.sure.inGun + ' gün tamamlandıysa bir basamak inilir.</li>' +
      '<li>Bir günün süresi o günkü bütün çalışmaların toplamıdır' + (a.sure.sinamaSayilsin ? ' (sınamalar dahil)' : '') + '. Molalar sayılmaz.</li>' +
      '<li>Her çalışmadan sonra "Kolay / Orta / Zor" seçebilirsin. Tamamlanan günlerde "zor" çoğunluktaysa süre artmaz.</li>' +
      '<li>Değeri sen de yazabilirsin. Yazdığın süre o hafta gerçekten ulaştığın süreyi aşarsa uygulama uyarır ama engellemez.</li></ul>' +
      '<h3>Miktar hedefi</h3><ul>' +
      '<li>Saatlik miktar: "' + esc(a.miktar.birim) + '" birimiyle yazdığın miktarın çalışma saatine oranı (ör. 10 dakikada 6 soru = saatte 36 soru).</li>' +
      '<li>Hedef 7 günün en az ' + a.miktar.artirGun + '\'inde tuttuysa ve ilk sınamaların başarısı en az %' + a.basari.alt + ' ise %' + a.miktar.artisYuzde + ' artırmak önerilir. Başarı bunun altındaysa ya da ölçülmediyse miktar artmaz.</li>' +
      '<li>Miktar ölçüldüğü hâlde ' + a.miktar.platoHafta + ' değerlendirme üst üste artmazsa (plato) süreyi artırmak önerilir.</li>' +
      '<li>Sayfa ya da soru sayısı tek başına yanıltabilir; hızlı ama yüzeysel çalışınca da artar. Bu yüzden başarıyla birlikte okunur.</li></ul>' +
      '<h3>Başarı ve kartın özü</h3><ul>' +
      '<li>Başarı: sınamada doğru / toplam. Öğrenme için uygun zorluğun yaklaşık %85 doğru olduğunu gösteren bir çalışma var; bu yüzden bant %' + a.basari.alt + '–' + a.basari.ust + '.</li>' +
      '<li>Kartın özü: ilk sınamaya göre "1 saatlik çalışmada 28 doğru". Aynı kartı günler sonra yeniden sınamak kalıcılığı gösterir.</li></ul>' +
      '<h3>Bir seferde tek şey</h3><ul><li>Süre ve miktar aynı hafta artabiliyorsa yalnızca biri önerilir (sırayla). Böylece sonuç değişince hangisinin etkilediğini görürsün. Süre inerken miktar artırılmaz.</li></ul>' +
      '<h3>Bilmen gerekenler</h3><ul><li>Haftada kaç dakika artırmak gerektiğini doğrudan sınayan bir çalışma yok. Buradaki sayılar aşağıdaki çalışmalardan çıkarılmış başlangıç önerileridir; kendi verine göre Ayarlar\'dan değiştirebilirsin.</li></ul>' +
      '<h3>Kaynaklar</h3><ul>' +
      kaynak('Lally ve ark. (2010): alışkanlık ortalama 66 günde oturuyor (kişiye göre 18–254 gün); bir gün kaçırmak süreci bozmuyor.', '10.1002/ejsp.674') +
      kaynak('Harkin ve ark. (2016): ilerlemeyi izlemek ve yazıya geçirmek hedefe ulaşmayı kolaylaştırıyor.', '10.1037/bul0000025') +
      kaynak('Gollwitzer ve Sheeran (2006): "şu olunca şunu yaparım" planları başlamayı kolaylaştırıyor.', '10.1016/S0065-2601(06)38002-1') +
      kaynak('Ericsson ve ark. (1993): tam odaklı çalışmada günde 4 saati aşan sürelerde ek fayda neredeyse yok; dayanıklılık zamanla artıyor.', '10.1037/0033-295X.100.3.363') +
      kaynak('Ariga ve Lleras (2011): kısa molalar uzun işlerde dikkati koruyor.', '10.1016/j.cognition.2010.12.007') +
      kaynak('Roediger ve Karpicke (2006): kendini sınamak, tekrar okumaktan daha kalıcı öğretiyor.', '10.1111/j.1467-9280.2006.01693.x') +
      kaynak('Dunlosky ve ark. (2013): en güçlü kanıtlı yöntemler kendini sınamak ve çalışmayı zamana yaymak.', '10.1177/1529100612453266') +
      kaynak('Cepeda ve ark. (2006): aralıklı tekrar, toplu tekrardan daha kalıcı.', '10.1037/0033-2909.132.3.354') +
      kaynak('Wilson ve ark. (2019): öğrenme için uygun doğruluk yaklaşık %85 (modellerde; derste doğrudan sınanmadı).', '10.1038/s41467-019-12552-4') +
      kaynak('Rayner ve ark. (2016): hızlı okuma anlamayı düşürüyor; okuma hızını asıl artıran konu bilgisi.', '10.1177/1529100615623267') +
      '</ul></div>';
    return { baslik: 'Nasıl çalışır?', govde: h };
  }

  // ───────────── Sayaç ve karanlık ekran ─────────────
  function oturumBaslat() {
    if (veri.oturum) { karanlikAc(); return; }
    const simdi = Date.now();
    let o;
    if (hazirlik && hazirlik.tur === 'sinama') {
      const k = kayitBul(hazirlik.kayitId);
      if (!k) { hazirlik = null; ciz(); return; }
      o = { tur: 'sinama', baslangic: simdi, molalar: [], dersId: k.dersId, konu: k.konu, kayitId: k.id, hedefUyarildi: false };
    } else {
      o = { tur: 'calisma', baslangic: simdi, molalar: [], dersId: hazirlik ? hazirlik.dersId || null : null, konu: '', kayitId: null, hedefUyarildi: false };
    }
    if (bugunSayilanSn() >= veri.hedef.sureDk * 60 || (o.tur === 'sinama' && !veri.ayar.sure.sinamaSayilsin)) o.hedefUyarildi = true;
    veri.oturum = o;
    hazirlik = null;
    kaydet();
    titret('0,40');
    karanlikAc();
  }

  function karanlikAc() {
    const k = $('#karanlik');
    k.innerHTML = '<div class="k-ust"><span class="k-tur" id="kTur"></span><span class="k-ders" id="kDers"></span></div>' +
      '<div class="k-orta"><div class="k-sayac" id="kSayac">00:00</div><div class="k-alt" id="kAlt"></div><div class="k-hedef" id="kHedef" hidden>Günlük hedef tamam · istersen devam et</div></div>' +
      '<div class="k-dugmeler"><button class="k-btn" id="kMola" data-eylem="mola"><span>Mola</span></button>' +
      '<button class="k-btn bitir" id="kBitir" aria-label="Bitirmek için basılı tut"><span class="dolum"></span><span>Bitir · basılı tut</span></button></div>' +
      '<div class="k-ipucu" id="kIpucu">Saati görmek için ekrana dokun</div>';
    k.hidden = false;
    const o = veri.oturum;
    tabanSn = o ? C.sayilanSn(C.gunToplamlari(veri.kayitlar)[C.gunAnahtari(new Date(o.baslangic))], veri.ayar) : 0;
    kopru('karanlik', true);
    kopru('parlaklik', PARLAKLIK);
    kopru('ekranAcik', true);
    kilitGuncelle();
    tostGizle();
    tik();
    clearInterval(sayacZaman);
    sayacZaman = setInterval(tik, 250);
  }

  function karanlikKapat() {
    clearInterval(sayacZaman);
    sayacZaman = null;
    clearTimeout(parlaZaman);
    bitirBirak();
    const k = $('#karanlik');
    k.hidden = true;
    k.innerHTML = '';
    k.classList.remove('parla');
    kopru('karanlik', false);
    kopru('parlaklik', '-1');
    kopru('ekranAcik', false);
    kilitGuncelle();
  }

  function tik() {
    const o = veri.oturum;
    if (!o) { karanlikKapat(); return; }
    const simdi = Date.now();
    const calisma = C.oturumSuresi(o, simdi);
    const mola = C.moladaMi(o);
    const k = $('#karanlik');
    k.dataset.durum = mola ? 'mola' : 'calisiyor';
    k.dataset.tur = o.tur;
    const ad = [dersAdi(o.dersId), o.konu].filter(Boolean).join(' · ');
    $('#kTur').textContent = mola ? 'Mola' : o.tur === 'sinama' ? 'Sınama' : 'Çalışma';
    $('#kDers').textContent = ad;
    $('#kSayac').textContent = C.sayacYazisi(mola ? C.molaSuresi(o, simdi) : calisma);
    const sayilir = o.tur === 'calisma' || veri.ayar.sure.sinamaSayilsin;
    const toplamSn = tabanSn + (sayilir ? calisma / 1000 : 0);
    const hedefSn = veri.hedef.sureDk * 60;
    $('#kAlt').textContent = mola ? 'Çalışma ' + C.sayacYazisi(calisma) + ' · durdu' : 'Bugün ' + Math.floor(toplamSn / 60) + ' / ' + veri.hedef.sureDk + ' dk';
    $('#kMola').innerHTML = '<span>' + (mola ? 'Devam et' : 'Mola') + '</span>';
    const tamam = sayilir && toplamSn >= hedefSn;
    $('#kHedef').hidden = !tamam || mola;
    if (tamam && !o.hedefUyarildi) {
      o.hedefUyarildi = true;
      kaydet();
      if (veri.ayar.sure.hedefTitret) titret('0,220,140,220');
      parlat(6000);
    }
  }

  function parlat(ms) {
    const k = $('#karanlik');
    k.classList.add('parla');
    const ip = $('#kIpucu');
    if (ip && ip.dataset.kalici !== '1') ip.textContent = '';
    clearTimeout(parlaZaman);
    parlaZaman = setTimeout(() => {
      k.classList.remove('parla');
      const i = $('#kIpucu');
      if (i && i.dataset.kalici !== '1') i.textContent = 'Saati görmek için ekrana dokun';
    }, ms || 4000);
  }

  function molaDegistir() {
    const o = veri.oturum;
    if (!o) return;
    const simdi = Date.now();
    if (C.moladaMi(o)) o.molalar[o.molalar.length - 1].son = simdi;
    else o.molalar.push({ bas: simdi, son: null });
    kaydet();
    titret('0,40');
    tik();
    parlat();
  }

  function bitirBasla() {
    const b = $('#kBitir');
    if (!b) return;
    b.classList.add('basili');
    clearTimeout(bitirZaman);
    bitirZaman = setTimeout(() => { bitirZaman = null; oturumBitir(); }, BITIR_MS);
  }
  function bitirBirak() {
    if (bitirZaman) { clearTimeout(bitirZaman); bitirZaman = null; }
    const b = $('#kBitir');
    if (b) b.classList.remove('basili');
  }

  function oturumBitir() {
    const o = veri.oturum;
    if (!o) { karanlikKapat(); return; }
    const simdi = Date.now();
    if (C.moladaMi(o)) o.molalar[o.molalar.length - 1].son = simdi;
    const sureSn = Math.round(C.oturumSuresi(o, simdi) / 1000);
    let molaSn = 0;
    for (const m of o.molalar) molaSn += Math.max(0, (m.son - m.bas) / 1000);
    const gun = C.gunAnahtari(new Date(o.baslangic));
    veri.oturum = null;
    karanlikKapat();
    tiklamaYasak = Date.now() + 450;
    titret('0,60,80,60');
    if (sureSn < 10) {
      kaydet();
      ciz();
      tost('Süre çok kısa; kaydedilmedi.');
      return;
    }
    if (o.tur === 'sinama') {
      const k = kayitBul(o.kayitId);
      if (!k) { kaydet(); ciz(); tost('Kart silinmiş; sınama kaydedilemedi.'); return; }
      const s = C.sinamaDuzelt({ id: kimlik('s'), gun, baslangic: o.baslangic, sureSn, elle: false }, gun);
      k.sinamalar.push(s);
      k.guncelleme = simdi;
      kaydet();
      ciz();
      tabakaAc({ tur: 'sinamaForm', kayitId: k.id, sinamaId: s.id, sayac: true });
      setTimeout(() => { const x = $('#f-dogru'); if (x && !x.value) x.focus(); }, 60);
      return;
    }
    const k = C.kayitDuzelt({
      id: kimlik('k'), dersId: o.dersId, konu: o.konu || '', gun, baslangic: o.baslangic, sureSn, elle: false,
      miktar: null, birim: varsayilanBirim(o.dersId), olusturma: simdi, guncelleme: simdi,
    }, gun);
    veri.kayitlar.push(k);
    kaydet();
    ciz();
    tabakaAc({ tur: 'form', kayitId: k.id, yeni: true, sayac: true, molaSn: Math.round(molaSn) });
  }

  // ───────────── Diyalog ve tost ─────────────
  let diyalogCoz = null;
  function diyalog(s) {
    return new Promise(coz => {
      const p = $('#diyalog');
      let ic = '';
      if (s.girdi) ic = '<input class="girdi" id="d-girdi" value="' + esc(s.girdi.deger == null ? '' : s.girdi.deger) + '" placeholder="' + esc(s.girdi.yer || '') + '"' +
        (s.girdi.inputmode ? ' inputmode="' + s.girdi.inputmode + '"' : '') + ' maxlength="' + (s.girdi.uzunluk || 60) + '" autocomplete="off" enterkeyhint="done">';
      if (s.alan) ic = '<textarea class="girdi" id="d-girdi" placeholder="' + esc(s.alan.yer || '') + '"></textarea>';
      p.innerHTML = '<div class="diyalog" role="alertdialog" aria-modal="true"><h3>' + esc(s.baslik) + '</h3>' + (s.metin ? '<p>' + s.metin + '</p>' : '') + (s.ic || '') + ic +
        '<div class="diyalog-butonlar">' + (s.iptal === false ? '' : '<button class="btn hafif" data-d="0">' + esc(s.iptal || 'Vazgeç') + '</button>') +
        '<button class="btn ' + (s.tehlike ? 'tehlike' : 'birincil') + '" data-d="1">' + esc(s.tamam || 'Tamam') + '</button></div></div>';
      p.hidden = false;
      void p.offsetWidth;
      p.classList.add('acik');
      kilitGuncelle();
      const g = $('#d-girdi');
      if (g) setTimeout(() => { g.focus(); if (g.select) g.select(); }, 30);
      diyalogCoz = tamam => {
        const deger = g ? g.value : null;
        p.classList.remove('acik');
        p.hidden = true;
        p.innerHTML = '';
        diyalogCoz = null;
        kilitGuncelle();
        coz(tamam ? (g ? deger : true) : (g ? null : false));
      };
    });
  }

  let tostZaman = null, tostEylem = null;
  function tost(yazi, eylem) {
    const t = $('#tost');
    t.innerHTML = '<span>' + esc(yazi) + '</span>' + (eylem ? '<button data-eylem="tost-eylem">' + esc(eylem.ad) + '</button>' : '');
    tostEylem = eylem ? eylem.f : null;
    t.classList.toggle('ustte', !!tabakalar.length);
    t.classList.add('acik');
    clearTimeout(tostZaman);
    tostZaman = setTimeout(tostGizle, eylem ? 6000 : 3500);
  }
  function tostGizle() {
    $('#tost').classList.remove('acik');
    tostEylem = null;
  }

  function yenilikDiyalogu(liste, hepsi) {
    const metin = liste.map(n => '<h4>Sürüm ' + esc(n.v) + '</h4><ul>' + n.items.map(x => '<li>' + x + '</li>').join('') + '</ul>').join('');
    diyalog({ baslik: hepsi ? 'Yenilikler' : 'Ders Verimi güncellendi', ic: metin, iptal: false, tamam: 'Tamam' });
  }
  function surumBuyuk(a, b) {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const f = (x[i] || 0) - (y[i] || 0); if (f) return f > 0; }
    return false;
  }
  function yenilikleriGoster() {
    const son = YENILIKLER[0].v;
    let gorulen = null;
    try { gorulen = localStorage.getItem(YENILIK_ANAHTARI); } catch (e) { gorulen = null; }
    if (gorulen === null) gorulen = yeniKurulum ? son : '0';
    try { localStorage.setItem(YENILIK_ANAHTARI, son); } catch (e) { /* */ }
    const liste = YENILIKLER.filter(n => surumBuyuk(n.v, gorulen));
    if (liste.length) yenilikDiyalogu(liste, false);
  }

  // ───────────── Yedek ─────────────
  function yedekMetni() {
    return JSON.stringify({
      uygulama: 'Ders Verimi', surum: 1, tarih: new Date().toISOString(),
      veri: { dersler: veri.dersler, kayitlar: veri.kayitlar, hedef: veri.hedef, hedefGecmis: veri.hedefGecmis, degerlendirmeler: veri.degerlendirmeler, ayar: veri.ayar },
    });
  }
  function yedegiPaylas() {
    const m = yedekMetni();
    if (A && typeof A.paylas === 'function') { kopru('paylas', m); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(m).then(() => tost('Yedek panoya kopyalandı.'), () => tost('Yedek kopyalanamadı.'));
    } else tost('Bu cihazda paylaşma yok.');
  }
  async function yedektenYukle() {
    const metin = await diyalog({ baslik: 'Yedekten geri yükle', metin: 'Paylaştığın yedek yazısını aşağıya yapıştır.', alan: { yer: '{"uygulama":"Ders Verimi", …}' }, tamam: 'Devam' });
    if (!metin) return;
    let ham;
    try { ham = JSON.parse(metin.trim()); } catch (e) { ham = null; }
    const v = ham && ham.veri && typeof ham.veri === 'object' ? ham.veri : ham;
    if (!v || !Array.isArray(v.kayitlar)) { tost('Bu bir Ders Verimi yedeği değil.'); return; }
    const ok = await diyalog({ baslik: 'Kayıtlar yedekle değiştirilsin mi?', metin: esc(v.kayitlar.length + ' kart ve ' + (Array.isArray(v.dersler) ? v.dersler.length : 0) + ' ders yüklenecek. Şu anki kayıtların silinir.'), tamam: 'Geri yükle', tehlike: true });
    if (!ok) return;
    const tema = veri.ayar.tema;
    veri = C.veriDuzelt(Object.assign({}, v, { oturum: null }), bugun());
    if (!v.ayar || !v.ayar.tema) veri.ayar.tema = tema;
    kaydet();
    kopru('tema', veri.ayar.tema);
    kayitlarDers = null;
    hazirlik = null;
    ciz();
    tost('Yedek yüklendi: ' + veri.kayitlar.length + ' kart.');
  }

  // ───────────── Ayar değişiklikleri ─────────────
  function ayarDegistir(yol, deger) {
    const a = veri.ayar;
    C.ayarYaz(a, yol, C.sinirla(yol, deger));
    if (yol === 'sure.artirGun' && a.sure.inGun >= a.sure.artirGun) a.sure.inGun = Math.max(0, a.sure.artirGun - 1);
    if (yol === 'sure.inGun' && a.sure.inGun >= a.sure.artirGun) a.sure.inGun = Math.max(0, a.sure.artirGun - 1);
    if (yol === 'basari.alt' && a.basari.ust < a.basari.alt) a.basari.ust = a.basari.alt;
    if (yol === 'basari.ust' && a.basari.ust < a.basari.alt) a.basari.alt = a.basari.ust;
    kaydet();
    cizAyarlar();
  }
  function hedefSayisiniDegistir(ne, deger) {
    deger = Math.max(1, Math.min(ne === 'sureDk' ? 1440 : 100000, Math.round(deger)));
    if (deger === veri.hedef[ne]) return;
    const yeni = {};
    yeni[ne] = deger;
    C.hedefDegistir(veri, bugun(), yeni);
    kaydet();
    cizAyarlar();
    tost(ne === 'sureDk' ? 'Günlük hedef ' + C.dkYazisi(deger) + '. Hafta bugünden başladı.' : 'Saatlik hedef ' + deger + ' ' + veri.ayar.miktar.birim + '. Hafta bugünden başladı.');
  }
  function birimDegistir(b) {
    b = String(b || '').trim().slice(0, 30);
    if (!b || C.birimAyni(b, veri.ayar.miktar.birim)) { cizAyarlar(); return; }
    C.hedefDegistir(veri, bugun(), { birim: b });
    kaydet();
    cizAyarlar();
    tost('Miktar birimi: ' + b + '. Hafta bugünden başladı.');
  }
  async function sayiYazdir(baslik, deger, birim) {
    const v = await diyalog({ baslik, girdi: { deger, inputmode: 'numeric', uzunluk: 6 }, metin: birim ? esc('Birim: ' + birim) : '', tamam: 'Tamam' });
    if (v == null) return null;
    const n = sayiOku(v);
    if (n == null || Number.isNaN(n) || n <= 0) { tost('Sıfırdan büyük bir sayı yaz.'); return null; }
    return n;
  }

  // ───────────── Olaylar ─────────────
  async function eylem(ad, el) {
    switch (ad) {
      case 'sekme':
        sekme = el.dataset.sekme;
        if (sekme === 'kayitlar' && el.getAttribute('aria-selected') === 'true') kayitlarDers = null;
        ciz();
        window.scrollTo(0, 0);
        break;
      case 'basla': oturumBaslat(); break;
      case 'mola': molaDegistir(); break;
      case 'hazirlik-kaldir': hazirlik = null; ciz(); break;
      case 'elle-gir':
        if (hazirlik && hazirlik.tur === 'sinama') tabakaAc({ tur: 'sinamaForm', kayitId: hazirlik.kayitId, sinamaId: null, yeni: true });
        else tabakaAc({ tur: 'form', kayitId: null, yeni: true, dersId: hazirlik ? hazirlik.dersId : null });
        break;
      case 'degerlendirme-ac': tabakaAc({ tur: 'degerlendirme' }); break;
      case 'tabaka-kapat': tabakaKapat(); break;
      case 'tost-eylem': { const f = tostEylem; tostGizle(); if (f) f(); break; }

      // Kayıtlar
      case 'ders-olustur': {
        const ad2 = await diyalog({ baslik: 'Ders oluştur', girdi: { yer: 'örnek: Coğrafya' }, tamam: 'Oluştur' });
        if (ad2 == null || !ad2.trim()) break;
        if (dersAdla(ad2)) { tost('Bu ders zaten var.'); break; }
        const d = dersOlustur(ad2);
        kaydet();
        kayitlarDers = d.id;
        ciz();
        tost(d.ad + ' oluşturuldu.');
        break;
      }
      case 'yeni-kayit': hazirlik = null; sekme = 'ders'; ciz(); window.scrollTo(0, 0); break;
      case 'ders-ac': kayitlarDers = el.dataset.id; ciz(); window.scrollTo(0, 0); break;
      case 'ders-kapat': kayitlarDers = null; ciz(); break;
      case 'ders-yeni-kayit':
        hazirlik = { tur: 'calisma', dersId: kayitlarDers };
        sekme = 'ders';
        ciz();
        window.scrollTo(0, 0);
        tost(dersAdi(hazirlik.dersId) + ' için sayaç hazır. Daireye dokun.');
        break;
      case 'ders-adlandir': {
        const d = dersBul(kayitlarDers);
        const ad2 = await diyalog({ baslik: 'Dersin adı', girdi: { deger: d.ad }, tamam: 'Kaydet' });
        if (ad2 == null || !ad2.trim()) break;
        const ayni = dersAdla(ad2);
        if (ayni && ayni.id !== d.id) { tost('Bu adla başka bir ders var.'); break; }
        d.ad = ad2.trim().slice(0, 60);
        kaydet();
        ciz();
        break;
      }
      case 'ders-sil': {
        const d = dersBul(kayitlarDers);
        const n = veri.kayitlar.filter(k => k.dersId === d.id).length;
        const ok = await diyalog({ baslik: 'Ders silinsin mi?', metin: esc(n ? d.ad + ' ve ' + n + ' kartı silinir. Bu geri alınamaz.' : d.ad + ' silinir.'), tamam: 'Sil', tehlike: true });
        if (!ok) break;
        veri.kayitlar = veri.kayitlar.filter(k => k.dersId !== d.id);
        veri.dersler = veri.dersler.filter(x => x.id !== d.id);
        if (hazirlik && hazirlik.dersId === d.id) hazirlik = null;
        kaydet();
        kayitlarDers = null;
        ciz();
        tost(d.ad + ' silindi.');
        break;
      }
      case 'kart-ac': kartAc(el.dataset.id); break;
      case 'kart-duzenle': { const t = ustTabaka(); tabakaAc({ tur: 'form', kayitId: t.kayitId }); break; }
      case 'kart-sil': kartSil(el.dataset.id); break;
      case 'sina': {
        const t = ustTabaka();
        hazirlik = { tur: 'sinama', kayitId: t.kayitId };
        tabakalariKapat();
        sekme = 'ders';
        ciz();
        window.scrollTo(0, 0);
        tost('Sınama hazır: daireye dokun, sınama süresi ölçülsün.');
        break;
      }
      case 'sinama-elle': { const t = ustTabaka(); tabakaAc({ tur: 'sinamaForm', kayitId: t.kayitId, sinamaId: null, yeni: true }); break; }
      case 'sinama-duzenle': { const t = ustTabaka(); tabakaAc({ tur: 'sinamaForm', kayitId: t.kayitId, sinamaId: el.dataset.id }); break; }
      case 'sinama-kaydet': sinamaKaydet(); break;
      case 'sinama-sil': {
        const t = ustTabaka();
        const ok = await diyalog({ baslik: 'Sınama silinsin mi?', tamam: 'Sil', tehlike: true });
        if (!ok) break;
        const k = kayitBul(t.kayitId);
        if (k) { k.sinamalar = k.sinamalar.filter(s => s.id !== t.sinamaId); k.guncelleme = Date.now(); kaydet(); }
        tabakaKapat();
        tost('Sınama silindi.');
        break;
      }

      // Form
      case 'form-kaydet': formKaydet(); break;
      case 'f-ders-cip': $('#f-ders').value = el.dataset.deger; formDersDegisti(); break;
      case 'f-konu-cip':
        $('#f-konu').value = el.dataset.deger;
        document.querySelectorAll('#f-konu-cipler .cip').forEach(c => c.setAttribute('aria-pressed', String(c === el)));
        break;
      case 'f-birim-cip': $('#f-birim').value = el.dataset.deger; $('#f-birim').dataset.elle = '1'; formBirimDegisti(); break;
      case 'f-zorluk': {
        const acik = el.getAttribute('aria-pressed') === 'true';
        document.querySelectorAll('#f-zorluk button').forEach(b => b.setAttribute('aria-pressed', 'false'));
        el.setAttribute('aria-pressed', String(!acik));
        break;
      }

      // Değerlendirme
      case 'deg': {
        const t = ustTabaka();
        const f = Number(el.dataset.fark);
        if (el.dataset.yol === 'sure') t.yeniSure = C.besliAdim(t.yeniSure, f);
        else t.yeniMiktar = Math.max(1, t.yeniMiktar + f);
        cizTabaka();
        break;
      }
      case 'deg-yaz': {
        const t = ustTabaka();
        const sure = el.dataset.yol === 'sure';
        const n = await sayiYazdir(sure ? 'Yeni günlük hedef (dakika)' : 'Yeni saatlik hedef', sure ? t.yeniSure : t.yeniMiktar, sure ? 'dakika' : veri.ayar.miktar.birim);
        if (n == null || ustTabaka() !== t) break;
        if (sure) t.yeniSure = Math.min(1440, Math.round(n)); else t.yeniMiktar = Math.min(100000, Math.round(n));
        cizTabaka();
        break;
      }
      case 'deg-ikisi': {
        const t = ustTabaka();
        const d = C.haftaDegerlendir(veri, bugun());
        if (el.dataset.ne === 'sure') t.yeniSure = d.sure.oneriDk; else t.yeniMiktar = d.miktar.oneri;
        cizTabaka();
        break;
      }
      case 'deg-uygula': degerlendirmeUygula(); break;

      // Takvim
      case 'ay': {
        const d = new Date(takvimAy.yil, takvimAy.ay + Number(el.dataset.fark), 1);
        takvimAy = { yil: d.getFullYear(), ay: d.getMonth() };
        cizTakvim();
        break;
      }
      case 'gun-sec': takvimGun = el.dataset.gun; cizTakvim(); break;

      // Ayarlar
      case 'ayar': {
        const yol = el.dataset.yol;
        const s = C.AYAR_SINIRLARI[yol];
        const adim = (SURE_AYARLARI.concat(MIKTAR_AYARLARI, BASARI_AYARLARI).find(x => x.yol === yol) || {}).adim || 1;
        const v = C.ayarOku(veri.ayar, yol) + Number(el.dataset.fark) * adim;
        ayarDegistir(yol, Math.min(s[1], Math.max(s[0], v)));
        break;
      }
      case 'ayar-yaz': {
        const yol = el.dataset.yol;
        const t = SURE_AYARLARI.concat(MIKTAR_AYARLARI, BASARI_AYARLARI).find(x => x.yol === yol);
        const n = await sayiYazdir(t.ad, C.ayarOku(veri.ayar, yol), t.birim === '%' ? 'yüzde' : t.birim);
        if (n != null) ayarDegistir(yol, n);
        break;
      }
      case 'hedef': {
        const ne = el.dataset.yol;
        const f = Number(el.dataset.fark);
        const v = veri.hedef[ne];
        if (ne === 'sureDk') hedefSayisiniDegistir(ne, C.besliAdim(v, f));
        else hedefSayisiniDegistir(ne, v + f);
        break;
      }
      case 'hedef-yaz': {
        const ne = el.dataset.yol;
        const n = await sayiYazdir(ne === 'sureDk' ? 'Günlük hedef (dakika)' : 'Saatlik hedef', veri.hedef[ne], ne === 'sureDk' ? 'dakika' : veri.ayar.miktar.birim);
        if (n != null) hedefSayisiniDegistir(ne, n);
        break;
      }
      case 'ayar-birim-cip': birimDegistir(el.dataset.deger); break;
      case 'tema':
        veri.ayar.tema = el.dataset.deger;
        kaydet();
        kopru('tema', veri.ayar.tema);
        ciz();
        break;
      case 'nasil': tabakaAc({ tur: 'nasil' }); break;
      case 'yenilikler': yenilikDiyalogu(YENILIKLER, true); break;
      case 'yedek-paylas': yedegiPaylas(); break;
      case 'yedek-yukle': yedektenYukle(); break;
      case 'hepsini-sil': {
        const ok = await diyalog({ baslik: 'Bütün kayıtlar silinsin mi?', metin: 'Dersler, kartlar ve değerlendirmeler silinir; hedefler başlangıca döner. Ayarlar kalır. Bu geri alınamaz.', tamam: 'Hepsini sil', tehlike: true });
        if (!ok) break;
        veri = C.bosVeri(bugun(), veri.ayar);
        kaydet();
        kayitlarDers = null;
        hazirlik = null;
        ciz();
        tost('Bütün kayıtlar silindi.');
        break;
      }
      default: break;
    }
  }

  document.addEventListener('click', e => {
    if (Date.now() < tiklamaYasak) { e.preventDefault(); e.stopPropagation(); return; }
    const d = e.target.closest('[data-d]');
    if (d && diyalogCoz) { diyalogCoz(d.dataset.d === '1'); return; }
    if (e.target === $('#diyalog') && diyalogCoz) { diyalogCoz(false); return; }
    const k = $('#karanlik');
    if (!k.hidden && k.contains(e.target)) {
      const b = e.target.closest('[data-eylem]');
      if (b) eylem(b.dataset.eylem, b);
      else if (!e.target.closest('#kBitir')) parlat();
      return;
    }
    const el = e.target.closest('[data-eylem]');
    if (el) eylem(el.dataset.eylem, el);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && diyalogCoz && e.target.id === 'd-girdi' && e.target.tagName === 'INPUT') { e.preventDefault(); diyalogCoz(true); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.id === 'daire') { e.preventDefault(); oturumBaslat(); }
  });
  document.addEventListener('input', e => {
    const id = e.target.id;
    if (id === 'f-ders') formDersDegisti();
    else if (id === 'f-birim') { e.target.dataset.elle = '1'; formBirimDegisti(); }
    else if (id === 'f-dogru' || id === 'f-toplam') formYuzde();
    else if (id === 'f-konu') document.querySelectorAll('#f-konu-cipler .cip').forEach(c => c.setAttribute('aria-pressed', String(C.normal(c.dataset.deger) === C.normal(e.target.value))));
    if (e.target.classList && e.target.classList.contains('hatali')) e.target.classList.remove('hatali');
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset && el.dataset.ayar) {
      C.ayarYaz(veri.ayar, el.dataset.ayar, !!el.checked);
      kaydet();
      return;
    }
    if (el.id === 'ayar-birim') birimDegistir(el.value);
  });
  // Bitir: basılı tutunca durur
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('#kBitir');
    if (!b) return;
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch (x) { /* eski tarayıcı */ }
    bitirBasla();
  });
  document.addEventListener('pointerup', () => { if (bitirZaman) bitirBirak(); });
  document.addEventListener('pointercancel', () => { if (bitirZaman) bitirBirak(); });
  document.addEventListener('contextmenu', e => { if (!$('#karanlik').hidden) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) window.dvOnResume(); });

  // ───────────── Android kabuğunun çağırdıkları ─────────────
  /** Geri tuşu: 1 döndürürse sayfa kullandı; 0 ise uygulama arka plana alınır. */
  window.dvGeri = function () {
    if (diyalogCoz) { diyalogCoz(false); return 1; }
    if (!$('#karanlik').hidden) {
      const i = $('#kIpucu');
      if (i) { i.textContent = 'Bitirmek için Bitir\'e basılı tut'; i.dataset.kalici = '1'; setTimeout(() => { i.dataset.kalici = ''; }, 3000); }
      parlat(3000);
      return 1;
    }
    if (tabakalar.length) { tabakaKapat(); return 1; }
    if (sekme === 'kayitlar' && kayitlarDers) { kayitlarDers = null; ciz(); return 1; }
    if (sekme !== 'ders') { sekme = 'ders'; ciz(); return 1; }
    return 0;
  };
  window.dvOnResume = function () {
    if (veri.oturum) {
      if ($('#karanlik').hidden) karanlikAc();
      else {
        kopru('karanlik', true);
        kopru('parlaklik', PARLAKLIK);
        kopru('ekranAcik', true);
        tik();
      }
    } else if (!tabakalar.length) ciz();
  };
  window.dvSistemTema = function () { temaUygula(); };

  /** Yalnızca deneme paketinde (emülatör denemesi) kabuk çağırır. */
  window.dvDeneme = function (k) {
    if (k === 'ornek') {
      const tema = veri.ayar.tema;
      veri = C.ornekVeri(bugun());
      veri.ayar.tema = tema;
      kaydet();
      tabakalariKapat();
      ciz();
    } else if (k.indexOf('sekme:') === 0) {
      tabakalariKapat();
      sekme = k.slice(6);
      kayitlarDers = null;
      ciz();
      window.scrollTo(0, 0);
    } else if (k === 'gece' || k === 'gunduz' || k === 'sistem') {
      veri.ayar.tema = k;
      kaydet();
      kopru('tema', k);
      ciz();
    } else if (k === 'basla') {
      tabakalariKapat();
      sekme = 'ders';
      ciz();
      oturumBaslat();
    } else if (k === 'mola') molaDegistir();
    else if (k === 'bitir') oturumBitir();
    else if (k === 'kart') { const s = siraliKayitlar(veri.kayitlar)[0]; tabakalariKapat(); if (s) kartAc(s.id); }
    else if (k === 'degerlendirme') { tabakalariKapat(); if (degerlendirmeHazir()) tabakaAc({ tur: 'degerlendirme' }); }
    else if (k === 'kapat') { tabakalariKapat(); if (diyalogCoz) diyalogCoz(false); ciz(); }
  };

  // ───────────── Açılış ─────────────
  yukle();
  temaUygula();
  ciz();
  if (veri.oturum) karanlikAc();
  else yenilikleriGoster();
})();
