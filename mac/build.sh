#!/bin/bash
# 맥 앱 빌드 — 맥에서만(Xcode 명령행 도구 + Go 1.24). GitHub 맥 러너(.github/workflows/mac-app.yml)가 돌림.
# 결과: mac/build/Dither Crawl.app (arm64+x86_64 하나로), mac/build/DitherCrawl-{판}.dmg
#   VERSION_NAME=1.0 VERSION_CODE=1 mac/build.sh
set -euo pipefail
cd "$(dirname "$0")"
NAME=${VERSION_NAME:-1.0}
CODE=${VERSION_CODE:-1}
APP="build/Dither Crawl.app"

rm -rf build
mkdir -p build
export CGO_ENABLED=1 MACOSX_DEPLOYMENT_TARGET=11.0
for arch in arm64 amd64; do # 애플 실리콘·인텔 맥 둘 다
  GOARCH=$arch go build -trimpath -ldflags "-s -w -X main.appName=$NAME" -o build/dc-$arch .
done

mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
lipo -create -output "$APP/Contents/MacOS/DitherCrawl" build/dc-arm64 build/dc-amd64
sed -e "s/__NAME__/$NAME/" -e "s/__CODE__/$CODE/" Info.plist > "$APP/Contents/Info.plist"
printf 'APPL????' > "$APP/Contents/PkgInfo"

# 아이콘 (icon.png 1024 → icns)
SET=build/AppIcon.iconset
mkdir -p $SET
for s in 16 32 128 256 512; do
  sips -z $s $s icon.png --out $SET/icon_${s}x${s}.png >/dev/null
  sips -z $((s * 2)) $((s * 2)) icon.png --out $SET/icon_${s}x${s}@2x.png >/dev/null
done
iconutil -c icns $SET -o "$APP/Contents/Resources/AppIcon.icns"

# 서명: 애플 개발자 인증서가 없어 ad-hoc(-). 애플 실리콘은 서명이 아예 없는 앱은 못 켜서 꼭 필요.
# 공증(notarize)은 안 해서 처음 켤 때 게이트키퍼가 막음 → README·DMG 안 안내 글
codesign --force --deep --sign - "$APP"
codesign --verify --deep --strict "$APP"
lipo -archs "$APP/Contents/MacOS/DitherCrawl"

# DMG: 앱 + 「응용 프로그램」 바로가기 + 처음 켤 때 안내
STAGE=build/dmg
mkdir -p $STAGE
cp -R "$APP" $STAGE/
ln -s /Applications $STAGE/Applications
cp first-run.txt "$STAGE/처음 켤 때 읽어 주세요.txt"
hdiutil create -volname "Dither Crawl" -srcfolder $STAGE -ov -format UDZO -fs HFS+ "build/DitherCrawl-$NAME.dmg"
ls -la build/*.dmg
