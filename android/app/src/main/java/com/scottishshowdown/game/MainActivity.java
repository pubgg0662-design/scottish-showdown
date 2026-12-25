package com.scottishshowdown.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.Locale;

public class MainActivity extends Activity {
  private static final String APP_HOST = "appassets.androidplatform.net";
  private static final String START_URL = "https://" + APP_HOST + "/index.html";
  private static final int BACKGROUND = Color.parseColor("#07101b");

  private WebView webView;

  @SuppressLint("SetJavaScriptEnabled")
  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      WindowManager.LayoutParams lp = getWindow().getAttributes();
      lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(lp);
    }
    // Immersive mode is configured after setContentView(), because DecorView
    // is not available before the content view is set.
    webView = new WebView(this);
    webView.setBackgroundColor(BACKGROUND);
    WebSettings settings = webView.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setSupportZoom(false);
    settings.setBuiltInZoomControls(false);
    settings.setDisplayZoomControls(false);
    settings.setUseWideViewPort(true);
    // The game scales type and controls together with the viewport. Applying
    // Android font zoom to text alone pushes the match actions off the court.
    settings.setTextZoom(100);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    settings.setCacheMode(WebSettings.LOAD_DEFAULT);
    // Identifies the native shell for the Android-only joystick layout.
    settings.setUserAgentString(settings.getUserAgentString() + " ScottishShowdownAndroid");

    webView.setWebViewClient(new AssetWebViewClient());
    webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
    webView.setVerticalScrollBarEnabled(false);
    webView.setHorizontalScrollBarEnabled(false);
    webView.setLongClickable(false);
    webView.setOnLongClickListener(v -> true);
    webView.setHapticFeedbackEnabled(false);

    FrameLayout root = new FrameLayout(this);
    root.setBackgroundColor(BACKGROUND);
    root.addView(webView, new FrameLayout.LayoutParams(
      FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    setContentView(root);
    hideSystemUi();

    if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
      webView.loadUrl(START_URL);
    }
  }

  private void hideSystemUi() {
    Window window = getWindow();
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      window.setDecorFitsSystemWindows(false);
      WindowInsetsController controller = window.getInsetsController();
      if (controller != null) {
        controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
        controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      }
    } else {
      window.getDecorView().setSystemUiVisibility(
        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
          | View.SYSTEM_UI_FLAG_FULLSCREEN
          | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
          | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
          | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
          | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    window.setStatusBarColor(Color.TRANSPARENT);
    window.setNavigationBarColor(Color.TRANSPARENT);
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) hideSystemUi();
  }

  @Override
  protected void onResume() {
    super.onResume();
    hideSystemUi();
    if (webView != null) webView.onResume();
  }

  @Override
  protected void onPause() {
    if (webView != null) webView.onPause();
    super.onPause();
  }

  @Override
  protected void onDestroy() {
    if (webView != null) {
      webView.loadUrl("about:blank");
      webView.destroy();
      webView = null;
    }
    super.onDestroy();
  }

  @Override
  @SuppressWarnings("deprecation")
  public void onBackPressed() {
    // Keep the match alive in the background instead of exiting on a stray back tap.
    moveTaskToBack(true);
  }

  private final class AssetWebViewClient extends WebViewClient {
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      Uri uri = request.getUrl();
      if (uri == null || !APP_HOST.equals(uri.getHost())) return null;
      String path = uri.getPath();
      if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
      try {
        path = Uri.decode(path);
      } catch (Exception ignored) {
      }
      while (path.startsWith("/")) path = path.substring(1);
      if (path.isEmpty() || path.contains("..")) {
        return emptyResponse(404, "Not Found");
      }
      String assetPath = "www/" + path;
      try {
        String mime = mimeTypeFor(path);
        InputStream stream;
        if ("HEAD".equalsIgnoreCase(request.getMethod())) {
          try (InputStream probe = getAssets().open(assetPath)) {
            stream = new ByteArrayInputStream(new byte[0]);
          }
        } else {
          stream = getAssets().open(assetPath);
        }
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        headers.put("Access-Control-Allow-Origin", "*");
        String encoding = needsUtf8(mime) ? "utf-8" : null;
        return new WebResourceResponse(mime, encoding, 200, "OK", headers, stream);
      } catch (IOException e) {
        return emptyResponse(404, "Not Found");
      }
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      Uri uri = request.getUrl();
      // Allow the two user-initiated links without navigating the game WebView.
      if (uri != null && request.isForMainFrame() && request.hasGesture()
          && "https".equals(uri.getScheme()) && "wa.me".equals(uri.getHost())
          && "/".equals(uri.getPath()) && uri.getQueryParameter("text") != null) {
        try {
          startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException unavailable) {
          Toast.makeText(MainActivity.this, "Use Copy Code to share your room.", Toast.LENGTH_SHORT).show();
        }
        return true;
      }
      if (request.isForMainFrame() && request.hasGesture()
          && "mailto:pubgg0662@gmail.com".equals(String.valueOf(uri))) {
        try {
          startActivity(new Intent(Intent.ACTION_SENDTO, uri));
        } catch (ActivityNotFoundException noEmailApp) {
          getSystemService(ClipboardManager.class).setPrimaryClip(
              ClipData.newPlainText("Scottish Showdown", uri.getSchemeSpecificPart()));
          if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            Toast.makeText(MainActivity.this, "Email address copied", Toast.LENGTH_SHORT).show();
          }
        }
        return true;
      }
      return uri == null || !APP_HOST.equals(uri.getHost());
    }

    private WebResourceResponse emptyResponse(int status, String reason) {
      Map<String, String> headers = new HashMap<>();
      headers.put("Cache-Control", "no-store");
      return new WebResourceResponse("text/plain", "utf-8", status, reason, headers,
        new ByteArrayInputStream(new byte[0]));
    }
  }

  private static boolean needsUtf8(String mime) {
    return mime.startsWith("text/")
      || "application/javascript".equals(mime)
      || "application/json".equals(mime)
      || "image/svg+xml".equals(mime);
  }

  private static String mimeTypeFor(String path) {
    String lower = path.toLowerCase(Locale.ROOT);
    if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
    if (lower.endsWith(".css")) return "text/css";
    if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
    if (lower.endsWith(".json")) return "application/json";
    if (lower.endsWith(".map")) return "application/json";
    if (lower.endsWith(".png")) return "image/png";
    if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
    if (lower.endsWith(".webp")) return "image/webp";
    if (lower.endsWith(".gif")) return "image/gif";
    if (lower.endsWith(".svg")) return "image/svg+xml";
    if (lower.endsWith(".ico")) return "image/x-icon";
    if (lower.endsWith(".woff2")) return "font/woff2";
    if (lower.endsWith(".woff")) return "font/woff";
    if (lower.endsWith(".ttf")) return "font/ttf";
    if (lower.endsWith(".otf")) return "font/otf";
    if (lower.endsWith(".mp3")) return "audio/mpeg";
    if (lower.endsWith(".wav")) return "audio/wav";
    if (lower.endsWith(".ogg")) return "audio/ogg";
    if (lower.endsWith(".mp4")) return "video/mp4";
    if (lower.endsWith(".webm")) return "video/webm";
    if (lower.endsWith(".glb")) return "model/gltf-binary";
    if (lower.endsWith(".gltf")) return "model/gltf+json";
    if (lower.endsWith(".bin")) return "application/octet-stream";
    return "application/octet-stream";
  }
}
