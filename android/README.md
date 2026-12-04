# 디더 크롤 안드로이드 앱 (시험판)

웹 게임을 그대로 여는 **웹뷰 틀**. APK 안에는 게임이 없고(약 70KB), 켤 때 게임 파일을 받아 기기에 두고 연다.

## 받기 (지금 판 1.3)
폰 브라우저에서 **https://nameofmin-net.github.io/dither-crawl/android/dither-crawl.apk** 를 열어 받고 설치
(처음이면 "출처를 알 수 없는 앱" 허용). 시험용 키로 서명한 판이라 Play 프로텍트가 경고할 수 있다.
저장소의 `android/dither-crawl.apk`가 그 파일이다 — 앱을 새로 빌드하면 이 파일도 바꿔 올린다(앱의 게임 받기는 `android/`를 안 받음).

### 새 앱 판 알림 (1.3부터)
APK 자체가 바뀌면 게임 받기로는 안 바뀌어서 새로 깔아야 한다. 그래서 `android/version.json`(`{"code", "name", "notes"}`)을 같이 올리고,
앱은 켤 때 main의 새 커밋마다 `raw.githubusercontent.com/…/{커밋}/android/version.json`을 한 번 읽어(`Site.checkApp`, 실패하면 다음에 다시)
`code`가 자기 versionCode보다 크면 게임이 열린 뒤 「새 앱 1.x 나왔어요」 창(바뀐 점 + 「받기」/「나중에」)을 띄운다(`MainActivity.askAppUpdate`,
켤 때마다 한 번). 「받기」는 브라우저로 위 주소(`?v=code`)를 연다. 게임 파일 받기를 건너뛰어도(모바일 데이터) 알림은 나온다.

## 켤 때 하는 일 (`Site.java`)
1. GitHub API로 `main`의 최신 커밋 sha를 본다(1번 요청, 한도는 IP당 시간당 60번). 지난번과 같으면 바로 시작.
2. 다르면 그 커밋의 파일 목록(git 트리: 경로 → blob sha)을 받아, 기기에 있는 것과 sha가 다른 파일만 받는다.
   - 받는 곳: GitHub Pages(`?v=sha`로 CDN 캐시를 피함). 받은 내용의 git blob sha가 목록과 다르면(푸시 직후 Pages 배포 전)
     `raw.githubusercontent.com/…/{커밋}/…`에서 다시 받는다. 그래서 `tools/bump.py`나 별도 목록 파일 없이도 늘 맞는 판.
   - `site-dl/`에 모았다가 **다 받았을 때만** 한꺼번에 바꿔 끼움(섞인 판 없음). 끊기면 다음에 이어 받음.
   - 처음엔 `tools/`·`android/`·문서·`gallery-shots/`·`gallery-skills/`는 안 받고, 게임이 부를 때 받아 둔다(직업 미리보기 GIF 등).
3. 받을 게 있고 지금 망이 요금이 드는 망(모바일 데이터·테더링, `isActiveNetworkMetered`)이면 받기 전에 확인 창:
   파일 수·크기(지난번에 받다 만 것은 뺌)와 모바일 데이터가 쓰인다는 안내, 「받기」/「이번엔 건너뛰기」(처음이면 「나중에」).
   건너뛰면 받아 둔 판으로 시작하고 다음에 켤 때 다시 묻는다. 처음 설치에서 건너뛰면 「다시 시도」 버튼만 보임. 와이파이·유선이면 묻지 않음.
4. 인터넷이 없거나 GitHub가 막으면 받아 둔 판으로 시작(처음 한 번은 인터넷 필요, 약 33MB).

웹뷰가 `https://nameofmin-net.github.io/dither-crawl/…`를 부르면 받아 둔 파일을 내준다(`shouldInterceptRequest`).
주소가 웹과 같아서 `cloud.js`의 주소 검사·Firebase 로그인·저장 코드가 그대로 돈다. 저장(localStorage)은 앱 안에만 있어서
브라우저의 게스트 캐릭터와는 따로다 — 같이 쓰려면 구글 계정 슬롯.

## 구글 로그인
구글은 웹뷰 안 로그인을 막는다(disallowed_useragent). 그래서 게임에서 「구글 계정으로」를 누르면(`cloud.js` → `DCApp.signIn()`)
앱이 기본 브라우저로 `app-login.html#s=확인값`을 열고, 거기서 팝업 로그인 → 「앱으로 돌아가기」(`intent://auth?…;package=…`)로
구글 ID 토큰을 앱에 넘김 → 앱이 확인값을 맞춰 보고 `DCAppAuth({ id, at })` → `signInWithCredential`.
Firebase 콘솔 설정은 따로 필요 없음(웹과 같은 웹 클라이언트·승인된 도메인을 씀).

## 그 밖에
- 몰입 모드(상태·내비게이션 막대 숨김, 키보드 등으로 다시 나오면 2초 뒤 다시 숨김, 확인 창도 막대 없이)·카메라 구멍 자리까지 화면 씀(layoutInDisplayCutoutMode: 안드로이드 9는 SHORT_EDGES, 11부터 ALWAYS — android-23 jar엔 없어서 리플렉션, 1.2부터. 전엔 가로에서 구멍 쪽에 검은 띠)·가로 고정·화면 꺼짐 방지·글꼴 크기 설정 무시(textZoom 100)·확대 막기·길게 누르기 막기.
- 뒤로 가기 = Esc(창 닫기·메뉴). 게임은 `window.DCApp`이 있으면 전체화면 버튼을 숨긴다(`game.js fsAvail`).
- 웹뷰 렌더러가 죽으면(메모리 부족) 앱째 꺼지지 않고 다시 연다.
- 시험판이라 PC 크롬 `chrome://inspect`로 웹뷰를 들여다볼 수 있다(USB 디버깅).

## 빌드
```
KEYSTORE=/mnt/project-files/android/dither-crawl-test.keystore VERSION_CODE=4 VERSION_NAME=1.3 PUBLISH=1 NOTES="바뀐 점 한 줄" android/build.sh
```
`PUBLISH=1`이면 `android/dither-crawl.apk`와 `android/version.json`까지 바꾼다 — 커밋해서 main에 들어가면 깔린 앱(1.3부터)이 켤 때 알린다.
VERSION_CODE는 매번 1씩 올린다(같거나 낮으면 덮어 설치도, 알림도 안 됨).
그레이들 없이 우분투 패키지(aapt2·dx·zipalign·apksigner·android-23 android.jar)로 묶는다 — 이 환경은 dl.google.com이 막혀
안드로이드 SDK를 못 받아서. 없으면 `build.sh`가 apt로 설치. 결과는 `android/build/dither-crawl.apk`.
서명 키는 저장소에 두지 않는다(공개 저장소). 프로젝트 파일의 `android/dither-crawl-test.keystore`(비밀번호 `dithercrawl`)로
계속 서명해야 지우지 않고 덮어 깔 수 있다(지우면 앱 안의 게스트 저장도 지워짐). 게임만 바뀐 건 APK를 새로 만들 필요 없음.
