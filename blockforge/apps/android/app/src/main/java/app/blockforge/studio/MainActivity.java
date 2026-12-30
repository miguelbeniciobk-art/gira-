package app.blockforge.studio;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Mostra o estúdio (assets/index.html) e liga arquivos, área de transferência e botão voltar ao Android. */
public class MainActivity extends Activity {
    /** Endereço fictício: dá uma origem https à página sem usar a rede. */
    private static final String HOST = "blockforge.localhost";
    private static final int OPEN = 1, SAVE = 2;

    /** Sobrevive ao recreate(): evita reabrir em laço uma página que sempre cai. */
    private static long lastCrash;

    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private byte[] pending;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.bar));
        root.setOnApplyWindowInsetsListener((v, insets) -> { applyInsets(v, insets); return insets; });
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bar));
        root.addView(web);
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // leitura dos arquivos escolhidos no seletor
        s.setTextZoom(100);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        web.addJavascriptInterface(new Bridge(), "BlockForgeAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.loadUrl("https://" + HOST + "/");
    }

    private void applyInsets(View v, WindowInsets insets) {
        if (Build.VERSION.SDK_INT >= 30) {
            Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
        } else {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
        }
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) return null;
            try {
                if ("/".equals(url.getPath())) return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
            } catch (IOException ignored) {
                // cai no 404 abaixo
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !HOST.equals(request.getUrl().getHost());
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // Falta de memória derruba só a página; reabre uma vez em vez de fechar o app.
            long now = SystemClock.elapsedRealtime();
            boolean again = lastCrash != 0 && now - lastCrash < 5 * 60_000;
            lastCrash = now;
            if (again) showCrash(); else recreate();
            return true;
        }
    }

    private void showCrash() {
        root.removeAllViews();
        web.destroy();
        web = null;
        new AlertDialog.Builder(this)
            .setMessage(R.string.crash)
            .setPositiveButton(R.string.retry, (d, w) -> recreate())
            .setNegativeButton(R.string.close, (d, w) -> finish())
            .setCancelable(false)
            .show();
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (chooser != null) chooser.onReceiveValue(null);
            chooser = callback;
            // .obj, .bbmodel e .mtl não têm tipo MIME próprio, então o seletor mostra tudo.
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            if (launch(intent, OPEN)) return true;
            chooser = null;
            return false;
        }
    }

    private boolean launch(Intent intent, int code) {
        try {
            startActivityForResult(intent, code);
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }

    /** Métodos chamados pela página (src/platform.ts). */
    private class Bridge {
        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("BlockForge", text)));
        }

        @JavascriptInterface
        public void save(String name, String base64) {
            byte[] data = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> {
                pending = data;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, name);
                if (!launch(intent, SAVE)) saved(false);
            });
        }
    }

    private void saved(boolean ok) {
        pending = null;
        if (web != null) web.evaluateJavascript("window.blockforgeSaved && blockforgeSaved(" + ok + ")", null);
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == OPEN && chooser != null) {
            Uri[] files = null;
            ClipData many = result == RESULT_OK && data != null ? data.getClipData() : null;
            if (many != null) {
                files = new Uri[many.getItemCount()];
                for (int i = 0; i < files.length; i++) files[i] = many.getItemAt(i).getUri();
            } else if (uri != null) {
                files = new Uri[] {uri};
            }
            chooser.onReceiveValue(files);
            chooser = null;
        } else if (code == SAVE) {
            boolean ok = false;
            if (uri != null && pending != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    out.write(pending);
                    ok = true;
                } catch (IOException | NullPointerException e) {
                    android.util.Log.e("BlockForge", "Falha ao salvar", e);
                }
            }
            saved(ok);
        }
    }

    @Override
    @SuppressWarnings("deprecation") // o substituto exige API 33
    public void onBackPressed() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript("window.blockforgeBack ? blockforgeBack() : false", (handled) -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onDestroy() {
        root.removeAllViews();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
