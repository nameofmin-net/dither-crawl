// pfx-ui.js 만드는 입구: pixelfx 0.3.1(MIT, github.com/patch-gg/pixelfx)의 UI 효과와 이 게임 전용 효과를 묶어 window.PFXUI로.
// pfx.js(예전 번들)와 따로 둔다: 거기에는 UI 효과가 없고, 다시 묶으면 다른 효과 모양이 바뀔 수 있어서.
// 다시 만들기: tools/pfx-ui/build.sh
import { createFx, createFrame, clearFrame } from "./pixelfx/src/core/index.js";
import * as levelUp from "./pixelfx/src/fx/ui/level-up.js";
import * as questComplete from "./pixelfx/src/fx/ui/quest-complete.js";
import * as masteryUp from "./mastery-up.js";

window.PFXUI = { fx: { "level-up": levelUp, "quest-complete": questComplete, "mastery-up": masteryUp }, createFx, createFrame, clearFrame };
