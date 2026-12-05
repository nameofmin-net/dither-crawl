#!/bin/sh
# 디더 크롤 윈도우 앱 빌드 (리눅스·맥에서도 크로스 컴파일, cgo 없음)
#   VERSION_CODE=1 VERSION_NAME=1.0 windows/build.sh                 → windows/build/dither-crawl.exe
#   … PUBLISH=1 NOTES="바뀐 점 한 줄" windows/build.sh               → windows/dither-crawl.exe·version.json도 바꿈(커밋하면 Pages로 받음·깔린 앱이 알림)
set -e
cd "$(dirname "$0")"
CODE=${VERSION_CODE:-1}
NAME=${VERSION_NAME:-1.0}
FV=$(echo "$NAME.0.0.0" | cut -d. -f1-4)
WINRES=$(command -v go-winres || echo "$(go env GOPATH)/bin/go-winres")
[ -x "$WINRES" ] || go install github.com/tc-hib/go-winres@v0.3.3
# 아이콘(winres/icon.ico: icon-512.png를 도트 그대로 줄인 것)·매니페스트(모니터별 DPI)·파일 정보
"$WINRES" simply --arch amd64 --manifest gui --icon winres/icon.ico --product-name "Dither Crawl" --file-description "Dither Crawl" \
  --product-version "$FV" --file-version "$FV" --original-filename dither-crawl.exe --copyright "nameofmin-net"
mkdir -p build
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath \
  -ldflags "-s -w -H windowsgui -X main.appCode=$CODE -X main.appName=$NAME" -o build/dither-crawl.exe .
ls -l build/dither-crawl.exe
if [ "$PUBLISH" = 1 ]; then
  cp build/dither-crawl.exe dither-crawl.exe
  python3 -c 'import json,sys; print(json.dumps({"code": int(sys.argv[1]), "name": sys.argv[2], "notes": sys.argv[3]}, ensure_ascii=False, indent=1))' "$CODE" "$NAME" "${NOTES:-}" > version.json
  echo "→ windows/dither-crawl.exe, windows/version.json"
fi
