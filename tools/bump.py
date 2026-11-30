#!/usr/bin/env python3
"""스크립트 주소 끝의 ?v= 를 지금 시각으로 바꾼다. 게시·푸시 전에 돌리면 브라우저가 예전 game.js를 다시 쓰지 않는다.
사용: python3 tools/bump.py"""
import re, time, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime('%Y%m%d%H%M')
for name in ('index.html', 'train.html', 'gallery.html'):
    p = root / name
    s = p.read_text()
    t = re.sub(r'<script src="([\w.-]+\.js)(?:\?v=\w+)?"></script>', lambda m: f'<script src="{m.group(1)}?v={v}"></script>', s)
    if t != s: p.write_text(t)
    print(name, len(re.findall(r'\?v=' + v, t)))
