#!/bin/sh
# pfx-ui.js를 다시 묶는다 (esbuild 0.25). 저장소 맨 위 폴더에 pfx-ui.js가 생김
cd "$(dirname "$0")" && npx -y esbuild@0.25.10 entry.js --bundle --minify --format=iife --legal-comments=none --banner:js="/* pixelfx (c) 2026 Patch, Hugo Duprez · MIT · tools/pfx-ui/pixelfx/LICENSE */" --outfile=../../pfx-ui.js
