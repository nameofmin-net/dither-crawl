// 어두운 판타지 UI 톤(12/19, 사용자: "이거 참고해서 UI 다듬어보자. 하나씩만 만들어봐 지금 톤좀 잡게").
// 검은 바탕 + 1~2px 식은 청동 줄 + 가운데만 밝게 빛나는 선 + 도트 덩굴 장식, 글은 탕바(바탕 픽셀).
// 첫 번째: 화면 위 알림 띠 #toast(game.js toast()). 띠 양끝은 바탕으로 사라지고, 위아래 줄이 가운데에서 양옆으로 그어진 뒤 글이 떠오름.
// 장식은 켤 때 픽셀로 구워 CSS 변수(--dkorn 위·--dkornb 아래), CSS는 #darkuicss. game.js는 안 건드림(#toast 내용이 바뀌면 MutationObserver로 연출만 다시).
(() => {
  const PAL = { k: '#342a23', m: '#7a6854', l: '#c8b28e', w: '#f0e2c4' };
  // 띠 가운데 장식: 위로 솟은 계단 돔(체크 무늬 레이스), 6번째 줄이 띠의 줄(가운데가 밝음), 아래로 짧은 술. 아래쪽 줄은 이걸 뒤집어 씀
  const rows = [
    '...................klk...................',
    '...............klklklklklk...............',
    '...........kklklklklllklklklkk...........',
    '.......klklklklklkllwllklklklklklk.......',
    '...kklklklklklklklklllklklklklklklklkk...',
    'mmmmmmmmmmmmmmllllwwwwwllllmmmmmmmmmmmmmm',
    '.............kkmkmkmlmkmkmkk.............',
    '.................kmklkmk.................',
  ];
  const LINE_Y = 5;
  function bake() {
    const h = rows.length, w = rows[0].length, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x, y, 1, 1); } }));
    return c.toDataURL();
  }
  const W = rows[0].length * 2, H = rows.length * 2, LY = LINE_Y * 2;   // 화면에선 2배
  try { document.documentElement.style.setProperty('--dkorn', `url(${bake()})`); } catch (e) {}

  const CSS = `
/* 알림 띠: 띠 바탕은 계단 가로 그러데이션(양끝이 바탕으로 사라짐) + 가운데 아주 옅은 빛 */
:root body #toast { min-width: min(560px, calc(100vw - 40px)); box-sizing: border-box; padding: 17px 96px 15px !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
  background:
    linear-gradient(90deg, rgba(84,70,58,0) 22%, rgba(84,70,58,.22) 50%, rgba(84,70,58,0) 78%),
    linear-gradient(90deg, rgba(14,12,13,0) 0, rgba(14,12,13,.35) 6%, rgba(14,12,13,.65) 12%, rgba(14,12,13,.86) 18%, rgba(14,12,13,.92) 24% 76%, rgba(14,12,13,.86) 82%, rgba(14,12,13,.65) 88%, rgba(14,12,13,.35) 94%, rgba(14,12,13,0) 100%) !important;
  color: #e9d8b8 !important; text-shadow: 0 2px 0 #0b0908 !important; letter-spacing: .04em; font-weight: 400 !important; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 21px; }
/* 위아래 줄: 양끝에서 사라지고 가운데로 갈수록 밝아지는 2px 선 + 가운데 장식(아래는 뒤집어서) */
:root body #toast::before, :root body #toast::after { content: ''; position: absolute; left: 0; right: 0; top: -${LY}px; height: ${H}px; pointer-events: none; image-rendering: pixelated;
  background: var(--dkorn) center top / ${W}px ${H}px no-repeat,
    linear-gradient(90deg, rgba(0,0,0,0) 0, #342a23 10%, #5e4f40 24%, #7a6854 36%, #a8916f 44%, #c8b28e 48% 52%, #a8916f 56%, #7a6854 64%, #5e4f40 76%, #342a23 90%, rgba(0,0,0,0) 100%) 0 ${LY}px / 100% 2px no-repeat; }
:root body #toast::after { top: auto; bottom: -${LY}px; transform: scaleY(-1); }
:root body #toast.dk::before, :root body #toast.dk::after { animation: dkline .32s steps(8) both; }
:root body #toast.dk { animation: dkin .3s steps(4) both; }
:root body #toast.dk::after { animation-name: dklineb; }
@keyframes dkline { from { clip-path: inset(0 50% 0 50%); } to { clip-path: inset(0 0 0 0); } }
@keyframes dklineb { from { clip-path: inset(0 50% 0 50%); } to { clip-path: inset(0 0 0 0); } }
@keyframes dkin { from { opacity: 0; } to { opacity: 1; } }
/* 안쪽 글: 첫 강조(색이 박힌 span)는 따뜻한 금빛 하나로, 작은 줄은 식은 회갈색 */
:root body #toast span[style*="color"] { color: #ecd3a0 !important; }
/* 제목이 따로 있는 알림(도전 과제 등): 제목을 크게 한 줄로 — 참고 그림 「MAP FOUND」 */
:root body #toast:has(small) > :is(b, strong, span[style*="color"]):first-child { display: block; margin-bottom: 2px; letter-spacing: .06em; font-size: 30px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 36px; text-shadow: 0 2px 0 #0b0908, 0 0 12px rgba(236,211,160,.18); }
:root body #toast small { display: block; margin-top: 5px; color: #9d8b74 !important; text-shadow: 0 1px 0 #0b0908; letter-spacing: .02em; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 15px; }
html.touch body #toast { min-width: 0; padding: 13px 44px 11px !important; border-image: none !important; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; }
`;
  const st = document.createElement('style'); st.id = 'darkuicss'; st.textContent = CSS; document.head.appendChild(st);
  // 내용이 바뀔 때마다 줄 긋기·글 떠오르기를 다시
  const t = document.getElementById('toast');
  if (t) {
    if (getComputedStyle(t).position === 'static') t.style.position = 'fixed';
    new MutationObserver(() => { t.classList.remove('dk'); void t.offsetWidth; t.classList.add('dk'); }).observe(t, { childList: true, characterData: true, subtree: true });
  }
  window.DarkUI = { PAL };
})();
