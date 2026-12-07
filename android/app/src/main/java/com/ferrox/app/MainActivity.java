package com.ferrox.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;

/** Ferrox: abre la app web de cotizaciones y remitos y comparte los PDF con apps nativas. */
public class MainActivity extends Activity {
    private static final String HOST = "agustingullini-bot.github.io";
    private static final String START = "https://agustingullini-bot.github.io/ferrox-app/?app=android";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#0f0f11"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#141416"));
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.addJavascriptInterface(new Bridge(), "FerroxAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* sin app para abrirlo */ }
                return true;
            }
        });

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    private long lastBack = 0;

    /** Atrás: primero retrocede dentro de la app; en la pantalla principal pide tocar 2 veces para salir. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.ferroxBack && window.ferroxBack()) ? '1' : '0'", v -> {
            if ("\"1\"".equals(v)) return;
            if (web.canGoBack()) { web.goBack(); return; }
            long now = System.currentTimeMillis();
            if (now - lastBack < 2000) { finish(); return; }
            lastBack = now;
            Toast.makeText(this, "Tocá atrás de nuevo para salir", Toast.LENGTH_SHORT).show();
        });
    }

    /** Puente llamado desde la página: recibe el PDF en base64 y abre "Compartir". */
    private class Bridge {
        @JavascriptInterface
        public void sharePdf(String base64, String filename) {
            try {
                String safe = filename == null ? "documento.pdf" : filename.replaceAll("[^A-Za-z0-9._ -]", "_");
                if (!safe.toLowerCase().endsWith(".pdf")) safe += ".pdf";
                File dir = new File(getCacheDir(), "pdfs");
                if (!dir.exists()) dir.mkdirs();
                File f = new File(dir, safe);
                try (FileOutputStream os = new FileOutputStream(f)) { os.write(Base64.decode(base64, Base64.DEFAULT)); }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, "com.ferrox.app.files", f);
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("application/pdf");
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(android.content.ClipData.newRawUri(safe, uri));
                final Intent chooser = Intent.createChooser(send, safe);
                runOnUiThread(() -> startActivity(chooser));
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "No se pudo compartir el PDF", Toast.LENGTH_LONG).show());
            }
        }
    }
}
