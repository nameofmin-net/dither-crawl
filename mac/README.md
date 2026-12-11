# 디더 크롤 맥 앱 (시험판)

윈도우 앱(`windows/`)과 같은 틀의 **WKWebView 창**. 앱 안에는 게임이 없고(약 10MB, 애플 실리콘·인텔 둘 다 든 하나),
켤 때 GitHub에서 `main`의 게임 파일을 받아(바뀐 것만) 맥에 두고 연다. macOS 11 이상.

## 받기·설치
**https://nameofmin-net.github.io/dither-crawl/mac/dither-crawl.dmg** — 저장소의 `mac/dither-crawl.dmg`(윈도우 exe와 같은 식).
DMG를 열어 「Dither Crawl」을 「Applications」로 끌어다 놓는다. 애플 개발자 서명·공증이 없는 앱(ad-hoc 서명)이라
처음 켤 때 게이트키퍼가 막는다 → **시스템 설정 → 개인정보 보호 및 보안 → 「그래도 열기」**(macOS 14 이전은 Control+클릭 → 열기),
또는 `xattr -dr com.apple.quarantine "/Applications/Dither Crawl.app"`. DMG 안 `처음 켤 때 읽어 주세요.txt`(= `first-run.txt`)에 같은 안내.

## 켤 때 하는 일
- 게임 파일 받기는 윈도우 앱의 `windows/site` 패키지 그대로(`go.mod`의 replace): main 커밋 sha → 바뀐 파일만(Pages, 어긋나면 raw) →
  `~/Library/Application Support/DitherCrawl/site`. 인터넷이 없으면 받아 둔 판으로. 처음 한 번은 인터넷 필요(약 35MB).
- 받은 파일은 앱이 띄운 작은 서버 `http://localhost:47615/dither-crawl/`(127.0.0.1·::1에만, Host 머리글 검사)로 내준다.
  WKWebView는 https 주소를 가로챌 수 없어서 윈도우처럼 Pages 주소를 흉내 내지 않고 localhost를 씀 — `cloud.js` 주소 검사·Firebase 승인 도메인에 localhost가 있어 구글 저장이 그대로 돈다.
  저장(localStorage)은 주소(포트 포함)마다 따로라 **포트를 늘 같은 47615**로(쓰는 중이면 47616~47618, 그때는 저장이 따로 보임).
  목록에 없는 주소는 Pages로 돌려보냄(302), 나중 파일(도감 사진·스킬 GIF)은 부를 때 받음.
- 저장은 WKWebView 기본 저장소(`~/Library/WebKit/io.github.nameofmin.dithercrawl`)라 브라우저의 게스트 캐릭터와는 따로다 — 같이 쓰려면 구글 계정 슬롯.

## 게임과 잇기 (`inject.js`, `app.m`)
- `window.DCApp = { pc: true, os: 'mac', signIn, info, toggleFull, isFull }`. `menu.js`는 `os === 'mac'`이면 'mac'(「맥 앱」, 창 모드·전체화면만).
- 전체화면은 맥 창 전체화면(초록 단추·⌃⌘F·게임의 Option+Enter → `DCApp.toggleFull`), 바뀌면 앱이 `__dcFull(참/거짓)` → `dcfullchange` 이벤트.
- 구글 로그인: 윈도우 앱처럼 `windows/login` 패키지 — 기본 브라우저로 localhost 로그인 페이지 → 토큰 → `DCAppAuth`. 브라우저에서 그냥 돌아오면 1.5초 뒤 기다림을 풂.
- 끌 때(⌘Q·창 닫기) `saveNow()` 한 번 하고 1.2초 기다림. 게임 밖 주소·새 창은 기본 브라우저로. 웹뷰 기본 오른쪽 클릭 메뉴 끔, 게임이 안 쓴 키의 「삑」 소리 끔(창이 keyDown을 삼킴).
- 메뉴 막대: 앱(정보·가리기·종료)·편집(복사·붙여넣기)·보기(전체 화면 ⌃⌘F)·윈도우(최소화). 창 자리·크기는 AppKit이 기억.
- `--debug`면 웹 검사기(오른쪽 클릭 → 요소 검사, 사파리 개발자 메뉴). `--data 폴더`로 데이터 자리를 바꿈.

## 빌드·시험
`mac/build.sh` — 맥에서만(cgo로 Cocoa·WebKit). arm64·amd64 각각 빌드 → `lipo`로 하나 → `.app` → ad-hoc `codesign` → `hdiutil`로 DMG.
리눅스에서는 못 굽는다: `.github/workflows/mac-app.yml`이 `mac/**`가 바뀌면 GitHub 맥 러너에서 굽고 `--selftest`로 혼자 돌려 봄
(게임 파일 받기 → 타이틀 상태·화면 → 나중 파일 → 로그인 서버 → 전체화면 켜고 끄기 → 훈련장 화면, 두 번째는 다시 켜기).
main이 아니면 DMG·결과를 숨은 ref `refs/dc-mac/{run_id}`에 올림 (`git fetch origin refs/dc-mac/ID && git show FETCH_HEAD:st1/result.json`).
새 DMG를 내려면 그 ref의 `DitherCrawl-{판}.dmg`를 `mac/dither-crawl.dmg`로 커밋(워크플로는 `mac/*.dmg`만 바뀐 건 안 돎).
게임 파일 받기(`windows/site` Eager)는 `mac/`·`.dmg`를 안 받음 — 다만 이미 깔린 윈도우 1.1·안드로이드 앱(예전 목록)은 DMG가 바뀔 때 한 번 받아 감.
시험은 `DC_BRANCH`(그 가지)의 게임 파일을 받음.

새 앱 판 알림(윈도우의 version.json)은 아직 없음: 게임 내용은 앱이 알아서 받고, 앱 자체가 바뀌면 위 주소에서 DMG를 새로 받아 바꿔 끼운다.
