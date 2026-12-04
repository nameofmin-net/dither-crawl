package io.github.nameofmin.dithercrawl;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 디더 크롤 앱: 화면 가득(몰입 모드·가로) 웹뷰 하나.
 * 켜면 Site.update()로 바뀐 게임 파일만 받고, 받아 둔 파일로 https://nameofmin-net.github.io/dither-crawl/ 을 연다.
 * 구글 로그인은 웹뷰 안에서 막혀 있어서(구글 정책) 브라우저의 app-login.html에서 하고 토큰을 받아 온다(cloud.js DCAppAuth).
 */
public class MainActivity extends Activity {
    private static final int BG = 0xff120d08, GOLD = 0xffe8c170, INK = 0xffcbb89a;
    private static final String PREFS = "app", LOGIN_STATE = "loginState", LOGIN_AT = "loginAt";
    private static final long LOGIN_TTL = 30 * 60 * 1000L;   // 로그인 창을 연 뒤 30분 안에 돌아오면 받음

    private final Handler ui = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView web;
    private LinearLayout boot;
    private TextView status;
    private ProgressBar bar;
    private Button retry;
    private Site site;
    private boolean updating, firstRun, loaded, loginWaiting, appAsked;
    private String pendingAuth;   // 브라우저에서 받아 온 로그인 결과(JSON), 게임 페이지가 다 열리면 넘김

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        useCutout();
        root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        web = makeWeb();
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        boot = makeBoot();
        root.addView(boot, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        hideBars();
        watchBars();
        site = new Site(getFilesDir());
        takeAuth(getIntent());
        startUpdate();
    }

    // ---------------------------------------------------------------- 화면

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    /** 상태 막대·내비게이션 막대 숨김(밀면 잠깐 나왔다 다시 숨음) */
    @SuppressWarnings("deprecation")
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    /** 막대가 다시 나오면(키보드·알림 창 등) 잠깐 뒤 다시 숨김 */
    private final Runnable rehide = new Runnable() { @Override public void run() { hideBars(); } };

    @SuppressWarnings("deprecation")
    private void watchBars() {
        getWindow().getDecorView().setOnSystemUiVisibilityChangeListener(new View.OnSystemUiVisibilityChangeListener() {
            @Override public void onSystemUiVisibilityChange(int v) {
                if ((v & (View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION)) != 0) return;
                ui.removeCallbacks(rehide);
                ui.postDelayed(rehide, 2000);
            }
        });
    }

    /**
     * 카메라 구멍(펀치홀·노치) 자리까지 화면을 씀. 기본값은 가로일 때 구멍이 있는 쪽 변을 통째로 비워서
     * 한쪽에 검은 띠가 남음. 안드로이드 9(API 28) 이상만 있는 값이라 빌드에 쓰는 android-23 jar엔 없어서 리플렉션으로:
     * LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES = 1(API 28), ALWAYS = 3(API 30).
     */
    private void useCutout() {
        if (Build.VERSION.SDK_INT < 28) return;
        try {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.getClass().getField("layoutInDisplayCutoutMode").setInt(lp, Build.VERSION.SDK_INT >= 30 ? 3 : 1);
            getWindow().setAttributes(lp);
        } catch (Exception e) {
            // 못 바꾸면 예전처럼(구멍 쪽 띠만 남음)
        }
    }

    /** 알림 창이 떠도 막대가 안 나오게: 포커스 없이 띄워 몰입 플래그를 옮긴 뒤 포커스를 돌려줌 */
    @SuppressWarnings("deprecation")
    private AlertDialog showImmersive(AlertDialog.Builder b) {
        AlertDialog d = b.create();
        android.view.Window w = d.getWindow();
        if (w == null) { d.show(); return d; }
        w.setFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE);
        d.show();
        w.getDecorView().setSystemUiVisibility(getWindow().getDecorView().getSystemUiVisibility());
        w.clearFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE);
        return d;
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    private LinearLayout makeBoot() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        l.setBackgroundColor(BG);
        l.setClickable(true);
        TextView t = new TextView(this);
        t.setText("DITHER CRAWL");
        t.setTextColor(GOLD);
        t.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 30);
        t.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD));
        t.setLetterSpacing(.12f);
        l.addView(t);
        status = new TextView(this);
        status.setTextColor(INK);
        status.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 14);
        status.setGravity(Gravity.CENTER);
        status.setPadding(dp(24), dp(18), dp(24), dp(10));
        l.addView(status);
        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(1000);
        bar.setProgressTintList(ColorStateList.valueOf(GOLD));
        bar.setVisibility(View.INVISIBLE);
        l.addView(bar, new LinearLayout.LayoutParams(dp(280), dp(10)));
        retry = new Button(this);
        retry.setText("다시 시도");
        retry.setVisibility(View.GONE);
        retry.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { startUpdate(); }
        });
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rp.topMargin = dp(16);
        l.addView(retry, rp);
        return l;
    }

    private void hideBoot() {
        if (boot.getVisibility() != View.VISIBLE || boot.getTag() != null) return;
        boot.setTag("hiding");
        boot.animate().alpha(0).setDuration(250).withEndAction(new Runnable() {
            @Override public void run() { boot.setVisibility(View.GONE); boot.setTag(null); }
        });
    }

    private void showBoot(String msg) {
        boot.animate().cancel();
        boot.setTag(null);
        boot.setAlpha(1);
        boot.setVisibility(View.VISIBLE);
        status.setText(msg);
    }

    // ---------------------------------------------------------------- 웹뷰

    @SuppressWarnings("SetJavaScriptEnabled")
    private WebView makeWeb() {
        WebView w = new WebView(this);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                    // 저장(localStorage)·로그인(IndexedDB)
        s.setMediaPlaybackRequiresUserGesture(false);    // 소리: 첫 손짓 전에도 AudioContext가 돎
        s.setUseWideViewPort(true);                      // index.html 머리 스크립트의 viewport width를 따름
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);                              // 기기 글꼴 크기 설정이 화면 배치를 흔들지 않게
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " DitherCrawlApp/" + appVersion());
        w.setBackgroundColor(BG);
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setVerticalScrollBarEnabled(false);
        w.setHorizontalScrollBarEnabled(false);
        w.setHapticFeedbackEnabled(false);
        w.setLongClickable(false);                       // 길게 눌러도 글자 고르기·진동 없음
        w.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { return true; }
        });
        WebView.setWebContentsDebuggingEnabled(true);   // 시험판: PC 크롬 chrome://inspect 로 들여다볼 수 있게
        w.addJavascriptInterface(new Bridge(), "DCApp");
        w.setWebChromeClient(new WebChromeClient());
        w.setWebViewClient(new Client());
        return w;
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            return site.serve(r);
        }

        /** API 24+ (minSdk 24라 늘 이쪽이 불림. 빌드용 android.jar는 23이라 @Override를 못 붙임) */
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (!r.isForMainFrame()) return false;
            Uri u = r.getUrl();
            if (u.toString().startsWith(Site.BASE)) return false;   // 게임 안 페이지(도감 등)는 그대로
            String sc = u.getScheme();
            if ("https".equals(sc) || "http".equals(sc)) {          // 바깥 주소는 브라우저로
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (Exception e) { /* 브라우저 없음 */ }
            }
            return true;
        }

        @Override
        public void onPageCommitVisible(WebView v, String url) { hideBoot(); }

        @Override
        public void onPageFinished(WebView v, String url) {
            hideBoot();
            loaded = true;
            deliverAuth();
            askAppUpdate();
        }

        /** 웹뷰 렌더러가 죽으면(메모리 부족 등) 앱째 꺼지지 않게 웹뷰를 새로 만들어 다시 연다 (API 26+) */
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (v != web) return true;
            root.removeView(v);
            v.destroy();
            loaded = false;
            web = makeWeb();
            root.addView(web, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            showBoot("게임을 다시 여는 중…");
            bar.setVisibility(View.INVISIBLE);
            web.loadUrl(Site.BASE);
            return true;
        }
    }

    private void js(String code) {
        if (web != null) web.evaluateJavascript(code, null);
    }

    /** 게임 페이지가 부르는 것: window.DCApp */
    private final class Bridge {
        @JavascriptInterface
        public void signIn() {
            ui.post(new Runnable() { @Override public void run() { startLogin(); } });
        }

        @JavascriptInterface
        public String info() {
            try {
                JSONObject o = new JSONObject();
                o.put("app", appVersion());
                o.put("commit", site.commit());
                o.put("sdk", Build.VERSION.SDK_INT);
                return o.toString();
            } catch (Exception e) {
                return "{}";
            }
        }
    }

    private String appVersion() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "?";
        }
    }

    // ---------------------------------------------------------------- 게임 파일 받기

    private void startUpdate() {
        if (updating) return;
        updating = true;
        firstRun = !site.ready();
        retry.setVisibility(View.GONE);
        bar.setVisibility(View.INVISIBLE);
        showBoot(firstRun ? "게임 파일을 받을 준비 중…" : "업데이트 확인 중…");
        new Thread(new Runnable() {
            @Override public void run() {
                final int r = site.update(new Site.Progress() {
                    @Override public void on(final int done, final int total, final long bytes, final long totalBytes) {
                        ui.post(new Runnable() { @Override public void run() { showProgress(done, total, bytes, totalBytes); } });
                    }
                    @Override public boolean confirm(int n, long bytes) { return askData(n, bytes); }
                });
                ui.post(new Runnable() { @Override public void run() { updating = false; updateDone(r); } });
            }
        }, "site-update").start();
    }

    /** 와이파이처럼 요금이 안 드는 망이 아니면 받기 전에 묻는다(백그라운드 스레드에서 불려 답을 기다림) */
    private boolean askData(final int n, final long bytes) {
        if (!metered()) return true;
        final CountDownLatch answered = new CountDownLatch(1);
        final AtomicBoolean yes = new AtomicBoolean();
        ui.post(new Runnable() {
            @Override public void run() {
                if (isFinishing()) { answered.countDown(); return; }
                String size = bytes >= 1048576 ? String.format(Locale.KOREA, "약 %.1f MB", bytes / 1048576.0) : String.format(Locale.KOREA, "약 %d KB", Math.max(1, bytes / 1024));
                String msg = (firstRun ? "게임을 시작하려면 파일 " + n + "개(" + size + ")를 받아야 해요."
                                       : "새 업데이트가 있어요. 파일 " + n + "개(" + size + ")를 받아요.")
                        + "\n\n와이파이에 연결되어 있지 않아 모바일 데이터가 사용돼요(요금이 나올 수 있어요). 지금 받을까요?";
                status.setText(firstRun ? "게임 파일을 받을까요?" : "업데이트를 받을까요?");
                try {
                    showImmersive(new AlertDialog.Builder(MainActivity.this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                            .setTitle("모바일 데이터 사용")
                            .setMessage(msg)
                            .setCancelable(false)
                            .setPositiveButton("받기", new DialogInterface.OnClickListener() {
                                @Override public void onClick(DialogInterface d, int w) { yes.set(true); answered.countDown(); }
                            })
                            .setNegativeButton(firstRun ? "나중에" : "이번엔 건너뛰기", new DialogInterface.OnClickListener() {
                                @Override public void onClick(DialogInterface d, int w) { answered.countDown(); }
                            }));
                } catch (Exception e) {
                    answered.countDown();   // 창을 못 띄우면(화면이 닫히는 중 등) 받지 않음
                }
            }
        });
        try { answered.await(); } catch (InterruptedException e) { return false; }
        return yes.get();
    }

    /** 지금 망이 데이터 요금이 드는 망인지(모바일 데이터·테더링 등). 와이파이·유선이면 false */
    private boolean metered() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            return cm != null && cm.isActiveNetworkMetered();
        } catch (Exception e) {
            return true;
        }
    }

    private void showProgress(int done, int total, long bytes, long totalBytes) {
        if (total == 0) return;
        bar.setVisibility(View.VISIBLE);
        bar.setProgress(totalBytes > 0 ? (int) Math.min(1000, 1000 * bytes / totalBytes) : 1000 * done / total);
        status.setText(String.format(Locale.KOREA, "%s\n%d / %d개 · %.1f / %.1f MB",
                firstRun ? "게임 파일 받는 중 (처음 한 번)" : "업데이트 받는 중",
                done, total, bytes / 1048576.0, totalBytes / 1048576.0));
    }

    private void updateDone(int r) {
        if (r == Site.SKIPPED && !site.ready()) {
            bar.setVisibility(View.INVISIBLE);
            status.setText("게임 파일을 아직 받지 않았어요.\n와이파이에 연결한 뒤 「다시 시도」를 눌러 주세요.");
            retry.setVisibility(View.VISIBLE);
            return;
        }
        if (r == Site.EMPTY || !site.ready()) {
            bar.setVisibility(View.INVISIBLE);
            status.setText("게임 파일을 받지 못했어요.\n인터넷에 연결한 뒤 다시 시도해 주세요.");
            retry.setVisibility(View.VISIBLE);
            return;
        }
        if (r == Site.OFFLINE) toast("인터넷에 연결하지 못해 받아 둔 판으로 시작해요");
        else if (r == Site.SKIPPED) toast("업데이트를 건너뛰고 지난 판으로 시작해요 · 와이파이에서 다시 켜면 받아요");
        else if (r == Site.PARTIAL) toast("업데이트를 다 받지 못해 지난 판으로 시작해요 · 다음에 켤 때 이어 받아요");
        else if (r == Site.UPDATED && !firstRun) toast("새 판으로 업데이트했어요 (파일 " + site.changed + "개)");
        status.setText("게임을 여는 중…");
        bar.setVisibility(View.INVISIBLE);
        web.loadUrl(Site.BASE);
    }

    private void toast(String m) {
        Toast.makeText(this, m, Toast.LENGTH_LONG).show();
    }

    // ---------------------------------------------------------------- 새 앱 판 알림

    static final String APK_URL = Site.BASE + "android/dither-crawl.apk";

    @SuppressWarnings("deprecation")
    private int myCode() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return Integer.MAX_VALUE; }
    }

    /**
     * 게임 파일은 앱이 알아서 받지만 앱(APK) 자체가 바뀌면 새로 깔아야 함. main의 android/version.json이 지금 앱보다
     * 새 판이면 게임이 열린 뒤 한 번(켤 때마다) 알리고 「받기」로 브라우저에서 APK를 받게 함.
     */
    private void askAppUpdate() {
        if (appAsked || site == null) return;
        final int code = site.appCode();
        if (code <= myCode()) return;
        appAsked = true;
        ui.postDelayed(new Runnable() {
            @Override public void run() {
                if (isFinishing()) return;
                String name = site.appName(), notes = site.appNotes();
                String msg = (notes.length() > 0 ? notes + "\n\n" : "")
                        + "게임 내용은 앱이 알아서 받지만, 앱 자체가 바뀐 건 새로 설치해야 해요.\n"
                        + "「받기」를 누르면 브라우저에서 APK 파일(100KB 안팎)을 받아요. 받은 파일을 열어 지금 앱 위에 설치하면 저장은 그대로예요.";
                try {
                    showImmersive(new AlertDialog.Builder(MainActivity.this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                            .setTitle("새 앱 " + (name.length() > 0 ? name + " " : "") + "나왔어요")
                            .setMessage(msg)
                            .setPositiveButton("받기", new DialogInterface.OnClickListener() {
                                @Override public void onClick(DialogInterface d, int w) {
                                    try {
                                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(APK_URL + "?v=" + code)).addCategory(Intent.CATEGORY_BROWSABLE));
                                    } catch (Exception e) {
                                        toast("브라우저를 열지 못했어요 · " + APK_URL);
                                    }
                                }
                            })
                            .setNegativeButton("나중에", null));
                } catch (Exception e) {
                    // 창을 못 띄우면 이번엔 넘어감
                }
            }
        }, 1500);
    }

    // ---------------------------------------------------------------- 구글 로그인 (브라우저 왕복)

    private SharedPreferences prefs() { return getSharedPreferences(PREFS, MODE_PRIVATE); }

    private void startLogin() {
        byte[] b = new byte[16];
        new SecureRandom().nextBytes(b);
        String st = Site.hex(b);
        prefs().edit().putString(LOGIN_STATE, st).putLong(LOGIN_AT, System.currentTimeMillis()).apply();
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Site.BASE + "app-login.html#s=" + st)).addCategory(Intent.CATEGORY_BROWSABLE));
            loginWaiting = true;
        } catch (Exception e) {
            js("window.DCAppAuth&&DCAppAuth(null,'nobrowser')");
        }
    }

    /** dithercrawl://auth?s=…&id=…&at=… (app-login.html이 돌려보냄) */
    private void takeAuth(Intent i) {
        Uri d = i == null ? null : i.getData();
        if (d == null || !"dithercrawl".equals(d.getScheme()) || !"auth".equals(d.getHost())) return;
        SharedPreferences p = prefs();
        String want = p.getString(LOGIN_STATE, null), got = d.getQueryParameter("s"), id = d.getQueryParameter("id");
        boolean fresh = System.currentTimeMillis() - p.getLong(LOGIN_AT, 0) < LOGIN_TTL;
        if (want == null || !want.equals(got) || !fresh || id == null || id.length() == 0) {
            toast("로그인 요청이 맞지 않아요 · 게임에서 다시 눌러 주세요");
            return;
        }
        p.edit().remove(LOGIN_STATE).apply();   // 한 번만
        try {
            JSONObject o = new JSONObject();
            o.put("id", id);
            String at = d.getQueryParameter("at");
            if (at != null && at.length() > 0) o.put("at", at);
            pendingAuth = o.toString();
        } catch (Exception e) { /* JSON은 실패하지 않음 */ }
        i.setData(null);
    }

    private void deliverAuth() {
        if (pendingAuth == null || !loaded) return;
        String a = pendingAuth;
        pendingAuth = null;
        loginWaiting = false;
        js("window.DCAppAuth&&DCAppAuth(" + a + ")");
    }

    private final Runnable loginGaveUp = new Runnable() {
        @Override public void run() {
            if (!loginWaiting || pendingAuth != null) return;
            loginWaiting = false;   // 토큰 없이 돌아옴: 게임 쪽 기다림을 풂 (나중에 토큰이 와도 받아 줌)
            js("window.DCAppAuth&&DCAppAuth(null)");
        }
    };

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        takeAuth(i);
        deliverAuth();
    }

    // ---------------------------------------------------------------- 생명 주기·뒤로 가기

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        hideBars();
        if (loginWaiting) {
            ui.removeCallbacks(loginGaveUp);
            ui.postDelayed(loginGaveUp, 900);
        }
    }

    @Override
    protected void onPause() {
        if (web != null && loaded) {
            js("try{typeof saveNow==='function'&&saveNow()}catch(e){}");   // 밀어서 끌 때를 대비해 저장 (게임도 visibilitychange에서 함)
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            root.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    /** 뒤로 가기 = Esc (창 닫기·메뉴). 도감 같은 다른 페이지면 게임으로 돌아감. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null || !loaded) {
            super.onBackPressed();
            return;
        }
        String u = web.getUrl();
        boolean game = u != null && (u.equals(Site.BASE) || u.startsWith(Site.BASE + "index.html") || u.startsWith(Site.BASE + "?") || u.startsWith(Site.BASE + "#"));
        if (!game && web.canGoBack()) {
            web.goBack();
            return;
        }
        js("(function(){var t=document.activeElement||document.body;['keydown','keyup'].forEach(function(n){"
                + "t.dispatchEvent(new KeyboardEvent(n,{key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true,cancelable:true}))})})()");
    }
}
