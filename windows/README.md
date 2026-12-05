# 디더 크롤 윈도우 앱 (시험판)

안드로이드 앱(`android/`)과 같은 틀의 **WebView2 창**. exe 안에는 게임이 없고(약 7MB, 대부분 Go 런타임·WebView2 연결),
켤 때 게임 파일을 받아 PC에 두고 연다. 설치 없이 exe 하나만 두고 더블클릭.

## 받기 (지금 판 1.1)
**https://nameofmin-net.github.io/dither-crawl/windows/dither-crawl.exe** — 저장소의 `windows/dither-crawl.exe`가 그 파일.
서명하지 않은 exe라 처음 켤 때 「Windows의 PC 보호」 창이 뜨면 **추가 정보 → 실행**.
윈도우 10·11에 들어 있는 **Microsoft Edge WebView2 런타임**을 쓴다(없으면 앱이 설치 페이지를 안내).

### 새 앱 판 알림
exe 자체가 바뀌면 게임 받기로는 안 바뀌어서 새로 받아야 한다. `windows/version.json`(`{"code", "name", "notes"}`)을 같이 올리면
앱은 켤 때 main의 새 커밋마다 `raw.githubusercontent.com/…/{커밋}/windows/version.json`을 한 번 읽어(`site.checkApp`)
`code`가 자기 판(`main.appCode`)보다 크면 게임이 열린 뒤 「새 윈도우 앱 1.x 나왔어요」 창(「예」 → 브라우저로 위 주소 `?v=code`).

## 켤 때 하는 일 (`site/site.go`, 안드로이드 `Site.java`를 옮김)
1. GitHub API로 `main`의 최신 커밋 sha를 본다(1번 요청, IP당 시간당 60번). 지난번과 같으면 바로 시작.
2. 다르면 그 커밋의 파일 목록(git 트리: 경로 → blob sha)을 받아 PC에 있는 것과 sha가 다른 파일만 받는다(6개씩 동시에).
   받는 곳은 Pages(`?v=sha`), 받은 내용의 blob sha가 목록과 다르면(배포 전) `raw.githubusercontent.com/…/{커밋}/…`.
   `site-dl\`에 모았다가 **다 받았을 때만** 한꺼번에 바꿔 끼움. 처음엔 `tools/`·`android/`·`windows/`·문서·`gallery-shots/`·`gallery-skills/`는
   안 받고 게임이 부를 때 받는다. PC라서 모바일 데이터 확인 창은 없음.
3. 인터넷이 없거나 GitHub가 막으면 받아 둔 판으로 시작(처음 한 번은 인터넷 필요, 약 33MB). 게임이 열리면 게임 알림(toast)으로 알려 줌.

웹뷰가 `https://nameofmin-net.github.io/dither-crawl/…`를 부르면 받아 둔 파일을 내준다(WebResourceRequested).
주소가 웹과 같아서 `cloud.js`의 주소 검사·Firebase·저장 코드가 그대로 돈다. 저장(localStorage)은 앱 안에만 있어서
브라우저의 게스트 캐릭터와는 따로다 — 같이 쓰려면 구글 계정 슬롯.

데이터는 `%LOCALAPPDATA%\DitherCrawl\`: `site\`(게임 파일)·`site.json`(목록)·`WebView2\`(저장·로그인)·`window.json`(창 자리).
**이 폴더를 지우면 게스트 캐릭터도 지워진다.**

## 구글 로그인 (`login/`)
구글은 웹뷰 안 로그인을 막는다. 게임에서 「구글 계정으로」(→ `cloud.js` `DCApp.signIn()`)를 누르면 앱이 이 PC 안에서만 열리는 작은 서버
(`http://localhost:{빈 포트}`, 127.0.0.1·::1에만 묶음)를 띄우고 기본 브라우저로 그 로그인 페이지(`login/page.html`)를 연다.
거기서 팝업 로그인(localhost는 Firebase 승인 도메인) → 페이지가 구글 ID 토큰을 같은 서버로 보냄(확인값 `s`, 30분, 한 번만)
→ 앱이 `DCAppAuth({ id, at })` → `signInWithCredential`, 게임 창을 앞으로. Firebase SDK·글꼴은 받아 둔 게임 파일에서 내줌.
안드로이드용 `app-login.html`은 안 씀. 브라우저에서 기다리다 게임으로 그냥 돌아오면 1.5초 뒤 기다림을 풂(나중에 토큰이 와도 로그인은 됨).

## 그 밖에
- 창: 처음엔 최대화, 다음부터 지난 자리·크기. 모니터별 DPI(매니페스트 PerMonitorV2 + 웹뷰 배율 따라가기)라 도트가 흐려지지 않음.
- 화면 모드(1.1, `display.go`): 게임 메뉴 「화면」 탭(`menu.js`)에서 **창 모드**(안쪽 크기 1280×720·1600×900·1920×1080…·최대화)·
  **테두리 없는 창**(바탕 화면 해상도로 모니터 가득)·**전체화면**(모니터 해상도를 바꿈 `ChangeDisplaySettingsExW` CDS_FULLSCREEN, 고른 해상도는 그 모니터가 내는 것만).
  게임 → 앱 `chrome.webview.postMessage({t:'display', m, w, h})`(`DCApp.setDisplay`), `{t:'display?'}`(`DCApp.getDisplay`), `{t:'display', toggle:1}`;
  앱 → 게임 `window.DCDisplay(상태)`(mode·last·win·max·mon·cur·full·sizes·modes·dpi·err). 전체화면은 다른 앱으로 넘어가면 바탕 화면 해상도로 돌리고 최소화,
  돌아오면 다시 바꿈, 끌 때·오류 때 꼭 되돌림. 해상도를 바꾸면 게임이 12초 안에 「유지」를 안 누르면 되돌림. 고른 모드·크기는 `window.json`에.
- **F11·Alt+Enter**(앱이 넣는 `inject.js`)·메뉴의 전체화면 버튼: 창 모드 ↔ 마지막에 고른 전체화면 쪽(처음엔 테두리 없는 창).
  예전 게임 파일의 `requestFullscreen`도 같은 길. `window.DCApp.pc`가 있으면 `game.js`가 전체화면 버튼을 그대로 둔다(안드로이드 앱은 처음부터 화면 가득이라 숨김).
- 끌 때 `saveNow()` 한 번(1.5초 기다림). 최소화하면 웹뷰를 숨김 → 게임은 가려진 것으로(소리 끔·저장).
- 브라우저 단축키(F5·Ctrl+R·Ctrl+F·Ctrl+P·확대)·기본 오른쪽 클릭 메뉴 끔. 게임 밖 주소·새 창은 기본 브라우저로.
- 하나만 켜짐: 이미 켜져 있으면 그 창을 앞으로.
- 웹뷰 렌더러가 죽으면 게임을 다시 열고, 브라우저 프로세스가 죽으면 앱을 다시 켬.
- `--debug`면 F12로 개발자 도구. `--data 폴더`로 데이터 자리를 바꿀 수 있음.

## 빌드
```
VERSION_CODE=2 VERSION_NAME=1.1 PUBLISH=1 NOTES="바뀐 점 한 줄" windows/build.sh
```
리눅스에서 크로스 컴파일(Go 1.24, cgo 없음). 웹뷰 연결은 `github.com/wailsapp/go-webview2`의 `pkg/edge`(WebView2Loader.dll 없이 Go로 런타임을 찾음),
거기 없는 호출(내비게이션 막기·새 창·스크립트 결과·화면 찍기·응답 만들기)은 `com.go`가 가상 함수 표 번호로 직접 부른다.
(같은 모듈의 `pkg/webview2`는 쓰면 안 됨: 콜백에 string 인자가 있어 Go가 시작할 때 panic.)
아이콘·매니페스트는 `go-winres`가 `rsrc_windows_amd64.syso`로(빌드 때 다시 만듦). `PUBLISH=1`이면 `windows/dither-crawl.exe`와
`windows/version.json`까지 바꿈 — 커밋해서 main에 들어가면 Pages로 받고 깔린 앱이 알린다. VERSION_CODE는 매번 1씩 올림.

## 시험
- `go test ./site ./login` — 경로 검사·blob sha·로그인 서버. `DC_NET_TEST=/tmp/x go test -run TestNetwork ./site`면 실제로 받아 봄.
- `.github/workflows/windows-app.yml` — `windows/**`가 바뀌면 GitHub 윈도우 러너에서 빌드하고 `dc.exe --selftest 폴더`로 혼자 돌려 봄
  (처음 받기 → 다시 켜기 → `--fake-offline`). 게임 열기·오류·나중 파일·F11/Alt+Enter 전체화면·화면 모드(창 1024×576·테두리 없음·전체화면 해상도 바꿈·되돌림)·바깥 주소 막기·로그인 서버를 재고
  `result.json`·`log.txt`·화면 PNG를 남김. main이 아니면 결과를 숨은 ref `refs/dc-selftest/{run_id}`에 올림
  (`git fetch origin refs/dc-selftest/ID && git show FETCH_HEAD:st1/result.json`). 시험은 `DC_BRANCH`(워크플로가 그 가지 이름) 가지의 게임 파일을 받음.
