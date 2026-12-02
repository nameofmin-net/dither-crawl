// pfx-ui.js 만드는 입구: pixelfx 0.3.1(MIT, github.com/patch-gg/pixelfx)의 UI 효과와 이 게임 전용 효과를 묶어 window.PFXUI로.
// pfx.js(예전 번들)와 따로 둔다: 거기에는 UI 효과가 없고, 다시 묶으면 다른 효과 모양이 바뀔 수 있어서.
// 다시 만들기: tools/pfx-ui/build.sh
import { createFx, createFrame, clearFrame } from "./pixelfx/src/core/index.js";
import * as levelUp from "./pixelfx/src/fx/ui/level-up.js";
import * as questComplete from "./pixelfx/src/fx/ui/quest-complete.js";
import * as masteryUp from "./mastery-up.js";
// 법사 스킬용 (12/1): pixelfx 원본 그대로
import * as fireBreath from "./pixelfx/src/fx/fire/fire-breath.js";
import * as flamethrower from "./pixelfx/src/fx/fire/flamethrower.js";
import * as campfire from "./pixelfx/src/fx/fire/campfire.js";
import * as blizzardVortex from "./pixelfx/src/fx/ice/blizzard-vortex.js";
import * as iceCrystal from "./pixelfx/src/fx/ice/ice-crystal.js";
import * as frostBreath from "./pixelfx/src/fx/ice/frost-breath.js";
import * as blizzard from "./pixelfx/src/fx/weather/blizzard.js";
import * as stormCloud from "./pixelfx/src/fx/lightning/storm-cloud.js";
import * as ballLightning from "./pixelfx/src/fx/lightning/ball-lightning.js";
import * as forceField from "./pixelfx/src/fx/scifi/force-field.js";
import * as magicCircleCast from "./pixelfx/src/fx/arcane/magic-circle-cast.js";
import * as boulder from "./pixelfx/src/fx/nature/boulder.js";
import * as burning from "./pixelfx/src/fx/status/burning.js";
// 보물 고블린 차원문 (12/2): pixelfx 원본 그대로
import * as portal from "./pixelfx/src/fx/arcane/portal.js";

window.PFXUI = { fx: { "level-up": levelUp, "quest-complete": questComplete, "mastery-up": masteryUp, "fire-breath": fireBreath, "flamethrower": flamethrower, "campfire": campfire, "blizzard-vortex": blizzardVortex, "ice-crystal": iceCrystal, "frost-breath": frostBreath, "blizzard": blizzard, "storm-cloud": stormCloud, "ball-lightning": ballLightning, "force-field": forceField, "magic-circle-cast": magicCircleCast, "boulder": boulder, "burning": burning, "portal": portal }, createFx, createFrame, clearFrame };
