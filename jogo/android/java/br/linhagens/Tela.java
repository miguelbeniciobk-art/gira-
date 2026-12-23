package br.linhagens;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import br.linhagens.rede.Rede;
import br.linhagens.rede.Texto;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Uma tela só: o jogo em HTML dentro de um WebView que nunca sai da página local. */
public class Tela extends Activity implements SensorEventListener {
    private static final String ENDERECO = "https://linhagens.local/", PAGINA = "jogo.html";
    private static final String CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
    private WebView web; private android.widget.ImageView capa; private Rede rede; private Bluetooth bt; private SensorManager sensores; private Sensor giro; private boolean pronta, giroLigado; private long ultimoGiro;
    private WifiManager.MulticastLock trava;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        rede = new Rede(new Rede.Saida() { @Override public void evento(String j) { avisa(j); } }, new Rede.Pagina() { @Override public InputStream abre() throws IOException { return getAssets().open(PAGINA); } }, "Sala " + (100 + new java.util.Random().nextInt(900)));
        bt = new Bluetooth(this, rede);
        sensores = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensores != null) { giro = sensores.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR); if (giro == null) giro = sensores.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR); }
        criaWeb();
        // No Android 16 o botão voltar não chama mais onBackPressed.
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, new android.window.OnBackInvokedCallback() { @Override public void onBackInvoked() { if (pronta) avisa("{\"t\":\"voltar\"}"); else finish(); } });
    }
    private void criaWeb() {
        pronta = false; web = new WebView(this); web.setBackgroundColor(Color.rgb(0x14, 0x10, 0x0f)); web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setGeolocationEnabled(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setSupportMultipleWindows(false);
        s.setTextZoom(100); s.setMediaPlaybackRequiresUserGesture(false); s.setUseWideViewPort(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !ENDERECO.equals(url); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return entrega(r.getUrl().toString()); }
            // Falta de memória pode matar só a parte que desenha a página. Sem isto, o Android fecharia o aplicativo inteiro. (Android 8+)
            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) { if (v == web) renasce(); return true; }
            @Override public void onPageFinished(WebView v, String url) { pronta = true; if (v == web) tiraCapa(); }
        });
        web.addJavascriptInterface(new Ponte(), "Nativo"); mostraCapa(); web.loadUrl(ENDERECO);
    }
    /** A capa cobre a tela enquanto a página carrega; sai quando ela termina, ou em 15 segundos se algo falhar. */
    private void mostraCapa() {
        final android.widget.FrameLayout f = new android.widget.FrameLayout(this); f.addView(web); capa = new android.widget.ImageView(this);
        capa.setImageResource(getResources().getIdentifier("capa", "drawable", getPackageName())); capa.setScaleType(android.widget.ImageView.ScaleType.CENTER_CROP); f.addView(capa); setContentView(f);
        // A tela vai de borda a borda; o teclado empurra a página para cima.
        if (Build.VERSION.SDK_INT >= 30) f.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() { @Override public android.view.WindowInsets onApplyWindowInsets(View v, android.view.WindowInsets i) { v.setPadding(0, 0, 0, i.getInsets(android.view.WindowInsets.Type.ime()).bottom); return i; } });
        final View c = capa; c.postDelayed(new Runnable() { @Override public void run() { if (capa == c) tiraCapa(); } }, 15000);
    }
    private void tiraCapa() {
        final android.widget.ImageView c = capa; capa = null; if (c == null) return;
        c.animate().alpha(0f).setStartDelay(500).setDuration(450).withEndAction(new Runnable() { @Override public void run() { c.setImageDrawable(null); android.view.ViewParent p = c.getParent(); if (p instanceof android.view.ViewGroup) ((android.view.ViewGroup) p).removeView(c); } });
    }
    /** Recria a página. A sala morre junto, porque a partida em rede vivia na página antiga. */
    private void renasce() { giroLigado = false; sensor(false); bt.fecha(); rede.fecha(); acorda(false); WebView w = web; criaWeb(); w.destroy(); }
    /** Só a página do jogo existe; qualquer outro endereço recebe 404 e nada sai para a internet. */
    private WebResourceResponse entrega(String url) {
        Map<String, String> h = new HashMap<String, String>(); h.put("Cache-Control", "no-store"); h.put("Content-Security-Policy", CSP);
        if (ENDERECO.equals(url)) try { return new WebResourceResponse("text/html", "utf-8", 200, "OK", h, getAssets().open(PAGINA)); } catch (IOException e) { /* cai no 404 */ }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }
    void avisa(final String json) { final String js = "window.deNativo&&deNativo(" + Texto.aspas(json) + ")"; runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(js, null); } }); }

    /** O que a página pode pedir ao aparelho. Chega em uma linha própria do WebView. */
    private final class Ponte {
        @JavascriptInterface public String info() { return "{\"bt\":" + bt.existe() + ",\"giro\":" + (giro != null) + "}"; }
        @JavascriptInterface public void criaSala() { acorda(true); rede.cria(); }
        @JavascriptInterface public void fechaSala() { bt.fecha(); rede.fechaSala(); acorda(false); }
        @JavascriptInterface public void manda(String t) { if (t != null) rede.manda(t); }
        @JavascriptInterface public void derruba() { rede.derruba(); }
        @JavascriptInterface public void libera() { rede.libera(); }
        @JavascriptInterface public void procura() { rede.procura(); }
        @JavascriptInterface public void entra(String ip, int porta, String cod, String ficha) { if (valido(cod, ficha) && ip != null && ip.matches("\\d{1,3}(\\.\\d{1,3}){3}") && porta > 0 && porta < 65536) { acorda(true); rede.entra(ip, porta, cod, ficha); } }
        @JavascriptInterface public void entraBt(final String mac, final String cod, final String ficha) { if (valido(cod, ficha)) { acorda(true); bt.entra(mac, cod, ficha); } }
        @JavascriptInterface public void saiDaSala() { rede.saiDaSala(); acorda(false); }
        @JavascriptInterface public void btSala() { runOnUiThread(new Runnable() { @Override public void run() { bt.recebe(); } }); }
        @JavascriptInterface public void btLista() { runOnUiThread(new Runnable() { @Override public void run() { bt.procura(); } }); }
        @JavascriptInterface public void giro(final boolean liga) { runOnUiThread(new Runnable() { @Override public void run() { giroLigado = liga; sensor(liga); } }); }
        @JavascriptInterface public void vibra(String p) {
            if (p == null || !p.matches("\\d{1,4}(,\\d{1,4}){0,10}")) return;
            String[] x = p.split(","); long[] v = new long[x.length + 1]; for (int i = 0; i < x.length; i++) v[i + 1] = Long.parseLong(x[i]); // o primeiro valor do Android é a espera
            android.os.Vibrator m = (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE); if (m != null && m.hasVibrator()) m.vibrate(v, -1);
        }
        @JavascriptInterface public void sai() { runOnUiThread(new Runnable() { @Override public void run() { finish(); } }); }
        private boolean valido(String cod, String ficha) { return cod != null && cod.matches("\\d{4}") && ficha != null && ficha.matches("[0-9a-f]{32}"); }
    }
    /** Com sala aberta: tela acesa e Wi-Fi ouvindo as buscas. */
    private void acorda(final boolean sim) { runOnUiThread(new Runnable() { @Override public void run() {
        if (sim) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try {
            if (trava == null) { WifiManager w = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE); if (w == null) return; trava = w.createMulticastLock("linhagens"); trava.setReferenceCounted(false); }
            if (sim) trava.acquire(); else if (trava.isHeld()) trava.release();
        } catch (RuntimeException e) { /* sem Wi-Fi: a entrada por IP continua valendo */ }
    } }); }

    /* ---------- giroscópio: envia os mesmos ângulos do evento deviceorientation da web ---------- */
    private void sensor(boolean liga) { if (giro == null) return; sensores.unregisterListener(this); if (liga) sensores.registerListener(this, giro, SensorManager.SENSOR_DELAY_GAME); }
    @Override public void onSensorChanged(SensorEvent e) {
        if (e.timestamp - ultimoGiro < 30000000L || web == null) return; ultimoGiro = e.timestamp;
        float[] m = new float[9], v = e.values.length > 4 ? java.util.Arrays.copyOf(e.values, 4) : e.values; SensorManager.getRotationMatrixFromVector(m, v);
        double[] a = Angulos.de(m); web.evaluateJavascript(String.format(java.util.Locale.ROOT, "window.deGiro&&deGiro(%.2f,%.2f,%.2f)", a[0], a[1], a[2]), null);
    }
    @Override public void onAccuracyChanged(Sensor s, int n) { }

    /* ---------- vida da tela ---------- */
    @Override public void onWindowFocusChanged(boolean foco) {
        super.onWindowFocusChanged(foco);
        if (foco) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
    @Override protected void onResume() { super.onResume(); web.onResume(); web.evaluateJavascript("window.somFora&&somFora(false)", null); if (giroLigado) sensor(true); }
    @Override protected void onPause() { sensor(false); web.evaluateJavascript("window.somFora&&somFora(true)", null); super.onPause(); } // o WebView segue vivo para a conversa não cair em saídas rápidas
    @Override public void onBackPressed() { if (pronta) avisa("{\"t\":\"voltar\"}"); else super.onBackPressed(); }
    @Override protected void onActivityResult(int p, int r, Intent d) { bt.resposta(p, r); }
    @Override public void onRequestPermissionsResult(int p, String[] n, int[] r) { bt.permissao(p, r); }
    @Override protected void onDestroy() { bt.fecha(); rede.fecha(); if (trava != null && trava.isHeld()) trava.release(); WebView w = web; web = null; if (w != null) { setContentView(new View(this)); w.destroy(); } super.onDestroy(); }
}
