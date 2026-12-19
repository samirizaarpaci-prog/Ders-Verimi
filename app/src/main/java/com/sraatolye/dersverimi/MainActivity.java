package com.sraatolye.dersverimi;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Ders Verimi uygulamasının Android kabuğu.
 * Uygulamanın kendisi app/src/main/assets/index.html sayfasıdır; bu sınıf onu tam ekran açar, geri tuşunu sayfaya iletir
 * ve sayfanın istediği telefon işlerini yapar: sayaç sürerken ekranı karartmak (siyah zemin, kısık parlaklık,
 * gizli sistem çubukları), ekranı açık tutmak, titreşim, yedeği paylaşmak ve Gündüz/Gece görünümü.
 * Sayfa https://appassets.androidplatform.net/ adresinden, telefonun içindeki dosyalardan sunulur; internete çıkılmaz.
 */
public class MainActivity extends Activity {
    private static final String KOK_ALAN = "appassets.androidplatform.net";
    private static final String SAYFA = "https://" + KOK_ALAN + "/index.html";
    /** Sayfadaki Gündüz ve Gece zemin renkleriyle aynı. */
    private static final int ZEMIN_GUNDUZ = 0xFFF3F5FA;
    private static final int ZEMIN_GECE = 0xFF070C1C;
    private static final int SIYAH = 0xFF000000;

    private FrameLayout kok;
    private WebView web;
    private boolean sayfaHazir = false;
    private boolean karanlikAcik = false;
    private String bekleyenDeneme = null;

    static SharedPreferences tercihler(Context c) {
        return c.getSharedPreferences("ders_gorunum", Context.MODE_PRIVATE);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        int zemin = geceMi() ? ZEMIN_GECE : ZEMIN_GUNDUZ;

        kok = new FrameLayout(this);
        kok.setBackgroundColor(zemin);
        web = new WebView(this);
        web.setBackgroundColor(zemin);
        kok.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(kok);
        getWindow().getDecorView().setBackgroundColor(zemin);

        cubuklariAyarla(kok);
        cubukRenkleri(geceMi());
        sayfayiAyarla();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::geri);
        }
        denemeKomutu(getIntent());
        web.loadUrl(SAYFA);
    }

    /** Görünüm tercihi: "gece", "gunduz" ya da "sistem" (telefonun karanlık modu). */
    private boolean geceMi() {
        String t = tercihler(this).getString("tema", "sistem");
        if ("gece".equals(t)) return true;
        if ("gunduz".equals(t)) return false;
        return sistemGece();
    }

    private boolean sistemGece() {
        int m = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return m == Configuration.UI_MODE_NIGHT_YES;
    }

    /** Ekran kenardan kenara çizilir; içerik durum çubuğu, gezinme çubuğu ve klavye kadar içeride durur. */
    @SuppressWarnings("deprecation")
    private void cubuklariAyarla(View kokGorunum) {
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) {
            w.setStatusBarContrastEnforced(false);
            w.setNavigationBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
        }
        kokGorunum.setOnApplyWindowInsetsListener((v, insets) -> {
            int sol, ust, sag, alt;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets s = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets k = insets.getInsets(WindowInsets.Type.ime());
                sol = s.left;
                ust = s.top;
                sag = s.right;
                alt = Math.max(s.bottom, k.bottom);
            } else {
                sol = insets.getSystemWindowInsetLeft();
                ust = insets.getSystemWindowInsetTop();
                sag = insets.getSystemWindowInsetRight();
                alt = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(sol, ust, sag, alt);
            return insets;
        });
    }

    /** Açık zeminde sistem çubuklarındaki simgeler koyu; Gece görünümünde ve karanlık sayaçta açık renk olur. */
    @SuppressWarnings("deprecation")
    private void cubukRenkleri(boolean koyuZemin) {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                int acik = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(koyuZemin ? 0 : acik, acik);
            }
        } else {
            int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
            if (!koyuZemin) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            w.getDecorView().setSystemUiVisibility(f);
        }
    }

    /** Karanlık sayaçta durum ve gezinme çubukları gizlenir; kenardan kaydırınca bir süre görünür. */
    @SuppressWarnings("deprecation")
    private void cubuklariGizle(boolean gizle) {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c == null) return;
            if (gizle) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            } else {
                c.show(WindowInsets.Type.systemBars());
            }
        } else {
            View d = w.getDecorView();
            int gizli = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION;
            int f = d.getSystemUiVisibility();
            d.setSystemUiVisibility(gizle ? (f | gizli) : (f & ~gizli));
        }
    }

    private void sayfayiAyarla() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // dersler ve kartlar bu depoda (localStorage) tutulur
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(Math.min(s.getTextZoom(), 125));
        s.setAllowFileAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " DersVerimiApp");
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.addJavascriptInterface(new Kopru(), "DersAndroid");
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i("DersSayfa", m.messageLevel() + ": " + m.message() + " (" + m.lineNumber() + ")");
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest istek) {
                Uri u = istek.getUrl();
                if (KOK_ALAN.equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u)); // dış bağlantılar (kaynaklar) tarayıcıda açılır
                } catch (Exception e) {
                    // açacak uygulama yoksa bir şey yapma
                }
                return true;
            }

            /** Sayfanın dosyaları telefonun içinden gelir. */
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest istek) {
                Uri u = istek.getUrl();
                if (!KOK_ALAN.equals(u.getHost())) return bulunamadi();
                return dosyaVer(u.getPath());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                sayfaHazir = true;
                bekleyenDenemeyiGonder();
            }
        });
    }

    /** Geri tuşu: açık pencereyi, kartı ya da dersi kapatır; Ders sekmesindeysen uygulamayı arka plana alır. Sayaç sürerken durmaz. */
    private void geri() {
        if (web == null) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript("(window.dvGeri && window.dvGeri()) ? 1 : 0", sonuc -> {
            if (!"1".equals(sonuc)) moveTaskToBack(true);
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        geri(); // Android 12 ve öncesi
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        denemeKomutu(intent);
    }

    /**
     * Yalnızca deneme (debug) paketinde: emülatör denemesi sayfayı örnek verilerle doldurur, sekme değiştirir,
     * sayacı başlatıp bitirir, kartı ve değerlendirmeyi açar.
     */
    private void denemeKomutu(Intent i) {
        if (!BuildConfig.DEBUG || i == null) return;
        String k = i.getStringExtra("deneme");
        if (k == null) return;
        i.removeExtra("deneme");
        bekleyenDeneme = k;
        bekleyenDenemeyiGonder();
    }

    private void bekleyenDenemeyiGonder() {
        if (web == null || !sayfaHazir || bekleyenDeneme == null) return;
        String k = bekleyenDeneme;
        bekleyenDeneme = null;
        web.evaluateJavascript("window.dvDeneme && window.dvDeneme(" + JSONObject.quote(k) + ")", null);
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
            if (sayfaHazir) web.evaluateJavascript("window.dvOnResume && window.dvOnResume()", null);
        }
    }

    @Override
    public void onConfigurationChanged(Configuration yeni) {
        super.onConfigurationChanged(yeni);
        zeminUygula();
        if (web != null) web.evaluateJavascript("window.dvSistemTema && window.dvSistemTema(" + sistemGece() + ")", null);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("DersAndroid");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    // ───────────── Sayfanın dosyaları ─────────────

    /** https://appassets.androidplatform.net/yol isteğini telefonun içindeki assets/yol dosyasıyla karşılar. */
    private WebResourceResponse dosyaVer(String yol) {
        if (yol == null || yol.isEmpty() || "/".equals(yol)) yol = "/index.html";
        if (yol.contains("..")) return bulunamadi();
        try {
            InputStream in = getAssets().open(yol.substring(1));
            Map<String, String> basliklar = new HashMap<>();
            basliklar.put("Cache-Control", "no-cache");
            return new WebResourceResponse(dosyaTuru(yol), "utf-8", 200, "OK", basliklar, in);
        } catch (IOException e) {
            return bulunamadi();
        }
    }

    private static WebResourceResponse bulunamadi() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(),
                new ByteArrayInputStream(new byte[0]));
    }

    private static String dosyaTuru(String yol) {
        String k = yol.toLowerCase(Locale.ROOT);
        if (k.endsWith(".html")) return "text/html";
        if (k.endsWith(".js")) return "text/javascript";
        if (k.endsWith(".css")) return "text/css";
        if (k.endsWith(".svg")) return "image/svg+xml";
        if (k.endsWith(".png")) return "image/png";
        if (k.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    // ───────────── Görünüm, karanlık sayaç, titreşim, paylaşma, sürüm ─────────────

    /** Zemin rengi ve sistem çubuklarının simge rengi: karanlık sayaçta siyah, yoksa Gündüz/Gece. */
    private void zeminUygula() {
        boolean gece = geceMi();
        int zemin = karanlikAcik ? SIYAH : (gece ? ZEMIN_GECE : ZEMIN_GUNDUZ);
        if (kok != null) kok.setBackgroundColor(zemin);
        if (web != null) web.setBackgroundColor(zemin);
        getWindow().getDecorView().setBackgroundColor(zemin);
        cubukRenkleri(karanlikAcik || gece);
        cubuklariGizle(karanlikAcik);
    }

    private void temaUygula(String tema) {
        tercihler(this).edit().putString("tema", tema).apply();
        zeminUygula();
    }

    private void karanlikUygula(boolean karanlik) {
        karanlikAcik = karanlik;
        zeminUygula();
    }

    /** 0–1 arası ekran parlaklığı; -1 telefonun kendi ayarına döner. Yalnızca bu uygulama açıkken geçerli. */
    private void parlaklikUygula(float deger) {
        Window w = getWindow();
        WindowManager.LayoutParams lp = w.getAttributes();
        lp.screenBrightness = deger < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.min(1f, deger);
        w.setAttributes(lp);
    }

    /** desen: "bekle,titre,bekle,titre…" milisaniye; örnek "0,220,140,220". */
    @SuppressWarnings("deprecation")
    private void titresimYap(String desen) {
        try {
            String[] parcalar = desen.split(",");
            long[] sureler = new long[parcalar.length];
            boolean titresimVar = false;
            for (int i = 0; i < parcalar.length; i++) {
                sureler[i] = Math.max(0L, Math.min(2000L, Long.parseLong(parcalar[i].trim())));
                if (i % 2 == 1 && sureler[i] > 0) titresimVar = true;
            }
            if (!titresimVar) return;
            Vibrator v;
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                v = vm == null ? null : vm.getDefaultVibrator();
            } else {
                v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (v == null || !v.hasVibrator()) return;
            v.vibrate(VibrationEffect.createWaveform(sureler, -1));
        } catch (Exception e) {
            // titreşim yoksa geç
        }
    }

    private void paylasimAc(String metin) {
        try {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_SUBJECT, "Ders Verimi yedeği");
            i.putExtra(Intent.EXTRA_TEXT, metin);
            startActivity(Intent.createChooser(i, "Yedeği paylaş"));
        } catch (Exception e) {
            // paylaşacak uygulama yok
        }
    }

    @SuppressWarnings("deprecation")
    private String surumAdi() {
        try {
            PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
            return p.versionName == null ? "" : p.versionName;
        } catch (Exception e) {
            return "";
        }
    }

    /** Sayfanın çağırdığı köprü (sayfada window.DersAndroid). Bu metotlar ayrı bir iş parçacığında çalışır. */
    private class Kopru {
        /** Sayaç sürerken ekran kendiliğinden kapanmaz. */
        @JavascriptInterface
        public void ekranAcik(boolean acik) {
            runOnUiThread(() -> {
                if (acik) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        /** Karanlık sayaç: siyah zemin, açık simgeler, gizli sistem çubukları. */
        @JavascriptInterface
        public void karanlik(boolean karanlik) {
            runOnUiThread(() -> karanlikUygula(karanlik));
        }

        @JavascriptInterface
        public void parlaklik(String deger) {
            float d;
            try {
                d = Float.parseFloat(deger);
            } catch (Exception e) {
                d = -1f;
            }
            final float son = d;
            runOnUiThread(() -> parlaklikUygula(son));
        }

        @JavascriptInterface
        public void titret(String desen) {
            titresimYap(desen);
        }

        @JavascriptInterface
        public void paylas(String metin) {
            runOnUiThread(() -> paylasimAc(metin));
        }

        @JavascriptInterface
        public void tema(String tema) {
            String t = "gece".equals(tema) || "gunduz".equals(tema) ? tema : "sistem";
            runOnUiThread(() -> temaUygula(t));
        }

        @JavascriptInterface
        public boolean sistemGece() {
            return MainActivity.this.sistemGece();
        }

        @JavascriptInterface
        public String surum() {
            return surumAdi();
        }
    }
}
