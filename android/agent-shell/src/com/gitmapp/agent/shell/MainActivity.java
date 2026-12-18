package com.gitmapp.agent.shell;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class MainActivity extends Activity {
    private static final int REQ_RECORD_AUDIO = 4101;
    private static final int REQ_FILE_CHOOSER = 4102;

    private WebView webView;
    private LinearLayout errorBox;
    private TextView errorDetail;
    private PermissionRequest pendingWebPermission;
    private ValueCallback<Uri[]> filePathCallback;

    private String startUrl = "https://gitmapp.com";
    private String allowedHost = "";
    private String appName = "Kişisel Ajan";
    private String bgColor = "#131314";
    private String themeColor = "#8AB4F8";
    private String deviceToken = "";
    private boolean isLightTheme = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        loadAgentConfig();
        applyWindowColors();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(safeParseColor(bgColor, 0xFF131314));
        root.setFitsSystemWindows(true);

        webView = new WebView(this);
        webView.setBackgroundColor(safeParseColor(bgColor, 0xFF131314));
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(false);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        ws.setUseWideViewPort(true);
        ws.setLoadWithOverviewMode(true);
        ws.setSupportZoom(false);
        ws.setBuiltInZoomControls(false);
        ws.setDisplayZoomControls(false);
        ws.setUserAgentString(ws.getUserAgentString() + " GitmappAgentAndroid/1.1");

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
                if ("https".equals(scheme) || "http".equals(scheme)) {
                    String host = uri.getHost() == null ? "" : uri.getHost();
                    if (isAllowedHost(host)) {
                        return false;
                    }
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    return true;
                } catch (Exception ignored) {
                    return false;
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                errorBox.setVisibility(View.GONE);
                webView.setVisibility(View.VISIBLE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    String msg = error != null && error.getDescription() != null
                            ? error.getDescription().toString()
                            : "Bağlantı kurulamadı.";
                    showOfflineCard(msg);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    if (request == null) return;
                    String[] resources = request.getResources();
                    boolean needsAudio = false;
                    for (String r : resources) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                            needsAudio = true;
                            break;
                        }
                    }
                    if (!needsAudio) {
                        request.deny();
                        return;
                    }
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    } else {
                        if (pendingWebPermission != null) {
                            try { pendingWebPermission.deny(); } catch (Exception ignored) {}
                        }
                        pendingWebPermission = request;
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_RECORD_AUDIO);
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    try { filePathCallback.onReceiveValue(null); } catch (Exception ignored) {}
                    filePathCallback = null;
                }
                filePathCallback = callback;
                try {
                    Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    String mime = "*/*";
                    if (params != null && params.getAcceptTypes() != null && params.getAcceptTypes().length > 0) {
                        List<String> validTypes = new ArrayList<>();
                        for (String t : params.getAcceptTypes()) {
                            if (t != null && !t.trim().isEmpty()) {
                                validTypes.add(t.trim());
                            }
                        }
                        if (validTypes.size() == 1) {
                            mime = validTypes.get(0);
                        } else if (validTypes.size() > 1) {
                            mime = "*/*";
                            intent.putExtra(Intent.EXTRA_MIME_TYPES, validTypes.toArray(new String[0]));
                        }
                    }
                    intent.setType(mime);
                    if (params != null && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
                    Intent chooser = Intent.createChooser(intent, "Dosya Seç");
                    startActivityForResult(chooser, REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception ignored) {
                    filePathCallback = null;
                    if (callback != null) {
                        try { callback.onReceiveValue(null); } catch (Exception ignored2) {}
                    }
                    return false;
                }
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            if (url == null || url.isEmpty()) return;
            Uri uri = Uri.parse(url);
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
            if ("https".equals(scheme) || "http".equals(scheme)) {
                try {
                    DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (dm != null) {
                        DownloadManager.Request req = new DownloadManager.Request(uri);
                        String cookie = CookieManager.getInstance().getCookie(url);
                        if (cookie != null && !cookie.isEmpty()) req.addRequestHeader("Cookie", cookie);
                        if (userAgent != null && !userAgent.isEmpty()) req.addRequestHeader("User-Agent", userAgent);
                        String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
                        if (mimeType != null && !mimeType.isEmpty()) req.setMimeType(mimeType);
                        req.setTitle(fileName);
                        req.setDescription(appName);
                        req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                        req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
                        dm.enqueue(req);
                        Toast.makeText(this, fileName + " indiriliyor…", Toast.LENGTH_SHORT).show();
                        return;
                    }
                } catch (Exception ignored) {}
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {}
            } else {
                Toast.makeText(this, "Dosya indirme tarayıcıda destekleniyor.", Toast.LENGTH_SHORT).show();
            }
        });

        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        buildErrorOverlay(root);
        setContentView(root);
        String deepUrl = extractAllowedIntentUrl(getIntent());
        loadUrlWithToken(deepUrl != null ? deepUrl : startUrl);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String deepUrl = extractAllowedIntentUrl(intent);
        if (deepUrl != null && webView != null) {
            loadUrlWithToken(deepUrl);
        }
    }

    private String extractAllowedIntentUrl(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return null;
        Uri data = intent.getData();
        if (data == null) return null;
        String scheme = data.getScheme() == null ? "" : data.getScheme().toLowerCase();
        if (!"https".equals(scheme)) return null;
        String host = data.getHost() == null ? "" : data.getHost();
        return isAllowedHost(host) ? data.toString() : null;
    }

    private boolean isAllowedHost(String host) {
        if (allowedHost.isEmpty() || host == null || host.isEmpty()) return false;
        if (host.equalsIgnoreCase(allowedHost)) return true;
        String bare = allowedHost.toLowerCase().startsWith("www.") ? allowedHost.substring(4) : allowedHost;
        return host.equalsIgnoreCase(bare)
                || host.equalsIgnoreCase("www." + bare)
                || host.equalsIgnoreCase("app." + bare);
    }

    private void buildErrorOverlay(FrameLayout root) {
        errorBox = new LinearLayout(this);
        errorBox.setOrientation(LinearLayout.VERTICAL);
        errorBox.setGravity(Gravity.CENTER);
        int pad = dp(28);
        errorBox.setPadding(pad, pad, pad, pad);
        errorBox.setBackgroundColor(safeParseColor(bgColor, 0xFF131314));
        errorBox.setVisibility(View.GONE);

        int inkColor = isLightTheme ? 0xFF1F1F1F : 0xFFE3E3E3;
        int mutColor = isLightTheme ? 0xFF444746 : 0xFFC4C7C5;
        int btnBg = safeParseColor(themeColor, isLightTheme ? 0xFF0B57D0 : 0xFF8AB4F8);
        int btnInk = isLightTheme ? 0xFFFFFFFF : 0xFF062E6F;

        TextView title = new TextView(this);
        title.setText(appName + " çevrimdışı");
        title.setTextSize(20f);
        title.setTextColor(inkColor);
        title.setGravity(Gravity.CENTER);
        errorBox.addView(title);

        errorDetail = new TextView(this);
        errorDetail.setText("İnternet bağlantısı kontrol ediliyor. Hazır olduğunda yeniden dene.");
        errorDetail.setTextSize(14f);
        errorDetail.setTextColor(mutColor);
        errorDetail.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        dLp.topMargin = dp(10);
        dLp.bottomMargin = dp(20);
        errorBox.addView(errorDetail, dLp);

        Button retry = new Button(this);
        retry.setText("Yeniden Bağlan");
        retry.setAllCaps(false);
        retry.setTextColor(btnInk);
        retry.setBackgroundColor(btnBg);
        retry.setPadding(dp(24), dp(12), dp(24), dp(12));
        retry.setOnClickListener(v -> {
            errorBox.setVisibility(View.GONE);
            webView.setVisibility(View.VISIBLE);
            loadStartUrl();
        });
        errorBox.addView(retry);

        root.addView(errorBox, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
    }

    private void showOfflineCard(String reason) {
        errorDetail.setText(appName + " şu an ulaşılamıyor (" + reason + "). Bağlantıyı kontrol edip yeniden dene.");
        webView.setVisibility(View.GONE);
        errorBox.setVisibility(View.VISIBLE);
    }

    private void loadStartUrl() {
        loadUrlWithToken(startUrl);
    }

    private void loadUrlWithToken(String url) {
        Map<String, String> headers = new HashMap<>();
        if (!deviceToken.isEmpty()) {
            headers.put("X-Agent-Device-Token", deviceToken);
        }
        webView.loadUrl(url, headers);
    }

    private void loadAgentConfig() {
        try (InputStream is = getAssets().open("agent-config.json");
             ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) > 0) {
                bos.write(buf, 0, n);
            }
            JSONObject obj = new JSONObject(new String(bos.toByteArray(), StandardCharsets.UTF_8));
            String u = obj.optString("startUrl", "").trim();
            if (!u.isEmpty()) startUrl = u;
            String name = obj.optString("appName", "").trim();
            if (!name.isEmpty()) appName = name;
            String bg = obj.optString("bgColor", "").trim();
            if (!bg.isEmpty()) bgColor = bg;
            String tc = obj.optString("themeColor", "").trim();
            if (!tc.isEmpty()) themeColor = tc;
            deviceToken = obj.optString("deviceToken", "").trim();
            isLightTheme = "light".equalsIgnoreCase(obj.optString("surfaceTheme", "dark"));
            try {
                String h = Uri.parse(startUrl).getHost();
                if (h != null) allowedHost = h;
            } catch (Exception ignored) {}
        } catch (Exception ignored) {}
    }

    @SuppressWarnings("deprecation")
    private void applyWindowColors() {
        Window win = getWindow();
        int bgInt = safeParseColor(bgColor, 0xFF131314);
        win.setStatusBarColor(bgInt);
        win.setNavigationBarColor(bgInt);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController ctrl = win.getInsetsController();
            if (ctrl != null) {
                int flag = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                ctrl.setSystemBarsAppearance(isLightTheme ? flag : 0, flag);
            }
        } else {
            int vis = win.getDecorView().getSystemUiVisibility();
            if (isLightTheme) {
                vis |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                vis &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            win.getDecorView().setSystemUiVisibility(vis);
        }
    }

    private int safeParseColor(String hex, int fallback) {
        try {
            return Color.parseColor(hex);
        } catch (Exception ignored) {
            return fallback;
        }
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE_CHOOSER) {
            ValueCallback<Uri[]> cb = filePathCallback;
            filePathCallback = null;
            if (cb != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    ClipData clip = data.getClipData();
                    if (clip != null && clip.getItemCount() > 0) {
                        results = new Uri[clip.getItemCount()];
                        for (int i = 0; i < clip.getItemCount(); i++) {
                            results[i] = clip.getItemAt(i).getUri();
                        }
                    } else if (data.getData() != null) {
                        results = new Uri[]{data.getData()};
                    }
                }
                cb.onReceiveValue(results);
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_RECORD_AUDIO && pendingWebPermission != null) {
            PermissionRequest req = pendingWebPermission;
            pendingWebPermission = null;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            } else {
                req.deny();
            }
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
