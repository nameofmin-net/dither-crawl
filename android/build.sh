#!/usr/bin/env bash
# 디더 크롤 안드로이드 앱(웹뷰 틀) 빌드 — 그레이들 없이 aapt2·javac·dx·zipalign·apksigner만으로.
# 이 환경은 구글 SDK 서버(dl.google.com)가 막혀 있어서 우분투 패키지의 도구와 android-23 android.jar를 쓴다.
# API 24~ 기능은 코드에서 바로 부르고(android.jar에 없는 RenderProcessGoneDetail은 stubs/의 컴파일용 껍데기).
#
#   android/build.sh                      → android/build/dither-crawl.apk
#   VERSION_CODE=2 VERSION_NAME=1.1 KEYSTORE=/mnt/project-files/android/dither-crawl-test.keystore android/build.sh
#   PUBLISH=1 NOTES="바뀐 점 한 줄" …        → 저장소의 android/dither-crawl.apk와 android/version.json도 바꿈
#                                            (깔린 앱은 켤 때 version.json을 보고 새 판이면 받기 링크를 띄움)
#
# 서명 키: KEYSTORE(기본 android/test.keystore, git에 안 올림)가 없으면 새로 만든다. 업데이트 설치(지우지 않고 덮어 깔기)는
# 같은 키로 서명한 APK만 되니, 한 번 만든 키를 계속 쓴다. 시험판 키라 비밀번호는 아래 기본값.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(dirname "$HERE")
SDK=${ANDROID_SDK:-/usr/lib/android-sdk}
BT=${BUILD_TOOLS:-$SDK/build-tools/debian}
JAR=${ANDROID_JAR:-$SDK/platforms/android-23/android.jar}
OUT=${OUT:-$HERE/build}
KEYSTORE=${KEYSTORE:-$HERE/test.keystore}
KS_PASS=${KS_PASS:-dithercrawl}
KS_ALIAS=${KS_ALIAS:-dithercrawl}
VERSION_CODE=${VERSION_CODE:-1}
VERSION_NAME=${VERSION_NAME:-1.0}
MIN_SDK=24
TARGET_SDK=34

if [ ! -x "$BT/aapt2" ] || [ ! -f "$JAR" ] || ! command -v zipalign >/dev/null || ! command -v apksigner >/dev/null; then
  echo "▸ 빌드 도구 설치 (aapt aapt2 dx zipalign apksigner android-23)"
  if [ "$(id -u)" = 0 ]; then SUDO=""; else SUDO="sudo"; fi
  $SUDO apt-get update -qq
  DEBIAN_FRONTEND=noninteractive $SUDO apt-get install -y -qq aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 >/dev/null
fi

rm -rf "$OUT"
mkdir -p "$OUT/res" "$OUT/stubs" "$OUT/classes"

echo "▸ 리소스·매니페스트 (aapt2)"
"$BT/aapt2" compile --dir "$HERE/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$JAR" --manifest "$HERE/AndroidManifest.xml" \
  --min-sdk-version $MIN_SDK --target-sdk-version $TARGET_SDK \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" "$OUT/res.zip"

echo "▸ 자바 (javac → dx)"
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d "$OUT/stubs" $(find "$HERE/stubs" -name '*.java') 2>&1 | grep -v "^warning: \[options\]\|^[0-9] warning" || true
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -classpath "$OUT/stubs" -d "$OUT/classes" $(find "$HERE/src" -name '*.java') 2>&1 | grep -v "^warning: \[options\]\|^[0-9] warning" || true
[ -n "$(find "$OUT/classes" -name 'MainActivity.class')" ] || { echo "javac 실패"; exit 1; }
"$BT/dx" --dex --min-sdk-version=$MIN_SDK --output="$OUT/classes.dex" "$OUT/classes"

echo "▸ 묶기·정렬·서명"
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT" && zip -q -X unsigned.apk classes.dex)
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
if [ ! -f "$KEYSTORE" ]; then
  echo "▸ 새 시험판 서명 키: $KEYSTORE"
  keytool -genkeypair -keystore "$KEYSTORE" -storetype PKCS12 -storepass "$KS_PASS" -keypass "$KS_PASS" -alias "$KS_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Dither Crawl Test" >/dev/null 2>&1
fi
apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --ks-key-alias "$KS_ALIAS" --min-sdk-version $MIN_SDK --out "$OUT/dither-crawl.apk" "$OUT/aligned.apk"
apksigner verify --min-sdk-version $MIN_SDK "$OUT/dither-crawl.apk"
rm -f "$OUT/dither-crawl.apk.idsig"
echo "✔ $OUT/dither-crawl.apk ($(du -h "$OUT/dither-crawl.apk" | cut -f1))"

if [ "${PUBLISH:-}" = 1 ]; then
  cp "$OUT/dither-crawl.apk" "$HERE/dither-crawl.apk"
  CODE="$VERSION_CODE" NAME="$VERSION_NAME" NOTES="${NOTES:-}" python3 -c '
import json, os
print(json.dumps({"code": int(os.environ["CODE"]), "name": os.environ["NAME"], "notes": os.environ["NOTES"]}, ensure_ascii=False, indent=1))
' > "$HERE/version.json"
  echo "✔ android/dither-crawl.apk · android/version.json ($VERSION_NAME, $VERSION_CODE) — 커밋하면 깔린 앱이 알림"
fi
