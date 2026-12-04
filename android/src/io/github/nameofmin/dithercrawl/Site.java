package io.github.nameofmin.dithercrawl;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 게임 파일 보관소.
 *
 * 켤 때(update): GitHub API로 main 브랜치의 최신 커밋과 파일 목록(git 트리: 경로 → blob sha)을 받아
 * 이 기기에 있는 것과 sha가 다른 파일만 받는다. 받는 곳은 GitHub Pages(?v=sha로 CDN 캐시를 피함),
 * 받은 내용의 git blob sha가 목록과 다르면(Pages 배포가 아직 덜 됐을 때) raw.githubusercontent.com의
 * 그 커밋 판으로 다시 받는다. 다 받아야만 한꺼번에 바꿔 끼워서(site-dl에 모았다가) 섞인 판이 생기지 않는다.
 * 못 받으면(오프라인·한도) 받아 둔 판 그대로 연다.
 *
 * 게임 중(serve): 웹뷰가 https://nameofmin-net.github.io/dither-crawl/… 을 부르면 받아 둔 파일을 내준다.
 * 그래서 주소(origin)가 웹과 같아 구글 로그인·저장 코드가 그대로 돈다. 처음엔 안 받는 큰 폴더
 * (도감 사진·스킬 GIF)는 부를 때 받아 두고(lazy), 목록에 없는 주소는 인터넷으로 그냥 보낸다.
 */
final class Site {
    static final String REPO = "nameofmin-net/dither-crawl", BRANCH = "main";
    static final String HOST = "nameofmin-net.github.io", PATH = "/dither-crawl/";
    static final String BASE = "https://" + HOST + PATH;
    static final String API = "https://api.github.com/repos/" + REPO + "/";
    static final String RAW = "https://raw.githubusercontent.com/" + REPO + "/";
    static final String UA = "DitherCrawlApp";

    static final int UP_TO_DATE = 0, UPDATED = 1, OFFLINE = 2, PARTIAL = 3, EMPTY = 4, SKIPPED = 5;

    interface Progress {
        void on(int done, int total, long bytes, long totalBytes);
        /** 받기 전에 한 번: 받을 파일 n개·약 bytes바이트. false면 안 받고 SKIPPED(받아 둔 판은 그대로). 백그라운드 스레드에서 불림(기다려도 됨) */
        boolean confirm(int n, long bytes);
    }

    private final File dir, dl, stateFile, base;
    private String commit = "";
    private String appCommit = "", appName = "", appNotes = "";   // android/version.json: 이 커밋에서 읽은 새 앱 판
    private int appCode;
    private final HashMap<String, String> have = new HashMap<String, String>();   // 기기에 있는 파일: 경로 → blob sha
    private final HashMap<String, String> tree = new HashMap<String, String>();   // 맞춘 커밋의 파일 목록(나중에 받는 것 포함)
    volatile String lastError = "";
    volatile int changed;

    Site(File root) {
        dir = new File(root, "site");
        dl = new File(root, "site-dl");
        stateFile = new File(root, "site.json");
        base = dir;
        dir.mkdirs();
        load();
    }

    /** 처음에 받아 둘 파일인가. 개발 도구·문서·도감 사진·스킬 GIF는 부를 때만 받음. */
    static boolean eager(String p) {
        if (p.startsWith("tools/") || p.startsWith("android/") || p.startsWith("gallery-shots/") || p.startsWith("gallery-skills/")) return false;
        for (String s : p.split("/")) if (s.startsWith(".")) return false;
        String e = ext(p);
        return !(e.equals("md") || e.equals("py") || e.equals("sh") || e.equals("txt") || e.equals("java") || e.equals("keystore") || e.equals("jks"));
    }

    synchronized String commit() { return commit; }

    /** main의 android/version.json이 말하는 앱 판(versionCode·이름·바뀐 점). 못 읽었으면 0 */
    synchronized int appCode() { return appCode; }
    synchronized String appName() { return appName; }
    synchronized String appNotes() { return appNotes; }

    /**
     * 새 커밋이면 그 커밋의 android/version.json을 한 번 읽어 둔다(수백 바이트, raw의 커밋 주소라 늘 그 판).
     * 게임 파일 받기와 따로라 건너뛰거나 못 받아도 앱이 새로 나온 건 알 수 있음. 실패하면 다음에 다시.
     */
    private void checkApp(String latest) {
        synchronized (this) { if (latest.equals(appCommit)) return; }
        int code = 0;
        String name = "", notes = "";
        try {
            JSONObject v = new JSONObject(new String(get(RAW + latest + "/android/version.json", null, 6000, 8000), "UTF-8"));
            code = v.optInt("code");
            name = v.optString("name", "");
            notes = v.optString("notes", "");
        } catch (IOException e) {
            if (!e.getMessage().startsWith("HTTP 404")) return;   // 연결 실패: 다음에 다시 / 404: 이 커밋엔 없음
        } catch (Exception e) {
            return;
        }
        synchronized (this) {
            appCommit = latest;
            appCode = code;
            appName = name;
            appNotes = notes;
            save();
        }
    }

    synchronized boolean ready() { return have.containsKey("index.html") && new File(dir, "index.html").isFile(); }

    private synchronized boolean complete() {
        if (!ready()) return false;
        for (Map.Entry<String, String> e : tree.entrySet())
            if (eager(e.getKey()) && !e.getValue().equals(have.get(e.getKey()))) return false;
        return true;
    }

    // ---------------------------------------------------------------- 업데이트

    int update(final Progress progress) {
        changed = 0;
        final String latest;
        try {
            latest = new String(get(API + "commits/" + BRANCH, "application/vnd.github.sha", 6000, 8000), "UTF-8").trim();
            if (!latest.matches("[0-9a-f]{40}")) throw new IOException("커밋 sha가 이상함");
        } catch (Exception e) {
            lastError = e.toString();
            return ready() ? OFFLINE : EMPTY;
        }
        checkApp(latest);
        if (latest.equals(commit()) && complete()) return UP_TO_DATE;

        final HashMap<String, String> nt = new HashMap<String, String>();
        final ArrayList<String[]> need = new ArrayList<String[]>();
        final HashMap<String, Long> sizes = new HashMap<String, Long>();
        long total = 0;
        try {
            JSONObject t = new JSONObject(new String(get(API + "git/trees/" + latest + "?recursive=1", "application/vnd.github+json", 8000, 30000), "UTF-8"));
            if (t.optBoolean("truncated")) throw new IOException("파일 목록이 잘림");
            JSONArray a = t.getJSONArray("tree");
            HashMap<String, String> mine;
            synchronized (this) { mine = new HashMap<String, String>(have); }
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                if (!"blob".equals(o.optString("type")) || "120000".equals(o.optString("mode"))) continue;   // 폴더·링크 제외
                String path = o.getString("path"), sha = o.getString("sha");
                if (!safe(path) || !sha.matches("[0-9a-f]{40}")) continue;
                nt.put(path, sha);
                if (eager(path) && !sha.equals(mine.get(path))) {
                    need.add(new String[] { path, sha });
                    sizes.put(path, o.optLong("size"));
                    total += o.optLong("size");
                }
            }
            if (!nt.containsKey("index.html")) throw new IOException("index.html이 없음");
        } catch (Exception e) {
            lastError = e.toString();
            return ready() ? OFFLINE : EMPTY;
        }

        // 받기 전에 물어봄(모바일 데이터면 앱이 확인 창). 지난번에 받다 만 파일(site-dl에 크기까지 같은 것)은 빼고 셈
        if (!need.isEmpty()) {
            long left = 0;
            for (String[] e : need) { File f = new File(dl, e[1]); if (!f.isFile()) left += sizes.get(e[0]); }
            if (!progress.confirm(need.size(), left)) return SKIPPED;
        }

        // 받기: site-dl/{blob sha}에 모음(끊겨도 다음에 이어 받음)
        dl.mkdirs();
        final int n = need.size();
        final long totalBytes = total;
        final AtomicInteger done = new AtomicInteger();
        final AtomicLong bytes = new AtomicLong();
        final AtomicBoolean failed = new AtomicBoolean();
        progress.on(0, n, 0, totalBytes);
        ExecutorService pool = Executors.newFixedThreadPool(6);
        for (final String[] e : need) {
            pool.execute(new Runnable() {
                @Override public void run() {
                    File f = new File(dl, e[1]);
                    try {
                        if (!f.isFile() || !e[1].equals(blobSha(read(f)))) writeAtomic(f, fetch(e[0], e[1], latest));
                        bytes.addAndGet(f.length());
                    } catch (Exception ex) {
                        failed.set(true);
                        lastError = e[0] + ": " + ex;
                    }
                    progress.on(done.incrementAndGet(), n, bytes.get(), totalBytes);
                }
            });
        }
        pool.shutdown();
        try { pool.awaitTermination(1, TimeUnit.HOURS); } catch (InterruptedException ie) { failed.set(true); }
        if (failed.get()) return ready() ? PARTIAL : EMPTY;

        // 한꺼번에 바꿔 끼우기
        synchronized (this) {
            HashMap<String, Integer> left = new HashMap<String, Integer>();
            for (String[] e : need) left.put(e[1], left.containsKey(e[1]) ? left.get(e[1]) + 1 : 1);
            try {
                for (String[] e : need) {
                    File src = new File(dl, e[1]), dst = new File(dir, e[0]);
                    File parent = dst.getParentFile();
                    if (parent != null) parent.mkdirs();
                    int k = left.get(e[1]);
                    left.put(e[1], k - 1);
                    if (k > 1 || !src.renameTo(dst)) writeAtomic(dst, read(src));   // 같은 내용 파일이 여럿이면 복사
                    have.put(e[0], e[1]);
                }
            } catch (IOException ex) {
                lastError = ex.toString();
                save();
                return PARTIAL;
            }
            // 없어졌거나 바뀐 파일(나중에 받는 것 포함)은 지움
            for (Iterator<Map.Entry<String, String>> it = have.entrySet().iterator(); it.hasNext(); ) {
                Map.Entry<String, String> en = it.next();
                String s = nt.get(en.getKey());
                if (s == null || !s.equals(en.getValue())) {
                    new File(dir, en.getKey()).delete();
                    it.remove();
                }
            }
            tree.clear();
            tree.putAll(nt);
            commit = latest;
            save();
        }
        wipe(dl);
        changed = n;
        return n > 0 ? UPDATED : UP_TO_DATE;
    }

    // ---------------------------------------------------------------- 웹뷰에 내주기

    WebResourceResponse serve(WebResourceRequest r) {
        if (!"GET".equalsIgnoreCase(r.getMethod())) return null;
        Uri u = r.getUrl();
        if (!"https".equals(u.getScheme()) || !HOST.equals(u.getHost())) return null;
        String p = u.getPath();
        if (p == null || !p.startsWith(PATH)) return null;
        p = p.substring(PATH.length());
        if (p.length() == 0 || p.endsWith("/")) p += "index.html";
        if (!safe(p)) return null;
        File f = new File(dir, p);
        if (!f.isFile()) {
            String sha, c;
            synchronized (this) { sha = tree.get(p); c = commit; }
            if (sha == null) return null;                    // 목록에 없는 주소: 웹뷰가 인터넷으로
            try {
                writeAtomic(f, fetch(p, sha, c));            // 나중에 받는 파일: 지금 받아 둠
                synchronized (this) { have.put(p, sha); save(); }
            } catch (Exception e) {
                return null;
            }
        }
        try {
            HashMap<String, String> h = new HashMap<String, String>();
            h.put("Cache-Control", "no-cache");
            h.put("Access-Control-Allow-Origin", "*");
            String m = mime(p);
            return new WebResourceResponse(m, m.startsWith("text/") || m.startsWith("application/") ? "utf-8" : null, 200, "OK", h, new FileInputStream(f));
        } catch (IOException e) {
            return null;
        }
    }

    // ---------------------------------------------------------------- 도구

    /** Pages에서 받고, 내용이 목록의 blob sha와 다르면 raw의 그 커밋 판으로. */
    private static byte[] fetch(String path, String sha, String commit) throws IOException {
        String ep = enc(path);
        String[] urls = { BASE + ep + "?v=" + sha.substring(0, 12), RAW + commit + "/" + ep };
        IOException last = null;
        for (String url : urls) {
            try {
                byte[] b = get(url, null, 10000, 30000);
                if (sha.equals(blobSha(b))) return b;
                last = new IOException("내용이 목록과 다름: " + url);
            } catch (IOException e) {
                last = e;
            }
        }
        throw last;
    }

    private static byte[] get(String url, String accept, int connectMs, int readMs) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(connectMs);
            c.setReadTimeout(readMs);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent", UA);
            if (accept != null) c.setRequestProperty("Accept", accept);
            int code = c.getResponseCode();
            if (code != 200) throw new IOException("HTTP " + code + " " + url);
            InputStream in = c.getInputStream();
            try {
                ByteArrayOutputStream o = new ByteArrayOutputStream(Math.max(8192, c.getContentLength()));
                byte[] buf = new byte[65536];
                for (int k; (k = in.read(buf)) > 0; ) o.write(buf, 0, k);
                return o.toByteArray();
            } finally {
                in.close();
            }
        } finally {
            c.disconnect();
        }
    }

    /** git이 파일에 매기는 이름: sha1("blob {길이}\0" + 내용) */
    static String blobSha(byte[] b) {
        try {
            MessageDigest d = MessageDigest.getInstance("SHA-1");
            d.update(("blob " + b.length + "\0").getBytes(Charset.forName("UTF-8")));
            d.update(b);
            return hex(d.digest());
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    static String hex(byte[] b) {
        StringBuilder s = new StringBuilder(b.length * 2);
        for (byte x : b) s.append(Character.forDigit((x >> 4) & 15, 16)).append(Character.forDigit(x & 15, 16));
        return s.toString();
    }

    private static String enc(String path) {
        StringBuilder s = new StringBuilder();
        for (String seg : path.split("/")) {
            if (s.length() > 0) s.append('/');
            s.append(Uri.encode(seg));
        }
        return s.toString();
    }

    private boolean safe(String p) {
        if (p.length() == 0 || p.startsWith("/") || p.indexOf('\\') >= 0 || p.indexOf('\0') >= 0 || p.contains("//")) return false;
        for (String s : p.split("/")) if (s.equals("..") || s.equals(".")) return false;
        try {
            return new File(base, p).getCanonicalPath().startsWith(base.getCanonicalPath() + File.separator);
        } catch (IOException e) {
            return false;
        }
    }

    static String ext(String p) {
        int i = p.lastIndexOf('.'), j = p.lastIndexOf('/');
        return i > j ? p.substring(i + 1).toLowerCase() : "";
    }

    static String mime(String p) {
        switch (ext(p)) {
            case "html": case "htm": return "text/html";
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "webp": return "image/webp";
            case "ico": return "image/x-icon";
            case "mp3": return "audio/mpeg";
            case "ogg": return "audio/ogg";
            case "wav": return "audio/wav";
            case "m4a": return "audio/mp4";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "ttf": return "font/ttf";
            case "otf": return "font/otf";
            case "txt": case "md": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    private static byte[] read(File f) throws IOException {
        FileInputStream in = new FileInputStream(f);
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream((int) Math.max(8192, f.length()));
            byte[] buf = new byte[65536];
            for (int k; (k = in.read(buf)) > 0; ) o.write(buf, 0, k);
            return o.toByteArray();
        } finally {
            in.close();
        }
    }

    private static void writeAtomic(File f, byte[] b) throws IOException {
        File parent = f.getParentFile();
        if (parent != null) parent.mkdirs();
        File tmp = new File(parent, "." + f.getName() + "." + Thread.currentThread().getId() + ".tmp");
        FileOutputStream o = new FileOutputStream(tmp);
        try {
            o.write(b);
            o.getFD().sync();
        } finally {
            o.close();
        }
        if (!tmp.renameTo(f)) {
            tmp.delete();
            throw new IOException("파일을 못 씀: " + f);
        }
    }

    private static void wipe(File d) {
        File[] fs = d.listFiles();
        if (fs != null) for (File f : fs) {
            if (f.isDirectory()) wipe(f);
            f.delete();
        }
    }

    private synchronized void load() {
        try {
            JSONObject o = new JSONObject(new String(read(stateFile), "UTF-8"));
            commit = o.optString("commit", "");
            appCommit = o.optString("appCommit", "");
            appCode = o.optInt("appCode");
            appName = o.optString("appName", "");
            appNotes = o.optString("appNotes", "");
            JSONObject h = o.optJSONObject("have"), t = o.optJSONObject("tree");
            if (h != null) for (Iterator<String> it = h.keys(); it.hasNext(); ) { String k = it.next(); have.put(k, h.getString(k)); }
            if (t != null) for (Iterator<String> it = t.keys(); it.hasNext(); ) { String k = it.next(); tree.put(k, t.getString(k)); }
        } catch (Exception e) {
            commit = "";
            have.clear();
            tree.clear();
        }
    }

    private synchronized void save() {
        try {
            JSONObject o = new JSONObject();
            o.put("commit", commit);
            o.put("appCommit", appCommit);
            o.put("appCode", appCode);
            o.put("appName", appName);
            o.put("appNotes", appNotes);
            o.put("have", new JSONObject(have));
            o.put("tree", new JSONObject(tree));
            writeAtomic(stateFile, o.toString().getBytes("UTF-8"));
        } catch (Exception e) {
            lastError = e.toString();
        }
    }
}
