# Dither Crawl — 작업 규칙

## 구조
- `index.html` — 게임 본편 진입점. 스크립트 로드 순서: map.js → engine.js → items.js → pfx.js → pfx-ui.js → title.js → game.js → cloud.js
- `gallery.html` — 도감(같은 스크립트 사용)
- `map.js` (~215줄) — ZONES/REGIONS, 구역·마을·훈련장 맵 생성
- `engine.js` (~500줄) — 렌더/엔진
- `items.js` (~800줄) — 아이템 데이터
- `game.js` (~10,850줄, 855KB) — 게임 로직 전부. **통째로 읽지 말 것.** `grep -n`으로 위치를 찾고 `offset/limit`로 필요한 구간만 읽는다.
- `title.js` — 타이틀 화면 도트 연출(제목·문장을 캔버스에 직접 그림, 디더 등장/전환). game.js가 `window.TitleFx`로 부름. 도감은 안 읽음
- `title-bg.jpg` — 타이틀 숲 배경, `fonts/` — 갈무리 9·11·11Bold·14 픽셀 폰트(OFL, `fonts/OFL-Galmuri.md`, KS X 1001 한글 2350자+게임에 쓰는 글자만 남긴 부분집합)
- 글자 크기 규칙: 갈무리9=10px·20px, 갈무리11=12·24·36·48px(굵게는 11Bold), 갈무리14=15·30px. 크기를 정하는 규칙에 font-family도 같이 적는다(따로 떨어진 font-family만 있는 규칙은 두지 않음)
- `pfx.js` — pixelfx 라이브러리 번들(1줄로 압축됨). **직접 읽거나 수정하지 않는다.**
- `pfx-ui.js` — pixelfx 0.3.1 UI 효과(level-up·quest-complete)와 이 게임 전용 효과(mastery-up)를 따로 묶은 번들, `window.PFXUI`. 원본·만드는 법은 `tools/pfx-ui/`(pixelfx 소스 MIT 동봉, `mastery-up.js`, `build.sh`로 다시 묶음). pfx-ui.js도 직접 고치지 말고 tools/pfx-ui에서 고쳐 다시 묶는다
- `cloud.js` — 구글 로그인 클라우드 저장(index.html만, game.js 뒤). Firebase 프로젝트 dither-66e05(설정값은 공개돼도 되는 값), 로그인은 `vendor/firebase/`(SDK 12.19.0 app·auth, 읽지 말 것)를 필요할 때 import, 저장은 Firestore REST `saves/{uid}/slots/{0..2}`(규칙: 자기 uid만 읽기·쓰기). Pages 주소·localhost에서만 켜짐. 슬롯은 게스트 3개(GUEST_KEYS, 이 기기만)와 구글 3개(gKeys(uid) = `dc-g-{uid}-{i}` 사본 ↔ 클라우드), dc_mode='guest'|'g:{uid}'
- `audio/music`, `audio/sfx` — mp3. 출처는 `audio/CREDITS.md`

## 연출 규칙: pixelfx 적극 활용
- 이펙트·연출을 새로 넣거나 키울 때는 **pixelfx(`pfx.js`, `window.PFXLIB`)를 먼저 쓴다.** 손으로 점을 찍는(drawDots) 연출은 맞는 pixelfx 효과가 없을 때나 그 위에 얹는 마무리로만.
- 번들에 든 효과 목록은 `grep -o 'name:"[A-Za-z -]*"' pfx.js`로 본다(pfx.js를 열어 읽지는 않음). 예: Holy pillar·Star fall·Halo·Blessing·Rune circle·Charge up·Spell charge·Mana burst·Feather burst·Spirit flame.
- 띄우는 법은 game.js의 `pfx(name, x, y, { z, r(타일 반경), k(배율), life, palette, follow, delay, angle, light, layered, opts })` 하나. PFXLIB에 없으면 PFXUI에서 찾음. `layered: true`면 효과의 뒤 그림이 주인공 뒤로(깊이 비교), `opts`는 효과 고유 옵션(예: `actor: NO_ACTOR`로 pixelfx 기본 인형 안 그림). 원소 색은 `ELEM_PAL`·`VOID_PAL`, 한 번에 28개까지(성능).
- pixelfx.io에서 사용자가 보여 준 효과가 번들에 없으면, 원본 소스를 raw.githubusercontent.com/patch-gg/pixelfx/main/src/fx/...에서 받아 `tools/pfx-ui/`에 넣고 `entry.js`에 등록해 pfx-ui.js를 다시 묶는다(import를 따라 core도 함께). 새 효과도 pixelfx core(Particles·sparkle·band·drawWord 등)로 `tools/pfx-ui/`에 만든다. 환경 네트워크 허용 목록에 pixelfx.io 있음(12/1 추가).

## 기획 문서 (claude.ai 아티팩트, 이 저장소에는 없음)
- 아이템 시스템: https://claude.ai/artifact/B1F7z2gYV2jm1Nm49YTMM8
- 무기 숙련도와 스킬: https://claude.ai/artifact/7QPm2rYBfw6ZhrgTVYzAiU
- 캐릭터 능력치: https://claude.ai/artifact/TRRq8LeBfSCsAYuCmQV43W
- 피해 공식과 방어도: https://claude.ai/artifact/VCKiS7MZmkjo1D4v7Aonvk
- 마을과 사냥터: https://claude.ai/artifact/WZDFS1AwkT5WHp9WJhXD85
- 경제: https://claude.ai/artifact/92NTXNBUGW1JZRHJotAFqx
- 제작 목록: https://claude.ai/artifact/RDgUPu3JthH8gQtQz1oJk3
- 게임 데이터 시트: https://claude.ai/artifact/G2MQKnywPeYkd7k7gHQh9F

## 작업 흐름
1. 이 폴더의 파일을 고친다 (아티팩트에서 다시 내려받지 않는다).
2. 확인용으로 아티팩트에 게시: url `https://claude.ai/artifact/EGKUhYMyL4pc1ubiMdxe6H`, `index.html` + 바뀐 파일만 `files`로.
3. 커밋 전에 `python3 tools/bump.py` — index·train·gallery의 `<script src="*.js?v=…">` 값을 지금 시각으로 바꿔서 Pages에서 예전 game.js가 캐시로 남지 않게 한다. (아티팩트에는 `?v=`를 뺀 사본을 올린다: 아티팩트 서버가 쿼리를 어떻게 다루는지 확인 못 함)
4. 커밋 후 `git push` → GitHub Pages(https://nameofmin-net.github.io/dither-crawl/)에 1~2분 뒤 자동 반영. 저장소는 공개. 커밋 메시지는 한국어로 무엇을 바꿨는지 한 줄.

## 토큰 절약 규칙
- `git diff`는 기본 `--stat`만. 내용이 필요하면 파일·구간을 좁혀서 (`git diff -U1 -- map.js`).
- `game.js`, `pfx.js`는 cat/전체 Read 금지.
- 기능 하나가 끝나면 새 스레드에서 시작하고, 진행 상황은 아래에 짧게 남긴다.

## 진행 메모
- 2026-11-30: 아티팩트 버전 1795996804-9d87 기준으로 저장소 생성. CREDITS에 언급된 `tools/sfxgen.py`는 아티팩트에 없어서 빠져 있음.
- 2026-11-30: train.html·train.js·gallery-shots 추가 (훈련장 링크·도감 장면 사진). 도감 맵에 구역 1~24 + 마을 전경 장면을 새로 찍어 넣음 (zoneNN.png).
- 2026-11-30: 타이틀 개편 — 시안 배경(title-bg.jpg), 도트 제목·문장(title.js), 한글 픽셀 폰트(fonts/), 디더 등장·슬롯 전환.
- 2026-11-30: 게임 안 글자 전부 픽셀 폰트로 (index·train·gallery·game.js·train.js). 크기는 픽셀 격자로 맞춤.
- 2026-11-30: 가방·스킬창 사용성 (요즘 핵앤슬래시 참고) — ▲더 좋은 장비·새로 주운 표시, L 잠금(분해·판매 제외), 분해 되돌리기 Ctrl+Z, 끼울 칸 강조, 스킬에 마우스 올리고 2~9, 단축키 칸 우클릭 비우기, 남은 포인트 배지.
- 2026-11-30: 능력치 창 분리 — P로 여는 #stats는 화면 왼쪽 끝, I의 #inv(장비 위·가방 아래)는 오른쪽 끝에 세로로 붙음(#panels). 가운데로 게임 화면, 열려 있는 동안 단축키 줄·물약 칸은 숨김. 메뉴·조작표·레벨업 안내·포인트 배지도 P로.
- 2026-11-30: 능력치 창 아이콘 — 9x9 도트 아이콘(STAT_ICON_ROWS, statIcon): 불·냉기·번개 표(속성 피해·저항, 저항은 레벨 벌칙 반영값+막대), 힘·민첩·활력·의지 줄, 주무기 주 능력치 상자와 "주" 표시, 1점당 효과는 무기에 맞춰 계산(statDesc).
- 2026-11-30: 커서를 화살표 머리+칼자루 도트 칼(16x16 → 2배, 고해상도는 4배 image-set)로 교체. 능력치 창 "처음부터" 버튼 삭제(캐릭터 지우기는 타이틀 슬롯에서).
- 2026-11-30: 장비 비교창 — 가방·상점·창고·바닥 장비에 올리면 #tip 옆에 착용 중 카드(#tipc, 동적 생성). 수치별 ▲▼(statNums·deltaTag), 새 옵션/없어짐 표시. #tip·#tipc는 position fixed·z 50 !important(가방 창 z 45 위).
- 2026-11-30: 비교창 — 끼운 장비가 없는 칸이면 "착용 중 · ○○ 칸이 비어 있어요" 카드. 스크립트 캐시 무효화용 tools/bump.py 추가.
- 2026-12-01: 마을·보스방 면적 2배(map.js ROOM_K·BOSS_ROOM_R), 보스 템포(bossTempo: 깨어나면 ×1.2, 체력 50%에 격노 ×1.35), 활 차징 관통 3마리(pierceMax), 네발 짐승(isBeast) 빠르게, 경험치 ×1 복구.
- 2026-12-01: 스킬 손맛 — startSwing·startDash가 G.curSk를 넘겨 스킬 고유 타격 이펙트·소리·범위가 살아남. SND_LUFS(ffmpeg 측정)로 단계별 소리 크기 통일, skPunch(첫 타격 멈칫·흔들림·sk_hit2~4), 랭크별 크기, 최대 랭크 masteredFlourish. 새 동작 throw·upper·flurry·stomp. 강화 연출 enhShow는 3배 픽셀 캔버스 두 장(색·빛)에 pixelfx 합성.
- 2026-12-01: 세트 장비(items.js SETS 4종: 이끼 수호자·폭풍 순례자·잿불 현자·사냥꾼의 맹세) — 에픽·레전더리 방어구·장신구의 25%가 세트(maybeSet), 밝은 초록 SET_CSS로 이름·빛기둥·테두리(itemCss/itemRgb/rarOf). 2세트 옵션, 4세트 옵션+전설 효과 온전한 세기(setBonuses → computeStats oitems·st.fx·st.sets), 툴팁 setLines. 정예 접두어(AFFIX: 빠른·단단한·불타는·분열하는·흡혈하는·얼어붙은, rollAffixes/affixTick/affixOnHit/affixOnDeath), 이름 앞에 붙음(mobName·affixName).
- 2026-12-01: 세트 재점검 — 반지 두 개는 한 부위로 셈(setBonuses), 보스 드랍·균열 조각 상자·운수 상자에도 세트(maybeSet), 잡화점 등급 내릴 때 unSet, isSet 가드, 세트 2개 이상이면 오라 초록, 능력치 창에 세트 진행, 훈련장 등급에 세트 4종 버튼(maybeSet(it, true, setId)), 분열 접두어는 이벤트 몹 제외, 도감에서는 접두어 안 붙음. 도감 확률 탭 7·8절(세트·접두어).
- 2026-12-01: 도감 아이템 목록 등급 색 — 고른 등급 버튼 색으로 이름·테두리(tintList, listCss), 고유는 늘 빨강. 등급 버튼도 등급 색, '세트' 버튼(V.rarity='set', rarN()→4) 누르면 세트 되는 부위만 초록·카드에 해당 세트 보너스.
- 2026-12-01: 걷기·달리기 개편 — 걸음 박자는 실제로 간 거리로(heroGait: 벽에 막힌 뒤 거리, gaitAdvance: π/보폭), 보폭 gaitStride 1.0(걷기)~1.5(달리기)+빠르면 더 길게. gaitFoot: 디딘 동안(D .6→.38) 발이 몸 속도로 똑바로 뒤로(미끄러짐 0.28칸→0.01칸), 든 동안 smoothstep+뒤꿈치 먼저 차올림, 발목(뒤꿈치 들기·발끝 내리기/들기). runK로 걷기↔달리기 상하 움직임(달리기: 디딘 발 위에서 눌림·차고 나가며 뜸). stepRel로 옆·뒤로 디딤(옆은 보폭 GAIT_SIDE .55·더 잦게). 라이벌·연출 걷기·도감도 gaitAdvance. 공격 중 keep()에 runK·gaitS·stepRel 넘김.
- 2026-12-01: 평타와 똑같던 스킬 19개에 제 소리·효과 — 샘플을 겹친 새 소리 12종(sk_swing·sk_swing_h·sk_stab·sk_sweep·sk_heavy·sk_bash·sk_pierce·sk_knock·sk_markshot·sk_heavyshot·sk_boomshot·sk_dodge, SND_LUFS에 ffmpeg 측정값), SKILL_LOOK 시전 소리·시전 이펙트 교체. 스킬 화살은 ARROW_TINT 색(활 끝 섬광 고리·불꽃, drawSkillArrow, 바람 덮개·꼬리도 그 색, 관통은 긴 빛줄기 streak). 스킬 휘두르기는 skillRamp(원소 pal, 없으면 역할 색) 칼자국 1.2배 굵게+sk_swing 소리, smearRamp는 G.curSk면 스킬 색, 스킬 안 swish/heavy/jab → skSwing(skHush 중엔 조용). 평타 시작에서 p.swingSk = null.
- 2026-12-01: 한글 입력 상태에서도 조작 — keyOf(e): e.key가 ASCII가 아니면(ㅈ·Process) e.code로 읽음(keydown·keyup 둘 다). 글자 입력칸(input text·textarea)에서는 게임 조작 안 함. 스킬 창은 U로 닫힘, 스킬 창 열린 채 I·Tab·P·M·Y는 스킬 창 닫고 그 창, 가방·능력치 열린 채 U는 그 창 닫고 스킬 창.
- 2026-12-01: 아이템 필터 — lootF(localStorage dc_lootf, G 키·메뉴 lootbtn·가방 lootFBtn으로 순환: 모두 줍기/흔함/레어까지/유니크까지 자동 분해). dropAt에서 lootFiltered(it)면 떨어지지 않고 dustAway(가루+, 가루 피어오름, 2.5초 묶음 상태 글). 더 좋은 장비(upgradeOf===1)·세트·고유는 늘 떨어짐. 골드 자석: 3.6칸 안 골드는 서 있어도 굴러와 .55칸에서 주워짐.
- 2026-12-01: 스킬 룬 — 랭크 3(RUNE_RANK)부터 스킬마다 룬 1개(C.skills.runes[id]). RUNES 7종(불꽃·서리·번개·확산·속사·처형·흡혈), 역할별 RUNE_POOL 넷 중 셋(runeChoices, id 해시로 하나 뺌). runeOf(id). 효과: dealDamage에서 rsk=G.runeSk||G.curSk → 처형 ×1.6, runeHit(불타기·느려짐·번개 2마리 35%·흡혈 5%·처형 처치 시 대기 −1초), 화살은 G.runeSk로 넘김. 확산은 skAoe()(AOE×1.3, foesNear·foesLine·addField·shock) + 화살 양옆 2발(50%). 속사는 G.cds×.7·manaCost×.75, 대기 막대는 G.cdFull 기준. 원소 룬은 runePal → skillRamp·skFx 팔레트·RUNE_TINT 화살 색. U 창 카드 아래 runeRow(전투 중엔 못 바꿈), 단축키 칸 오른쪽 위 룬 색 마름모. 도감 확률 탭 9절.
- 2026-12-01: 게임패드 — pollPad()를 frame() 맨 앞에서(표준 배치만). 왼쪽 스틱 → moveInput(데드존 .28), 오른쪽 스틱 → pad.aim(aimYaw·이동 중 yaw, 마우스 조준 해제), RT = 마우스 왼쪽(누르면 모으기 hold, 떼면 holdRelease), 나머지는 PAD_KEYS로 키보드 키를 dispatch(A 구르기·B 줍기 F, 창이 열려 있으면 B=Esc·LT/X/Y/LB/RB 스킬 2~6·RS R·LS C·↑1·↓Q·←T·→Z·View I·Menu M). 죽음 화면에서 A/RT는 첫 버튼. 진동 padRumble: 맞을 때·스킬 첫 타격. 조작표에 한 줄.
- 2026-12-01: 전설 레벨 — 60레벨 뒤 경험치는 C.para{lv,xp,pts}로(paraGain, 60 찍고 남은 경험치도). 필요 경험치 paraNeed(n)=xpNeed(59)×(.5+.01n). 오를 때마다 포인트 1 → PARA 네 갈래(무력 공격력·강인 체력+방어도·재주 치명+공속·행운 골드+이속, 갈래마다 PARA_CAP 50) P 창 아래 paraSheet·spendPara. computeStats는 paraPseudo()를 세트처럼 옵션으로 더함. HUD 경험치 막대가 60부터 주황 전설 막대, Lv 옆 ✦N, 포인트 배지에 남은 전설 포인트 포함. 도감 확률 탭 10절.
- 2026-12-01: 죽는 모습 — dealDamage가 e.lastHit{dmg,crit,sk,el,kind}(원소: 룬·스킬 pal, 아니면 원소 피해가 25% 이상일 때 가장 큰 것), 번개 룬 튐도 기록. killEnemy → deathStyle(e, bodyC): 불(몸 숯빛 e.pal, 재 피어오름·불티·숯 부스러기·spirit-flame), 냉기(몸 바로 사라짐, ice-shatter·얼음 조각·고리, 연기 없음), 번개(e.shockD 떨림·그을린 e.pal·땅으로 번개·검은 연기), 도트 조각(한 방 250%↑+치명/스킬: 몸 색 조각 22개·핏자국·멈칫), 날아감(80%↑ 또는 치명/둔기 50%↑: dieW 최대 3.4, dieT .8, 착지 먼지·쿵). bodyXf는 e.dieT 기준. 보스·이벤트·허수아비 제외.
- 2026-12-01: 모바일 — 손가락이 주 입력(pointer: coarse)이면 index·train 머리 스크립트가 html.touch + 가로일 때 viewport width=화면 높이 540px이 되게(작은 폰도 데스크톱 배치). 세로면 #rotatemsg("가로로 돌려 주세요"·가로 전체화면 버튼). game.js 터치 모듈(touch, buildTouch, touchTick, TOUCH_CSS·TOUCH_BTNS): 왼쪽 아래 아무 데나 누르면 떠 있는 조이스틱(touch.move → moveInput), 오른쪽 아래 공격(누르면 모으기)·구르기·스킬 4칸(단축키 칸 중 지금 무기로 쓸 수 있는 것 앞에서 4개, touch.slots)·R·물약·마나·F·Z/C/T, 위에 가방·스킬·능력치·귀환·메뉴·전체화면. 공격·스킬 누르면 가까운 적 자동 조준(touchAim → stickAim()). 창이 열리면 버튼·구슬 숨기고 #touchclose(✕ 닫기=Esc). 창 안 물건(.bitem, #inv .slot, #town .cell)은 한 번 누르면 설명, 한 번 더 누르면 원래 클릭, 가방에서 길게 누르면 분해. 프롤로그(body.pro)엔 조이스틱·공격·구르기만. 홈 화면 추가용 manifest.webmanifest·icon-192/512.png(가로 전체화면).
- 2026-12-01: 스킬 창 개편(renderSkills, SKW_CSS를 #skwcss로 주입, #townbox.skw) — 디아블로3·로스트아크·디아블로4 참고. 왼쪽 무기 숙련도 탭 8개(kindIcon·숙련도 막대·쓸 데 있는 포인트만 배지, skView로 다른 무기 스킬도 보고 배움), 가운데 숙련도 3·6·10·15·20 단계 나무(노드: 아이콘·이름·랭크 칸 5, 배우면 역할 색 테두리·빛, 배울 수 있으면 초록 +, 단축키 번호·C·R·켜짐·룬 마름모), 오른쪽 상세(skSel: 설명·다음 랭크 미리보기·마나·쿨타임, 배우기/랭크 올리기/패시브 켜기/C 키 버튼, 단축키 칸 8개 눌러 놓기·같은 칸 누르면 비우기, 룬 3개). 노드 클릭=고르기, PC는 더블클릭=배우기·랭크. 끌어 놓기·올리고 2~9 키 그대로. runeRow 삭제.
- 2026-12-01: 모바일 화면 겹침 검수 — hudStack(0.1초마다): 터치는 구슬 아래부터 안내(#tut)·알림(#toast)·상태 글을 차례로 쌓고(능력치·가방 창이 열리면 그 사이 가운데), 구슬은 지도 오른쪽에 맞춰 옮김, 보스 막대는 구슬과 위 버튼 사이(좁으면 쌓기 맨 위). PC는 알림을 안내·보스 막대 아래로만 밈. 컷신·보스 등장 동안 HUD 숨김(구역 이름 포함). 터치: 구역 이름 56%·36px, 컷신 '건너뛰기 ▸▸' 버튼·'화면을 누르면 다음', TUT tk/tt(조이스틱·공격·구르기·♥/◆·가방·스킬), touchText(TOUCH_TXT)로 toast·setStatus·상점/창고 안내의 키 이름을 버튼 이름으로, 창 닫기는 #touchclose 하나(#tclose·#menuclose·#achclose 숨김, 가방이 열리면 그 왼쪽), 메뉴 조작표는 터치용 table.tkeys.
- 2026-12-01: 폰 화면 배율 — 터치면 index·train의 PP_SCENE 계산에서 짧은 변에 장면 픽셀 약 280개(태블릿 400)가 되게 VW·VH를 화면 물리 픽셀(screen×dpr)로 정함(장면 1픽셀 = 물리 정수 픽셀, 가로 기준이라 세로로 열어도 맞음). 아이폰13 633x293(전엔 877x405, 약 1.4배 가까이). 목표 화살표 여백·캐릭터 만들기 확대(1.7)·지도 크기 상한(210x120)도 터치에 맞춤.
- 2026-12-01: 폰은 구슬 대신 막대 — 터치면 .orb 숨기고 왼쪽 위 #mbars(buildTouch에서 만듦: 레벨 칸 + 체력(따라 줄어드는 흰 자국 orbLagH·30% 아래 깜빡·독 초록) + 마나 + 경험치 줄, 60부터 ✦전설 레벨·주황). drawHudOrbs가 touch.bars면 mbarsTick(값 바뀔 때만). #top(골드·지도)은 그 아래(top 62). hudStack: 쌓기는 y 58부터, 보스 막대는 막대 패널과 위 버튼 사이.
- 2026-12-01: 폰 위쪽 메뉴 버튼을 글자 대신 도트 아이콘으로 — TOUCH_ICONS(15x15 문자열, TOUCH_ICON_PAL)·touchIcon(id)→dataURL, 가방·스킬(별)·능력치(사람)·마을 귀환(집)·메뉴(≡)·전체화면(모서리) 44x42 버튼에 30px(2배). aria-label·title에 이름. 줄 너비 약 383→294px.
- 2026-12-01: 전체화면 정리 — fsAvail()(requestFullscreen 있고 fullscreenEnabled 참)일 때만 메뉴 #fullbtn·폰 ⛶·세로 안내의 가로 전체화면 버튼을 보임. 못 쓰는 곳(전체화면이 막힌 창 안·아이폰)이면 숨기고 Alt+Enter는 fsHint(F11·홈 화면에 추가 안내). 예전의 '막히면 새 탭으로 열기'는 뺌(새 탭은 저장이 따로라 새 게임·소리 없음처럼 보였음). 메뉴 버튼 처리에서 music·mute가 아닌 data-act가 소리 끄기로 새던 마지막 줄을 막음.
- 2026-12-01: 폰 저장 놓침 — beforeunload만으론 폰에서 앱을 밀어 끌 때 저장이 안 됨. visibilitychange(hidden)·pagehide·freeze에 saveNow(), update에서 8초마다 saveNow()(saveAge). saveNow는 autoSaveOk(타이틀·캐릭터 만들기·프롤로그·noSave 아닐 때)만. save()는 바뀐 게 있을 때만 씀(savedStr·savedKey). 도감은 C를 새 캐릭터로 바꿔 쓰므로 noSave(GALLERY)로 저장 금지.
- 2026-12-01: 구글 로그인 클라우드 저장(cloud.js) — 타이틀 슬롯 아래 #ocloud·메뉴 '클라우드 저장' 칸(#cloudbox)에서 로그인(signInWithPopup, 타이틀·메뉴가 보이면 SDK 미리 읽음). 로그인·페이지 열 때·15초 넘게 가렸다 돌아올 때 sync(): 슬롯마다 dc_cloud.slots[i]{ut,h}로 이 기기·클라우드 중 바뀐 쪽을 받거나 올림, 둘 다 바뀌면 #cloudask(이 기기/클라우드 고르기). 지금 슬롯을 받으면 noSave 후 새로고침. 올리기는 game.js cloudPoke(구역·마을 changeZone, 레벨업·전설 레벨, 에픽 이상·세트 줍기) 30초 묶음, 5분 틱, 화면 가려지면 keepalive 즉시. 올릴 때 currentDocument.updateTime 조건 → 어긋나면 고르기 창. 바뀜 판정은 playT를 뺀 해시(sig). 타이틀에서 지우면 클라우드도 지움(Cloud.deleted). 레벨업도 saveDirty. 시험은 window.CLOUD_TEST(가짜 로그인)+가짜 Firestore.
- 2026-12-01: 타이틀 구글/게스트 나누기 — renderTitleSlots: 첫 화면 '☁ 구글 계정으로'(Cloud.enter: 로그인+맞추기)·'게스트로 입장' → 그쪽 슬롯 3개 + 아래 줄(◂ 처음으로, 구글이면 '☁ 이름 · 로그아웃', 게스트면 안내). 게스트 슬롯 옆 '☁ 복사'(Cloud.copyIn → 빈 구글 슬롯). setSaveMode는 SAVE_KEYS만 바꾸고 SAVE_KEY(메모리 캐릭터 자리)는 슬롯을 고를 때. 클라우드는 구글 슬롯으로 할 때만 올림(onGoogle). 타이틀에서 지금 캐릭터 자리를 클라우드가 바꾸면 window.loadedStale+noSave → 그 슬롯을 고르면 새로 읽음. 버그 고침: 타이틀에서 다른 슬롯을 고르면 새로고침 직전 beforeunload save()가 메모리의 캐릭터를 고른 슬롯에 덮어쓰던 것(pickSlotNow에서 noSave).
- 2026-12-01: 구역 시작·출구 랜덤 — map.js generateZone: 입구 빈터와 출구 빈터가 지도 네 변 테두리 어디든(rim), 70칸 넘게 떨어지게 뽑고 그 사이를 큰길 8빈터로(길이 LEN 150 고정, 가까우면 타원 위 꺾는 점 W로 L·V자). 겹치면 다시 뽑기, 400번 실패 시 예전 서→동 일자. 출구는 빈터에서 마주 보는 변까지 짧은 길, ex.ox·oy(바깥 방향). 곁길은 그 자리 큰길 방향의 양옆(heading)+길 위에 안 얹히게(offTrail). game.js exitOut(ex, fb)·signAt: 표지판·바닥 화살표·되돌아올 때 자리·이름표 ◀▶(화면 방향)이 출구 방향을 따름. MAP_V=2: 예전 저장은 구역 씨앗을 새로 뽑음(등불 문·연 상자 자리가 안 맞으니). 튜토리얼 '동쪽 끝 사당' → '길 끝 사당'.
- 2026-12-01: 폰 타이틀·캐릭터 만들기 잘림 — 주소창·아래 막대가 있는 브라우저는 보이는 높이가 레이아웃 384~470px라 넘침. fitTall(): #opening .obox·#creator .cbox가 화면보다 크면 CSS scale로 통째로 줄임(배치 그대로, 타이틀 다시 그릴 때·캐릭터 만들기 열 때·buildLookMenu·resize·폰트 로드 뒤, window.fitSoon). 캐릭터 만들기·타이틀 동안 #mbars 숨김. 슬롯 판자는 이름 한 줄(.sn, 8자부터 .long 15px Galmuri14, 넘치면 …)·작은 줄에 '슬롯 N · Lv · 구역'. 시험: 아이폰13 사파리 844x340·SE 667x325·갤럭시 크롬 800x304·삼성 인터넷 800x256.
- 2026-12-01: 뒤에 있으면 소리 끄기 — bgQuiet·setBgQuiet: 다른 탭·앱(visibilitychange hidden·pagehide)이나 창 포커스 잃음(blur)이면 master 0, 효과음은 아예 안 만듦(sound 가드, 멈춘 시계에 쌓였다 터지지 않게). 가려지면 0.25초 뒤 audio.suspend(), 돌아오면(visible·focus·pageshow·누르기·키) resume+0.2초 페이드인. masterLv() = muted||bgQuiet ? 0 : 1 (setMuted·ensureAudio도 이걸로). ensureAudio는 'interrupted'(아이폰)도 resume.
- 2026-12-01: 첫 구역(이끼 숲 어귀) 해질녘 조명 — ZONES[0].light='dusk'(map.js). bake() → setZoneLight → engine setSun(DUSK_LOOK.sun 2.9,.1: 기본 1.3,-.12보다 약 2.2배 긴 그림자, SHADOW_K만큼 촘촘히) + 그림자 색 SHADE1/2 푸른 보라. 매 프레임 추가 작업 없음(렉 때문에 고침): bake 안에서 bakeLeafShadows(잎 그림자를 구워 넣음, LEAF_SHADOWS_BAKED면 drawLeaves가 그림자 안 찍음) → applyShadows 뒤 duskBake: 세상 전체·잎 픽셀·풀잎 색을 햇빛 4단계 LUT(r·g·b 6비트, 밝기로 그늘↔빛을 나눠 금빛 key·보라 amb, 단계는 Bayer 디더, 그림자 방향으로 멈춘 빛줄기)로 한 번 칠하고, 그 뒤 매 프레임 그리는 것(주인공·몹 등)은 setRampGrade로 rampOf가 처음부터 칠해진 색을 냄(DUSK_LOOK.live), 매 프레임 그림자는 칠해진 땅용 색 shLive. 먼지 MOTE_DUSK 금빛. zone 0인 동굴·훈련장은 제외. 도감 zone00.png.
- 2026-12-01: 풀잎 그리기 빠르게(모든 구역) — 큰 지도 풀잎 약 34만 개를 매 프레임 전부 훑던 drawTufts를 줄별 시작 번호(indexTufts·tuftRows, 풀잎은 줄 순서)+이분 탐색으로 화면 안 것만. 그림은 예전과 픽셀까지 같음(시험으로 확인), 15ms→5ms(헤드리스).
- 2026-12-01: 맨손 주먹 공격 — FIST.kind 'fist'(KINDS.fist, 숙련도·스킬은 weaponKind()가 'slash'로 셈). fistCombo: 앞 주먹 끝나고 FIST_COMBO_GAP(.45초) 안이면 잽(오른손)→스트레이트(왼손)→훅(FIST_HOOK: 넓은 호 1.25·피해 1.6배·atkCd 1.3배), 왼손에 방패·횃불(G.pro)이면 오른손만(act.hand). 팔은 IK로 fistAt(form, sd, u) 길을 따라감(가드 FIST_GUARD 턱 앞, 어깨 twist), 몸은 ACT_POSES fist/fist_hook/fist_power, 치고 나면 combatT 1.1초까지 가드(p.fistGw). 칼자국 대신 drawPunch(속도선·공기 고리, PUNCH_RAMP). 훅·정권(act.fin/power)은 dealDamage에서 넉백 2배(날려 보냄)·기절 .4·그로기 2.5배·멈칫 +.05·흙먼지 고리, 소리 punch·punch_h·hit_fist_h. 꾹 눌렀다 떼면 정권 지르기(holdRelease mk==='fist': 앞 좁은 부채꼴 2.1~3.2칸). 주먹 죽음은 둔기처럼 날아감. 도감 m_fist가 3연타로 돎, 사운드 탭에 4종.
- 2026-12-01: 레벨업·숙련도·의뢰 완료 연출 — pixelfx 0.3.1의 level-up·quest-complete와 직접 만든 mastery-up을 pfx-ui.js(window.PFXUI)로 묶음(tools/pfx-ui, build.sh). pfx()가 PFXUI도 찾고 layered(뒤 그림은 zb로 주인공 뒤)·opts·screen 지원, blitPfx로 나눔. celebrate(dur, run) 큐로 겹치면 차례로(G.celebUntil): celebrateLevel(전설 레벨은 PARA_PAL 주황, 레벨 여러 개 올라도 한 번), celebrateMastery(지금 든 장비 아이콘 iconPx(masteryIconBase) + 갈무리11 글자 마스크 textMask "한손검 숙련도 5"), celebrateQuest(의뢰 완료 띠를 머리 위에). gainXp는 레벨 뒤에 gainMastery. 소리 levelup(riser 3.4배속→쿵·성가→글자마다 한 음→화음·반짝, 음악 줄임)·mastery_up(쇠 '챙'+반짝)·quest_banner(휙→도장 쾅·동전). SFX 겹에 4번째 값으로 그 겹만 재생 속도. 도감 공격 모션 탭 맨 위 '연출' 묶음(MOTIONS celeb: level·para·mastery(kind)·quest, 3.6초마다 다시)과 사운드 탭에 levelup·mastery_up·quest_banner.
- 2026-12-01: 렉·로딩 줄이기(화면은 픽셀까지 그대로, 전후 지문 비교) — 로딩: inPool(x, y, floor)는 4칸 격자(poolGrid)로 닿을 수 있는 웅덩이만(늪 23→10초, 헤드리스), mapDist도 씀. bakeOcclusion 평평한 오프셋, sphere·castShadow는 project 인라인+줄마다 들어갈 수 있는 칸만(castShadow는 이미 그만큼 어두운 칸 건너뜀). 프레임: bucketLeaves → compactLeaf(잎마다 같은 픽셀에 겹친 점 정리: 뒤에 와서 못 이기는 점·바로 다음 점에 늘 덮이는 점을 뺌, zb float32까지 따져 같은 그림, Float64Array, leaf.bb로 화면 안이면 클립 검사 생략, 점 34~79% 감소), 풀잎 바람값은 바람 단계(WIND_FPS)마다 한 번(tuft.g·gt), shadeEdges 경계 미리 계산. 이펙트: pfx 공유(같은 틱·같은 그림·크기·수명·지연이면 e.src 하나를 같이 쓰고 두 번째마다 좌우 뒤집기, follow·screen·opts는 제외), 프레임 풀(pfxFrame·pfxFree, PFXLIB·PFXUI 같이), 그리기 예산 PFX_BUDGET 4ms(오래된 것부터, 처음 그리는 건 늘), 채워진 칸 상자(pfxBox)만 blitPfx. 회전 보스 불씨 연기는 .35초에 한 번만 smoke-bomb(G.orbFxT), 나머지는 불티. 타격 멈춤 없음: update에서 G.hitstop은 그만큼 G.shake로 바꾸고 시간은 계속 흐름, 치명타 흔들림 .32. 안내 '가방' 단계(id 'gear')는 가방이 열리면 게임이 멈춰 tutTick이 못 봐서 안 끝나던 것 → 열면 G.tutBag(닫으면 끝), 끼우면 equipFromBag에서 tutMark('gear')로 바로.
