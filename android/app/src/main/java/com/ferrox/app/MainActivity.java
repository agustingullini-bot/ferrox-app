package com.ferrox.app;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;

/** Ferrox: abre la app web (cotizaciones, remitos, producción, stock, chat) y suma lo nativo:
 *  avisos push, cámara/galería para fotos y videos, y compartir PDF/DXF. */
public class MainActivity extends Activity {
    private static final String HOST = "agustingullini-bot.github.io";
    private static final String START = "https://agustingullini-bot.github.io/ferrox-app/?app=android";
    private static final int REQ_FILES = 41, REQ_NOTIF = 42;
    static volatile boolean visible = false;
    private WebView web;
    private ValueCallback<Uri[]> filesCb;
    private String openTab = null, openHilo = "";

    static void initFirebase(android.content.Context c) {
        if (!FirebaseApp.getApps(c).isEmpty()) return;
        FirebaseApp.initializeApp(c, new FirebaseOptions.Builder()
                .setApplicationId("1:232884303158:android:b2310d8c6e3419f5a1ef97")
                .setApiKey("AIzaSyB7PN9G681Smd0PTULl7AoyO2lYRZFfJEI")
                .setProjectId("ferrox-app")
                .setGcmSenderId("232884303158")
                .setStorageBucket("ferrox-app.firebasestorage.app")
                .build());
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        initFirebase(this);
        FerroxMessagingService.ensureChannel(this);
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
            @Override
            public void onPageFinished(WebView view, String url) {
                if (openTab != null) { final String t = openTab, h = openHilo; openTab = null; view.postDelayed(() -> openInPage(t, h), 1500); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (filesCb != null) filesCb.onReceiveValue(null);
                filesCb = cb;
                return openChooser(p);
            }
        });

        readOpen(getIntent());
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START);
        askNotifPermission();
    }

    private void askNotifPermission() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        readOpen(intent);
        if (openTab != null) { final String t = openTab, h = openHilo; openTab = null; openInPage(t, h); }
    }

    private void readOpen(Intent i) {
        if (i == null) return;
        if (i.getStringExtra("tab") != null) { openTab = i.getStringExtra("tab"); openHilo = i.getStringExtra("hilo") == null ? "" : i.getStringExtra("hilo"); }
        else if (i.getBooleanExtra("chat", false)) { openTab = "chat"; openHilo = ""; }
    }

    /** Abre en la página la sección de la notificación tocada (chat de una cotización, calendario…). */
    private void openInPage(String tab, String hilo) {
        if (web == null) return;
        String js = "window.ferroxOpen ? window.ferroxOpen(" + JSONObject.quote(tab) + "," + JSONObject.quote(hilo) + ") : (window.ferroxOpenChat && window.ferroxOpenChat())";
        web.evaluateJavascript(js, null);
    }

    // Batería: en segundo plano la página se duerme (timers y conexión); los avisos llegan por push
    @Override protected void onResume() { super.onResume(); visible = true; FerroxMessagingService.clearAll(this); if (web != null) { web.onResume(); web.resumeTimers(); } }
    @Override protected void onPause() { super.onPause(); visible = false; if (web != null) { web.evaluateJavascript("window.HornBg&&window.HornBg()", null); web.onPause(); web.pauseTimers(); } }

    /** Selector de archivos: cámara (foto o video) y galería. */
    private boolean openChooser(WebChromeClient.FileChooserParams p) {
        try {
            String[] types = p.getAcceptTypes();
            StringBuilder sb = new StringBuilder(); if (types != null) for (String t : types) sb.append(t).append(','); String accept = sb.toString().replace(",", "").isEmpty() ? "" : sb.toString();
            boolean video = accept.contains("video"), image = accept.contains("image") || accept.trim().isEmpty();
            List<Intent> cams = new ArrayList<>();
            camPhoto = null;
            if (image) {
                File dir = new File(getCacheDir(), "camara"); if (!dir.exists()) dir.mkdirs();
                File f = new File(dir, "foto_" + System.currentTimeMillis() + ".jpg");
                camPhoto = FileProvider.getUriForFile(this, "com.ferrox.app.files", f);
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                cam.putExtra(MediaStore.EXTRA_OUTPUT, camPhoto);
                cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                cam.setClipData(ClipData.newRawUri("foto", camPhoto));
                cams.add(cam);
            }
            if (video) cams.add(new Intent(MediaStore.ACTION_VIDEO_CAPTURE));
            Intent launch;
            if (p.isCaptureEnabled() && cams.size() == 1) launch = cams.get(0);
            else {
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType(video && !image ? "video/*" : image && !video ? "image/*" : "*/*");
                if (image && video) pick.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "video/*"});
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE);
                launch = Intent.createChooser(pick, "Elegir archivo");
                launch.putExtra(Intent.EXTRA_INITIAL_INTENTS, cams.toArray(new Intent[0]));
            }
            startActivityForResult(launch, REQ_FILES);
            return true;
        } catch (Exception e) {
            if (filesCb != null) { filesCb.onReceiveValue(null); filesCb = null; }
            Toast.makeText(this, "No se pudo abrir la cámara ni la galería", Toast.LENGTH_LONG).show();
            return false;
        }
    }
    private Uri camPhoto;

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_FILES || filesCb == null) return;
        Uri[] out = null;
        if (res == RESULT_OK) {
            List<Uri> l = new ArrayList<>();
            if (data != null && data.getClipData() != null) {
                ClipData cd = data.getClipData();
                for (int i = 0; i < cd.getItemCount(); i++) { Uri u = cd.getItemAt(i).getUri(); if (u != null && !"com.ferrox.app.files".equals(u.getAuthority())) l.add(u); }
            }
            if (l.isEmpty() && data != null && data.getData() != null && !"com.ferrox.app.files".equals(data.getData().getAuthority())) l.add(data.getData());
            if (l.isEmpty() && camPhoto != null) { Uri[] c = existing(camPhoto); if (c != null) l.add(c[0]); }
            if (!l.isEmpty()) out = l.toArray(new Uri[0]);
        }
        filesCb.onReceiveValue(out);
        filesCb = null; camPhoto = null;
    }
    private Uri[] existing(Uri u) {
        if (u == null) return null;
        File f = new File(new File(getCacheDir(), "camara"), u.getLastPathSegment() == null ? "" : u.getLastPathSegment());
        return f.exists() && f.length() > 0 ? new Uri[]{u} : null;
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

    private void share(String base64, String filename, String mime, String fallbackName) {
        try {
            String safe = filename == null || filename.isEmpty() ? fallbackName : filename.replaceAll("[^A-Za-z0-9._ -]", "_");
            File dir = new File(getCacheDir(), "pdfs");
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, safe);
            try (FileOutputStream os = new FileOutputStream(f)) { os.write(Base64.decode(base64, Base64.DEFAULT)); }
            Uri uri = FileProvider.getUriForFile(MainActivity.this, "com.ferrox.app.files", f);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(safe, uri));
            final Intent chooser = Intent.createChooser(send, safe);
            runOnUiThread(() -> startActivity(chooser));
        } catch (Exception e) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, "No se pudo compartir el archivo", Toast.LENGTH_LONG).show());
        }
    }

    /** Puente llamado desde la página. */
    private class Bridge {
        @JavascriptInterface
        public void sharePdf(String base64, String filename) {
            String n = filename == null ? "documento.pdf" : filename;
            if (!n.toLowerCase().endsWith(".pdf")) n += ".pdf";
            share(base64, n, "application/pdf", "documento.pdf");
        }
        @JavascriptInterface
        public void shareFile(String base64, String filename, String mime) { share(base64, filename, mime, "archivo"); }

        /** Pide el token de avisos push y se lo pasa a la página (window.onFerroxPushToken). */
        @JavascriptInterface
        public void requestPushToken() {
            runOnUiThread(MainActivity.this::askNotifPermission);
            try {
                FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
                    if (!t.isSuccessful() || t.getResult() == null) return;
                    String js = "window.onFerroxPushToken && window.onFerroxPushToken(" + JSONObject.quote(t.getResult()) + ")";
                    runOnUiThread(() -> web.evaluateJavascript(js, null));
                });
            } catch (Exception e) { /* sin Google Play Services */ }
        }
        @JavascriptInterface
        public void setBadge(int n) { if (n == 0) FerroxMessagingService.clearAll(MainActivity.this); }
        @JavascriptInterface
        public int appVersion() { return 6; }
    }
}
