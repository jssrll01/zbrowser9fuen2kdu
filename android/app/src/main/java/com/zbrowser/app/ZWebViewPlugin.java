package com.zbrowser.app;

import android.Manifest;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Environment;
import android.os.Message;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.webkit.ProfileStore;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "ZWebView")
public class ZWebViewPlugin extends Plugin {
    static final int REQ_CHOOSER = 7421;
    static ValueCallback<Uri[]> chooser;

    interface Ans { void on(boolean ok); }

    static class Tab {
        String id;
        WebView web;
        boolean incognito;
        boolean desktop;
        String defaultUa = "";
    }

    private FrameLayout overlay;
    private final Map<String, Tab> tabs = new HashMap<>();
    private String current;
    private float bx, by, bw, bh;
    private boolean visible = true;
    private boolean js = true, thirdCookies = true, dnt = false;
    private String locPolicy = "ask", camPolicy = "ask", micPolicy = "ask";
    private int incognitoCount = 0;
    private View customView;
    private WebChromeClient.CustomViewCallback customCb;

    static void onChooserResult(int req, int res, Intent data) {
        if (req != REQ_CHOOSER || chooser == null) return;
        Uri[] r = WebChromeClient.FileChooserParams.parseResult(res, data);
        chooser.onReceiveValue(r);
        chooser = null;
    }

    private void ui(Runnable r) { getActivity().runOnUiThread(r); }
    private void emit(String name, JSObject o) { notifyListeners(name, o); }
    private JSObject ev(Tab t) { JSObject o = new JSObject(); o.put("tabId", t.id); return o; }

    private void ensureOverlay() {
        if (overlay != null) return;
        WebView host = getBridge().getWebView();
        ViewGroup parent = (ViewGroup) host.getParent();
        overlay = new FrameLayout(getContext());
        parent.addView(overlay, new ViewGroup.LayoutParams(-1, -1));
    }

    private void layout(WebView w) {
        float d = getContext().getResources().getDisplayMetrics().density;
        View host = getBridge().getWebView();
        FrameLayout.LayoutParams lp;
        if (bw <= 0 || bh <= 0) {
            lp = new FrameLayout.LayoutParams(-1, -1);
        } else {
            lp = new FrameLayout.LayoutParams(Math.round(bw * d), Math.round(bh * d));
            lp.leftMargin = Math.round(bx * d) + host.getLeft();
            lp.topMargin = Math.round(by * d) + host.getTop();
        }
        w.setLayoutParams(lp);
    }

    private void applyVis() {
        for (Tab t : tabs.values()) {
            boolean show = visible && t.id.equals(current);
            t.web.setVisibility(show ? View.VISIBLE : View.GONE);
        }
    }

    private boolean online() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            android.net.Network n = cm.getActiveNetwork();
            if (n == null) return false;
            NetworkCapabilities c = cm.getNetworkCapabilities(n);
            return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception e) { return true; }
    }

    private String b64(Bitmap b, Bitmap.CompressFormat f, int q) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        b.compress(f, q, o);
        return Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
    }

    private void applyUa(Tab t) {
        String d = t.defaultUa;
        String ua;
        if (t.desktop) {
            String v = "120.0.0.0";
            Matcher m = Pattern.compile("Chrome/([\\d.]+)").matcher(d);
            if (m.find()) v = m.group(1);
            ua = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/" + v + " Safari/537.36";
        } else {
            ua = d.replace("; wv", "").replaceFirst("Version/\\S+ ", "");
        }
        t.web.getSettings().setUserAgentString(ua);
    }

    private void load(Tab t, String url) {
        if (dnt && url.startsWith("http")) {
            Map<String, String> h = new HashMap<>();
            h.put("DNT", "1");
            h.put("Sec-GPC", "1");
            t.web.loadUrl(url, h);
        } else {
            t.web.loadUrl(url);
        }
    }

    private String errName(int c) {
        switch (c) {
            case WebViewClient.ERROR_HOST_LOOKUP: return "ERR_NAME_NOT_RESOLVED";
            case WebViewClient.ERROR_CONNECT: return "ERR_CONNECTION_REFUSED";
            case WebViewClient.ERROR_TIMEOUT: return "ERR_CONNECTION_TIMED_OUT";
            case WebViewClient.ERROR_FAILED_SSL_HANDSHAKE: return "ERR_SSL_PROTOCOL_ERROR";
            case WebViewClient.ERROR_UNSUPPORTED_SCHEME: return "ERR_UNKNOWN_URL_SCHEME";
            case WebViewClient.ERROR_BAD_URL: return "ERR_INVALID_URL";
            case WebViewClient.ERROR_REDIRECT_LOOP: return "ERR_TOO_MANY_REDIRECTS";
            default: return "ERR_FAILED";
        }
    }

    private void nav(Tab t) {
        JSObject o = ev(t);
        o.put("canGoBack", t.web.canGoBack());
        o.put("canGoForward", t.web.canGoForward());
        emit("navState", o);
    }

    private void ssl(Tab t) {
        String u = t.web.getUrl();
        String st = "none";
        if (u != null) {
            if (u.startsWith("https:")) st = (t.web.getCertificate() != null) ? "secure" : "insecure";
            else if (u.startsWith("http:")) st = "insecure";
        }
        JSObject o = ev(t);
        o.put("state", st);
        emit("sslState", o);
    }

    private boolean external(Tab t, String url) {
        String u = url.toLowerCase();
        if (u.startsWith("http:") || u.startsWith("https:") || u.startsWith("about:") || u.startsWith("data:")
                || u.startsWith("blob:") || u.startsWith("javascript:")) return false;
        try {
            Intent i;
            if (u.startsWith("intent:")) i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
            else i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            i.setComponent(null);
            i.setSelector(null);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) {
            try {
                Intent i2 = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                String fb = i2.getStringExtra("browser_fallback_url");
                if (fb != null) t.web.loadUrl(fb);
            } catch (Exception ignored) { }
        }
        return true;
    }

    private String combine(String a, String b) {
        if ("block".equals(a) || "block".equals(b)) return "block";
        if ("ask".equals(a) || "ask".equals(b)) return "ask";
        return "allow";
    }

    private void ensurePerm(String... ps) {
        for (String p : ps) {
            if (ContextCompat.checkSelfPermission(getContext(), p) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(getActivity(), new String[]{p}, 9001);
            }
        }
    }

    private void decide(String policy, String what, String origin, final Ans a) {
        if ("allow".equals(policy)) { a.on(true); return; }
        if ("block".equals(policy)) { a.on(false); return; }
        try {
            new AlertDialog.Builder(getActivity())
                .setTitle("Allow site access?")
                .setMessage(origin + " wants to " + what)
                .setPositiveButton("Allow", (d, w) -> a.on(true))
                .setNegativeButton("Block", (d, w) -> a.on(false))
                .setOnCancelListener(d -> a.on(false))
                .show();
        } catch (Exception e) { a.on(false); }
    }

    private WebViewClient client(final Tab t) {
        return new WebViewClient() {
            @Override public void onPageStarted(WebView v, String url, Bitmap f) {
                JSObject o = ev(t); o.put("url", url); emit("pageStarted", o); nav(t);
            }
            @Override public void onPageFinished(WebView v, String url) {
                JSObject o = ev(t); o.put("url", url); o.put("title", v.getTitle()); emit("pageFinished", o);
                nav(t); ssl(t);
            }
            @Override public void doUpdateVisitedHistory(WebView v, String url, boolean isReload) {
                JSObject o = ev(t); o.put("url", url); emit("urlChanged", o); nav(t);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return external(t, r.getUrl().toString());
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame()) return;
                JSObject o = ev(t);
                o.put("url", r.getUrl().toString());
                o.put("code", online() ? errName(e.getErrorCode()) : "ERR_INTERNET_DISCONNECTED");
                o.put("description", String.valueOf(e.getDescription()));
                emit("loadError", o);
            }
            @Override public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) {
                h.cancel();
                JSObject o = ev(t);
                o.put("url", e.getUrl());
                o.put("code", "ERR_CERT_AUTHORITY_INVALID");
                o.put("description", "Your connection is not private");
                emit("loadError", o);
            }
        };
    }

    private WebChromeClient chrome(final Tab t) {
        return new WebChromeClient() {
            @Override public void onProgressChanged(WebView v, int p) {
                JSObject o = ev(t); o.put("progress", p / 100.0); emit("progress", o);
            }
            @Override public void onReceivedTitle(WebView v, String title) {
                JSObject o = ev(t); o.put("title", title); emit("titleChanged", o);
            }
            @Override public void onReceivedIcon(WebView v, Bitmap icon) {
                if (icon == null) return;
                try {
                    Bitmap s = Bitmap.createScaledBitmap(icon, 48, 48, true);
                    JSObject o = ev(t); o.put("data", b64(s, Bitmap.CompressFormat.PNG, 100)); emit("faviconReceived", o);
                } catch (Exception ignored) { }
            }
            @Override public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                final WebView tmp = new WebView(getActivity());
                tmp.setWebViewClient(new WebViewClient() {
                    boolean done = false;
                    void fire(String u) {
                        if (done) return;
                        done = true;
                        JSObject o = ev(t); o.put("url", u); o.put("incognito", t.incognito);
                        emit("newWindow", o);
                        tmp.post(() -> tmp.destroy());
                    }
                    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                        fire(r.getUrl().toString()); return true;
                    }
                    @Override public void onPageStarted(WebView v, String u, Bitmap f) {
                        if (u != null && !"about:blank".equals(u)) fire(u);
                    }
                });
                WebView.WebViewTransport tr = (WebView.WebViewTransport) resultMsg.obj;
                tr.setWebView(tmp);
                resultMsg.sendToTarget();
                return true;
            }
            @Override public void onGeolocationPermissionsShowPrompt(final String origin, final GeolocationPermissions.Callback cb) {
                decide(locPolicy, "access your location", origin, ok -> {
                    if (ok) ensurePerm(Manifest.permission.ACCESS_FINE_LOCATION);
                    cb.invoke(origin, ok, false);
                });
            }
            @Override public void onPermissionRequest(final PermissionRequest req) {
                String pol = "allow";
                boolean cam = false, mic = false;
                for (String r : req.getResources()) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) { cam = true; pol = combine(pol, camPolicy); }
                    else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) { mic = true; pol = combine(pol, micPolicy); }
                }
                final boolean fc = cam, fm = mic;
                String what = fc && fm ? "use your camera and microphone" : fc ? "use your camera" : "use your microphone";
                decide(pol, what, req.getOrigin().toString(), ok -> {
                    if (ok) {
                        if (fc) ensurePerm(Manifest.permission.CAMERA);
                        if (fm) ensurePerm(Manifest.permission.RECORD_AUDIO);
                        req.grant(req.getResources());
                    } else req.deny();
                });
            }
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                try {
                    getActivity().startActivityForResult(params.createIntent(), REQ_CHOOSER);
                } catch (Exception e) { chooser = null; return false; }
                return true;
            }
            @Override public void onShowCustomView(View view, CustomViewCallback cb) {
                if (customView != null) { cb.onCustomViewHidden(); return; }
                customView = view; customCb = cb;
                view.setBackgroundColor(0xFF000000);
                overlay.addView(view, new FrameLayout.LayoutParams(-1, -1));
                JSObject o = new JSObject(); o.put("active", true); emit("fullscreen", o);
            }
            @Override public void onHideCustomView() {
                if (customView == null) return;
                overlay.removeView(customView);
                customView = null;
                if (customCb != null) customCb.onCustomViewHidden();
                JSObject o = new JSObject(); o.put("active", false); emit("fullscreen", o);
            }
        };
    }

    private Tab make(String id, boolean inc, boolean desktop) {
        WebView w = new WebView(getActivity());
        Tab t = new Tab();
        t.id = id; t.web = w; t.incognito = inc; t.desktop = desktop;
        if (inc) {
            try {
                if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
                    ProfileStore.getInstance().getOrCreateProfile("zincog");
                    WebViewCompat.setProfile(w, "zincog");
                }
            } catch (Throwable ignored) { }
            incognitoCount++;
        }
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(js);
        s.setDomStorageEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setSupportZoom(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        if (inc) { s.setCacheMode(WebSettings.LOAD_NO_CACHE); s.setSaveFormData(false); }
        t.defaultUa = s.getUserAgentString();
        applyUa(t);
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, thirdCookies);
        w.setBackgroundColor(inc ? 0xFF202124 : 0xFFFFFFFF);
        w.setWebViewClient(client(t));
        w.setWebChromeClient(chrome(t));
        w.setDownloadListener((url, ua, cd, mime, len) -> {
            try {
                String fn = URLUtil.guessFileName(url, cd, mime);
                DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
                if (mime != null) r.setMimeType(mime);
                String ck = CookieManager.getInstance().getCookie(url);
                if (ck != null) r.addRequestHeader("cookie", ck);
                r.addRequestHeader("User-Agent", ua);
                r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fn);
                DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
                dm.enqueue(r);
                JSObject o = ev(t);
                o.put("url", url); o.put("name", fn); o.put("mime", mime); o.put("size", len);
                emit("downloadStarted", o);
            } catch (Exception e) {
                JSObject o = ev(t); o.put("url", url); emit("downloadFailed", o);
            }
        });
        w.setVisibility(View.GONE);
        overlay.addView(w);
        layout(w);
        tabs.put(id, t);
        return t;
    }

    private void wipeIncognito() {
        try {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
                ProfileStore.getInstance().deleteProfile("zincog");
            }
        } catch (Throwable ignored) { }
    }

    @PluginMethod
    public void createTab(final PluginCall call) {
        final String id = call.getString("tabId");
        final String url = call.getString("url", "about:blank");
        final boolean inc = call.getBoolean("incognito", false);
        final boolean desktop = call.getBoolean("desktop", false);
        ui(() -> {
            try {
                ensureOverlay();
                if (!tabs.containsKey(id)) {
                    Tab t = make(id, inc, desktop);
                    load(t, url);
                }
                call.resolve();
            } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
        });
    }

    @PluginMethod
    public void closeTab(final PluginCall call) {
        final String id = call.getString("tabId");
        ui(() -> {
            Tab t = tabs.remove(id);
            if (t != null && overlay != null) {
                overlay.removeView(t.web);
                t.web.stopLoading();
                t.web.destroy();
                if (t.incognito) {
                    incognitoCount--;
                    if (incognitoCount <= 0) { incognitoCount = 0; wipeIncognito(); }
                }
                if (id.equals(current)) current = null;
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void switchTab(final PluginCall call) {
        final String id = call.getString("tabId");
        ui(() -> { current = id; applyVis(); call.resolve(); });
    }

    @PluginMethod
    public void loadUrl(final PluginCall call) {
        final Tab t = tabs.get(call.getString("tabId"));
        final String url = call.getString("url", "about:blank");
        ui(() -> { if (t != null) load(t, url); call.resolve(); });
    }

    @PluginMethod
    public void goBack(final PluginCall call) {
        final Tab t = tabs.get(call.getString("tabId"));
        ui(() -> { if (t != null && t.web.canGoBack()) t.web.goBack(); call.resolve(); });
    }

    @PluginMethod
    public void goForward(final PluginCall call) {
        final Tab t = tabs.get(call.getString("tabId"));
        ui(() -> { if (t != null && t.web.canGoForward()) t.web.goForward(); call.resolve(); });
    }

    @PluginMethod
    public void reload(final PluginCall call) {
        final Tab t = tabs.get(call.getString("tabId"));
        ui(() -> { if (t != null) t.web.reload(); call.resolve(); });
    }

    @PluginMethod
    public void stop(final PluginCall call) {
        final Tab t = tabs.get(call.getString("tabId"));
        ui(() -> { if (t != null) t.web.stopLoading(); call.resolve(); });
    }

    @PluginMethod
    public void setBounds(final PluginCall call) {
        bx = call.getFloat("x", 0f);
        by = call.getFloat("y", 0f);
        bw = call.getFloat("width", 0f);
        bh = call.getFloat("height", 0f);
        ui(() -> { for (Tab t : tabs.values()) layout(t.web); call.resolve(); });
    }

    @PluginMethod
    public void show(final PluginCall call) {
        ui(() -> { visible = true; applyVis(); call.resolve(); });
    }

    @PluginMethod
    public void hide(final PluginCall call) {
        ui(() -> { visible = false; applyVis(); call.resolve(); });
    }

    @PluginMethod
    public void findInPage(final PluginCall call) {
        final Tab t = tabs.get(call.getString("tabId"));
        final String q = call.getString("query", "");
        final boolean hasNext = call.getData().has("next");
        final boolean next = call.getBoolean("next", true);
        ui(() -> {
            if (t != null) {
                t.web.setFindListener((active, total, done) -> {
                    JSObject o = ev(t); o.put("active", active); o.put("total", total); emit("findResult", o);
                });
                if (q.isEmpty()) t.web.clearMatches();
                else if (hasNext) t.web.findNext(next);
                else t.web.findAllAsync(q);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setDesktopMode(final PluginCall call) {
        final Tab t = tabs.get(call.getString("tabId"));
        final boolean en = call.getBoolean("enabled", false);
        ui(() -> {
            if (t != null) { t.desktop = en; applyUa(t); t.web.reload(); }
            call.resolve();
        });
    }

    @PluginMethod
    public void clearData(final PluginCall call) {
        final String types = call.getArray("types") != null ? call.getArray("types").toString() : "[]";
        ui(() -> {
            if (types.contains("cache")) for (Tab t : tabs.values()) t.web.clearCache(true);
            if (types.contains("history")) for (Tab t : tabs.values()) t.web.clearHistory();
            if (types.contains("forms")) for (Tab t : tabs.values()) t.web.clearFormData();
            if (types.contains("cookies")) {
                CookieManager cm = CookieManager.getInstance();
                cm.removeAllCookies(null);
                cm.flush();
            }
            if (types.contains("siteData")) WebStorage.getInstance().deleteAllData();
            call.resolve();
        });
    }

    @PluginMethod
    public void captureThumbnail(final PluginCall call) {
        final Tab t = tabs.get(call.getString("tabId"));
        ui(() -> {
            JSObject out = new JSObject();
            out.put("data", "");
            try {
                if (t != null && t.web.getVisibility() == View.VISIBLE && t.web.getWidth() > 0 && t.web.getHeight() > 0) {
                    int ww = t.web.getWidth(), hh = t.web.getHeight();
                    float sc = 300f / ww;
                    Bitmap b = Bitmap.createBitmap(300, Math.max(1, Math.round(hh * sc)), Bitmap.Config.RGB_565);
                    Canvas c = new Canvas(b);
                    c.scale(sc, sc);
                    t.web.draw(c);
                    out.put("data", b64(b, Bitmap.CompressFormat.JPEG, 45));
                    b.recycle();
                }
            } catch (Throwable ignored) { }
            call.resolve(out);
        });
    }

    @PluginMethod
    public void setPolicy(final PluginCall call) {
        js = call.getBoolean("javascript", true);
        thirdCookies = call.getBoolean("thirdPartyCookies", true);
        dnt = call.getBoolean("dnt", false);
        locPolicy = call.getString("location", "ask");
        camPolicy = call.getString("camera", "ask");
        micPolicy = call.getString("microphone", "ask");
        ui(() -> {
            for (Tab t : tabs.values()) {
                t.web.getSettings().setJavaScriptEnabled(js);
                CookieManager.getInstance().setAcceptThirdPartyCookies(t.web, thirdCookies);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void share(final PluginCall call) {
        final String text = call.getString("text", "");
        ui(() -> {
            try {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, text);
                getActivity().startActivity(Intent.createChooser(i, null));
            } catch (Exception ignored) { }
            call.resolve();
        });
    }

    @PluginMethod
    public void info(final PluginCall call) {
        JSObject o = new JSObject();
        String ver = "";
        try {
            Matcher m = Pattern.compile("Chrome/([\\d.]+)").matcher(WebSettings.getDefaultUserAgent(getContext()));
            if (m.find()) ver = m.group(1);
        } catch (Exception ignored) { }
        o.put("webview", ver);
        o.put("android", Build.VERSION.RELEASE);
        o.put("model", Build.MODEL);
        o.put("build", Build.DISPLAY);
        call.resolve(o);
    }
}
