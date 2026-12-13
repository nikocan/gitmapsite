package com.gitmapp.agent.shell;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsetsController;
import android.webkit.PermissionRequest;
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

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final int REQ_RECORD_AUDIO = 4101;

    private WebView webView;
    private LinearLayout errorBox;
    private TextView errorDetail;
    private PermissionRequest pendingWebPermission;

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
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        ws.setUseWideViewPort(true);
        ws.setLoadWithOverviewMode(true);
        ws.setSupportZoom(false);
        ws.setBuiltInZoomControls(false);
        ws.setDisplayZoomControls(false);
        ws.setUserAgentString(ws.getUserAgentString() + " GitmappAgentAndroid/1.0");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
                if ("https".equals(scheme) || "http".equals(scheme)) {
                    String host = uri.getHost() == null ? "" : uri.getHost();
                    if (!allowedHost.isEmpty() && host.equalsIgnoreCase(allowedHost)) {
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
        });

        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        buildErrorOverlay(root);
        setContentView(root);
        loadStartUrl();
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
        errorDetail.setText("Asistana şu an ulaşılamıyor (" + reason + "). Bağlantıyı kontrol edip yeniden dene.");
        webView.setVisibility(View.GONE);
        errorBox.setVisibility(View.VISIBLE);
    }

    private void loadStartUrl() {
        Map<String, String> headers = new HashMap<>();
        if (!deviceToken.isEmpty()) {
            headers.put("X-Agent-Device-Token", deviceToken);
        }
        webView.loadUrl(startUrl, headers);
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
