package br.com.paulapresentes.graficos;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.*;
import java.io.*;
import java.util.*;

/** Mostra o aplicativo web embutido e cuida de abrir e salvar arquivos. */
public class Principal extends Activity {
  static final String HOST = "appassets.androidplatform.net";
  WebView tela;
  ValueCallback<Uri[]> escolha;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if (Build.VERSION.SDK_INT < 29) requestPermissions(new String[]{android.Manifest.permission.WRITE_EXTERNAL_STORAGE}, 2);
    tela = new WebView(this);
    WebSettings s = tela.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
    s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
    s.setMediaPlaybackRequiresUserGesture(false);
    tela.addJavascriptInterface(new Arquivos(), "PaulaAndroid");
    tela.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!HOST.equals(r.getUrl().getHost())) return null;
        String p = String.valueOf(r.getUrl().getPath()).substring(1);
        String t = p.endsWith(".html") ? "text/html" : p.endsWith(".css") ? "text/css" : p.endsWith(".js") ? "text/javascript" : "image/png";
        try { return new WebResourceResponse(t, t.startsWith("text") ? "utf-8" : null, getAssets().open(p)); }
        catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Nao encontrado", new HashMap<>(), new ByteArrayInputStream(new byte[0])); }
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
    });
    tela.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> c, FileChooserParams p) {
        if (escolha != null) escolha.onReceiveValue(null);
        escolha = c;
        boolean imagem = String.join(",", p.getAcceptTypes()).startsWith("image/");
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(imagem ? "image/*" : "*/*");
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
        try { startActivityForResult(i, 1); } catch (Exception e) { escolha = null; return false; }
        return true;
      }
    });
    setContentView(tela);
    tela.loadUrl("https://" + HOST + "/index.html");
  }

  @Override protected void onActivityResult(int q, int r, Intent d) {
    if (q != 1 || escolha == null) return;
    Uri[] u = null;
    if (r == RESULT_OK && d != null) {
      if (d.getClipData() != null) { u = new Uri[d.getClipData().getItemCount()]; for (int i = 0; i < u.length; i++) u[i] = d.getClipData().getItemAt(i).getUri(); }
      else if (d.getData() != null) u = new Uri[]{d.getData()};
    }
    escolha.onReceiveValue(u); escolha = null;
  }

  @Override public void onBackPressed() {
    tela.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d)d.close();return !!d})()", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
  }

  class Arquivos {
    final Map<String, OutputStream> abertos = new HashMap<>();
    final Map<String, Uri> uris = new HashMap<>();

    @JavascriptInterface public synchronized String comeca(String nome, String tipo) {
      try {
        String id = UUID.randomUUID().toString();
        nome = nome.replaceAll("[\\\\/:*?\"<>|]", "-");
        if (Build.VERSION.SDK_INT >= 29) {
          ContentValues c = new ContentValues();
          c.put(MediaStore.MediaColumns.DISPLAY_NAME, nome); c.put(MediaStore.MediaColumns.MIME_TYPE, tipo);
          c.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS); c.put(MediaStore.MediaColumns.IS_PENDING, 1);
          Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c);
          abertos.put(id, getContentResolver().openOutputStream(u)); uris.put(id, u);
        } else {
          File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS); dir.mkdirs();
          File f = new File(dir, nome); int p = nome.lastIndexOf('.');
          for (int n = 1; f.exists(); n++) f = new File(dir, nome.substring(0, p) + " (" + n + ")" + nome.substring(p));
          abertos.put(id, new FileOutputStream(f)); uris.put(id, Uri.fromFile(f));
        }
        return id;
      } catch (Exception e) { return ""; }
    }
    @JavascriptInterface public synchronized boolean pedaco(String id, String b64) {
      try { abertos.get(id).write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
    }
    @JavascriptInterface public synchronized boolean termina(String id) {
      try {
        abertos.remove(id).close(); Uri u = uris.remove(id);
        if (Build.VERSION.SDK_INT >= 29) { ContentValues c = new ContentValues(); c.put(MediaStore.MediaColumns.IS_PENDING, 0); getContentResolver().update(u, c, null, null); }
        else android.media.MediaScannerConnection.scanFile(Principal.this, new String[]{u.getPath()}, null, null);
        return true;
      } catch (Exception e) { return false; }
    }
  }
}
