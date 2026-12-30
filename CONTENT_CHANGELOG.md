## 2026-12-30 08:50 · 追加文本共性护栏：死亡之后、时间跳跃当下不再追加任何文本

> 用户原话：「两处,这里指的是全部共性,,一个是死了之后还会有追加文本,一个是时间跳跃的时候也会有,但都不该有」。
>
> 口径：不是只修天道或只修癌症，而是**全部追加机制**（`eventAddenda` 癌症双线、天道战斗追加句、职业阶段晋升，及未来新增追加）共用一个引擎护栏；原版词条一字不改。

- 实测复现（改造前）：`10290 → 10000 → 53874`（「你查出了晚期癌症。」→「你死了。」→「好消息是，现在的癌症对人类来说只是一只听话的吞金兽……」），`11306 / 53852 / 53871` 同样；倒流年 `11468` 之后接癌症确诊链，`11468 → 10290 → 10000 → 53874`。改造后一律止于 `10000`，倒流当下零追加。
- 唯一判定 `packages/core/src/event.ts` 的 `canAppendAddendum(state, chain, suspended)`：死亡 = `state.events.has(10000) || chain.includes(10000)`；时间跳跃 = `chain.some(isTimeJumpEvent)` 或年度挂起 `suspended`。`isTimeJumpEvent` 在 `packages/core/src/timing.ts` 由 `effect.AGE < 0` 派生，新增倒流词条自动生效。
- 年度贯通：`game.ts` 把 `er.triggers.some(isTimeJumpEvent)` 传给 `advanceRelations`，使同年级风味轨的追加文本一并挂起；死亡年的风味轨由 `state.events.has(10000)` 自动拦住。`suspendAddenda` 沿 `triggerCore` 四条递归链透传，不新增状态字段、不碰 RNG 流、不新增玩家决策点。
- 兼容底线（硬证据）：固定种子 20261203 起四流 200 局 SHA256，改造前后逐字节一致（均 `cccaf334e9512799a3ca59199fbc1d71b7d2743fae6c4fac91088d1d359bc3b4`）；新增 `packages/core/src/addendum.spec.ts` 7 项专项，全量 371 + 12 测试全过，typecheck / lint / build:data / build:web / build:single 全绿；单文件 `人生重开模拟器.html` 已重建。

- 改动前后原文（一字不改，按文件列出）:
### packages/core/src/event.ts
```diff
@@ -11,8 +11,30 @@ import { check as checkCondition } from '@remake/condition'
 import { random, type RNG } from '@remake/vitex'
 import type { TriggerResult } from './game'
 import { chanceNote, rollChance } from './chance'
+import { isTimeJumpEvent } from './timing'
 import { produce } from 'immer'
 
+/** 原版死亡标记：「你死了。」 */
+const DEATH_EVENT: Event['id'] = 10000
+
+/**
+ * 追加文本共性护栏：死亡之后、时间跳跃（倒流）当下，一律不追加任何文本。
+ *
+ * 全部追加机制（eventAddenda、天道战斗追加句、职业阶段晋升，及未来新增的追加）
+ * 共用此处一处判定，原版词条零改动：
+ * - 死亡：state.events 已含 10000，或本次结算链刚走到 10000；
+ * - 时间跳跃：本次结算链含负 AGE 事件，或本年主线发生倒流由 game.ts 传入 suspended。
+ */
+export function canAppendAddendum(
+    state: GameState,
+    chain: readonly Event['id'][],
+    suspended = false,
+): boolean {
+    if (suspended) return false
+    if (state.events.has(DEATH_EVENT) || chain.includes(DEATH_EVENT)) return false
+    return !chain.some(isTimeJumpEvent)
+}
+
 export function check(
     event: Event['id'],
     state: GameState,
@@ -35,6 +57,7 @@ function triggerCore(
     state: GameState,
     profile: ProfileState,
     chanceRng?: RNG,
+    suspendAddenda = false,
 ): TriggerResult<Event['id']> {
@@ -140,7 +163,7 @@ function triggerCore(
     const bypass = honeymoonBypass[eventId]
     if (bypass !== undefined && checkCondition(flatState, HONEY_BYPASS_CONDITION)) {
-        const result = trigger(bypass, newState, profile, chanceRng)
+        const result = trigger(bypass, newState, profile, chanceRng, suspendAddenda)
@@ -152,7 +175,7 @@ function triggerCore(
     const heavenBypass = heavenTribulationBypass[eventId]
     if (heavenBypass !== undefined && checkCondition(flatState, HEAVEN_TALENT_CONDITION)) {
-        const result = trigger(heavenBypass, newState, profile, chanceRng)
+        const result = trigger(heavenBypass, newState, profile, chanceRng, suspendAddenda)
@@ -204,7 +227,7 @@ function triggerCore(
-                const result = trigger(chosen.event, newState, profile, chanceRng)
+                const result = trigger(chosen.event, newState, profile, chanceRng, suspendAddenda)
@@ -221,7 +244,7 @@ function triggerCore(
-            const result = trigger(event, newState, profile, chanceRng)
+            const result = trigger(event, newState, profile, chanceRng, suspendAddenda)
@@ -247,18 +270,20 @@ export function trigger(
     state: GameState,
     profile: ProfileState,
     chanceRng?: RNG,
+    suspendAddenda = false,
 ): TriggerResult<Event['id']> {
-    let core = triggerCore(eventId, state, profile, chanceRng)
+    let core = triggerCore(eventId, state, profile, chanceRng, suspendAddenda)
     let next = core.state
     const ids: Event['id'][] = [...core.triggers]
     const notes: string[] = [...(core.notes ?? [])]
+    const allowAddenda = canAppendAddendum(next, ids, suspendAddenda)
@@ -273,7 +298,7 @@ export function trigger(
     const promotions = careerPromotionLedger[eventId]
-    if (promotions) {
+    if (allowAddenda && promotions) {
@@ -287,7 +312,7 @@ export function trigger(
     const addenda = eventAddenda[eventId]
-    if (addenda && addenda.length > 0) {
+    if (allowAddenda && addenda && addenda.length > 0) {
@@ -287,7 +312,9 @@ export function trigger(
-    const heavenAdd = resolveHeavenAddendum(eventId, next.talents, next.events, next.flags)
+    const heavenAdd = allowAddenda
+        ? resolveHeavenAddendum(eventId, next.talents, next.events, next.flags)
+        : undefined
```
### packages/core/src/timing.ts
```diff
@@ -6,6 +6,15 @@ import type { GameState } from './state'
 /** 时序机制：一局内的事件时序账本 */
 export type TimingLedger = Map<Event['id'], EventTimingMemory>
 
+/**
+ * 时间跳跃（倒流）事件：由 effect.AGE < 0 派生，新增倒流词条自动生效，不硬编码 ID。
+ * 追加文本共性护栏与年度风味轨都从这一处判定。
+ */
+export function isTimeJumpEvent(id: Event['id']): boolean {
+    const age = events.get(id)?.effect?.AGE
+    return age !== undefined && age < 0
+}
+
```
### packages/core/src/game.ts
```diff
-import { gateEventTiming, type TimingLedger } from './timing'
+import { gateEventTiming, isTimeJumpEvent, type TimingLedger } from './timing'
@@ -169,6 +169,7 @@ export function next(
         er.state.chanceMemory,
         timingRng,
         timingLedger,
+        er.triggers.some(isTimeJumpEvent),
     )
```
### packages/core/src/relations.ts
```diff
@@ -188,11 +188,15 @@ export function advanceRelations(
         id: Event['id'],
         s: GameState,
         r: RNG | undefined,
+        chanceRng?: RNG,
+        suspendAddenda?: boolean,
     ) => TriggerResult<Event['id']>,
     chanceRng?: RNG,
     chanceLedger: ChanceLedger = new Map(state.chanceMemory),
     timingRng?: RNG,
     timingLedger: TimingLedger = new Map(state.timeMemory),
+    /** 本年主线发生时间跳跃时挂起全部追加文本，由 game.ts 传入 */
+    suspendAddenda = false,
 ): RelationResult {
@@ -282,7 +286,7 @@ export function advanceRelations(
-            const result = trigger(picked, next, rng)
+            const result = trigger(picked, next, rng, undefined, suspendAddenda)
```

## 2026-12-30 07:00 · 天道之子：橙色天赋 9334 + 战斗不死 + 雷劫全过 + 境界判定追加一句

> 用户原话：「再来一个深度嵌入修仙仙的橙色天赋,天道之子,在任何战斗(注意是战斗中不会被杀死),比如恶堕魔法少女,修士等等,可以跟他打,但是检测到这个之后要追加一句天道垂怜,你稀里糊涂的打败了对手(这个时候是你比对方境界低),如果你比对方境界高就追加,杀他如砍瓜切菜或者杀她如砍瓜切菜(注意他和她出现的频率要为7:3)」。
>
> 拍板口径：①「任何战斗」= 会战死的战斗节点 + 避过所有雷劫（相当于悟出全部大道），非战斗死亡（车祸/寿元终/癌症/自杀）不受影响；②境界相等按「高」走砍瓜切菜；③魔法少女固定「她」，「天道垂怜」与「砍瓜切菜」两句都按他:她 7:3，其余战斗可随机；④9334 纯钥匙、无属性、无互斥。

- 唯一真相源 `packages/data/src/heaven.ts` 一处登记：天赋 9334（grade 3 橙色）、境界阶梯 `heavenRealmLadder`（39 级，全部取自原版修仙事件 10323/10333/10345/10365/10377/40001~40058）、战斗目录 `heavenCombatCatalog`（33 节点，含恶堕魔法少女 20332、筑基修士 11466、渡劫期修士 11467、元婴大能 10359、金丹反杀 20369、夺舍反杀 40080/40081 等）、雷劫全过 `heavenTribulationBypass`（10392~10400 / 10402~10408 / 40054~40055）、4 条 NoRandom 追加文本与 `resolveHeavenAddendum`；`validateHeavenCatalog` 拦撞号 / 漏登记原版战斗死亡节点 / 雷劫路径漂移 / 7:3 失效 / 魔法少女性别锁失效。
- 引擎接入 `packages/core/src/event.ts`：原版词条一字不动；持有 9334 时 `triggerCore` 忽略战斗目录节点中走向 `10000` 的分支（其余成功分支照旧），雷劫目录节点走原版成功分支下一节点（1134 轮回分支照旧）；`trigger()` 宿主结算后按境界追加一句纯文本并累加 `F_HEAVEN_BATTLES`（每局 10 次战斗严格 7 他 3 她，不掷骰、不受属性影响）。
- 实测证据：100 局固定种子 `heaven-0..99`（锁定 9334+1048）战斗目录节点触发 28 次、战斗死亡 0 次、`10391→10409` 原版飞升 2/2 全员过劫；单局 100 次战斗引擎结算精确 70 他 / 30 她；`20332` 直接触发得 `[20332, 54202]`（「天道垂怜，你稀里糊涂的打败了她。」）。
- 兼容底线（硬证据）：固定种子 20261203 起四流 200 局 SHA256，禁用天道保留合欢精确回到上一版 `6ce2ab7a651f83cb18835dabbdad38fa42d803981fc23aa8f684ee9b28dca31b`，两者全禁精确回到改造前 HEAD `fa53a7c28e7b53fdfbad07d72c5f3a0cd483ea7305d69b766322a0909f7cfaed`，全启用 `ba21897bb2591dc47435cf59715d24d8383aa7a27918f8b399e699c7ab1792ac`；原版 6 张快照零 diff；364 项核心/数据测试 + 12 项 Web 测试全过，typecheck / lint / build:web / build:single 全绿。
- 交付同步：单文件 `人生重开模拟器.html` 重建；`人生模拟器词条总表.xlsx` 同步到 479 事件 / 36 天赋 / 187 成就 / 302 权重。

- 改动前后原文（一字不改，按文件列出）:
### packages/core/src/event.ts
diff --git a/packages/core/src/event.ts b/packages/core/src/event.ts
index f4f792b..e7ad778 100644
--- a/packages/core/src/event.ts
+++ b/packages/core/src/event.ts
@@ -2,6 +2,8 @@ import {
     type Event, events, suppressedEvents, eventAddenda,
     careerLedger, careerPromotionLedger, careerSetbackLedger,
     honeymoonLedger, honeymoonBypass, HONEY_BYPASS_CONDITION, F_HONEY,
+    heavenCombatCatalog, heavenTribulationBypass, HEAVEN_TALENT_CONDITION,
+    resolveHeavenAddendum, F_HEAVEN_BATTLES,
 } from '@remake/data'
 import type { Properties, GameState, ProfileState } from './state'
 import { propsEffect, createFlatState } from './state'
@@ -146,18 +148,38 @@ function triggerCore(
         }
     }
 
+    // 天道之子（9334）雷劫目录：相当于悟出全部大道，九重雷劫 / 元神劫 / 心魔劫 / 碎丹
+    // 一律走原版成功分支的下一节点；原版 STR 阈值与 1134 轮回分支照旧，原版词条零改动。
+    const heavenBypass = heavenTribulationBypass[eventId]
+    if (heavenBypass !== undefined && checkCondition(flatState, HEAVEN_TALENT_CONDITION)) {
+        const result = trigger(heavenBypass, newState, profile, chanceRng)
+        return {
+            state: result.state,
+            triggers: [eventId, ...result.triggers],
+            notes: result.notes,
+        }
+    }
+
+    // 天道之子战斗目录：战斗中不会被杀死——原版分支不动，只在本局持有 9334 时
+    // 忽略走向 10000 的分支，其余成功分支（如 10359→10360、20342→20343）照旧。
+    const isHeavenCombat = heavenCombatCatalog[eventId] !== undefined &&
+        checkCondition(flatState, HEAVEN_TALENT_CONDITION)
+    const activeBranch = isHeavenCombat
+        ? branch?.filter(b => b.event !== 10000)
+        : branch
+
     // 结果互斥组：同 group 的分支共掷一次骰，chance 当组内份额，只走命中的那一条。
     // 与事件层 chanceGroup 对称——一个管「一个事件的结果之间」，一个管「事件之间」。
     // 判定顺序：先按原顺序找出第一个条件命中的组，整组掷一次；组内全不中（份额不足 100）
     // 时继续看后续分支，不误判为无事发生。
     const handledGroups = new Set<string>()
-    if (branch) {
-        for (const { condition, event, chance = 100, chanceLabel, group } of branch) {
+    if (activeBranch) {
+        for (const { condition, event, chance = 100, chanceLabel, group } of activeBranch) {
             if (group) {
                 if (handledGroups.has(group)) continue
                 if (!checkCondition(flatState, condition)) continue
                 handledGroups.add(group)
-                const members = branch.filter(
+                const members = activeBranch.filter(
                     b => b.group === group && checkCondition(flatState, b.condition),
                 )
                 const total = members.reduce((sum, b) => sum + (b.chance ?? 100), 0)
@@ -251,12 +273,26 @@ export function trigger(
     }
 
     const addenda = eventAddenda[eventId]
-    if (!addenda || addenda.length === 0) return core
-    const flat = createFlatState(next, profile)
-    for (const a of addenda) {
-        if (next.events.has(a.event)) continue
-        if (!checkCondition(flat, a.condition)) continue
-        const extra = triggerCore(a.event, next, profile, chanceRng)
+    if (addenda && addenda.length > 0) {
+        const flat = createFlatState(next, profile)
+        for (const a of addenda) {
+            if (next.events.has(a.event)) continue
+            if (!checkCondition(flat, a.condition)) continue
+            const extra = triggerCore(a.event, next, profile, chanceRng)
+            next = extra.state
+            ids.push(...extra.triggers)
+            if (extra.notes) notes.push(...extra.notes)
+        }
+    }
+
+    // 天道之子战斗追加句：宿主结算后按境界高低追加一句纯文本（NoRandom），
+    // 魔法少女固定「她」，其余按 7:3 计数；不掷骰、不受属性影响。
+    const heavenAdd = resolveHeavenAddendum(eventId, next.talents, next.events, next.flags)
+    if (heavenAdd) {
+        next = produce(next, draft => {
+            draft.flags.set(F_HEAVEN_BATTLES, heavenAdd.battleCount)
+        })
+        const extra = triggerCore(heavenAdd.id, next, profile, chanceRng)
         next = extra.state
         ids.push(...extra.triggers)
         if (extra.notes) notes.push(...extra.notes)
### packages/data/src/extensions.ts
diff --git a/packages/data/src/extensions.ts b/packages/data/src/extensions.ts
index 176f7cb..08041cb 100644
--- a/packages/data/src/extensions.ts
+++ b/packages/data/src/extensions.ts
@@ -30,6 +30,7 @@ import {
 import {
     honeymoonTalent, honeymoonEvents, honeymoonEventWeights, honeymoonAchievements,
 } from './honeymoon'
+import { heavenTalent, heavenAddendumEvents } from './heaven'
 
 /**
  * 原版事件搬入风味轨：2026-12-12 新红线后此表**永久留空**。
@@ -98,6 +99,7 @@ export const extendedTalents: Talent[] = [
     // 原版词条零改动。天龙人本身仍可单独出现，不影响原有北京户口线。
     { id: 9332, name: '红的传承', description: '快乐+5。家里有些事，不必说得太明白', grade: 3, max: 1, effect: { SPR: 5 }, replacement: { talent: [[1010, 1]] }, exclude: [1012, 1013, 1014] },
     honeymoonTalent, // 合欢传承：唯一目录派生，与 1048 双向互斥
+    heavenTalent, // 天道之子：唯一目录派生，纯钥匙，战斗不死 + 雷劫全过
 ]
 
 /** 扩展事件：ID 从 50000 开始，grade 0 为普通、1+ 为稀有 */
@@ -2807,7 +2809,7 @@ const addendumEvents: Event[] = [
         NoRandom: true,
     },
 ]
-extendedEvents.push(...addendumEvents, ...honeymoonEvents)
+extendedEvents.push(...addendumEvents, ...heavenAddendumEvents, ...honeymoonEvents)
 
 export const eventAddenda: Partial<Record<Event['id'], readonly EventAddendum[]>> = {
     // 已得癌的人抽到「癌症被攻克」：追加劫后余生。
### packages/data/src/index.ts
diff --git a/packages/data/src/index.ts b/packages/data/src/index.ts
index b7682bf..e31cd4d 100644
--- a/packages/data/src/index.ts
+++ b/packages/data/src/index.ts
@@ -69,6 +69,13 @@ import {
     validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
     type HoneyGender,
 } from './honeymoon'
+import {
+    HEAVEN_TALENT_ID, F_HEAVEN_BATTLES, HEAVEN_TALENT_CONDITION,
+    HEAVEN_LOW_HIM, HEAVEN_LOW_HER, HEAVEN_HIGH_HIM, HEAVEN_HIGH_HER,
+    heavenTalent, heavenRealmLadder, heavenCombatCatalog, heavenTribulationBypass,
+    heavenAddendumEvents, resolveHeavenRealm, resolveHeavenAddendum, validateHeavenCatalog,
+    type HeavenRealmTier, type HeavenCombatSpec,
+} from './heaven'
 
 for (const talent of extendedTalents) {
     if (!talentMap.has(talent.id)) talentMap.set(talent.id, talent)
@@ -148,6 +155,11 @@ export {
     inHoneymoonExclusive, isHoneymoonExclusiveBlocked,
     validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
     type HoneyGender,
+    HEAVEN_TALENT_ID, F_HEAVEN_BATTLES, HEAVEN_TALENT_CONDITION,
+    HEAVEN_LOW_HIM, HEAVEN_LOW_HER, HEAVEN_HIGH_HIM, HEAVEN_HIGH_HER,
+    heavenTalent, heavenRealmLadder, heavenCombatCatalog, heavenTribulationBypass,
+    heavenAddendumEvents, resolveHeavenRealm, resolveHeavenAddendum, validateHeavenCatalog,
+    type HeavenRealmTier, type HeavenCombatSpec,
     careerLedger, careerKinds, careerName,
     careerPromotionLedger, careerPromotionEvents, buildCareerPromotionLedger, buildCareerPromotionEvents,
     careerSetbackLedger, careerSetbackEvents, careerSetbackWeights, careerSetbackSuppression,
### packages/data/src/heaven.ts（新增，全文）
+/**
+ * 天道之子目录 —— 天赋 9334、境界阶梯、战斗目录、雷劫全过、追加文本的唯一真相源。
+ *
+ * 设计红线：
+ * - 原版词条一字不改（法则一）：战斗节点不动文本 / include / exclude / branch / effect，
+ *   只在引擎结算层按本目录封死「战斗中走向 10000」的分支，并按目录追加一句纯文本。
+ * - 雷劫全过按目录化「额外通过路径」挂在原版 10392~10400 / 10402~10408 / 40054~40055，
+ *   相当于悟出全部大道；原版 STR 阈值与 1134 轮回分支照旧生效。
+ * - 玩家不做选择：境界比较读原版修仙事件旗标，他/她 7:3 读局内计数，不掷骰、不受属性影响。
+ * - 新增战斗 / 境界 / 雷劫节点只改本文件一处，下游事件、自检全部派生。
+ */
+import type { Event } from './event.types'
+import type { Talent } from './talent.types'
+
+export const HEAVEN_TALENT_ID = 9334
+export const F_HEAVEN_BATTLES = 'F_HEAVEN_BATTLES'
+export const HEAVEN_TALENT_CONDITION = 'TLT?[9334]'
+export const HEAVEN_LOW_HIM = 54201
+export const HEAVEN_LOW_HER = 54202
+export const HEAVEN_HIGH_HIM = 54203
+export const HEAVEN_HIGH_HER = 54204
+
+/** 纯钥匙、无属性、不与其他橙天赋互斥 */
+export const heavenTalent: Talent = {
+    id: HEAVEN_TALENT_ID,
+    name: '天道之子',
+    description: '你生来便被天道记在册上。刀兵加身不损分毫，九重天劫也只当是风过耳。',
+    grade: 3,
+    max: 1,
+}
+
+/** 境界阶梯：全部取自原版修仙事件，level 0 为凡人；同级按高处理 */
+export interface HeavenRealmTier {
+    readonly level: number
+    readonly name: string
+    readonly events: readonly number[]
+}
+
+export const heavenRealmLadder: readonly HeavenRealmTier[] = [
+    { level: 1, name: '凝气一层', events: [10323] },
+    { level: 2, name: '凝气二层', events: [10325, 40003] },
+    { level: 3, name: '凝气三层', events: [10326] },
+    { level: 4, name: '凝气四层', events: [10327, 40004] },
+    { level: 5, name: '凝气五层', events: [10328] },
+    { level: 6, name: '凝气六层', events: [10329, 40005, 40084] },
+    { level: 7, name: '凝气七层', events: [10330] },
+    { level: 8, name: '凝气八层', events: [10331] },
+    { level: 9, name: '凝气九层', events: [10332] },
+    { level: 10, name: '筑基一层', events: [10333, 40010] },
+    { level: 11, name: '筑基二层', events: [10337] },
+    { level: 12, name: '筑基三层', events: [10338] },
+    { level: 13, name: '筑基四层', events: [10339] },
+    { level: 14, name: '筑基五层', events: [10340] },
+    { level: 15, name: '筑基六层', events: [10341, 40012] },
+    { level: 16, name: '筑基七层', events: [10342, 40013] },
+    { level: 17, name: '筑基八层', events: [10343] },
+    { level: 18, name: '筑基九层', events: [10344, 40014] },
+    { level: 19, name: '金丹一层', events: [10345, 10361, 40023] },
+    { level: 20, name: '金丹二层', events: [10348] },
+    { level: 21, name: '金丹三层', events: [10352] },
+    { level: 22, name: '金丹四层', events: [10353] },
+    { level: 23, name: '金丹五层', events: [10354, 40026] },
+    { level: 24, name: '金丹六层', events: [10355] },
+    { level: 25, name: '金丹七层', events: [10356, 40027] },
+    { level: 26, name: '金丹八层', events: [10357] },
+    { level: 27, name: '金丹九层 / 灵脉巅峰', events: [10358, 40028, 40083] },
+    { level: 28, name: '元婴一层', events: [10365, 54099] },
+    { level: 29, name: '元婴二层', events: [10369] },
+    { level: 30, name: '元婴三层', events: [10370] },
+    { level: 31, name: '元婴四层', events: [10371] },
+    { level: 32, name: '元婴五层', events: [10372] },
+    { level: 33, name: '元婴六层', events: [10373] },
+    { level: 34, name: '元婴七层', events: [10374] },
+    { level: 35, name: '元婴八层', events: [10375] },
+    { level: 36, name: '元婴九层', events: [10376, 40032] },
+    { level: 37, name: '渡劫期 / 化神', events: [10377, 40039, 54100] },
+    { level: 38, name: '飞升 / 羽化', events: [10409, 40040, 40050, 40056] },
+    { level: 39, name: '星尘境', events: [40058] },
+]
+
+/** 由已触发的原版修仙事件求主角境界，未入道为 0 */
+export function resolveHeavenRealm(triggered: ReadonlySet<number>): number {
+    let level = 0
+    for (const tier of heavenRealmLadder) {
+        if (level >= tier.level) continue
+        if (tier.events.some(id => triggered.has(id))) level = tier.level
+    }
+    return level
+}
+
+/** 战斗目录：对手境界取自原版文本中的境界称谓；female 标记魔法少女固定「她」 */
+export interface HeavenCombatSpec {
+    readonly foe: string
+    readonly realm: number
+    readonly female?: boolean
+}
+
+export const heavenCombatCatalog: Readonly<Record<number, HeavenCombatSpec>> = {
+    // 原版带 10000 死亡分支的战斗节点（天道之子封死死亡）
+    10041: { foe: '村里小孩', realm: 0 },
+    10359: { foe: '元婴大能', realm: 28 },
+    11323: { foe: '狱中打手', realm: 0 },
+    11455: { foe: '银河帝王', realm: 37 },
+    11465: { foe: '强大的魔法少女', realm: 14, female: true },
+    11466: { foe: '筑基期修士', realm: 10 },
+    11467: { foe: '渡劫期修士', realm: 37 },
+    20332: { foe: '恶堕的魔法少女', realm: 12, female: true },
+    20336: { foe: '宗门任务', realm: 10 },
+    20342: { foe: '杀害小师妹的筑基修士', realm: 10 },
+    20363: { foe: '拍卖行外截杀', realm: 19 },
+    20369: { foe: '金丹修士', realm: 19 },
+    20577: { foe: '持械围殴', realm: 0 },
+    21276: { foe: '持刀学生', realm: 0 },
+    40033: { foe: '神游境魂修大能', realm: 37 },
+    40070: { foe: '魔修', realm: 28 },
+    40071: { foe: '脱胎境魂修', realm: 28 },
+    40080: { foe: '无垢筑基修士', realm: 10 },
+    40081: { foe: '太古灵脉修士', realm: 23 },
+    // 原版已「斩杀 / 战胜 / 反杀」的战斗节点（只追加一句，不改胜利）
+    10360: { foe: '元婴大能', realm: 28 },
+    10364: { foe: '筑基修士', realm: 10 },
+    11452: { foe: '看不见的怪物', realm: 28 },
+    11456: { foe: '外星人', realm: 37 },
+    20343: { foe: '筑基修士', realm: 10 },
+    40008: { foe: '凝气修士', realm: 1 },
+    40009: { foe: '筑基修士', realm: 10 },
+    40029: { foe: '渡劫期修士', realm: 37 },
+    40030: { foe: '元婴修士', realm: 28 },
+    40031: { foe: '灾劫境魔修', realm: 37 },
+    40032: { foe: '伪仙境魂修', realm: 36 },
+    40083: { foe: '金丹九层修士', realm: 27 },
+    40084: { foe: '净息修士', realm: 6 },
+    52724: { foe: '筑基修士', realm: 10 },
+}
+
+/** 雷劫 / 元神劫 / 心魔劫 / 碎丹全过：原版劫节点 → 成功后的下一节点 */
+export const heavenTribulationBypass: Readonly<Record<number, number>> = {
+    10392: 10393, 10393: 10394, 10394: 10395, 10395: 10396,
+    10396: 10397, 10397: 10398, 10398: 10399, 10399: 10400, 10400: 10401,
+    10402: 10403, 10403: 10404, 10404: 10405, 10405: 10406,
+    10406: 10407, 10407: 10408, 10408: 10409,
+    40054: 40055, 40055: 40056,
+}
+
+/** 追加文本（NoRandom 纯文本，不进抽取池、不掷骰） */
+export const heavenAddendumEvents: Event[] = [
+    { id: HEAVEN_LOW_HIM, grade: 3, event: '天道垂怜，你稀里糊涂的打败了他。', NoRandom: true },
+    { id: HEAVEN_LOW_HER, grade: 3, event: '天道垂怜，你稀里糊涂的打败了她。', NoRandom: true },
+    { id: HEAVEN_HIGH_HIM, grade: 3, event: '杀他如砍瓜切菜。', NoRandom: true },
+    { id: HEAVEN_HIGH_HER, grade: 3, event: '杀她如砍瓜切菜。', NoRandom: true },
+]
+
+/**
+ * 追加句解析：境界低 → 「天道垂怜，你稀里糊涂的打败了他/她」；
+ * 境界相等或高 → 「杀他/她如砍瓜切菜」。魔法少女固定「她」，其余按局内计数严格 7:3（他:她）。
+ * 计数只在追加句实际发出时 +1，不消耗任何 RNG 流，属性无法影响频率。
+ */
+export function resolveHeavenAddendum(
+    eventId: number,
+    talents: ReadonlySet<number>,
+    triggered: ReadonlySet<number>,
+    flags: ReadonlyMap<string, number>,
+): { id: number; battleCount: number } | undefined {
+    const spec = heavenCombatCatalog[eventId]
+    if (!spec || !talents.has(HEAVEN_TALENT_ID)) return undefined
+    const lower = resolveHeavenRealm(triggered) < spec.realm
+    const battleCount = (flags.get(F_HEAVEN_BATTLES) ?? 0) + 1
+    const useHer = spec.female === true || (battleCount - 1) % 10 >= 7
+    const id = lower
+        ? (useHer ? HEAVEN_LOW_HER : HEAVEN_LOW_HIM)
+        : (useHer ? HEAVEN_HIGH_HER : HEAVEN_HIGH_HIM)
+    return { id, battleCount }
+}
+
+/** 原版战斗死亡分支的识别正则（自检用它兜底拦下漏登记的战斗节点） */
+const COMBAT_DEATH_PATTERN = /战斗|打架|截杀|反杀|出手|围殴|夺舍|捅了|被人打死|魔法少女|魂幡|魂修/
+
+/** 唯一目录自检：撞号 / 锚点漂移 / 漏登记战斗 / 雷劫路径错 / 7:3 频率失效一律报错 */
+export function validateHeavenCatalog(
+    knownEvents: ReadonlyMap<number, Event>,
+    knownTalents: ReadonlyMap<number, Talent>,
+): string[] {
+    const issues: string[] = []
+    const talent = knownTalents.get(HEAVEN_TALENT_ID)
+    if (!talent) issues.push(`天赋 ${HEAVEN_TALENT_ID} 天道之子未并入天赋表`)
+    else {
+        if (talent.name !== '天道之子') issues.push('9334 名称必须为「天道之子」')
+        if (talent.grade !== 3) issues.push('9334 必须是橙色（grade 3）天赋')
+        if (talent.effect && Object.keys(talent.effect).length > 0)
+            issues.push('9334 是纯钥匙天赋，不得带属性效果')
+        if (talent.exclude?.length) issues.push('9334 不得与其他天赋互斥')
+    }
+    for (const e of heavenAddendumEvents) {
+        const known = knownEvents.get(e.id)
+        if (!known) issues.push(`追加文本事件 ${e.id} 未并入事件表`)
+        else if (!known.NoRandom) issues.push(`追加文本事件 ${e.id} 必须 NoRandom`)
+    }
+    for (const tier of heavenRealmLadder) {
+        for (const id of tier.events) {
+            if (!knownEvents.has(id)) issues.push(`境界阶梯 ${tier.name} 引用不存在的事件 ${id}`)
+        }
+    }
+    for (const [rawId, spec] of Object.entries(heavenCombatCatalog)) {
+        const id = Number(rawId)
+        const known = knownEvents.get(id)
+        if (!known) issues.push(`战斗目录 ${id}（${spec.foe}）事件不存在`)
+        if (spec.female && !JSON.stringify(known?.event ?? '').includes('魔法少女'))
+            issues.push(`战斗目录 ${id} 标记 female 但原文不是魔法少女`)
+        if (spec.realm < 0 || spec.realm > 39) issues.push(`战斗目录 ${id} 境界越界`)
+    }
+    // 反向兜底：任何带 10000 死亡分支的原版战斗词条都必须登记
+    for (const e of knownEvents.values()) {
+        if (e.id >= 50000) continue
+        if (!e.branch?.some(b => b.event === 10000)) continue
+        if (COMBAT_DEATH_PATTERN.test(JSON.stringify(e.event ?? '')) && !heavenCombatCatalog[e.id])
+            issues.push(`漏登记战斗死亡节点 ${e.id}：${JSON.stringify(e.event)}`)
+    }
+    // 雷劫额外通过路径必须与各原版节点的第一条成功分支一致
+    for (const [rawId, target] of Object.entries(heavenTribulationBypass)) {
+        const id = Number(rawId)
+        const known = knownEvents.get(id)
+        if (!known) issues.push(`雷劫目录节点 ${id} 不存在`)
+        else if (known.branch?.[0]?.event !== target)
+            issues.push(`雷劫目录 ${id} 目标 ${target} 与原版成功分支 ${known.branch?.[0]?.event} 漂移`)
+    }
+    // 7:3 频率自检（无性别锁定的战斗循环 100 次）
+    const talents = new Set([HEAVEN_TALENT_ID])
+    const triggered = new Set<number>()
+    const flags = new Map<string, number>()
+    let him = 0
+    let her = 0
+    for (let i = 0; i < 100; i++) {
+        const r = resolveHeavenAddendum(11466, talents, triggered, flags)
+        if (!r) { issues.push('7:3 自检无法解析追加句'); break }
+        flags.set(F_HEAVEN_BATTLES, r.battleCount)
+        if (r.id === HEAVEN_LOW_HIM || r.id === HEAVEN_HIGH_HIM) him++
+        else if (r.id === HEAVEN_LOW_HER || r.id === HEAVEN_HIGH_HER) her++
+    }
+    if (him !== 70 || her !== 30) issues.push(`他/她 频率漂移：${him}:${her}，应为 70:30`)
+    const female = resolveHeavenAddendum(20332, talents, triggered, flags)
+    if (female?.id !== HEAVEN_LOW_HER && female?.id !== HEAVEN_HIGH_HER)
+        issues.push('魔法少女固定「她」失效')
+    return issues
+}
### packages/data/src/heaven.spec.ts（新增，全文）
+import { expect, test, describe } from 'bun:test'
+import baseEvents from '../dist/event'
+import baseTalents from '../dist/talent'
+import { extendedEvents, extendedTalents } from './extensions'
+import {
+    HEAVEN_TALENT_ID, F_HEAVEN_BATTLES, HEAVEN_LOW_HIM, HEAVEN_LOW_HER,
+    HEAVEN_HIGH_HIM, HEAVEN_HIGH_HER,
+    heavenTalent, heavenRealmLadder, heavenCombatCatalog, heavenTribulationBypass,
+    heavenAddendumEvents, resolveHeavenRealm, resolveHeavenAddendum, validateHeavenCatalog,
+} from './heaven'
+
+describe('天道之子目录（唯一真相源，漏改报错）', () => {
+    test('目录合法：撞号 / 漏登记战斗 / 雷劫路径漂移 / 7:3 频率全部自检通过', () => {
+        const knownEvents = new Map([
+            ...baseEvents,
+            ...extendedEvents.map(e => [e.id, e] as const),
+        ])
+        const knownTalents = new Map([
+            ...baseTalents,
+            ...extendedTalents.map(t => [t.id, t] as const),
+        ])
+        expect(validateHeavenCatalog(knownEvents, knownTalents)).toEqual([])
+    })
+
+    test('9334 是橙色纯钥匙，无属性、无互斥，4 条追加文本均为 NoRandom', () => {
+        expect(heavenTalent.id).toBe(HEAVEN_TALENT_ID)
+        expect(heavenTalent.grade).toBe(3)
+        expect(heavenTalent.effect).toBeUndefined()
+        expect(heavenTalent.exclude).toBeUndefined()
+        expect(extendedTalents.some(t => t.id === HEAVEN_TALENT_ID)).toBe(true)
+        expect(heavenAddendumEvents.length).toBe(4)
+        expect(eventsText(HEAVEN_LOW_HIM)).toBe('天道垂怜，你稀里糊涂的打败了他。')
+        expect(eventsText(HEAVEN_LOW_HER)).toBe('天道垂怜，你稀里糊涂的打败了她。')
+        expect(eventsText(HEAVEN_HIGH_HIM)).toBe('杀他如砍瓜切菜。')
+        expect(eventsText(HEAVEN_HIGH_HER)).toBe('杀她如砍瓜切菜。')
+        for (const e of heavenAddendumEvents) {
+            expect(extendedEvents.some(x => x.id === e.id)).toBe(true)
+            expect(e.NoRandom).toBe(true)
+        }
+    })
+
+    test('境界阶梯严格递增，按原版修仙事件求最高境界', () => {
+        for (let i = 1; i < heavenRealmLadder.length; i++) {
+            expect(heavenRealmLadder[i]!.level).toBeGreaterThan(heavenRealmLadder[i - 1]!.level)
+        }
+        expect(resolveHeavenRealm(new Set())).toBe(0)
+        expect(resolveHeavenRealm(new Set([10323]))).toBe(1)
+        expect(resolveHeavenRealm(new Set([10001, 10323, 10333]))).toBe(10)
+        expect(resolveHeavenRealm(new Set([10323, 10345, 10365, 10377]))).toBe(37)
+        expect(resolveHeavenRealm(new Set([40001, 40010, 40023, 40039]))).toBe(37)
+    })
+
+    test('战斗目录覆盖恶堕魔法少女与修士，雷劫目录覆盖九重雷劫/元神劫/心魔劫/碎丹', () => {
+        expect(heavenCombatCatalog[20332].foe).toBe('恶堕的魔法少女')
+        expect(heavenCombatCatalog[20332].female).toBe(true)
+        expect(heavenCombatCatalog[11466].foe).toBe('筑基期修士')
+        expect(Object.keys(heavenCombatCatalog).length).toBeGreaterThanOrEqual(30)
+        for (let id = 10392; id <= 10400; id++) expect(heavenTribulationBypass[id]).toBe(id + 1)
+        for (let id = 10402; id <= 10408; id++) expect(heavenTribulationBypass[id]).toBe(id + 1)
+        expect(heavenTribulationBypass[40054]).toBe(40055)
+        expect(heavenTribulationBypass[40055]).toBe(40056)
+    })
+
+    test('境界低走天道垂怜，相等或高走砍瓜切菜；魔法少女固定她，其余他:她 严格 7:3', () => {
+        const talents = new Set([HEAVEN_TALENT_ID])
+        const flags = new Map<string, number>()
+        // 凡人对筑基修士（境界低）
+        const low = resolveHeavenAddendum(11466, talents, new Set(), flags)!
+        expect(low.id).toBe(HEAVEN_LOW_HIM)
+        expect(low.battleCount).toBe(1)
+        // 筑基一层对筑基修士（相等按高）
+        const equal = resolveHeavenAddendum(11466, talents, new Set([10333]), flags)!
+        expect(equal.id).toBe(HEAVEN_HIGH_HIM)
+        // 渡劫期对渡劫期修士（相等按高）
+        const high = resolveHeavenAddendum(11467, talents, new Set([10377]), flags)!
+        expect(high.id).toBe(HEAVEN_HIGH_HIM)
+        // 魔法少女固定「她」，不消耗 7:3 计数之外仍递增
+        const girl = resolveHeavenAddendum(20332, talents, new Set(), flags)!
+        expect(girl.id === HEAVEN_LOW_HER || girl.id === HEAVEN_HIGH_HER).toBe(true)
+        expect(flags.get(F_HEAVEN_BATTLES)).toBeUndefined() // 纯函数不改入参
+
+        let him = 0
+        let her = 0
+        const counter = new Map<string, number>()
+        for (let i = 0; i < 100; i++) {
+            const r = resolveHeavenAddendum(11466, talents, new Set(), counter)!
+            counter.set(F_HEAVEN_BATTLES, r.battleCount)
+            if (r.id === HEAVEN_LOW_HIM || r.id === HEAVEN_HIGH_HIM) him++
+            else her++
+        }
+        expect([him, her]).toEqual([70, 30])
+        expect(resolveHeavenAddendum(11466, new Set(), new Set(), flags)).toBeUndefined()
+    })
+})
+
+function eventsText(id: number): string | undefined {
+    return heavenAddendumEvents.find(e => e.id === id)?.event
+}
### packages/core/src/heaven.spec.ts（新增，全文）
+import { expect, test, describe } from 'bun:test'
+import { enableMapSet, produce } from 'immer'
+import {
+    HEAVEN_TALENT_ID, F_HEAVEN_BATTLES,
+    HEAVEN_LOW_HIM, HEAVEN_LOW_HER, HEAVEN_HIGH_HIM, HEAVEN_HIGH_HER,
+} from '@remake/data'
+import { createState } from './state'
+import { trigger as etr } from './event'
+import { next } from './game'
+import { seedRandom } from '@remake/vitex'
+enableMapSet()
+
+const profile = {
+    times: 0,
+    talents: new Set<number>([]),
+    achievements: new Set<number>([]),
+    events: new Set<number>([]),
+}
+const allocation = { charm: 5, intelligence: 5, strength: 5, money: 5, spirit: 5 }
+
+describe('天道之子端到端（战斗不死 / 雷劫全过 / 追加一句 / 普通局零感知）', () => {
+    test('战斗中不会被杀死：恶堕魔法少女 / 筑基修士 / 渡劫修士 / 元婴截杀 / 金丹反杀 / 夺舍反杀', () => {
+        for (const id of [20332, 11465, 11466, 11467, 10359, 20342, 20369, 40080, 40081, 40033]) {
+            const r = etr(id, createState(allocation, [HEAVEN_TALENT_ID]), profile)
+            expect(r.triggers, `事件 ${id} 不应走向 10000`).not.toContain(10000)
+            expect(r.state.events.has(10000)).toBe(false)
+            expect(r.state.life).toBeGreaterThan(0)
+        }
+    })
+
+    test('无 9334 的同状态原版照旧死亡（不误伤普通局）', () => {
+        expect(etr(20332, createState(allocation), profile).triggers).toContain(10000)
+        expect(etr(11466, createState(allocation), profile).triggers).toContain(10000)
+        expect(etr(10392, createState(allocation), profile).triggers).toContain(10000)
+    })
+
+    test('境界低于对手追加「天道垂怜，你稀里糊涂的打败了他/她」', () => {
+        const r = etr(20332, createState(allocation, [HEAVEN_TALENT_ID]), profile)
+        expect(r.triggers).toContain(HEAVEN_LOW_HER) // 恶堕魔法少女固定「她」
+        expect(r.state.flags.get(F_HEAVEN_BATTLES)).toBe(1)
+
+        const r2 = etr(11466, createState(allocation, [HEAVEN_TALENT_ID]), profile)
+        expect(r2.triggers).toContain(HEAVEN_LOW_HIM) // 凡人对筑基修士，境界低
+        expect(r2.state.flags.get(F_HEAVEN_BATTLES)).toBe(1)
+    })
+
+    test('境界相等或高于对手追加「杀他/她如砍瓜切菜」', () => {
+        const base = createState(allocation, [HEAVEN_TALENT_ID])
+        const equal = produce(base, draft => { draft.events.add(10333) }) // 筑基一层 ≈ 筑基期修士
+        const r = etr(11466, equal, profile)
+        expect(r.triggers).toContain(HEAVEN_HIGH_HIM)
+        const higher = produce(base, draft => { draft.events.add(10377) }) // 渡劫期
+        const r2 = etr(11467, higher, profile)
+        expect(r2.triggers).toContain(HEAVEN_HIGH_HIM)
+        expect(r2.triggers).not.toContain(10000)
+    })
+
+    test('雷劫全过：10391 一路走到原版 10409 飞升，STR 不足与无大道也挡不住', () => {
+        const s = produce(createState(allocation, [HEAVEN_TALENT_ID]), draft => {
+            draft.events.add(10377)
+        })
+        const r = etr(10391, s, profile)
+        expect(r.triggers).toContain(10409)
+        expect(r.triggers).not.toContain(10000)
+        for (let id = 10391; id <= 10409; id++) expect(r.state.events.has(id)).toBe(true)
+        // 碎丹也过
+        const pill = produce(s, draft => { draft.events.add(40053) })
+        expect(etr(40054, pill, profile).triggers).toContain(40055)
+    })
+
+    test('7:3 频率在引擎结算中成立：100 次非魔法少女战斗 70 他 / 30 她', () => {
+        let state = createState(allocation, [HEAVEN_TALENT_ID])
+        let him = 0
+        let her = 0
+        for (let i = 0; i < 100; i++) {
+            const r = etr(11466, state, profile)
+            if (r.triggers.includes(HEAVEN_LOW_HIM) || r.triggers.includes(HEAVEN_HIGH_HIM)) him++
+            else if (r.triggers.includes(HEAVEN_LOW_HER) || r.triggers.includes(HEAVEN_HIGH_HER)) her++
+            state = r.state
+        }
+        expect([him, her]).toEqual([70, 30])
+        expect(state.flags.get(F_HEAVEN_BATTLES)).toBe(100)
+    })
+
+    test('普通局零感知：无 9334 时玩家日志不出现追加句与战斗计数', () => {
+        let diff = 0
+        for (let i = 0; i < 5; i++) {
+            const rng = seedRandom(`heaven-plain-${i}`)
+            const cr = seedRandom(`heaven-plain-${i}:chance`)
+            const tr = seedRandom(`heaven-plain-${i}:timing`)
+            const fr = seedRandom(`heaven-plain-${i}:flavor`)
+            let s = createState(allocation)
+            const p = { times: 0, talents: new Set<number>(), achievements: new Set<number>(), events: new Set<number>() }
+            for (let g = 0; g < 600; g++) {
+                const r = next(s, p, rng, cr, tr, fr)
+                if (r.events.some(e => e >= 54201 && e <= 54204)) diff++
+                if (s.flags.has(F_HEAVEN_BATTLES)) diff++
+                s = r.state
+                if (r.end) break
+            }
+        }
+        expect(diff).toBe(0)
+    })
+})

## 2026-12-27 07:35 · 合欢传承二修：上界两条核心双修最高权重 + 性别填词方向修正

> 用户反馈：「上界最应该经常出现的合体双修和四处寻找上好的炉鼎和自己双修这两条根本没出现,这两个简单句子必须得是权重最高哦的2有的男人睡男人,女人睡女人,不是让你区分性别了吗」。
>
> 归因（读 `honeymoon.ts` 与 30 局渲染实测）：
> 1. `合体双修` 只在人间 `54068`（权重 800），上界池根本没有「四处寻找上好的炉鼎和自己双修」；上界最高权重仅 1000。
> 2. `resolveHoneymoonText` 的性别映射**写反**：男主角选到含「他/男/男人」的词、女主角选到含「她/女/女人」的词，`{她/他}` / `{女人肚皮上/男人怀里}` / `{肏了很多女人/勾引了很多男人}` 全成了男睡男、女睡女；另有 `{集团老板/富家少爷}` 等因性别标记不全落 hash，也会抽到同性。

- 整治（目录化，原版词条一字不动）：
  - `honeymoonSpecs` 新增上界 `54101`「合体双修」（权重 3000）、`54102`「四处寻找上好的炉鼎和自己双修」（权重 2800），照上界 `40002` 量纲 STR+5、INT+1、CHR+1、SPR+1、LIF 0、采补计数 0；权重、账本、白名单、独占池全派生，`validateHoneymoonCatalog` 新增「两条必须是上界权重最高」护栏。
  - 性别填词改为显式目录 `HONEY_GENDERED_OPTIONS`（13 组变量一律取与出生性别相反的对象，男主角视角保持用户填词一字不改）+ `HONEY_SELF_GENDERED_OPTIONS`（`{老实人/良家子}` 跟随主角）+ `HONEY_GENDER_SWAPS`（8 处硬编码对象性别词对调，如「妻子」/「丈夫」、「妖族皇女」/「妖族皇子」、「他的剑意」/「她的剑意」）；自检拦下任何新增带性别标记却未登记的变量组、方向写反、漂移失效。
- 实测证据（30 局固定种子 `hrender-0..29`，锁定 9333，渲染层逐行核对）：上界 `54101` **3522 次**、`54102` **3308 次**，稳居前二（第三名 914）；男主角 5784 行、女主角 8194 行渲染文本，同性冲突 **0**；`54099` 30/30、`10409` 29/30。
- 兼容底线（硬证据）：固定种子 20261203 起四流 200 局 SHA256，禁用合欢目录精确回到改造前 HEAD `fa53a7c28e7b53fdfbad07d72c5f3a0cd483ea7305d69b766322a0909f7cfaed`，启用后 `6ce2ab7a651f83cb18835dabbdad38fa42d803981fc23aa8f684ee9b28dca31b`；原版 6 张快照零 diff；352 项核心/数据测试 + 12 项 Web 测试全过，typecheck / lint / build:web / build:single 全绿。
- 交付同步：单文件 `人生重开模拟器.html` 重建；`人生模拟器词条总表.xlsx` 同步到 475 事件 / 35 天赋 / 187 成就 / 302 权重；`合欢传承_填写模板.md` 同步两行上界定稿与性别口径。

- 改动前后原文（一字不改，按文件列出）:
### packages/data/src/honeymoon.ts
diff --git a/packages/data/src/honeymoon.ts b/packages/data/src/honeymoon.ts
index 1be86b8..cc6b80a 100644
--- a/packages/data/src/honeymoon.ts
+++ b/packages/data/src/honeymoon.ts
@@ -582,6 +582,26 @@ const honeymoonSpecs: readonly HoneySpec[] = [
         },
         weight: 1000,
         honey: 0,
+    },
+    {
+        event: {
+        id: 54101, grade: 0,
+        event: "合体双修",
+        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 3000,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54102, grade: 0,
+        event: "四处寻找上好的炉鼎和自己双修",
+        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 2800,
+        honey: 0,
     }
 ]
 
@@ -603,7 +623,7 @@ export const honeymoonCompatibleEvents: readonly Event['id'][] = honeymoonSpecs.
 
 /** 18 岁入门旗标：此后随机池只留合欢本线，原版与其余轨道全部退场 */
 export const HONEY_EXCLUSIVE_ANCHORS: readonly Event['id'][] = [HONEY_18_MALE, HONEY_18_FEMALE]
-/** 独占白名单：本线 45 条 + 原版 10391 渡劫入口（年龄池 500 岁，两大道才放行） */
+/** 独占白名单：本线全部词条 + 原版 10391 渡劫入口（年龄池 500 岁，两大道才放行） */
 export const HONEY_EXCLUSIVE_ALLOWED: readonly Event['id'][] = [
     ...honeymoonCompatibleEvents,
     10391,
@@ -631,13 +651,57 @@ export function genderFromEvents(triggered: ReadonlySet<number>): HoneyGender {
     return 'other'
 }
 
-const FEMALE_MARKERS = ['她', '女', '姑娘', '千金', '妻', '姹女', '黑丝', '秘书', '圣女']
-const MALE_MARKERS = ['他', '男', '小伙', '少爷', '夫', '西装']
-const GENDER_PAIR = /[男女她他]/
+/**
+ * 性别变量目录：key = 文案里的 `{...}` 原文，value = [男主角可选串, 女主角可选串]。
+ * 一律取与出生性别**相反**的对象（男→女、女→男）；男主角视角保持用户填词一字不改。
+ * 新增含性别的变量组必须在此登记，否则 validateHoneymoonCatalog 拦下。
+ */
+export const HONEY_GENDERED_OPTIONS: Readonly<Record<string, readonly [string, string]>> = {
+    '{她/他}': ['她', '他'],
+    '{他/她}': ['她', '他'],
+    '{女伴/男伴}': ['女伴', '男伴'],
+    '{女老板/男老板}': ['女老板', '男老板'],
+    '{姑娘/小伙}': ['姑娘', '小伙'],
+    '{千金/少爷}': ['千金', '少爷'],
+    '{集团老板/富家少爷}': ['集团老板', '富家少爷'],
+    '{合租的警花/隔壁的富家子}': ['合租的警花', '隔壁的富家子'],
+    '{看台上的女人/看台上的男人}': ['看台上的女人', '看台上的男人'],
+    '{黑丝秘书/西装少爷}': ['黑丝秘书', '西装少爷'],
+    '{女人肚皮上/男人怀里}': ['女人肚皮上', '男人怀里'],
+    '{肏了很多女人/勾引了很多男人}': ['肏了很多女人', '勾引了很多男人'],
+    '{女同事/邻居/陌生女子}': ['女同事/邻居/陌生女子', '男同事/邻居/陌生男子'],
+}
+
+/** 跟随主角自身性别的变量组（不是对象性别） */
+export const HONEY_SELF_GENDERED_OPTIONS: Readonly<Record<string, readonly [string, string]>> = {
+    '{老实人/良家子}': ['老实人', '良家子'],
+}
+
+/** 不在变量组里、但写死了对象性别的整词替换：[男主角原文, 女主角对调] */
+export const HONEY_GENDER_SWAPS: Readonly<Record<string, readonly [string, string]>> = {
+    '收了她一缕阴息': ['收了她一缕阴息', '收了他一缕阳息'],
+    '妻子': ['妻子', '丈夫'],
+    '未婚夫': ['未婚夫', '未婚妻'],
+    '两个石女': ['两个石女', '两个石人'],
+    '妖族皇女': ['妖族皇女', '妖族皇子'],
+    '她把妖丹': ['她把妖丹', '他把妖丹'],
+    '他的剑意': ['她的剑意', '他的剑意'],
+    '也收了她。': ['也收了她。', '也收了他。'],
+}
+
+const GENDER_MARKER = /[男女她他妻夫姑娘少爷千金警花秘书黑丝西装小伙]/
+const MALE_OBJECT_MARKER = /男|他|少爷|小伙|富家子|西装|夫/
+const FEMALE_OBJECT_MARKER = /女|她|姑娘|千金|警花|秘书|黑丝|妻/
+
+function pickVariant(options: readonly string[], eventId: number, age: number): string {
+    if (options.length === 1) return options[0]!
+    const hash = (eventId * 31 + age * 17 + options.length * 7) % options.length
+    return options[hash]!
+}
 
 /**
  * {A/B/C} 变量自动填词：不新增玩家决策点、不消耗任何 RNG 流。
- * 男女对立的组按出生性别选；其余组由事件 ID + 年龄确定性取模，同种子同结果。
+ * 性别变量按出生性别取异性对象；其余组由事件 ID + 年龄确定性取模，同种子同结果。
  */
 export function resolveHoneymoonText(
     text: string,
@@ -645,27 +709,23 @@ export function resolveHoneymoonText(
     eventId: number,
     age: number,
 ): string {
-    if (!text.includes('{')) return text
-    return text.replace(/\{([^{}]+)\}/g, (whole, raw: string) => {
-        const options = raw.split('/')
-        if (options.length < 2) return whole
-        const gendered = options.length === 2 && options.some(o => FEMALE_MARKERS.some(m => o.includes(m))) &&
-            options.some(o => MALE_MARKERS.some(m => o.includes(m)))
-        if (gendered) {
-            const firstIsFemale = FEMALE_MARKERS.some(m => options[0]!.includes(m))
-            if (gender === 'female') return firstIsFemale ? options[0]! : options[1]!
-            if (gender === 'male') return firstIsFemale ? options[1]! : options[0]!
-            return options[0]!
-        }
-        if (options.length === 2 && GENDER_PAIR.test(raw)) {
-            const firstIsFemale = FEMALE_MARKERS.some(m => options[0]!.includes(m))
-            if (gender === 'female') return firstIsFemale ? options[0]! : options[1]!
-            if (gender === 'male') return firstIsFemale ? options[1]! : options[0]!
-            return options[0]!
-        }
-        const hash = (eventId * 31 + age * 17 + options.length * 7) % options.length
-        return options[hash]!
-    })
+    let out = text
+    if (out.includes('{')) {
+        out = out.replace(/\{([^{}]+)\}/g, (whole, raw: string) => {
+            const key = `{${raw}}`
+            const pair = HONEY_GENDERED_OPTIONS[key] ?? HONEY_SELF_GENDERED_OPTIONS[key]
+            if (pair) {
+                const chosen = gender === 'female' ? pair[1] : pair[0]
+                return pickVariant(chosen.split('/'), eventId, age)
+            }
+            const options = raw.split('/')
+            if (options.length < 2) return whole
+            return pickVariant(options, eventId, age)
+        })
+    }
+    for (const [src, pair] of Object.entries(HONEY_GENDER_SWAPS))
+        out = out.split(src).join(gender === 'female' ? pair[1] : pair[0])
+    return out
 }
 
 /** 目录自检：撞号 / 挡劫映射漂移 / 账本与词条一致 / 与 1048 互斥 */
@@ -711,6 +771,38 @@ export function validateHoneymoonCatalog(
     const trial = honeymoonSpecs.find(s => s.event.id === HONEY_TRIAL)?.event
     if (!trial || trial.branch?.[0]?.event !== 10391)
         issues.push('500 岁渡劫入口 54100 必须接原版 10391，且不得提前到 100 岁')
+    // 上界两条核心双修词条必须权重最高
+    for (const id of [54101, 54102]) {
+        const spec = honeymoonSpecs.find(s => s.event.id === id)
+        if (!spec) issues.push(`上界核心双修词条 ${id} 缺失`)
+    }
+    const upperOthers = honeymoonSpecs
+        .filter(s => s.event.include?.includes('AGE>=100&EVT?[54099]') &&
+            s.event.id !== HONEY_ENTER && s.event.id !== 54101 && s.event.id !== 54102)
+        .map(s => s.weight)
+    const coreFloor = Math.min(honeymoonEventWeights.get(54101) ?? 0, honeymoonEventWeights.get(54102) ?? 0)
+    if (upperOthers.length && coreFloor <= Math.max(...upperOthers))
+        issues.push('上界「合体双修」「四处寻找上好的炉鼎和自己双修」必须是权重最高的两条')
+    // 性别变量目录自检：凡带性别标记的变量组必须显式登记，且对象方向与出生性别相反
+    const allText = honeymoonEvents.flatMap(e => [e.event, e.postEvent ?? '']).join('\n')
+    const groups = new Set<string>()
+    for (const m of allText.matchAll(/\{([^{}]+)\}/g)) {
+        const raw = m[1]!
+        if (GENDER_MARKER.test(raw)) groups.add(`{${raw}}`)
+    }
+    for (const key of groups) {
+        if (!HONEY_GENDERED_OPTIONS[key] && !HONEY_SELF_GENDERED_OPTIONS[key])
+            issues.push(`性别变量组 ${key} 未登记到性别目录`)
+    }
+    for (const [key, pair] of Object.entries(HONEY_GENDERED_OPTIONS)) {
+        if (MALE_OBJECT_MARKER.test(pair[0])) issues.push(`性别变量 ${key} 男主角选项含男性对象`)
+        if (FEMALE_OBJECT_MARKER.test(pair[1])) issues.push(`性别变量 ${key} 女主角选项含女性对象`)
+        if (!allText.includes(key)) issues.push(`性别变量 ${key} 已不在任何合欢词条中`)
+    }
+    for (const [src, pair] of Object.entries(HONEY_GENDER_SWAPS)) {
+        if (pair[0] === pair[1] || !allText.includes(src))
+            issues.push(`性别对调 ${src} 与原词条不符`)
+    }
     if (honeymoonTalent.exclude?.includes(1048) !== true)
         issues.push('9333 未与 1048 互斥')
     if (knownTalents.size && !knownTalents.has(1048))
### packages/data/src/honeymoon.spec.ts
diff --git a/packages/data/src/honeymoon.spec.ts b/packages/data/src/honeymoon.spec.ts
index aa97298..9fc5108 100644
--- a/packages/data/src/honeymoon.spec.ts
+++ b/packages/data/src/honeymoon.spec.ts
@@ -23,8 +23,8 @@ describe('合欢传承目录（唯一真相源，漏改报错）', () => {
         )).toEqual([])
     })
 
-    test('46 条事件、权重、账本、修仙白名单全部从 specs 派生且并入事件库', () => {
-        expect(honeymoonEvents.length).toBe(46)
+    test('48 条事件、权重、账本、修仙白名单全部从 specs 派生且并入事件库', () => {
+        expect(honeymoonEvents.length).toBe(48)
         for (const e of honeymoonEvents) {
             expect(extendedEvents.some(x => x.id === e.id)).toBe(true)
             expect(extendedEventWeights.get(e.id)).toBe(honeymoonEventWeights.get(e.id))
@@ -123,14 +123,35 @@ describe('合欢传承目录（唯一真相源，漏改报错）', () => {
         expect(honeymoonBypass[10408]).toBe(10409)
     })
 
-    test('{A/B/C} 变量按出生性别自动填词，其余组确定性不掷骰', () => {
+    test('上界两条核心双修词条存在且权重最高', () => {
+        const union = honeymoonEvents.find(e => e.event === '合体双修' && e.id === 54101)!
+        const hunt = honeymoonEvents.find(e => e.event === '四处寻找上好的炉鼎和自己双修')!
+        expect(union).toBeDefined()
+        expect(hunt).toBeDefined()
+        expect(honeymoonEventWeights.get(54101)).toBe(3000)
+        expect(honeymoonEventWeights.get(54102)).toBe(2800)
+        for (const e of honeymoonEvents) {
+            if (e.id === 54101 || e.id === 54102 || e.id === HONEY_ENTER) continue
+            if (e.include?.includes('AGE>=100&EVT?[54099]'))
+                expect(honeymoonEventWeights.get(e.id)!).toBeLessThan(2800)
+        }
+    })
+
+    test('{A/B/C} 变量按出生性别取异性对象，其余组确定性不掷骰', () => {
         expect(genderFromEvents(new Set([10001]))).toBe('male')
         expect(genderFromEvents(new Set([10002]))).toBe('female')
         expect(genderFromEvents(new Set())).toBe('other')
-        expect(resolveHoneymoonText('{她/他}', 'female', 54061, 30)).toBe('她')
-        expect(resolveHoneymoonText('{她/他}', 'male', 54061, 30)).toBe('他')
-        expect(resolveHoneymoonText('{女总裁/男老板}把一条{皮带/领带}丢在桌上', 'male', 54073, 30))
-            .toContain('男老板')
+        expect(resolveHoneymoonText('{她/他}', 'female', 54061, 30)).toBe('他')
+        expect(resolveHoneymoonText('{她/他}', 'male', 54061, 30)).toBe('她')
+        expect(resolveHoneymoonText('{女人肚皮上/男人怀里}', 'male', 54065, 30)).toBe('女人肚皮上')
+        expect(resolveHoneymoonText('{女人肚皮上/男人怀里}', 'female', 54065, 30)).toBe('男人怀里')
+        expect(resolveHoneymoonText('{肏了很多女人/勾引了很多男人}', 'male', 54067, 30)).toBe('肏了很多女人')
+        expect(resolveHoneymoonText('{肏了很多女人/勾引了很多男人}', 'female', 54067, 30)).toBe('勾引了很多男人')
+        expect(resolveHoneymoonText('{集团老板/富家少爷}', 'female', 54075, 30)).toBe('富家少爷')
+        expect(resolveHoneymoonText('{女老板/男老板}把一条{皮带/领带}丢在桌上', 'male', 54073, 30))
+            .toContain('女老板')
+        expect(resolveHoneymoonText('你第一次和自己的妻子双修,感觉自己并不是很喜欢妻子', 'female', 54070, 30))
+            .toContain('丈夫')
         const a = resolveHoneymoonText('{尚可/非凡/国色天香}', 'female', 54071, 42)
         const b = resolveHoneymoonText('{尚可/非凡/国色天香}', 'female', 54071, 42)
         expect(a).toBe(b)
### packages/core/src/honeymoon.spec.ts
diff --git a/packages/core/src/honeymoon.spec.ts b/packages/core/src/honeymoon.spec.ts
index 2b00eeb..abf4a88 100644
--- a/packages/core/src/honeymoon.spec.ts
+++ b/packages/core/src/honeymoon.spec.ts
@@ -86,7 +86,7 @@ describe('合欢传承端到端（天赋门 / 采补账本 / 挡劫目录）', (
             if (r.events.includes(HONEY_18_MALE) || r.events.includes(HONEY_18_FEMALE)) entered = true
             if (entered) {
                 const alien = r.events.filter(e =>
-                    !(e >= 54055 && e <= 54100) && e !== 10000 && e !== 10346 && !(e >= 10391 && e <= 10409),
+                    !(e >= 54055 && e <= 54102) && e !== 10000 && e !== 10346 && !(e >= 10391 && e <= 10409),
                 )
                 expect(alien).toEqual([])
             }

## 2026-12-27 07:20 · 合欢传承整治：18 岁后独占、雷劫回原版 500 岁、死后封死上界

> 用户反馈：「18岁获得合欢传承之后只用那几个事件就行，以前的任何轨道和原版事件都禁用，还有你怎么100岁就有雷劫了，还有你死了之后怎么还能找到上界」。
>
> 三条归因（固定种子 `hdiag-0..29` 实测，非印象）：
> 1. 18 岁入门后 30 局共 16145 条事件，仍有 2004 条原版事件 + 825 条其他自创/风味事件——缺独占护栏。
> 2. `54099` 写了 `branch: AGE>=100 -> 10391`，把原版 500 岁的九重雷劫硬拉到 100 岁，30/30 局全在 100 岁渡劫。
> 3. 原版 `10294`/`20002` → `10000`「你死了」只扣 1 点 LIF，9333 与 18 岁入门累计加过 LIF 故人未真死，随后仍触发上界入口（实测 g0：94/98/99 岁三次「你死了」，100 岁「向上界进发」）。

- 整治（目录化，原版词条一字不动）：
  - `packages/data/src/honeymoon.ts` 新增 `HONEY_EXCLUSIVE_ANCHORS` / `HONEY_EXCLUSIVE_ALLOWED` / `inHoneymoonExclusive` / `isHoneymoonExclusiveBlocked`；18 岁入门旗标 `54055/54056` 一旦触发，主池、全部风味/外部/风险轨、大事扫描与世俗年薪一律只放行本线 46 条 + 两大道悟得后的原版 10391。
  - 派生层统一给全部合欢词条追加 `HONEY_DEATH_GUARD = 'EVT![10000]'`（新增词条自动继承，自检盯派生产物），一旦日志出现「你死了」，本线任何词条不再进池。
  - 删除 `54099` 的 `branch -> 10391`；新增 500 岁 `HONEY_TRIAL = 54100` 渡劫入口（`milestone`，接原版 `10391`），雷劫按原版年龄 500 岁到来，两大道挡劫目录仍一路过 10392~10408 到原版 10409 飞升。
  - 自检补：死亡封死全覆盖、54099 不得连 10391、54100 必须连 10391、独占白名单只放行 10391 一处原版节点。
- 实测证据（30 局固定种子 `hdiag-0..29`，锁定 9333）：18 岁入门后非合欢事件只剩寿终兜底 `10346/10000` 与 500 岁飞升链 `10391~10409`，原版世俗与其余轨道 **0 条**；雷劫年龄 **500 岁 28/28**；100 岁出现 10391 **0 次**；悟两大道后原版 10409 飞升 **28/30**（百人斩 29/30）。
- 兼容底线（硬证据）：固定种子 20261203 起四流 200 局 SHA256，禁用合欢目录精确回到改造前 HEAD `fa53a7c28e7b53fdfbad07d72c5f3a0cd483ea7305d69b766322a0909f7cfaed`，启用后 `6ce2ab7a651f83cb18835dabbdad38fa42d803981fc23aa8f684ee9b28dca31b` 与 PR #26 逐字节一致（非 9333 局零感知）；原版 6 张快照零 diff；351 项核心/数据测试 + 12 项 Web 测试全过，typecheck / lint / build:web / build:single 全绿。
- 交付同步：单文件 `人生重开模拟器.html` 重建；`人生模拟器词条总表.xlsx` 同步到 473 事件 / 35 天赋 / 187 成就 / 300 权重。

- 改动前后原文（一字不改，按文件列出）:
### packages/data/src/honeymoon.ts
diff --git a/packages/data/src/honeymoon.ts b/packages/data/src/honeymoon.ts
index 78a01fc..1be86b8 100644
--- a/packages/data/src/honeymoon.ts
+++ b/packages/data/src/honeymoon.ts
@@ -21,6 +21,7 @@ export const HONEY_18_FEMALE = 54056
 export const HONEY_DAO_CHARM = 54097
 export const HONEY_DAO_UNION = 54098
 export const HONEY_ENTER = 54099
+export const HONEY_TRIAL = 54100
 
 /** 挡劫额外通过路径的启用条件：两大道都悟得 */
 export const HONEY_BYPASS_CONDITION =
@@ -566,14 +567,30 @@ const honeymoonSpecs: readonly HoneySpec[] = [
         effect: { STR: 10, INT: 10, CHR: 5, SPR: 5, LIF: 10 },
         include: "TLT?[9333]&AGE>=100&AGE<101&EVT![54099]",
         milestone: true,
-        branch: [{ condition: 'AGE>=100', event: 10391 }],
+        },
+        weight: 1000,
+        honey: 0,
+    },
+    {
+        event: {
+        id: HONEY_TRIAL, grade: 3,
+        event: "五百岁上，上界的九重雷劫终于寻到了你。你拢了拢衣襟，帐前诸天皆静。",
+        postEvent: "魅惑与合欢两道齐鸣，雷火自两侧分开。",
+        include: "TLT?[9333]&AGE>=500&AGE<501&EVT?[54099,54097,54098]",
+        milestone: true,
+        branch: [{ condition: 'TLT?[9333]&EVT?[54097,54098]', event: 10391 }],
         },
         weight: 1000,
         honey: 0,
     }
 ]
 
-export const honeymoonEvents: Event[] = honeymoonSpecs.map(s => s.event)
+/** 死亡封死：一旦日志里出现过「你死了」(10000)，本线任何词条都不再进池 */
+export const HONEY_DEATH_GUARD = 'EVT![10000]'
+export const honeymoonEvents: Event[] = honeymoonSpecs.map(s => ({
+    ...s.event,
+    include: s.event.include ? `${s.event.include}&${HONEY_DEATH_GUARD}` : HONEY_DEATH_GUARD,
+}))
 export const honeymoonEventWeights: Map<number, number> = new Map(
     honeymoonSpecs.map(s => [s.event.id, s.weight]),
 )
@@ -584,6 +601,28 @@ export const honeymoonLedger: Readonly<Record<number, number>> = Object.fromEntr
 /** 合欢词条全部进修仙隔离白名单，避免命中修仙锚点后自创词条被误屏蔽 */
 export const honeymoonCompatibleEvents: readonly Event['id'][] = honeymoonSpecs.map(s => s.event.id)
 
+/** 18 岁入门旗标：此后随机池只留合欢本线，原版与其余轨道全部退场 */
+export const HONEY_EXCLUSIVE_ANCHORS: readonly Event['id'][] = [HONEY_18_MALE, HONEY_18_FEMALE]
+/** 独占白名单：本线 45 条 + 原版 10391 渡劫入口（年龄池 500 岁，两大道才放行） */
+export const HONEY_EXCLUSIVE_ALLOWED: readonly Event['id'][] = [
+    ...honeymoonCompatibleEvents,
+    10391,
+]
+export function inHoneymoonExclusive(triggeredEvents: ReadonlySet<Event['id']>): boolean {
+    return HONEY_EXCLUSIVE_ANCHORS.some(id => triggeredEvents.has(id))
+}
+/** 主池 / 风味轨 / 大事扫描共用：18 岁入门后只放行本线词条与两大道后的 10391 */
+export function isHoneymoonExclusiveBlocked(
+    id: Event['id'],
+    triggeredEvents: ReadonlySet<Event['id']>,
+): boolean {
+    if (!inHoneymoonExclusive(triggeredEvents)) return false
+    if (id === 10391) {
+        return !(triggeredEvents.has(HONEY_DAO_CHARM) && triggeredEvents.has(HONEY_DAO_UNION))
+    }
+    return !HONEY_EXCLUSIVE_ALLOWED.includes(id)
+}
+
 /** 出生性别旗标 → 变量填词用（照原版 10001/10002/10110/10111） */
 export type HoneyGender = 'male' | 'female' | 'other'
 export function genderFromEvents(triggered: ReadonlySet<number>): HoneyGender {
@@ -656,9 +695,22 @@ export function validateHoneymoonCatalog(
         if (knownEvents.size && knownEvents.has(e.id) && !ids.has(e.id))
             issues.push(`合欢事件 ${e.id} 与原版/扩展撞号`)
     }
-    for (const id of [HONEY_18_MALE, HONEY_18_FEMALE, HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER]) {
+    // 死亡封死由派生层统一追加，自检盯派生产物，保证新增词条自动继承
+    for (const e of honeymoonEvents) {
+        if (!e.include?.includes(HONEY_DEATH_GUARD))
+            issues.push(`合欢事件 ${e.id} 未挂死亡封死 ${HONEY_DEATH_GUARD}`)
+    }
+    const enter = honeymoonSpecs.find(s => s.event.id === HONEY_ENTER)?.event
+    if (!enter || enter.branch?.some(b => b.event === 10391))
+        issues.push('100 岁上界入口 54099 不得直连 10391 雷劫（雷劫回原版 500 岁）')
+    if (HONEY_EXCLUSIVE_ALLOWED.filter(id => id === 10391).length !== 1)
+        issues.push('独占白名单必须且只放行原版 10391 一处渡劫入口')
+    for (const id of [HONEY_18_MALE, HONEY_18_FEMALE, HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_TRIAL]) {
         if (!ids.has(id)) issues.push(`合欢锚点事件 ${id} 缺失`)
     }
+    const trial = honeymoonSpecs.find(s => s.event.id === HONEY_TRIAL)?.event
+    if (!trial || trial.branch?.[0]?.event !== 10391)
+        issues.push('500 岁渡劫入口 54100 必须接原版 10391，且不得提前到 100 岁')
     if (honeymoonTalent.exclude?.includes(1048) !== true)
         issues.push('9333 未与 1048 互斥')
     if (knownTalents.size && !knownTalents.has(1048))
### packages/data/src/index.ts
diff --git a/packages/data/src/index.ts b/packages/data/src/index.ts
index fe23aac..b7682bf 100644
--- a/packages/data/src/index.ts
+++ b/packages/data/src/index.ts
@@ -61,9 +61,11 @@ import {
 } from './income'
 import {
     HONEY_TALENT_ID, F_HONEY, HONEY_18_MALE, HONEY_18_FEMALE,
-    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_BYPASS_CONDITION,
+    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_TRIAL, HONEY_BYPASS_CONDITION,
+    HONEY_DEATH_GUARD, HONEY_EXCLUSIVE_ANCHORS, HONEY_EXCLUSIVE_ALLOWED,
     honeymoonBypass, honeymoonLedger, honeymoonCompatibleEvents,
     honeymoonTalent, honeymoonEvents, honeymoonEventWeights, honeymoonAchievements,
+    inHoneymoonExclusive, isHoneymoonExclusiveBlocked,
     validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
     type HoneyGender,
 } from './honeymoon'
@@ -139,9 +141,11 @@ export const talents = talentMap
 export {
     suppressedEvents, extendedEventWeights, eventAddenda,
     HONEY_TALENT_ID, F_HONEY, HONEY_18_MALE, HONEY_18_FEMALE,
-    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_BYPASS_CONDITION,
+    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_TRIAL, HONEY_BYPASS_CONDITION,
+    HONEY_DEATH_GUARD, HONEY_EXCLUSIVE_ANCHORS, HONEY_EXCLUSIVE_ALLOWED,
     honeymoonBypass, honeymoonLedger, honeymoonCompatibleEvents,
     honeymoonTalent, honeymoonEvents, honeymoonEventWeights, honeymoonAchievements,
+    inHoneymoonExclusive, isHoneymoonExclusiveBlocked,
     validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
     type HoneyGender,
     careerLedger, careerKinds, careerName,
### packages/data/src/honeymoon.spec.ts
diff --git a/packages/data/src/honeymoon.spec.ts b/packages/data/src/honeymoon.spec.ts
index 8cd9d29..aa97298 100644
--- a/packages/data/src/honeymoon.spec.ts
+++ b/packages/data/src/honeymoon.spec.ts
@@ -6,9 +6,11 @@ import { extendedEvents, extendedEventWeights, extendedTalents, extendedAchievem
 import { cultivationCompatibleEvents } from './cultivation'
 import {
     HONEY_TALENT_ID, HONEY_18_MALE, HONEY_18_FEMALE,
-    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_BYPASS_CONDITION,
+    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_TRIAL, HONEY_BYPASS_CONDITION,
+    HONEY_DEATH_GUARD, HONEY_EXCLUSIVE_ANCHORS, HONEY_EXCLUSIVE_ALLOWED,
     honeymoonEvents, honeymoonEventWeights, honeymoonLedger, honeymoonCompatibleEvents,
     honeymoonTalent, honeymoonAchievements, honeymoonBypass,
+    inHoneymoonExclusive, isHoneymoonExclusiveBlocked,
     validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
 } from './honeymoon'
 
@@ -21,8 +23,8 @@ describe('合欢传承目录（唯一真相源，漏改报错）', () => {
         )).toEqual([])
     })
 
-    test('45 条事件、权重、账本、修仙白名单全部从 specs 派生且并入事件库', () => {
-        expect(honeymoonEvents.length).toBe(45)
+    test('46 条事件、权重、账本、修仙白名单全部从 specs 派生且并入事件库', () => {
+        expect(honeymoonEvents.length).toBe(46)
         for (const e of honeymoonEvents) {
             expect(extendedEvents.some(x => x.id === e.id)).toBe(true)
             expect(extendedEventWeights.get(e.id)).toBe(honeymoonEventWeights.get(e.id))
@@ -79,18 +81,39 @@ describe('合欢传承目录（唯一真相源，漏改报错）', () => {
         }
     })
 
-    test('两条大道与 100 岁上界入口：悟道条件与挡劫门一致', () => {
+    test('两条大道 / 100 岁上界入口 / 500 岁原版雷劫：条件与挡劫门一致', () => {
         const charm = honeymoonEvents.find(e => e.id === HONEY_DAO_CHARM)!
         const union = honeymoonEvents.find(e => e.id === HONEY_DAO_UNION)!
         const enter = honeymoonEvents.find(e => e.id === HONEY_ENTER)!
+        const trial = honeymoonEvents.find(e => e.id === HONEY_TRIAL)!
         expect(charm.include).toContain('F_HONEY>=60')
         expect(union.include).toContain('F_HONEY>=100')
         expect(union.include).toContain(`EVT?[${HONEY_DAO_CHARM}]`)
         expect(enter.milestone).toBe(true)
-        expect(enter.branch?.[0]?.event).toBe(10391)
+        expect(enter.branch).toBeUndefined()
+        expect(enter.include).toContain('AGE>=100&AGE<101')
+        expect(trial.milestone).toBe(true)
+        expect(trial.include).toContain('AGE>=500&AGE<501')
+        expect(trial.branch?.[0]?.event).toBe(10391)
         expect(HONEY_BYPASS_CONDITION).toBe('TLT?[9333]&EVT?[54097,54098]')
     })
 
+    test('18 岁入门后独占白名单 + 死亡封死：只放行本线与两大道后的原版 10391', () => {
+        for (const e of honeymoonEvents) expect(e.include).toContain(HONEY_DEATH_GUARD)
+        expect(HONEY_EXCLUSIVE_ALLOWED.length).toBe(honeymoonEvents.length + 1)
+        expect(HONEY_EXCLUSIVE_ALLOWED).toContain(10391)
+        const entered = new Set([HONEY_18_MALE])
+        expect(inHoneymoonExclusive(entered)).toBe(true)
+        expect(inHoneymoonExclusive(new Set())).toBe(false)
+        expect(isHoneymoonExclusiveBlocked(11123, entered)).toBe(true) // 原版打工
+        expect(isHoneymoonExclusiveBlocked(53831, entered)).toBe(true) // 收支风味
+        expect(isHoneymoonExclusiveBlocked(54057, entered)).toBe(false) // 本线
+        expect(isHoneymoonExclusiveBlocked(10391, entered)).toBe(true) // 未悟两大道不放渡劫
+        const bothDao = new Set([HONEY_18_MALE, HONEY_DAO_CHARM, HONEY_DAO_UNION])
+        expect(isHoneymoonExclusiveBlocked(10391, bothDao)).toBe(false) // 悟得后放行
+        expect(isHoneymoonExclusiveBlocked(11123, bothDao)).toBe(true)
+    })
+
     test('挡劫目录覆盖 10391~10408 共 18 个原版劫节点，且与原版 branch 成功分支完全一致', () => {
         expect(Object.keys(honeymoonBypass).length).toBe(18)
         for (const [src, dst] of Object.entries(honeymoonBypass)) {
### packages/core/src/game.ts
diff --git a/packages/core/src/game.ts b/packages/core/src/game.ts
index 0828f91..ba6b3d1 100644
--- a/packages/core/src/game.ts
+++ b/packages/core/src/game.ts
@@ -1,5 +1,8 @@
 import type { Achievement, Event, Talent } from '@remake/data'
-import { ages, events as eventMap, AchievementOpportunity as Ao, isCultivationBlocked } from '@remake/data'
+import {
+    ages, events as eventMap, AchievementOpportunity as Ao,
+    isCultivationBlocked, isHoneymoonExclusiveBlocked,
+} from '@remake/data'
 import type { GameState, ProfileState } from './state'
 import { createState, nextProfile, propsEffect } from './state'
 import { summary as stateSummary } from './state'
@@ -88,7 +91,8 @@ export function next(
     }
     for (const level of events) {
         const filtered = level.filter(([e]) =>
-            inMainPool(e) && !isCultivationBlocked(e, tr.state.events) && ec(e, tr.state, profile))
+            inMainPool(e) && !isCultivationBlocked(e, tr.state.events)
+            && !isHoneymoonExclusiveBlocked(e, tr.state.events) && ec(e, tr.state, profile))
         if (filtered.length < 1) continue
         // 时序闸门：delay 首年登记并挡下，cooldown 冷却中挡下。
         // 放在概率闸门之前——等待期的事件不掷概率骰、不记概率账。
### packages/core/src/relations.ts
diff --git a/packages/core/src/relations.ts b/packages/core/src/relations.ts
index f96597f..20891b4 100644
--- a/packages/core/src/relations.ts
+++ b/packages/core/src/relations.ts
@@ -2,6 +2,7 @@ import type { Event, EventFlavorTrack, RelationMemory } from '@remake/data'
 import {
     events, extendedEventWeights, FLAVOR_TRACK_LIST,
     isCultivationBlocked, inCultivation, annualIncome,
+    inHoneymoonExclusive, isHoneymoonExclusiveBlocked,
 } from '@remake/data'
 import type { TriggerResult } from './game'
 import { check as checkEvent } from './event'
@@ -150,6 +151,8 @@ function flavorCandidates(
         if (event.flavor !== track || event.NoRandom) continue
         // 3.12 修仙隔离：命中原版修仙锚点后，世俗自创风味不再进池
         if (isCultivationBlocked(id, state.events)) continue
+        // 合欢 18 岁入门后独占：所有风味/外部/风险轨一并退场
+        if (isHoneymoonExclusiveBlocked(id, state.events)) continue
         // 风味是一生的片段，不是年年重复的日常：触发过就永久退出本轨。
         if (state.events.has(id)) continue
         if (!checkEvent(id, state, profile)) continue
@@ -206,7 +209,8 @@ export function advanceRelations(
     // 3.14 身份薪俸：命中原版/既有身份锚点的人，在职年龄内每年往 F_CASH 计入年薪。
     // 复用 3.6 的 30 点兑 1 MNY 定标与同一本账，修仙后不发世俗薪俸；
     // 无锚点老局零移动，不掷骰、不读个人属性、不新增玩家决策点。
-    const salary = annualIncome(next.events, age, inCultivation(next.events))
+    const secular = inCultivation(next.events) || inHoneymoonExclusive(next.events)
+    const salary = annualIncome(next.events, age, secular)
     if (salary > 0) {
         next = produce(next, draft => {
             draft.flags.set('F_CASH', (draft.flags.get('F_CASH') ?? 0) + salary)
@@ -320,6 +324,7 @@ export function scanMilestone(
     const flat = createFlatState(state, profile)
     for (const [id, event] of events) {
         if (!event.milestone || state.events.has(id)) continue
+        if (isHoneymoonExclusiveBlocked(id, state.events)) continue
         if (!checkEvent(id, state, profile)) continue
         if (event.include && !checkCondition(flat, event.include)) continue
         // grade 越大优先级越高；同级取先遇到的（插入顺序稳定）
### packages/core/src/honeymoon.spec.ts
diff --git a/packages/core/src/honeymoon.spec.ts b/packages/core/src/honeymoon.spec.ts
index 75a5ca0..2b00eeb 100644
--- a/packages/core/src/honeymoon.spec.ts
+++ b/packages/core/src/honeymoon.spec.ts
@@ -2,12 +2,13 @@ import { expect, test, describe } from 'bun:test'
 import { enableMapSet, produce } from 'immer'
 import {
     F_HONEY, HONEY_18_MALE, HONEY_18_FEMALE, HONEY_DAO_CHARM, HONEY_DAO_UNION,
-    HONEY_ENTER, AchievementOpportunity as Ao,
+    HONEY_ENTER, HONEY_TRIAL, HONEY_DEATH_GUARD, AchievementOpportunity as Ao,
 } from '@remake/data'
-import { exclude } from './game'
+import { exclude, next } from './game'
 import { createState } from './state'
 import { trigger as etr } from './event'
 import { trigger as atr } from './achievement'
+import { seedRandom } from '@remake/vitex'
 enableMapSet()
 
 const profile = {
@@ -71,4 +72,63 @@ describe('合欢传承端到端（天赋门 / 采补账本 / 挡劫目录）', (
         expect(r.triggers).toContain(10000)
         expect(r.state.flags.size).toBe(0)
     })
+
+    test('18 岁入门后独占：主池 / 风味轨 / 大事扫描只剩合欢本线与 500 岁渡劫链', () => {
+        const rng = seedRandom('honey-exclusive')
+        const chanceRng = seedRandom('honey-exclusive:chance')
+        const timingRng = seedRandom('honey-exclusive:timing')
+        const flavorRng = seedRandom('honey-exclusive:flavor')
+        const prof: typeof profile = { times: 0, talents: new Set(), events: new Set(), achievements: new Set() }
+        let s = createState(allocation, [9333])
+        let entered = false
+        for (let guard = 0; guard < 600; guard++) {
+            const r = next(s, prof, rng, chanceRng, timingRng, flavorRng)
+            if (r.events.includes(HONEY_18_MALE) || r.events.includes(HONEY_18_FEMALE)) entered = true
+            if (entered) {
+                const alien = r.events.filter(e =>
+                    !(e >= 54055 && e <= 54100) && e !== 10000 && e !== 10346 && !(e >= 10391 && e <= 10409),
+                )
+                expect(alien).toEqual([])
+            }
+            s = r.state
+            if (r.end) break
+        }
+        expect(entered).toBe(true)
+        expect(s.events.has(HONEY_TRIAL)).toBe(true)
+        expect(s.events.has(10409)).toBe(true)
+    })
+
+    test('雷劫回原版 500 岁：100 岁只到上界入口；500 岁才走 54100 -> 10391 -> 10409', () => {
+        const rng = seedRandom('honey-age')
+        const chanceRng = seedRandom('honey-age:chance')
+        const timingRng = seedRandom('honey-age:timing')
+        const flavorRng = seedRandom('honey-age:flavor')
+        const prof: typeof profile = { times: 0, talents: new Set(), events: new Set(), achievements: new Set() }
+        let s = createState(allocation, [9333])
+        let thunderAge = -1
+        for (let guard = 0; guard < 600; guard++) {
+            const r = next(s, prof, rng, chanceRng, timingRng, flavorRng)
+            if (r.events.includes(10391)) thunderAge = r.age
+            if (r.age === 100) expect(r.events).not.toContain(10391)
+            s = r.state
+            if (r.end) break
+        }
+        expect(thunderAge).toBe(500)
+        expect(s.events.has(10409)).toBe(true)
+    })
+
+    test('死亡封死：出现过「你死了」(10000) 后，合欢词条不再进池', () => {
+        const s = produce(createState(allocation, [9333]), draft => {
+            draft.events.add(10000)
+            draft.events.add(HONEY_18_MALE)
+        })
+        const rng = seedRandom('honey-death')
+        const chanceRng = seedRandom('honey-death:chance')
+        const timingRng = seedRandom('honey-death:timing')
+        const flavorRng = seedRandom('honey-death:flavor')
+        const prof: typeof profile = { times: 0, talents: new Set(), events: new Set([10000]), achievements: new Set() }
+        const r = next(s, prof, rng, chanceRng, timingRng, flavorRng)
+        expect(r.events.every(e => !(e >= 54055 && e <= 54100))).toBe(true)
+        expect(HONEY_DEATH_GUARD).toBe('EVT![10000]')
+    })
 })

## 2026-12-26 10:45 · 合欢传承：橙色天赋 9333 + 人间/上界平行支线 + 两大道挡劫

> 用户拍板：「b吧，那个空的是故意空的，写的太烂了，不要，然后可以写数值了，你表里的数值几十几十的加，而且人间和上界加的都一样，不合理，我说了，你人间模仿炼气，锻体，上界模仿排除杂质的数值」「开始做吧」。
>
> 选址 B：保持 `9333` 与 `1048` 双向互斥，悟得魅惑大道 + 合欢大道后给原版 `10391~10408` 加目录化额外通过路径，原版 STR 阈值 / 20381 / SPR>10 照旧生效，终点复用原版 `10409` 飞升。

- 唯一真相源：`packages/data/src/honeymoon.ts` 一处登记天赋、45 条事件、权重、采补账本、两大道、挡劫映射与白名单，其余全部派生；新增/改词条只改 `honeymoonSpecs` 一处，撞号 / 映射漂移 / 账本不一致 / 双重记账 / 变量括号不配对 / 漏挂 9333 由 `validateHoneymoonCatalog` 拦下。
- 玩法与红线：18 岁按出生性别自动走 `54055` / `54056`（玩家不做选择）；人间骨架照原版 `10324` 练气 STR+1 / `10336` 锻体 STR+2，上界照 `40002` 排出凡胎杂质 STR+5，人间/上界骨架与插入词条一律 LIF 0（仅 18 岁入门 +3、两条大道与 100 岁入口 +5/+10、天赋本体 +2 含寿命）；人间重复骨架高权重、低频插入 `cooldown` 可重复（非一生一次）；100 岁 `54099` 才开上界入口；成就仅 1129 百人斩（`F_HONEY>=100`）、1130 合欢飞升（`TLT?[9333]&EVT?[10409]`）；`{A/B/C}` 按出生性别确定性填词，不掷骰、不新增决策点；普通局零感知。
- 实测证据（100 局固定种子 `honey-0..99`，锁定 9333，四流）：`F_HONEY` 均值 112.1、百人斩 78/100、两大道 15/100、原版 `10409` 飞升 61/100（其中 15 局走挡劫、46 局走原版 STR 阈值）、18 岁两版 100/100、`1048` 0/100；`F_HONEY` 分布 [0-49]=0 / [50-99]=22 / [100-149]=77 / [150-199]=1。
- 兼容底线（硬证据）：固定种子 20261203 起四流 200 局 SHA256，禁用合欢目录精确回到改造前 HEAD `fa53a7c28e7b53fdfbad07d72c5f3a0cd483ea7305d69b766322a0909f7cfaed`（逐字节一致），启用后 `6ce2ab7a651f83cb18835dabbdad38fa42d803981fc23aa8f684ee9b28dca31b`；原版 6 张快照零 diff；347 项核心/数据测试 + 12 项 Web 测试全过，typecheck / lint / build:web / build:single 全绿。
- 交付同步：单文件 `人生重开模拟器.html` 重建；`人生模拟器词条总表.xlsx` 同步到 472 事件 / 35 天赋 / 187 成就 / 299 权重。

- 改动前后原文（一字不改，按文件列出）:
### apps/web/src/containers/Play.tsx
diff --git a/apps/web/src/containers/Play.tsx b/apps/web/src/containers/Play.tsx
index a241eff..31d1aa7 100644
--- a/apps/web/src/containers/Play.tsx
+++ b/apps/web/src/containers/Play.tsx
@@ -2,7 +2,7 @@ import { useState, useRef, useCallback, useMemo } from 'react'
 import { useLayoutEffect, useEffect } from 'react'
 import { useNext, useGotoSummary, type Log } from '@remake/hooks'
 import { useJudge } from '@/hooks/judge'
-import { achievements, events, talents } from '@remake/data'
+import { achievements, events, talents, resolveHoneymoonText } from '@remake/data'
 import { properties } from '@remake/data/etc/display'
 import { AutoInterval, RevealInterval } from '@/config'
 import { advanceReveal, hasPendingLines } from '@/hooks/reveal'
@@ -43,6 +43,9 @@ export function buildLines(log: Log, index: number): LogLine[] {
             event = format(event, g)
             if (i === last && postEvent) postEvent = format(postEvent, g)
         }
+        const gender = log.gender ?? 'other'
+        event = resolveHoneymoonText(event, gender, id, log.age)
+        if (i === last && postEvent) postEvent = resolveHoneymoonText(postEvent, gender, id, log.age)
         lines.push({ grade, text: event })
         if (i === last && postEvent) lines.push({ grade, text: postEvent })
     })
### packages/core/src/event.ts
diff --git a/packages/core/src/event.ts b/packages/core/src/event.ts
index 19473e5..f4f792b 100644
--- a/packages/core/src/event.ts
+++ b/packages/core/src/event.ts
@@ -1,6 +1,7 @@
 import {
     type Event, events, suppressedEvents, eventAddenda,
     careerLedger, careerPromotionLedger, careerSetbackLedger,
+    honeymoonLedger, honeymoonBypass, HONEY_BYPASS_CONDITION, F_HONEY,
 } from '@remake/data'
 import type { Properties, GameState, ProfileState } from './state'
 import { propsEffect, createFlatState } from './state'
@@ -94,6 +95,9 @@ function triggerCore(
             draft.flags.set('F_CASH', (draft.flags.get('F_CASH') ?? 0) + setback.cash)
             draft.flags.set('F_HEALTH', (draft.flags.get('F_HEALTH') ?? 0) + setback.health)
         }
+        // 合欢传承采补计数账本：按事件 ID 查唯一目录，挂在结算层（与职业账本同构）。
+        const honey = honeymoonLedger[eventId]
+        if (honey) draft.flags.set(F_HONEY, (draft.flags.get(F_HONEY) ?? 0) + honey)
         if (!effect) return
         // 通用状态账本：先覆盖再增减，与属性 set / effect 的语义一致。
         // 只写 F_ 前缀的键，其他键由数据校验层拦下。
@@ -130,6 +134,18 @@ function triggerCore(
     const flatState = createFlatState(newState, profile)
     const notes: string[] = []
 
+    // 合欢传承挡劫目录：悟得魅惑大道+合欢大道时，给原版劫节点加一条额外通过路径。
+    // 原版 branch 一个字不改；普通局不持有 9333，零影响。
+    const bypass = honeymoonBypass[eventId]
+    if (bypass !== undefined && checkCondition(flatState, HONEY_BYPASS_CONDITION)) {
+        const result = trigger(bypass, newState, profile, chanceRng)
+        return {
+            state: result.state,
+            triggers: [eventId, ...result.triggers],
+            notes: result.notes,
+        }
+    }
+
     // 结果互斥组：同 group 的分支共掷一次骰，chance 当组内份额，只走命中的那一条。
     // 与事件层 chanceGroup 对称——一个管「一个事件的结果之间」，一个管「事件之间」。
     // 判定顺序：先按原顺序找出第一个条件命中的组，整组掷一次；组内全不中（份额不足 100）
### packages/data/src/cultivation.ts
diff --git a/packages/data/src/cultivation.ts b/packages/data/src/cultivation.ts
index df32d6f..dfb903d 100644
--- a/packages/data/src/cultivation.ts
+++ b/packages/data/src/cultivation.ts
@@ -14,6 +14,7 @@
  * 不改结算规则；普通局（未命中锚点）零影响，同种子哈希不变。
  */
 import type { Event } from './event.types'
+import { honeymoonCompatibleEvents } from './honeymoon'
 
 /** 原版修仙主线锚点：只借 EVT 当开关，原版词条本身零改动 */
 export const cultivationAnchors: readonly Event['id'][] = [
@@ -34,6 +35,7 @@ export const cultivationAnchors: readonly Event['id'][] = [
 export const cultivationCompatibleEvents: readonly Event['id'][] = [
     52723, // 诺贝尔炸药修行（EVT?[52721] & EVT?[10345,10361,40010,40028]）
     52724, // 炸药炸死筑基修士（EVT?[52723]）
+    ...honeymoonCompatibleEvents, // 合欢传承自创支线（派生自唯一目录）
 ]
 
 /** 自创词条起始 ID：原版词条永不被屏蔽 */
### packages/data/src/extensions.ts
diff --git a/packages/data/src/extensions.ts b/packages/data/src/extensions.ts
index 5adda81..176f7cb 100644
--- a/packages/data/src/extensions.ts
+++ b/packages/data/src/extensions.ts
@@ -27,6 +27,9 @@ import { incomeBonusEvents, incomeBonusWeights } from './income'
 import {
     attributeForkEvents, attributeForkEventWeights, attributeForkAchievements,
 } from './branch'
+import {
+    honeymoonTalent, honeymoonEvents, honeymoonEventWeights, honeymoonAchievements,
+} from './honeymoon'
 
 /**
  * 原版事件搬入风味轨：2026-12-12 新红线后此表**永久留空**。
@@ -94,6 +97,7 @@ export const extendedTalents: Talent[] = [
     // replacement 是现成的盲盒机制，抽到 9332 时自动补一张 1010，
     // 原版词条零改动。天龙人本身仍可单独出现，不影响原有北京户口线。
     { id: 9332, name: '红的传承', description: '快乐+5。家里有些事，不必说得太明白', grade: 3, max: 1, effect: { SPR: 5 }, replacement: { talent: [[1010, 1]] }, exclude: [1012, 1013, 1014] },
+    honeymoonTalent, // 合欢传承：唯一目录派生，与 1048 双向互斥
 ]
 
 /** 扩展事件：ID 从 50000 开始，grade 0 为普通、1+ 为稀有 */
@@ -2803,7 +2807,7 @@ const addendumEvents: Event[] = [
         NoRandom: true,
     },
 ]
-extendedEvents.push(...addendumEvents)
+extendedEvents.push(...addendumEvents, ...honeymoonEvents)
 
 export const eventAddenda: Partial<Record<Event['id'], readonly EventAddendum[]>> = {
     // 已得癌的人抽到「癌症被攻克」：追加劫后余生。
@@ -3170,6 +3174,8 @@ export const extendedEventWeights: Map<number, number> = new Map([
     ...attributeForkEventWeights,
     // 3.14 身份津贴权重：由 income.ts 目录派生。
     ...incomeBonusWeights,
+    // 合欢传承：由 honeymoon.ts 唯一目录派生。
+    ...honeymoonEventWeights,
 ])
 
 /**
@@ -3332,6 +3338,8 @@ export const extendedAchievements: Achievement[] = [
     { id: 1074, name: '慢慢好了', description: '康复后年年复查', grade: 2, condition: 'EVT?[53870]', hide: false, opportunity: AchievementOpportunity.Trajectory },
     { id: 1075, name: '没留住', description: '还是到了晚期', grade: 3, condition: 'EVT?[53871]', hide: true, opportunity: AchievementOpportunity.Trajectory },
     { id: 1076, name: '那段时间', description: '碰过不该碰的，后来戒了', grade: 2, condition: 'EVT?[53872]', hide: false, opportunity: AchievementOpportunity.Trajectory },
+    // 合欢传承：仅百人斩、合欢飞升两条，由唯一目录派生。
+    ...honeymoonAchievements,
 ]
 
 /* ------------------------------------------------------------------ *
@@ -3348,3 +3356,4 @@ export const extendedAchievements: Achievement[] = [
  * F_CASH 会双重加薪，故第一层不碰收支/健康两本账，避免破坏数值平衡。
  * ------------------------------------------------------------------ */
 export { careerLedger } from './career'
+export { honeymoonLedger, honeymoonBypass, HONEY_BYPASS_CONDITION, F_HONEY } from './honeymoon'
### packages/data/src/index.ts
diff --git a/packages/data/src/index.ts b/packages/data/src/index.ts
index f2c41a0..fe23aac 100644
--- a/packages/data/src/index.ts
+++ b/packages/data/src/index.ts
@@ -59,6 +59,14 @@ import {
     incomeBonusEvents, incomeBonusWeights,
     buildIncomeBonusEvents, buildIncomeBonusWeights, validateIncomeTiers,
 } from './income'
+import {
+    HONEY_TALENT_ID, F_HONEY, HONEY_18_MALE, HONEY_18_FEMALE,
+    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_BYPASS_CONDITION,
+    honeymoonBypass, honeymoonLedger, honeymoonCompatibleEvents,
+    honeymoonTalent, honeymoonEvents, honeymoonEventWeights, honeymoonAchievements,
+    validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
+    type HoneyGender,
+} from './honeymoon'
 
 for (const talent of extendedTalents) {
     if (!talentMap.has(talent.id)) talentMap.set(talent.id, talent)
@@ -130,6 +138,12 @@ export const specialThanks = specialThanksMap
 export const talents = talentMap
 export {
     suppressedEvents, extendedEventWeights, eventAddenda,
+    HONEY_TALENT_ID, F_HONEY, HONEY_18_MALE, HONEY_18_FEMALE,
+    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_BYPASS_CONDITION,
+    honeymoonBypass, honeymoonLedger, honeymoonCompatibleEvents,
+    honeymoonTalent, honeymoonEvents, honeymoonEventWeights, honeymoonAchievements,
+    validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
+    type HoneyGender,
     careerLedger, careerKinds, careerName,
     careerPromotionLedger, careerPromotionEvents, buildCareerPromotionLedger, buildCareerPromotionEvents,
     careerSetbackLedger, careerSetbackEvents, careerSetbackWeights, careerSetbackSuppression,
### packages/hooks/src/play.ts
diff --git a/packages/hooks/src/play.ts b/packages/hooks/src/play.ts
index 8e55f73..a3dfaad 100644
--- a/packages/hooks/src/play.ts
+++ b/packages/hooks/src/play.ts
@@ -5,7 +5,7 @@ import { useTalentReset, useAllocReset } from '.'
 import { useRng, useChanceRng, useTimingRng, useFlavorRng, useResetRng } from './seed'
 import { start, next, summary, end } from '@remake/core'
 import type { GameState, Properties, NextResult } from '@remake/core'
-import type { Talent } from '@remake/data'
+import { genderFromEvents, type HoneyGender, type Talent } from '@remake/data'
 
 export enum Step {
     Idle = 'idle',
@@ -28,6 +28,8 @@ export enum Mode {
 
 export type Log = Omit<NextResult, 'state'> & {
     props: Omit<Properties, 'age'>
+    /** 出生性别旗标，供 {A/B/C} 变量自动填词，不新增玩家决策点 */
+    gender?: HoneyGender
 }
 
 export const modeAtom = atom<Mode>(Mode.Classic)
@@ -129,7 +131,7 @@ export const useNext = () => {
         const { state: s, ...result } = next(state, profile, rng, chanceRng, timingRng, flavorRng)
         setState(s)
         const { age, ...props } = s.props.current
-        const log = { ...result, props }
+        const log = { ...result, props, gender: genderFromEvents(s.events) }
         setLogs(prev => [...prev, log])
         if (s.life <= 0) {
             endRef.current = true
### packages/data/src/honeymoon.ts（新增，全文）
+/**
+ * 合欢传承目录 —— 天赋 9333、采补账本、挡劫条件、事件与成就的唯一真相源。
+ *
+ * 设计红线：
+ * - 原版词条一字不改（法则一）；本线是挂在 9333 上的自创平行支线，与 1048 双向互斥。
+ * - 玩家不做选择：18 岁交合按出生性别自动分流，人间/上界词条全靠属性与条件自动推进。
+ * - 人间数值照 10324 练气 STR+1 / 10336 锻体 STR+2，上界照 40002 排出凡胎杂质 STR+5；
+ *   概率列全 100（接入时不写 chance 字段），不额外消耗 :chance 随机流。
+ * - 挡劫按目录化「额外通过路径」挂在原版 10391 / 10392~10400 / 10402~10408 上，
+ *   仅在悟得魅惑大道 + 合欢大道时生效；原版 STR 阈值、20381、SPR>10 全部照旧。
+ * - 新增/修改词条只改本文件的 specs 一处，权重、账本、修仙白名单、自检全部派生。
+ */
+import type { Event } from './event.types'
+import type { Talent } from './talent.types'
+import { AchievementOpportunity, type Achievement } from './achievement.types'
+
+export const HONEY_TALENT_ID = 9333
+export const F_HONEY = 'F_HONEY'
+export const HONEY_18_MALE = 54055
+export const HONEY_18_FEMALE = 54056
+export const HONEY_DAO_CHARM = 54097
+export const HONEY_DAO_UNION = 54098
+export const HONEY_ENTER = 54099
+
+/** 挡劫额外通过路径的启用条件：两大道都悟得 */
+export const HONEY_BYPASS_CONDITION =
+    'TLT?[9333]&EVT?[54097,54098]'
+
+/** 挡劫目录：原版劫节点 → 通过后的下一节点（自检核对与原版 branch 成功分支一致） */
+export const honeymoonBypass: Readonly<Record<number, number>> = {
+    10391: 10392,
+    10392: 10393, 10393: 10394, 10394: 10395, 10395: 10396,
+    10396: 10397, 10397: 10398, 10398: 10399, 10399: 10400, 10400: 10401,
+    10401: 10402, 10402: 10403, 10403: 10404, 10404: 10405,
+    10405: 10406, 10406: 10407, 10407: 10408, 10408: 10409,
+}
+
+export const honeymoonTalent: Talent = {
+    id: HONEY_TALENT_ID,
+    name: '合欢传承',
+    description: '夜半有神人自荐枕席，授你《阳男姹女极乐妙法》；十八岁破身，此后以胴体为炉鼎，采补入道。',
+    grade: 3,
+    max: 1,
+    exclude: [1048],
+    effect: { CHR: 2, SPR: 2, LIF: 2 },
+}
+
+export const honeymoonAchievements: Achievement[] = [
+    { id: 1129, name: '百人斩', description: '帐前不曾虚度', grade: 3,
+        condition: 'F_HONEY>=100', hide: false, opportunity: AchievementOpportunity.Trajectory },
+    { id: 1130, name: '合欢飞升', description: '雷火不焚，携千万炉鼎上青天', grade: 3,
+        condition: 'TLT?[9333]&EVT?[10409]', hide: false, opportunity: AchievementOpportunity.Trajectory },
+]
+
+type HoneySpec = {
+    readonly event: Event
+    readonly weight: number
+    readonly honey: number
+}
+
+/** 唯一真相源：新增词条只在这里加一行，下游权重 / 账本 / 白名单自动派生 */
+const honeymoonSpecs: readonly HoneySpec[] = [
+    {
+        event: {
+        id: 54055, grade: 3,
+        event: "十八岁生日那夜，素衣女子自称被追杀合欢宗圣女,强迫你双修。她握住你的手贴上自己腰窝，教你把一息阳气渡进她丹田，一遍遍，直到云雨都走成了周天。\n你破了童子身,,感到交合的美妙。在一阵香艳气氛里,你学会了合欢宗至高功法《阳男姹女极乐妙法》",
+        postEvent: "你踏上了合欢的道途,肩负复兴合欢宗的使命。`自那夜起，你越发喜欢这种让人舒服的功法。`",
+        effect: { STR: 3, INT: 3, CHR: 3, SPR: 2, LIF: 3 },
+        include: "TLT?[9333]&AGE>=18&AGE<19&EVT?[10001,10111]&EVT![54055,54056]",
+        milestone: true,
+        },
+        weight: 1000,
+        honey: 1,
+    },
+    {
+        event: {
+        id: 54056, grade: 3,
+        event: "十八岁及笄，夜里来了个不相识的男子，说你天生是合欢圣体。他强迫把你抱上床，抵着檀口渡进一口暖气，教你如何在喘息里反采元阳，一节节把气海撑开。\n你破处了,感到交合的美妙。在一阵香艳气氛里,你学会了合欢宗至高功法《阳男姹女极乐妙法》",
+        postEvent: "你踏上了合欢的道途,肩负复兴合欢宗的使命。`此后每逢月圆，你都记得那句：合欢不老。`",
+        effect: { STR: 3, INT: 3, CHR: 4, SPR: 2, LIF: 3 },
+        include: "TLT?[9333]&AGE>=18&AGE<19&EVT?[10002,10110,10111]&EVT![54055,54056]",
+        milestone: true,
+        },
+        weight: 1000,
+        honey: 1,
+    },
+    {
+        event: {
+        id: 54057, grade: 0,
+        event: "你凭借《阳男姹女极乐妙法》,交了个{炮友/炉鼎},采得越来越顺手。",
+        postEvent: "气海涨了一分。",
+        effect: { STR: 1, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 1000,
+        honey: 2,
+    },
+    {
+        event: {
+        id: 54058, grade: 0,
+        event: "你与{她/他}对坐合体,一息一息地渡。",
+        postEvent: "天亮时,对方脸色白了一层。",
+        effect: { STR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 800,
+        honey: 2,
+    },
+    {
+        event: {
+        id: 54059, grade: 0,
+        event: "{雨夜/停电夜/出租屋},你在床上行《阳男姹女极乐妙法》。",
+        postEvent: "云散时,周天又紧了一圈。",
+        effect: { STR: 2, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 600,
+        honey: 2,
+    },
+    {
+        event: {
+        id: 54060, grade: 0,
+        event: "炉鼎换了一个,你已记不清是第几炉。",
+        postEvent: "新来的这个比上一个更听话。",
+        effect: { STR: 1, CHR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 600,
+        honey: 2,
+    },
+    {
+        event: {
+        id: 54061, grade: 0,
+        event: "你放慢呼吸,等{她/他}攀上肩头再收功。",
+        postEvent: "这一炉采得比上一炉足。",
+        effect: { STR: 2, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 500,
+        honey: 2,
+    },
+    {
+        event: {
+        id: 54062, grade: 0,
+        event: "{女同事/邻居/陌生女子}自荐枕席,只求借你一分真阳。",
+        postEvent: "你允了,顺手收了她一缕阴息。",
+        effect: { STR: 1, CHR: 1, SPR: 1, MNY: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 500,
+        honey: 2,
+    },
+    {
+        event: {
+        id: 54063, grade: 0,
+        event: "合欢毕,你闭门把采来的气压实。",
+        postEvent: "皮肉底下,像有谁还留着余温。",
+        effect: { STR: 2, INT: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 200,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54064, grade: 0,
+        event: "你凭借自己的颜值,交了一个炮友,颜值{尚可/非凡/国色天香}",
+        effect: { STR: 2, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 1000,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54065, grade: 0,
+        event: "你整天都在{女人肚皮上/男人怀里}辗转",
+        effect: { STR: 2, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 1000,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54066, grade: 0,
+        event: "香艳的一年",
+        effect: { STR: 2, CHR: 2, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 1000,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54067, grade: 0,
+        event: "你今年{肏了很多女人/勾引了很多男人}",
+        effect: { STR: 2, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 1000,
+        honey: 4,
+    },
+    {
+        event: {
+        id: 54068, grade: 0,
+        event: "合体双修",
+        effect: { STR: 2, INT: 1, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 800,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54069, grade: 0,
+        event: "你的一个炮友自愿成为你的炉鼎",
+        effect: { STR: 1, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 800,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54070, grade: 0,
+        event: "你第一次和自己的妻子双修,感觉自己并不是很喜欢妻子",
+        effect: { STR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        },
+        weight: 600,
+        honey: 2,
+    },
+    {
+        event: {
+        id: 54071, grade: 0,
+        event: "富二代在酒吧拿钱砸你,说这桌的{女伴/男伴}今晚归他。{她/他}却端着酒坐到你这边。",
+        postEvent: "你没动手,只看了{她/他}一眼。酒劲散了,人也跟着你走了。",
+        effect: { STR: 3, CHR: 2, SPR: 2, MNY: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        cooldown: 18,
+        },
+        weight: 26,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54072, grade: 0,
+        event: "{女老板/男老板}把一条{皮带/领带}丢在桌上,说今晚照规矩来,谁都不许先求饶。",
+        postEvent: "你依言{跪下/俯身},收功时反倒把{她/他}的气采了个干净。",
+        effect: { STR: 3, CHR: 2, SPR: 2, MNY: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        cooldown: 25,
+        },
+        weight: 22,
+        honey: 4,
+    },
+    {
+        event: {
+        id: 54073, grade: 0,
+        event: "夜场认识的{姑娘/小伙}喜欢被{系上绳结/扣住手腕},越凶越安静。",
+        postEvent: "你照{她/他}的规矩收了功。临走时,{她/他}自己把奶子贴了上来。",
+        effect: { STR: 2, CHR: 1, SPR: 2 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        cooldown: 22,
+        },
+        weight: 20,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54074, grade: 0,
+        event: "酒会上{千金/少爷}被长辈逼着敬酒,一把把你拉到前面,说这是未婚夫。",
+        postEvent: "假戏一路做到车里,真气也顺势渡了过去。",
+        effect: { STR: 2, INT: 1, CHR: 2, SPR: 2, MNY: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        cooldown: 20,
+        },
+        weight: 20,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54075, grade: 0,
+        event: "{集团老板/富家少爷}开价一百万,要你陪{她/他}过周末。",
+        postEvent: "钱收了,气也采了。{她/他}说下周继续。",
+        effect: { STR: 2, CHR: 1, SPR: 2, MNY: 2 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        cooldown: 24,
+        },
+        weight: 18,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54076, grade: 0,
+        event: "{合租的警花/隔壁的富家子}一直当你是{老实人/良家子},直到半夜两个人偶然发生关系。",
+        effect: { STR: 3, CHR: 1, SPR: 2 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        cooldown: 28,
+        },
+        weight: 16,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54077, grade: 0,
+        event: "地下拳场赢了那场,{看台上的女人/看台上的男人}把外套丢给你,说今晚随便开价。",
+        postEvent: "你没要钱,只要了{她/他}。",
+        effect: { STR: 3, INT: 1, CHR: 1, SPR: 2, MNY: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        cooldown: 30,
+        },
+        weight: 14,
+        honey: 4,
+    },
+    {
+        event: {
+        id: 54078, grade: 0,
+        event: "酒吧散场,{黑丝秘书/西装少爷}在门口拦你,说车钥匙可以不要,只要你今晚。",
+        postEvent: "双方意义上的白嫖。丹田比钱包鼓。",
+        effect: { STR: 2, CHR: 1, SPR: 2 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        cooldown: 20,
+        },
+        weight: 14,
+        honey: 3,
+    },
+    {
+        event: {
+        id: 54079, grade: 0,
+        event: "霓虹太吵,你回住处照《阳男姹女极乐妙法》把气息压回丹田。",
+        postEvent: "门外高跟鞋声走远了,灯还亮着。",
+        effect: { STR: 2, INT: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
+        cooldown: 15,
+        },
+        weight: 8,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54080, grade: 0,
+        event: "上界{仙君/剑修/妖皇}点你侍寝,你顺手把{她/他}也收成了炉鼎。",
+        postEvent: "道侣的仙元渡来,玉牌归你掌。",
+        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 1000,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54081, grade: 0,
+        event: "你在灵脉洞府吐纳仙灵,顺带让侍鼎替你添了炉火。",
+        postEvent: "《合欢道典》自己翻了一页。",
+        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 800,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54082, grade: 0,
+        event: "新收的炉鼎跪在玉案下不敢抬头,契上按的是{她/他}的手印。",
+        postEvent: "你已记不清是第几炉。",
+        effect: { STR: 5, INT: 2, CHR: 2, SPR: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 600,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54083, grade: 0,
+        event: "合欢殿开席,满座都是来投道侣的,你只挑合眼缘的。",
+        postEvent: "席上有人问你收不收门人。",
+        effect: { STR: 5, INT: 2, CHR: 1, SPR: 2, MNY: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 600,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54084, grade: 0,
+        event: "{侍鼎/炉奴}替你添火,火到最旺时你让{她/他}退到幔后候着。",
+        postEvent: "炉鼎是炉,也是人。",
+        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 500,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54085, grade: 0,
+        event: "那位不肯低头的{剑修/仙君},被你以魅惑大道收进帐下。",
+        postEvent: "拔剑时还嘴硬,出殿时已唤你师尊。",
+        effect: { STR: 5, INT: 2, CHR: 1, SPR: 2 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 400,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54086, grade: 0,
+        event: "你闭关百年,把采来的仙息炼成道果。",
+        postEvent: "出关时侍鼎已换了两批。",
+        effect: { STR: 5, INT: 2, SPR: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 200,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54087, grade: 0,
+        event: "《合欢道典》又解一重,情与欲本是一炉。",
+        postEvent: "火候到了,分不清谁在采谁。",
+        effect: { STR: 5, INT: 3, CHR: 1, SPR: 2 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        },
+        weight: 150,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54088, grade: 0,
+        event: "上古合欢魔祖的遗府开门,你取了《欢欲道印》,顺手收了守阵的两个石女。",
+        postEvent: "出来时玉牌上多了一行你的道号。",
+        effect: { STR: 8, INT: 3, CHR: 3, SPR: 2, MNY: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        cooldown: 25,
+        },
+        weight: 30,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54089, grade: 0,
+        event: "天河宴上几位仙君拿道侣跟你赌,你回眸一笑,满座都输了。",
+        postEvent: "天明时赌注抬进洞府。九转灵药在左,人在右。",
+        effect: { STR: 6, INT: 2, CHR: 3, SPR: 2, MNY: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        cooldown: 20,
+        },
+        weight: 25,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54090, grade: 0,
+        event: "合欢宗长老赐你《乙字鼎令》,从此你可以自己立奴籍。",
+        postEvent: "来投帖的人排到山门外。你只收肯诚心修合欢道的。",
+        effect: { STR: 7, INT: 3, CHR: 2, SPR: 3, MNY: 1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        cooldown: 30,
+        },
+        weight: 22,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54091, grade: 0,
+        event: "妖族皇女化形来投,自请入帐为炉鼎,只求解一身血脉咒。",
+        postEvent: "解咒那夜,她把妖丹也一并交了出来。",
+        effect: { STR: 6, INT: 2, CHR: 3, SPR: 2 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        cooldown: 28,
+        },
+        weight: 20,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54092, grade: 0,
+        event: "一位闭关三百年的剑修找你论道,出殿时唤你师尊。",
+        postEvent: "他的剑意被你收进炉里,成了《合欢剑炉》的第一缕火。",
+        effect: { STR: 7, INT: 3, CHR: 3, SPR: 3 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        cooldown: 25,
+        },
+        weight: 18,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54093, grade: 0,
+        event: "仙市开仓,你买下一批战俘,亲手给他们刻了侍鼎的契。",
+        postEvent: "有人笑你铺张。你只道:缺的不是人,是肯听话的人。",
+        effect: { STR: 5, INT: 2, CHR: 2, SPR: 2, MNY: -1 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        cooldown: 22,
+        },
+        weight: 16,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54094, grade: 0,
+        event: "秘境里一尊上古采补大能要夺你道果,反被你采干净了。",
+        postEvent: "腕上浮出一道《反采》真印。",
+        effect: { STR: 8, INT: 3, CHR: 2, SPR: 3 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        cooldown: 35,
+        },
+        weight: 15,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54095, grade: 0,
+        event: "陨落仙帝的旧宠捧着秘库来换你一夜,你收了库房也收了她。",
+        postEvent: "库房归了宗门,人归了你的帐。",
+        effect: { STR: 6, INT: 2, CHR: 2, SPR: 3, MNY: 2 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        cooldown: 30,
+        },
+        weight: 12,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54096, grade: 0,
+        event: "你在《合欢碑》前坐了九十九年,起身时碑上多了一道纹。",
+        postEvent: "你终于悟了「情即道,欲即炉」。",
+        effect: { STR: 5, INT: 4, CHR: 1, SPR: 3 },
+        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
+        cooldown: 40,
+        },
+        weight: 10,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54097, grade: 3,
+        event: "你不必再主动采补了。只需回眸,便有{仙君/剑修/妖皇}自己解衣跪到帐前。",
+        postEvent: "你悟出了魅惑大道",
+        effect: { STR: 20, INT: 20, CHR: 5, SPR: 5, LIF: 5 },
+        include: "TLT?[9333]&AGE>=40&AGE<100&F_HONEY>=60",
+        exclude: 'EVT?[54097]',
+        },
+        weight: 600,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54098, grade: 3,
+        event: "那一夜你和{道侣/炉鼎}同时到了极乐,阴阳在丹田里合成一团光,屋瓦上落了细碎的雷。",
+        postEvent: "你悟出了合欢大道。",
+        effect: { STR: 50, INT: 50, CHR: 5, SPR: 10, LIF: 10 },
+        include: "TLT?[9333]&AGE>=50&AGE<100&F_HONEY>=100&EVT?[54097]",
+        exclude: 'EVT?[54098]',
+        },
+        weight: 900,
+        honey: 0,
+    },
+    {
+        event: {
+        id: 54099, grade: 3,
+        event: "百岁那年，你发现师尊也不过如此,当年的{他/她}已经是苟延残喘,{他/她}告诉你足够去上界闯荡了,在这之前要来一场最后的极乐",
+        postEvent: "你拢好衣襟，回想着自己在人间香艳的场面，向上界进发。",
+        effect: { STR: 10, INT: 10, CHR: 5, SPR: 5, LIF: 10 },
+        include: "TLT?[9333]&AGE>=100&AGE<101&EVT![54099]",
+        milestone: true,
+        branch: [{ condition: 'AGE>=100', event: 10391 }],
+        },
+        weight: 1000,
+        honey: 0,
+    }
+]
+
+export const honeymoonEvents: Event[] = honeymoonSpecs.map(s => s.event)
+export const honeymoonEventWeights: Map<number, number> = new Map(
+    honeymoonSpecs.map(s => [s.event.id, s.weight]),
+)
+/** 事件 → 采补计数（F_HONEY）增量；挂在引擎结算层，与职业账本同构 */
+export const honeymoonLedger: Readonly<Record<number, number>> = Object.fromEntries(
+    honeymoonSpecs.filter(s => s.honey !== 0).map(s => [s.event.id, s.honey]),
+)
+/** 合欢词条全部进修仙隔离白名单，避免命中修仙锚点后自创词条被误屏蔽 */
+export const honeymoonCompatibleEvents: readonly Event['id'][] = honeymoonSpecs.map(s => s.event.id)
+
+/** 出生性别旗标 → 变量填词用（照原版 10001/10002/10110/10111） */
+export type HoneyGender = 'male' | 'female' | 'other'
+export function genderFromEvents(triggered: ReadonlySet<number>): HoneyGender {
+    if (triggered.has(10001)) return 'male'
+    if (triggered.has(10002)) return 'female'
+    return 'other'
+}
+
+const FEMALE_MARKERS = ['她', '女', '姑娘', '千金', '妻', '姹女', '黑丝', '秘书', '圣女']
+const MALE_MARKERS = ['他', '男', '小伙', '少爷', '夫', '西装']
+const GENDER_PAIR = /[男女她他]/
+
+/**
+ * {A/B/C} 变量自动填词：不新增玩家决策点、不消耗任何 RNG 流。
+ * 男女对立的组按出生性别选；其余组由事件 ID + 年龄确定性取模，同种子同结果。
+ */
+export function resolveHoneymoonText(
+    text: string,
+    gender: HoneyGender,
+    eventId: number,
+    age: number,
+): string {
+    if (!text.includes('{')) return text
+    return text.replace(/\{([^{}]+)\}/g, (whole, raw: string) => {
+        const options = raw.split('/')
+        if (options.length < 2) return whole
+        const gendered = options.length === 2 && options.some(o => FEMALE_MARKERS.some(m => o.includes(m))) &&
+            options.some(o => MALE_MARKERS.some(m => o.includes(m)))
+        if (gendered) {
+            const firstIsFemale = FEMALE_MARKERS.some(m => options[0]!.includes(m))
+            if (gender === 'female') return firstIsFemale ? options[0]! : options[1]!
+            if (gender === 'male') return firstIsFemale ? options[1]! : options[0]!
+            return options[0]!
+        }
+        if (options.length === 2 && GENDER_PAIR.test(raw)) {
+            const firstIsFemale = FEMALE_MARKERS.some(m => options[0]!.includes(m))
+            if (gender === 'female') return firstIsFemale ? options[0]! : options[1]!
+            if (gender === 'male') return firstIsFemale ? options[1]! : options[0]!
+            return options[0]!
+        }
+        const hash = (eventId * 31 + age * 17 + options.length * 7) % options.length
+        return options[hash]!
+    })
+}
+
+/** 目录自检：撞号 / 挡劫映射漂移 / 账本与词条一致 / 与 1048 互斥 */
+export function validateHoneymoonCatalog(
+    knownEvents: ReadonlyMap<number, Event> = new Map(),
+    knownTalents: ReadonlySet<number> = new Set(),
+    knownAchievements: ReadonlySet<number> = new Set(),
+): string[] {
+    const issues: string[] = []
+    const ids = new Set<number>()
+    for (const s of honeymoonSpecs) {
+        const e = s.event
+        if (ids.has(e.id)) issues.push(`合欢事件 ${e.id} 撞号`)
+        ids.add(e.id)
+        if (e.id < 50000) issues.push(`合欢事件 ${e.id} 不在扩展段`)
+        if (s.weight <= 0) issues.push(`合欢事件 ${e.id} 权重非正`)
+        if ((honeymoonLedger[e.id] ?? 0) !== s.honey)
+            issues.push(`合欢事件 ${e.id} 账本与 specs 不一致`)
+        if (e.effect?.flags?.F_HONEY !== undefined)
+            issues.push(`合欢事件 ${e.id} 重复在 effect.flags 写 F_HONEY（会双重记账）`)
+        // 变量口径自检：花括号必须成对闭合
+        const opens = (e.event.match(/\{/g) ?? []).length
+        const closes = (e.event.match(/\}/g) ?? []).length
+        if (opens !== closes) issues.push(`合欢事件 ${e.id} 变量括号不配对`)
+        if (e.include && !e.include.includes('TLT?[9333]'))
+            issues.push(`合欢事件 ${e.id} 未挂 9333 天赋门`)
+        if (knownEvents.size && knownEvents.has(e.id) && !ids.has(e.id))
+            issues.push(`合欢事件 ${e.id} 与原版/扩展撞号`)
+    }
+    for (const id of [HONEY_18_MALE, HONEY_18_FEMALE, HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER]) {
+        if (!ids.has(id)) issues.push(`合欢锚点事件 ${id} 缺失`)
+    }
+    if (honeymoonTalent.exclude?.includes(1048) !== true)
+        issues.push('9333 未与 1048 互斥')
+    if (knownTalents.size && !knownTalents.has(1048))
+        issues.push('互斥目标 1048 不存在于天赋表')
+    const ownAchievements = new Set(honeymoonAchievements.map(a => a.id))
+    for (const a of honeymoonAchievements) {
+        if (knownAchievements.size && knownAchievements.has(a.id) && !ownAchievements.has(a.id))
+            issues.push(`合欢成就 ${a.id} 撞号`)
+    }
+    // 挡劫映射必须与原版 branch 成功分支首条一致（防原版改动导致漂移）
+    for (const [src, dst] of Object.entries(honeymoonBypass)) {
+        const orig = knownEvents.get(Number(src))
+        if (orig && orig.branch?.[0]?.event !== dst)
+            issues.push(`挡劫映射 ${src}->${dst} 与原版成功分支不符`)
+    }
+    return issues
+}
### packages/data/src/honeymoon.spec.ts（新增，全文）
+import { expect, test, describe } from 'bun:test'
+import baseEvents from '../dist/event'
+import baseTalents from '../dist/talent'
+import baseAchievements from '../dist/achievement'
+import { extendedEvents, extendedEventWeights, extendedTalents, extendedAchievements } from './extensions'
+import { cultivationCompatibleEvents } from './cultivation'
+import {
+    HONEY_TALENT_ID, HONEY_18_MALE, HONEY_18_FEMALE,
+    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_BYPASS_CONDITION,
+    honeymoonEvents, honeymoonEventWeights, honeymoonLedger, honeymoonCompatibleEvents,
+    honeymoonTalent, honeymoonAchievements, honeymoonBypass,
+    validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
+} from './honeymoon'
+
+describe('合欢传承目录（唯一真相源，漏改报错）', () => {
+    test('当前目录合法：撞号 / 挡劫映射 / 账本 / 天赋门全部自检通过', () => {
+        expect(validateHoneymoonCatalog(
+            new Map(baseEvents),
+            new Set(baseTalents.keys()),
+            new Set(baseAchievements.keys()),
+        )).toEqual([])
+    })
+
+    test('45 条事件、权重、账本、修仙白名单全部从 specs 派生且并入事件库', () => {
+        expect(honeymoonEvents.length).toBe(45)
+        for (const e of honeymoonEvents) {
+            expect(extendedEvents.some(x => x.id === e.id)).toBe(true)
+            expect(extendedEventWeights.get(e.id)).toBe(honeymoonEventWeights.get(e.id))
+            expect(honeymoonCompatibleEvents).toContain(e.id)
+            expect(cultivationCompatibleEvents).toContain(e.id)
+        }
+        expect(extendedTalents.some(t => t.id === HONEY_TALENT_ID)).toBe(true)
+        for (const a of honeymoonAchievements) {
+            expect(extendedAchievements.some(x => x.id === a.id)).toBe(true)
+        }
+        expect(Object.keys(honeymoonLedger).length).toBeGreaterThan(20)
+        expect(honeymoonAchievements.length).toBe(2)
+    })
+
+    test('18 岁两版固定 18 岁、按出生旗标互斥、大事强制触发', () => {
+        const m = honeymoonEvents.find(e => e.id === HONEY_18_MALE)!
+        const f = honeymoonEvents.find(e => e.id === HONEY_18_FEMALE)!
+        expect(m.milestone).toBe(true)
+        expect(f.milestone).toBe(true)
+        expect(m.include).toContain('AGE>=18&AGE<19')
+        expect(f.include).toContain('AGE>=18&AGE<19')
+        expect(m.include).toContain('EVT?[10001,10111]')
+        expect(f.include).toContain('EVT?[10002,10110,10111]')
+        expect(m.include).toContain(`EVT![${HONEY_18_MALE},${HONEY_18_FEMALE}]`)
+        expect(f.include).toContain(`EVT![${HONEY_18_MALE},${HONEY_18_FEMALE}]`)
+        expect(honeymoonLedger[HONEY_18_MALE]).toBe(1)
+        expect(honeymoonLedger[HONEY_18_FEMALE]).toBe(1)
+        expect(m.effect?.flags).toBeUndefined()
+    })
+
+    test('量纲分层：人间照练气/锻体 STR+1~2，上界照排出杂质 STR+5；插入清单带 cooldown', () => {
+        const earth = honeymoonEvents.filter(e => e.id >= 54057 && e.id <= 54070)
+        const earthInsert = honeymoonEvents.filter(e => e.id >= 54071 && e.id <= 54079)
+        const upper = honeymoonEvents.filter(e => e.id >= 54080 && e.id <= 54087)
+        const upperInsert = honeymoonEvents.filter(e => e.id >= 54088 && e.id <= 54096)
+        expect(earth.length).toBe(14)
+        expect(earthInsert.length).toBe(9)
+        expect(upper.length).toBe(8)
+        expect(upperInsert.length).toBe(9)
+        for (const e of earth) expect(e.effect?.STR).toBeLessThanOrEqual(2)
+        for (const e of earthInsert) {
+            expect(e.effect?.STR).toBeLessThanOrEqual(3)
+            expect(e.cooldown).toBeGreaterThan(0)
+            expect(e.event).not.toContain('EVT?[')
+        }
+        for (const e of upper) expect(e.effect?.STR).toBe(5)
+        for (const e of upperInsert) {
+            expect(e.effect?.STR).toBeGreaterThanOrEqual(5)
+            expect(e.cooldown).toBeGreaterThan(0)
+        }
+        for (const e of [...earth, ...earthInsert, ...upper, ...upperInsert]) {
+            expect(e.chance).toBeUndefined()
+            expect(e.include).toContain('TLT?[9333]')
+        }
+    })
+
+    test('两条大道与 100 岁上界入口：悟道条件与挡劫门一致', () => {
+        const charm = honeymoonEvents.find(e => e.id === HONEY_DAO_CHARM)!
+        const union = honeymoonEvents.find(e => e.id === HONEY_DAO_UNION)!
+        const enter = honeymoonEvents.find(e => e.id === HONEY_ENTER)!
+        expect(charm.include).toContain('F_HONEY>=60')
+        expect(union.include).toContain('F_HONEY>=100')
+        expect(union.include).toContain(`EVT?[${HONEY_DAO_CHARM}]`)
+        expect(enter.milestone).toBe(true)
+        expect(enter.branch?.[0]?.event).toBe(10391)
+        expect(HONEY_BYPASS_CONDITION).toBe('TLT?[9333]&EVT?[54097,54098]')
+    })
+
+    test('挡劫目录覆盖 10391~10408 共 18 个原版劫节点，且与原版 branch 成功分支完全一致', () => {
+        expect(Object.keys(honeymoonBypass).length).toBe(18)
+        for (const [src, dst] of Object.entries(honeymoonBypass)) {
+            const orig = baseEvents.get(Number(src))!
+            expect(orig.branch?.[0]?.event).toBe(dst)
+        }
+        expect(honeymoonBypass[10408]).toBe(10409)
+    })
+
+    test('{A/B/C} 变量按出生性别自动填词，其余组确定性不掷骰', () => {
+        expect(genderFromEvents(new Set([10001]))).toBe('male')
+        expect(genderFromEvents(new Set([10002]))).toBe('female')
+        expect(genderFromEvents(new Set())).toBe('other')
+        expect(resolveHoneymoonText('{她/他}', 'female', 54061, 30)).toBe('她')
+        expect(resolveHoneymoonText('{她/他}', 'male', 54061, 30)).toBe('他')
+        expect(resolveHoneymoonText('{女总裁/男老板}把一条{皮带/领带}丢在桌上', 'male', 54073, 30))
+            .toContain('男老板')
+        const a = resolveHoneymoonText('{尚可/非凡/国色天香}', 'female', 54071, 42)
+        const b = resolveHoneymoonText('{尚可/非凡/国色天香}', 'female', 54071, 42)
+        expect(a).toBe(b)
+        expect(['尚可', '非凡', '国色天香']).toContain(a)
+    })
+
+    test('自检护栏拦下撞号、挡劫映射漂移、漏挂 9333', () => {
+        const base = new Map(baseEvents)
+        const original = base.get(10392)!
+        base.set(10392, { ...original, branch: [{ condition: 'STR>1100', event: 99999 }] })
+        expect(validateHoneymoonCatalog(base).some(s => s.includes('挡劫映射 10392'))).toBe(true)
+        expect(honeymoonTalent.exclude).toContain(1048)
+    })
+})
### packages/core/src/honeymoon.spec.ts（新增，全文）
+import { expect, test, describe } from 'bun:test'
+import { enableMapSet, produce } from 'immer'
+import {
+    F_HONEY, HONEY_18_MALE, HONEY_18_FEMALE, HONEY_DAO_CHARM, HONEY_DAO_UNION,
+    HONEY_ENTER, AchievementOpportunity as Ao,
+} from '@remake/data'
+import { exclude } from './game'
+import { createState } from './state'
+import { trigger as etr } from './event'
+import { trigger as atr } from './achievement'
+enableMapSet()
+
+const profile = {
+    times: 0,
+    talents: new Set<number>([]),
+    achievements: new Set<number>([]),
+    events: new Set<number>([]),
+}
+const allocation = { charm: 5, intelligence: 5, strength: 5, money: 5, spirit: 5 }
+
+describe('合欢传承端到端（天赋门 / 采补账本 / 挡劫目录）', () => {
+    test('9333 与 1048 双向互斥，原版 1048 一字未改', () => {
+        expect(exclude(9333, [1048])).toBe(1048)
+        expect(exclude(1048, [9333])).toBe(9333)
+    })
+
+    test('18 岁两版按出生性别分流，各自写采补计数与入门属性', () => {
+        const m = etr(HONEY_18_MALE, createState(allocation, [9333]), profile)
+        expect(m.state.flags.get(F_HONEY)).toBe(1)
+        expect(m.state.props.current.strength).toBe(8)
+        expect(m.state.props.current.intelligence).toBe(8)
+        const f = etr(HONEY_18_FEMALE, createState(allocation, [9333]), profile)
+        expect(f.state.flags.get(F_HONEY)).toBe(1)
+        expect(f.state.props.current.charm).toBe(9)
+    })
+
+    test('采补计数随人间骨架累加，百人斩成就按 F_HONEY>=100 自动发放', () => {
+        let s = createState(allocation, [9333])
+        for (let i = 0; i < 50; i++) s = etr(54057, s, profile).state
+        expect(s.flags.get(F_HONEY)).toBe(100)
+        const ar = atr(Ao.Trajectory, s, profile)
+        expect(ar.triggers).toContain(1129)
+    })
+
+    test('悟得魅惑大道+合欢大道后，挡劫目录让 10391 一路走到 10409 原版飞升', () => {
+        const s = createState(allocation, [9333])
+        const prepared = produce(s, draft => {
+            draft.events.add(HONEY_DAO_CHARM)
+            draft.events.add(HONEY_DAO_UNION)
+            draft.events.add(HONEY_ENTER)
+        })
+        const r = etr(10391, prepared, profile)
+        expect(r.triggers).toContain(10409)
+        for (let id = 10391; id <= 10409; id++) {
+            expect(r.state.events.has(id)).toBe(true)
+        }
+        const ar = atr(Ao.Trajectory, r.state, profile)
+        expect(ar.triggers).toContain(1130)
+    })
+
+    test('未悟两大道时原版劫节点照旧：10391 进不去 10392，STR 不足照旧死亡', () => {
+        const s = createState(allocation, [9333])
+        expect(etr(10391, s, profile).triggers).toEqual([10391])
+        const low = createState(allocation, [9333])
+        expect(etr(10392, low, profile).triggers).toContain(10000)
+    })
+
+    test('普通局（无 9333）零感知：同状态触发 10392 与原版完全一致', () => {
+        const s = createState(allocation)
+        const r = etr(10392, s, profile)
+        expect(r.triggers).toContain(10000)
+        expect(r.state.flags.size).toBe(0)
+    })
+})
### scripts/_honeymoon_diag.ts（新增，全文）
+import { start, next } from '../packages/core/src/index.ts'
+import { seedRandom } from '../packages/vitex/index.ts'
+import type { ProfileState } from '../packages/core/src/state.ts'
+
+const N = Number(process.argv[2] ?? 300)
+const watch = [54055,54056,54097,54098,54099,10391,10409,1048,10001,10002]
+const hit = new Map<number, number>()
+let honeySum = 0, honey100 = 0, bothDao = 0, ascend = 0, maxAge = 0, dead = 0
+const hist = { honey: [0,0,0,0,0], age: [0,0,0,0,0] }
+for (let i = 0; i < N; i++) {
+    const seed = `honey-${i}`
+    const profile: ProfileState = { times: 0, talents: new Set(), events: new Set(), achievements: new Set() }
+    let state = start(profile, { charm: 4, intelligence: 2, strength: 2, money: 2, spirit: 5 }, [9333]).state
+    const rng = seedRandom(seed), cr = seedRandom(`${seed}:chance`), tr = seedRandom(`${seed}:timing`), fr = seedRandom(`${seed}:flavor`)
+    const local = new Set<number>()
+    for (let g = 0; g < 600; g++) {
+        const r = next(state, profile, rng, cr, tr, fr)
+        state = r.state
+        for (const e of r.events) { local.add(e); hit.set(e, (hit.get(e) ?? 0) + 1) }
+        if (r.end) { dead++; break }
+    }
+    const h = state.flags.get('F_HONEY') ?? 0
+    honeySum += h
+    if (h >= 100) honey100++
+    if (local.has(54097) && local.has(54098)) bothDao++
+    if (local.has(10409)) ascend++
+    maxAge = Math.max(maxAge, state.props.highest.age)
+    hist.honey[Math.min(4, Math.floor(h / 50))]++
+    hist.age[Math.min(4, Math.floor(state.props.highest.age / 100))]++
+}
+console.log('games', N, 'avg F_HONEY', (honeySum/N).toFixed(1), '>=100', honey100, 'bothDao', bothDao, '10409飞升', ascend, 'maxAge', maxAge, 'dead', dead)
+console.log('watch', Object.fromEntries(watch.map(id => [id, hit.get(id) ?? 0])))
+console.log('honey buckets [0-49,50-99,100-149,150-199,200+]', hist.honey)
+console.log('age buckets [0-99,100-199,200-299,300-399,400+]', hist.age)

## 2026-12-24 13:55 · 身份薪俸目录：身份与收入匹配（3.14）

> 用户反馈：「还有一个是家境和描述并不匹配，你都当宇航员了，当研究员了，收入还能低吗」，拍板「目录化年薪 + 锚点奖金」。

- 排查实证（300 局固定种子 20261203 起，四流）：
  - 整治前：科研/教授/院士命中 23 局终局 MNY 均 2.3、中位 1、负债 30%；公务员 36 局均 0.9、负债 22%；航天/载荷专家 4 局均 3.8；而创业者 18 局均 5.1、无业/未定 122 局均 4.3——**没工作的人比研究员、公务员、打工人都富**。
  - 根因：收支轨唯一工资词条 53831「发了这一年的工资」(+12 F_CASH) 与 53832「年底奖金」(+18) 只挂 `EVT?[11123,10586,10587]`（打工/名企），53833 高薪只挂电竞夺冠；科研、教授、院士、航天、公务员、工厂一条工资词条都没有；且这三条都是一生一次的风味，合计最多 +30 F_CASH（= +1 MNY），而房贷/育儿/体检/通胀/风险反复扣。拆迁 +60、手续简化 +30、遗产 +30 则是普惠收入，不看身份。
  - 整治后：科研/教授/院士 2.3→5.6（负债 30%→9%、最高 MNY 均 8.2）、公务员 0.9→5.3（22%→3%）、航天 3.8→5.0（25%→0%）、打工人 1.8→3.6、工厂 1.6→2.9、创业者 5.1→8.7；全体中位 3→4、负债率 13.7%→7%；从未有过身份的纯无业者均 4.3，低于所有中高身份档。
  - 按生平最高薪俸档：基础工种 1.9 / 打工人 4.6 / 公务员 5.3 / 科研 5.6 / 创业 8.7 / 名企头部 13.7 / 航天 9.0（n=1）；档 7 教授/院士原版锚点 300 局命中 0 次（门槛本就极苛刻，原版零改动）。

- 改了哪些文件：
  - `packages/data/src/income.ts`（新增）：`incomeTiers` / `incomeBrackets` / `annualIncome` / `incomeBonusEvents` / `incomeBonusWeights` / `validateIncomeTiers`，身份薪俸唯一真相源；8 档按原版 / 既有锚点分 2~7 F_CASH/年（在职年龄内，命中多条取最高档不累加，无业与修仙不发），5 条一次性津贴的 include 由本档 anchors 自动派生，自检拦撞号 / 锚点重复或不存在 / 量纲越界 / 照抄原句。
  - `packages/core/src/relations.ts`：`advanceRelations` 每年按 `annualIncome` 往既有 `F_CASH` 写年薪，与 3.6 的 30 点兑 1 MNY 共用兑现链；不掷骰、不读个人属性、不新增玩家决策点、修仙后不发世俗薪俸。
  - `packages/data/src/extensions.ts` / `index.ts` / `data.spec.ts` / `relations.spec.ts` / `packages/core/src/income.spec.ts`（新增）：目录接入、派生同步与端到端验证。
- 横向接口与红线：原版词条一字不动（原版 6 张快照零 diff）；概率层零改动；新增身份只改 `incomeTiers` 一处，年薪 / 津贴 / 权重 / 自检全部派生。

- 改动前后原文（一字不改，按文件列出）:
  ### packages/data/src/extensions.ts
  +import { incomeBonusEvents, incomeBonusWeights } from './income'
  +    // 3.14 身份薪俸：一次性津贴由 income.ts 目录派生，include 自动挂本档身份锚点。
  +    ...incomeBonusEvents,
  +    // 3.14 身份津贴权重：由 income.ts 目录派生。
  +    ...incomeBonusWeights,
  ### packages/data/src/index.ts
  +import {
  +    incomeTiers, incomeBrackets, annualIncome,
  +    incomeBonusEvents, incomeBonusWeights,
  +    buildIncomeBonusEvents, buildIncomeBonusWeights, validateIncomeTiers,
  +} from './income'
  +    incomeTiers, incomeBrackets, annualIncome,
  +    incomeBonusEvents, incomeBonusWeights,
  +    buildIncomeBonusEvents, buildIncomeBonusWeights, validateIncomeTiers,
  ### packages/core/src/relations.ts
  -import { events, extendedEventWeights, FLAVOR_TRACK_LIST, isCultivationBlocked } from '@remake/data'
  +import {
  +    events, extendedEventWeights, FLAVOR_TRACK_LIST,
  +    isCultivationBlocked, inCultivation, annualIncome,
  +} from '@remake/data'
  -    // 治愈后的年度复查费：治疗期一次几十点，治好了每年只扣 3 点——
  +    // 3.14 身份薪俸：命中原版/既有身份锚点的人，在职年龄内每年往 F_CASH 计入年薪。
  +    // 复用 3.6 的 30 点兑 1 MNY 定标与同一本账，修仙后不发世俗薪俸；
  +    // 无锚点老局零移动，不掷骰、不读个人属性、不新增玩家决策点。
  +    const salary = annualIncome(next.events, age, inCultivation(next.events))
  +    if (salary > 0) {
  +        next = produce(next, draft => {
  +            draft.flags.set('F_CASH', (draft.flags.get('F_CASH') ?? 0) + salary)
  +        })
  +    }
  +    // 治愈后的年度复查费：治疗期一次十几到二十几点，治好了每年只扣 1 点——
  ### packages/data/src/data.spec.ts
  -import { extendedTalents, extendedEvents, extendedAchievements } from './extensions'
  +import { extendedTalents, extendedEvents, extendedEventWeights, extendedAchievements } from './extensions'
  +import {
  +    incomeTiers, incomeBrackets, annualIncome,
  +    incomeBonusEvents, incomeBonusWeights,
  +    buildIncomeBonusEvents, buildIncomeBonusWeights, validateIncomeTiers,
  +} from './income'
  +
  +    test('3.14 身份薪俸目录：锚点唯一、量纲守恒、派生同步、无业与修仙零收入', () => {
  +        const merged = new Map(events)
  +        for (const e of extendedEvents) if (!merged.has(e.id)) merged.set(e.id, e)
  +        expect(validateIncomeTiers(incomeTiers, merged)).toEqual([])
  +        expect(incomeBrackets.length).toBe(incomeTiers.length)
  +        expect(incomeBonusEvents).toEqual(buildIncomeBonusEvents(incomeTiers))
  +        expect(incomeBonusWeights).toEqual(buildIncomeBonusWeights(incomeTiers))
  +
  +        // 派生事件全部进扩展池，且只写 F_CASH、不读个人属性
  +        for (const e of incomeBonusEvents) {
  +            expect(extendedEvents.some(x => x.id === e.id)).toBe(true)
  +            expect(extendedEventWeights.get(e.id)).toBe(incomeBonusWeights.get(e.id))
  +            expect(e.flavor).toBe('cash')
  +            expect(e.include).not.toMatch(/INT|CHR|STR|MNY|SPR|H[A-Z]{3}/)
  +            expect(e.effect?.flags?.F_CASH).toBeGreaterThan(0)
  +        }
  +
  +        // 命中多条取最高档，不累加；退休年龄外、无业、修仙均为 0
  +        expect(annualIncome(new Set(), 35)).toBe(0)
  +        expect(annualIncome(new Set([11123]), 35)).toBe(3)
  +        expect(annualIncome(new Set([10609, 10669, 10677]), 35)).toBe(7)
  +        expect(annualIncome(new Set([52702, 11127]), 35)).toBe(7)
  +        expect(annualIncome(new Set([52702]), 60)).toBe(0)
  +        expect(annualIncome(new Set([52702]), 35, true)).toBe(0)
  +
  +        // 自检不是空操作：撞号 / 锚点重复 / 越界 / 照抄原句都要拦下
  +        const bad = validateIncomeTiers([{
  +            id: 1, name: '测试', anchors: [11123, 11123], perYear: 99,
  +            ageFrom: 60, ageTo: 20,
  +            bonus: {
  +                id: 11123, text: merged.get(11123)!.event, grade: 0,
  +                cash: 999, weight: 1, ageFrom: 20, ageTo: 60,
  +            },
  +        }], merged)
  +        expect(bad.length).toBeGreaterThanOrEqual(6)
  +    })
  ### packages/core/src/relations.spec.ts
  -import { events, extendedEventWeights, FLAVOR_TRACK_IDS, externalCatalog, riskCatalog, type Event } from '@remake/data'
  +import { events, extendedEventWeights, FLAVOR_TRACK_IDS, externalCatalog, riskCatalog, incomeBonusEvents, type Event } from '@remake/data'
  -        // 老五轨 54 条（三代 14 + cash 8 + health 25 + 其余）不变，era / risk 轨由目录派生
  +        // 老五轨 54 条（三代 14 + cash 8 + health 25 + 其余）不变，era / risk / 身份津贴由目录派生
  -        expect(flavored.length).toBe(54 + externalCatalog.length + riskEventCount)
  +        expect(flavored.length).toBe(54 + incomeBonusEvents.length + externalCatalog.length + riskEventCount)
  ### packages/data/src/income.ts（新增，全文）
  + /**
  +  * 3.14 身份薪俸目录 —— 职业 / 身份与收入匹配的唯一真相源。
  +  *
  +  * 问题：收支轨里唯一工资词条 53831/53832 只挂打工/名企，科研、教授、
  +  * 院士、航天、公务员都没有收入来源，而拆迁/遗产是普惠的，导致
  +  * 「无业者均 4.3 > 科研 2.3 > 公务员 0.9」的身份收入倒挂。
  +  *
  +  * 设计：不新造账本、不改原版词条、不新增玩家决策点。
  +  *   - 每条身份档只登记原版 / 既有锚点事件（只读 EVT）与在职每年写入
  +  *     F_CASH 的点数；引擎沿用 3.6 的 30 点兑 1 MNY 定标兑现。
  +  *   - 命中多条时取最高档（不累加），退休年龄外不发，无业 / 修仙不发。
  +  *   - 可选一次性津贴由本档 anchors 自动派生 include，改锚点即同步生效。
  +  *
  +  * 红线：
  +  *   - 年薪与津贴条件只看 AGE / EVT，绝不读个人属性，也不碰概率层；
  +  *   - 单次津贴不超过 3.13 家境量纲护栏（MAX_EXTENSION_CASH_LOSS）；
  +  *   - 新增身份只改 incomeTiers 一处，下游账本、事件、权重、自检全部派生。
  +  */
  + import type { Event, EventGrade } from './event.types'
  + import { hasPersonalAttribute, validate as validateCondition } from '../../condition/index'
  + import { MAX_EXTENSION_CASH_LOSS, EXTENSION_FLOOR } from './economy'
  + 
  + /** 一次性津贴（可选）：include 由所属档的 anchors 自动派生 */
  + export type IncomeBonus = {
  +     readonly id: number
  +     readonly text: string
  +     readonly grade: EventGrade
  +     readonly postEvent?: string
  +     /** 写进 F_CASH 的点数（每 30 兑 1 MNY） */
  +     readonly cash: number
  +     readonly weight: number
  +     readonly ageFrom: number
  +     readonly ageTo: number
  + }
  + 
  + /** 一档身份薪俸 */
  + export type IncomeTier = {
  +     /** 档号，全表唯一 */
  +     readonly id: number
  +     readonly name: string
  +     /** 原版 / 既有身份锚点事件（只读 EVT，一字不改） */
  +     readonly anchors: readonly number[]
  +     /** 在职每年写入 F_CASH 的点数（1~10） */
  +     readonly perYear: number
  +     /** 在职年龄区间 [ageFrom, ageTo) */
  +     readonly ageFrom: number
  +     readonly ageTo: number
  +     /** 可选：一次性津贴，include 自动挂本档 anchors */
  +     readonly bonus?: IncomeBonus
  + }
  + 
  + /**
  +  * 身份薪俸目录。新增身份 = 在这里加一条。
  +  * 数值按 30 点兑 1 MNY 校准：在职 38 年，每 3 点/年 ≈ +3.8 MNY。
  +  * 与既有支出（房贷/育儿/体检/通胀/风险）对冲后，高身份终局家境落在 5~9，
  +  * 普通在职 3~5，负债剧情仍存在但不再与身份倒挂。
  +  */
  + export const incomeTiers: readonly IncomeTier[] = [
  +     {
  +         id: 1,
  +         name: '基础工种',
  +         anchors: [10468, 53893],
  +         perYear: 2,
  +         ageFrom: 22,
  +         ageTo: 60,
  +     },
  +     {
  +         id: 2,
  +         name: '打工人',
  +         anchors: [11123, 11126, 53894, 53895],
  +         perYear: 3,
  +         ageFrom: 22,
  +         ageTo: 60,
  +     },
  +     {
  +         id: 3,
  +         name: '公务员',
  +         anchors: [11127, 53898, 53899],
  +         perYear: 4,
  +         ageFrom: 22,
  +         ageTo: 60,
  +         bonus: {
  +             id: 54053,
  +             text: '工资条上的数字又挪了一格。',
  +             grade: 1,
  +             cash: 15,
  +             weight: 25,
  +             ageFrom: 25,
  +             ageTo: 60,
  +             postEvent: '你把旧的那张夹进了抽屉最底下。',
  +         },
  +     },
  +     {
  +         id: 4,
  +         name: '科研/学术',
  +         anchors: [10609, 11154, 11155, 53891, 53900, 53901],
  +         perYear: 5,
  +         ageFrom: 22,
  +         ageTo: 65,
  +         bonus: {
  +             id: 54051,
  +             text: '课题经费批了下来，实验室的灯亮到很晚。',
  +             grade: 2,
  +             cash: 18,
  +             weight: 25,
  +             ageFrom: 24,
  +             ageTo: 65,
  +             postEvent: '你第一次不用替谁算每一支笔的价钱。',
  +         },
  +     },
  +     {
  +         id: 5,
  +         name: '创业者',
  +         anchors: [11124, 53892, 53896, 53897],
  +         perYear: 5,
  +         ageFrom: 22,
  +         ageTo: 60,
  +     },
  +     {
  +         id: 6,
  +         name: '名企/行业头部',
  +         anchors: [10737, 53902, 53903, 10193, 53691],
  +         perYear: 6,
  +         ageFrom: 22,
  +         ageTo: 60,
  +         bonus: {
  +             id: 54054,
  +             text: '年终的数字打在屏幕上，你看了两遍。',
  +             grade: 2,
  +             cash: 24,
  +             weight: 25,
  +             ageFrom: 23,
  +             ageTo: 55,
  +             postEvent: '那顿饭，你终于没看菜单右下角。',
  +         },
  +     },
  +     {
  +         id: 7,
  +         name: '教授/院士',
  +         anchors: [10669, 10671, 10672, 10677, 10678, 11259, 11260],
  +         perYear: 7,
  +         ageFrom: 28,
  +         ageTo: 70,
  +         bonus: {
  +             id: 54052,
  +             text: '名片换了一行字，来敲门的人也换了。',
  +             grade: 3,
  +             cash: 28,
  +             weight: 25,
  +             ageFrom: 30,
  +             ageTo: 70,
  +             postEvent: '信箱里堆满了邀请函，你只挑了两封回。',
  +         },
  +     },
  +     {
  +         id: 8,
  +         name: '航天/载荷专家',
  +         anchors: [52702, 52712, 52713],
  +         perYear: 7,
  +         ageFrom: 22,
  +         ageTo: 55,
  +         bonus: {
  +             id: 54050,
  +             text: '名单上那一行，终于有了分量。',
  +             grade: 3,
  +             cash: 24,
  +             weight: 25,
  +             ageFrom: 22,
  +             ageTo: 55,
  +             postEvent: '家里人把那天的报纸压在了相框底下。',
  +         },
  +     },
  + ]
  + 
  + /** 引擎消费的年度薪俸表（仅数据，不掷骰、不读个人属性） */
  + export const incomeBrackets: readonly (Omit<IncomeTier, 'bonus'>)[] =
  +     incomeTiers.map(({ id, name, anchors, perYear, ageFrom, ageTo }) => ({
  +         id, name, anchors, perYear, ageFrom, ageTo,
  +     }))
  + 
  + /**
  +  * 按已触发事件与当前年龄求年度 F_CASH 收入。
  +  * 命中多条取最高档（不累加）；修仙者不发世俗薪俸；无锚点 = 0，老局零移动。
  +  */
  + export function annualIncome(
  +     eventHistory: ReadonlySet<number>,
  +     age: number,
  +     cultivated = false,
  + ): number {
  +     if (cultivated) return 0
  +     let best = 0
  +     for (const tier of incomeBrackets) {
  +         if (age < tier.ageFrom || age >= tier.ageTo) continue
  +         if (!tier.anchors.some(id => eventHistory.has(id))) continue
  +         if (tier.perYear > best) best = tier.perYear
  +     }
  +     return best
  + }
  + 
  + /** 从目录派生一次性津贴事件（进 extendedEvents，走 cash 风味轨） */
  + export function buildIncomeBonusEvents(tiers: readonly IncomeTier[]): readonly Event[] {
  +     const out: Event[] = []
  +     for (const tier of tiers) {
  +         const b = tier.bonus
  +         if (!b) continue
  +         out.push({
  +             id: b.id,
  +             event: b.text,
  +             grade: b.grade,
  +             include: `AGE>=${b.ageFrom}&AGE<${b.ageTo}&EVT?[${tier.anchors.join(',')}]`,
  +             exclude: `EVT?[${b.id}]`,
  +             flavor: 'cash',
  +             effect: { flags: { F_CASH: b.cash } },
  +             postEvent: b.postEvent,
  +         })
  +     }
  +     return out
  + }
  + 
  + /** 引擎实际消费的津贴事件 */
  + export const incomeBonusEvents = buildIncomeBonusEvents(incomeTiers)
  + 
  + /** 从目录派生津贴权重（进 extendedEventWeights） */
  + export function buildIncomeBonusWeights(tiers: readonly IncomeTier[]): Map<number, number> {
  +     return new Map(
  +         tiers.filter(t => t.bonus).map(t => [t.bonus!.id, t.bonus!.weight] as const),
  +     )
  + }
  + 
  + /** 引擎实际消费的津贴权重 */
  + export const incomeBonusWeights = buildIncomeBonusWeights(incomeTiers)
  + 
  + /** 目录自检：撞号 / 锚点缺失或重复 / 量纲越界 / 读属性 / 照抄锚点原句一律报错 */
  + export function validateIncomeTiers(
  +     tiers: readonly IncomeTier[],
  +     eventById: ReadonlyMap<number, { event: string }>,
  + ): string[] {
  +     const issues: string[] = []
  +     const tierIds = new Set<number>()
  +     const bonusIds = new Set<number>()
  +     const anchorOwner = new Map<number, number>()
  + 
  +     for (const tier of tiers) {
  +         if (tierIds.has(tier.id)) issues.push(`身份薪俸档 ${tier.id} 撞号`)
  +         tierIds.add(tier.id)
  +         if (!tier.name.trim()) issues.push(`身份薪俸档 ${tier.id} 缺少名称`)
  +         if (!Number.isInteger(tier.perYear) || tier.perYear < 1 || tier.perYear > 10)
  +             issues.push(`身份薪俸档 ${tier.id} perYear 越界：${tier.perYear}`)
  +         if (!Number.isInteger(tier.ageFrom) || !Number.isInteger(tier.ageTo)
  +             || tier.ageFrom < 0 || tier.ageFrom >= tier.ageTo)
  +             issues.push(`身份薪俸档 ${tier.id} 年龄区间非法：${tier.ageFrom}~${tier.ageTo}`)
  +         if (!tier.anchors.length) issues.push(`身份薪俸档 ${tier.id} 缺少锚点`)
  + 
  +         const localAnchors = new Set<number>()
  +         for (const anchor of tier.anchors) {
  +             if (localAnchors.has(anchor))
  +                 issues.push(`身份薪俸档 ${tier.id} 锚点 ${anchor} 重复登记`)
  +             localAnchors.add(anchor)
  +             if (!eventById.has(anchor))
  +                 issues.push(`身份薪俸档 ${tier.id} 锚点 ${anchor} 不存在`)
  +             if (anchorOwner.has(anchor))
  +                 issues.push(`身份锚点 ${anchor} 同时归属档 ${anchorOwner.get(anchor)} 与档 ${tier.id}`)
  +             else anchorOwner.set(anchor, tier.id)
  +         }
  + 
  +         const b = tier.bonus
  +         if (!b) continue
  +         if (b.id < EXTENSION_FLOOR || bonusIds.has(b.id))
  +             issues.push(`身份津贴 ${b.id} 撞号或不在扩展 ID 段`)
  +         bonusIds.add(b.id)
  +         if (!Number.isInteger(b.cash) || b.cash <= 0 || b.cash > -MAX_EXTENSION_CASH_LOSS)
  +             issues.push(`身份津贴 ${b.id} 收益越界：${b.cash}`)
  +         if (!Number.isInteger(b.weight) || b.weight <= 0)
  +             issues.push(`身份津贴 ${b.id} 权重非法：${b.weight}`)
  +         if (b.ageFrom < tier.ageFrom || b.ageTo > tier.ageTo)
  +             issues.push(`身份津贴 ${b.id} 年龄区间超出本档`)
  +         const include = `AGE>=${b.ageFrom}&AGE<${b.ageTo}&EVT?[${tier.anchors.join(',')}]`
  +         if (validateCondition(include).length || hasPersonalAttribute(include))
  +             issues.push(`身份津贴 ${b.id} 条件非法或读属性：${include}`)
  +         for (const anchor of tier.anchors) {
  +             const ev = eventById.get(anchor)
  +             if (ev && b.text === ev.event)
  +                 issues.push(`身份津贴 ${b.id} 照抄了锚点 ${anchor} 原句`)
  +         }
  +     }
  +     return issues
  + }
  ### packages/core/src/income.spec.ts（新增，全文）
  + import { expect, test, describe } from 'bun:test'
  + import { annualIncome, incomeTiers } from '@remake/data'
  + import { seedRandom } from '@remake/vitex'
  + import { createState } from './state'
  + import { trigger } from './event'
  + import { advanceRelations, createRelationLedger, settleLedgers } from './relations'
  + import { produce, enableMapSet } from 'immer'
  + enableMapSet()
  + 
  + const profile = {
  +     times: 0,
  +     talents: new Set<number>(),
  +     achievements: new Set<number>(),
  +     events: new Set<number>(),
  + }
  + 
  + const runYear = (age: number, evts: number[], seed: string) => {
  +     let s = produce(
  +         createState({ charm: 2, intelligence: 2, strength: 2, money: 3, spirit: 5 }, []),
  +         draft => {
  +             draft.props.current.age = age
  +             draft.props.current.money = 3
  +             for (const id of evts) draft.events.add(id)
  +         },
  +     )
  +     // 先兑现一次旧账，确保起点 F_CASH 一致
  +     s = settleLedgers(s).state
  +     return advanceRelations(
  +         s, profile, createRelationLedger(), seedRandom(seed + ':flavor'),
  +         (id, st, rng) => trigger(id, st, profile, rng),
  +         seedRandom(seed + ':chance'), new Map(s.chanceMemory),
  +         seedRandom(seed + ':timing'), new Map(s.timeMemory),
  +     )
  + }
  + 
  + describe('3.14 身份薪俸：年度流水与既有账本融合', () => {
  +     test('命中身份锚点当年按档位写入 F_CASH，无业者零收入', () => {
  +         const base = runYear(35, [], 'income-base')
  +         const research = runYear(35, [10609], 'income-base')
  +         const professor = runYear(35, [10609, 10669], 'income-base')
  +         const astronaut = runYear(35, [52702], 'income-base')
  +         const baseCash = base.state.flags.get('F_CASH') ?? 0
  +         expect(research.state.flags.get('F_CASH')! - baseCash).toBeGreaterThanOrEqual(5)
  +         expect(professor.state.flags.get('F_CASH')! - baseCash).toBeGreaterThanOrEqual(7)
  +         expect(astronaut.state.flags.get('F_CASH')! - baseCash).toBeGreaterThanOrEqual(7)
  +         expect(professor.state.flags.get('F_CASH')!).toBeGreaterThan(research.state.flags.get('F_CASH')!)
  +     })
  + 
  +     test('退休年龄外、修仙后不发世俗薪俸', () => {
  +         const base = runYear(65, [], 'income-retire')
  +         const retired = runYear(65, [52702], 'income-retire')
  +         expect(retired.state.flags.get('F_CASH')).toBe(base.state.flags.get('F_CASH'))
  + 
  +         const plain = runYear(35, [40028], 'income-cultivate')
  +         const cultivated = runYear(35, [40028, 10609], 'income-cultivate')
  +         expect(annualIncome(new Set([40028, 10609]), 35, true)).toBe(0)
  +         expect(cultivated.state.flags.get('F_CASH')).toBe(plain.state.flags.get('F_CASH'))
  +     })
  + 
  +     test('年薪按 30 点兑 1 MNY 走既有兑现链，不改变兑现定标', () => {
  +         expect(incomeTiers.length).toBeGreaterThan(0)
  +         let s = produce(
  +             createState({ charm: 2, intelligence: 2, strength: 2, money: 3, spirit: 5 }, []),
  +             draft => {
  +                 draft.props.current.age = 35
  +                 draft.events.add(10609)
  +                 draft.flags.set('F_CASH', 27)
  +             },
  +         )
  +         s = produce(s, draft => {
  +             draft.flags.set('F_CASH', (draft.flags.get('F_CASH') ?? 0) + annualIncome(s.events, 35))
  +         })
  +         const settled = settleLedgers(s)
  +         expect(settled.state.props.current.money).toBe(4)
  +         expect(settled.state.flags.get('F_CASH')).toBe(2)
  +     })
  + })

- 兼容与实测：200 局固定种子四流基线 `42329290...`（3.13 后 HEAD，禁用本次改动精确回到该值）→ `d8414e24...`（启用后）；333 项核心/数据测试 + 12 项 Web 测试全过，typecheck / lint / build:web / build:single 全绿，原版 6 张快照零 diff。

## 2026-12-24 13:30 · 家境量纲整治 + 修仙隔离护栏（3.12 / 3.13）

> 用户反馈：①「家境数值太崩了，很多时候家境到死都是负7负8，太吓人」，随后拍板「比如房价得买房，给捐款的那几个特殊的设置门槛，其他调整数值，当然没说不可以是负债，毕竟现实负债就有很多，但是别负的太离谱，除了赌博事件，我们有赌博事件吗，没有的话参照吸毒」（核实：原版已有赌博链 10218「学会赌博」-2 + 10223「四处借贷，倾家荡产」-2 = -4，吸毒链 10217/10220 各 -1，自创层即以原版赌博 -4 为单次直接 MNY 跌幅基线）；②「修仙线怎么混进来这些东西，大检查」，拍板「目录化统一护栏」。

- 排查实证（300 局固定种子 20261203 起，四流）：
  - 整治前：终局 MNY<0 占 116/300（38.7%），≤-5 有 42 局，最低 -17；50014「你把毕生积蓄捐给了希望工程」`MNY:-8` 无门槛，命中 7/160 局全部终局 ≤-5（100%）；自创 F_CASH 正向 23 条 +538 vs 负向 36 条 -1114；复查费每年 -3 F_CASH 平均持续 47 年 ≈ -4.7 MNY。
  - 整治后：终局 MNY<0 占 41/300（13.7%），≤-5 仅 1 局（最低 -5，由原版 10125 父亲意外去世等叠加，非自创砸出）；修仙局世俗自创事件 0 条。
  - 修仙混入清单（357 岁主池/风味轨实测）：52901 诺奖直播、54009 楼道问答、53846 年度体检、53919 时代翻页；原版词条在百岁后已因 AGE 上限全部退场，混入全来自自创层缺统一护栏。

- 改了哪些文件：
  - `packages/data/src/cultivation.ts`（新增）：`cultivationAnchors` / `cultivationCompatibleEvents` / `inCultivation` / `isCultivationBlocked` / `validateCultivationGuard`，修仙锚点与白名单唯一真相源；命中原版修仙锚点后统一屏蔽世俗自创词条，白名单只放行 52723/52724 诺贝尔修仙彩蛋，原版词条永不被屏蔽。
  - `packages/data/src/economy.ts`（新增）：`MAX_EXTENSION_MNY_LOSS=-4` / `MAX_EXTENSION_MNY_UNGATED=-2` / `MAX_EXTENSION_CASH_LOSS=-30` / `validateEconomyScale`，家境量纲唯一真相源；新增词条越界或无门槛重扣直接报错。
  - `packages/core/src/game.ts` / `relations.ts`：主池与风味轨两处均调用 `isCultivationBlocked`；复查年费 `FOLLOWUP_FEE_PER_YEAR` 3 → 1。
  - `packages/data/src/index.ts` / `data.spec.ts` / `cultivation.spec.ts`（新增）/ 各目录与测试断言：目录接入、自检与端到端验证。
- 横向接口与红线：原版词条一字不动（snapshots/event.json、achievement.json 零 diff）；护栏只读 EVT 与既有 F_CASH 账本，不新造账本、不改结算规则、不新增玩家决策点；新增世俗机制自动继承修仙隔离与家境量纲护栏，不必逐条补 exclude。

- 改动前后原文（一字不改，按文件列出）:
  ### packages/data/src/extensions.ts
  -    { id: 50005, event: '你把攒下的钱投进了股市，血本无归。', grade: 0, include: 'AGE>=22&AGE<70', exclude: 'EVT?[50005]', effect: { MNY: -3, SPR: -2 } },
  +    { id: 50005, event: '你把攒下的钱投进了股市，血本无归。', grade: 0, include: 'AGE>=22&AGE<70', exclude: 'EVT?[50005]', effect: { MNY: -2, SPR: -2 } },
  -    { id: 50012, event: '你终于买下了梦寐以求的房子。', grade: 2, include: 'AGE>=25&AGE<65', exclude: 'EVT?[50012]', effect: { MNY: -5, SPR: 5 } },
  -    { id: 50013, event: '你参加了一场说走就走的旅行。', grade: 1, include: 'AGE>=16&AGE<70', exclude: 'EVT?[50013]', effect: { SPR: 4, MNY: -2 } },
  -    { id: 50014, event: '你把毕生积蓄捐给了希望工程。', grade: 2, include: 'AGE>=45&AGE<95', exclude: 'EVT?[50014]', effect: { MNY: -8, SPR: 6 } },
  +    { id: 50012, event: '你终于买下了梦寐以求的房子。', grade: 2, include: 'AGE>=25&AGE<65', exclude: 'EVT?[50012]', effect: { MNY: -2, SPR: 5 } },
  +    { id: 50013, event: '你参加了一场说走就走的旅行。', grade: 1, include: 'AGE>=16&AGE<70', exclude: 'EVT?[50013]', effect: { SPR: 4, MNY: -1 } },
  +    // 捐出「毕生积蓄」先得有积蓄；跌幅对齐原版赌博倾家荡产链（10218+10223 = -4）
  +    { id: 50014, event: '你把毕生积蓄捐给了希望工程。', grade: 2, include: 'AGE>=45&AGE<95&MNY>=6', exclude: 'EVT?[50014]', effect: { MNY: -4, SPR: 6 } },
  -    { id: 50022, event: '家里凑钱送你出国读书，异国的课堂让你大开眼界。', grade: 1, NoRandom: true, effect: { MNY: -2, INT: 1, CHR: 1 } },
  +    { id: 50022, event: '家里凑钱送你出国读书，异国的课堂让你大开眼界。', grade: 1, NoRandom: true, effect: { MNY: -1, INT: 1, CHR: 1 } },
  -        effect: { INT: 2, MNY: -2 },
  +        effect: { INT: 2, MNY: -1 },
  -        effect: { MNY: -3, SPR: 3 },
  +        effect: { MNY: -1, SPR: 3 },
  -        effect: { MNY: -5, CHR: -3, SPR: -5 },
  +        effect: { MNY: -2, CHR: -3, SPR: -5 },
  -        effect: { SPR: -2, MNY: -2 },
  +        effect: { SPR: -2, MNY: -1 },
  -        effect: { MNY: -3, CHR: -2, SPR: -3 },
  +        effect: { MNY: -2, CHR: -2, SPR: -3 },
  -        effect: { MNY: -2, SPR: -1 },
  +        effect: { MNY: -1, SPR: -1 },
  -        effect: { SPR: -3, MNY: -2, CHR: -2 },
  +        effect: { SPR: -3, MNY: -1, CHR: -2 },
  -        effect: { SPR: -2, MNY: -2 },
  +        effect: { SPR: -2, MNY: -1 },
  -    { id: 53714, event: '比特币崩了，账户里几乎什么都不剩。', grade: 2, NoRandom: true, effect: { MNY: -5, SPR: -2 }, postEvent: '你想起来，这笔钱本来也不是你的。' },
  +    { id: 53714, event: '比特币崩了，账户里几乎什么都不剩。', grade: 2, NoRandom: true, effect: { MNY: -2, SPR: -2 }, postEvent: '你想起来，这笔钱本来也不是你的。' },
  -    { id: 53724, event: '你投的钱打了水漂。', grade: 1, NoRandom: true, effect: { MNY: -3, SPR: -2 }, postEvent: '你没告诉家里人。' },
  +    { id: 53724, event: '你投的钱打了水漂。', grade: 1, NoRandom: true, effect: { MNY: -1, SPR: -2 }, postEvent: '你没告诉家里人。' },
  -    { id: 53731, event: '你把奖金花了个干净。', grade: 1, NoRandom: true, effect: { MNY: -2, SPR: 2 }, postEvent: '那阵子你过得很痛快。' },
  +    { id: 53731, event: '你把奖金花了个干净。', grade: 1, NoRandom: true, effect: { MNY: -1, SPR: 2 }, postEvent: '那阵子你过得很痛快。' },
  -    { id: 53734, event: '你又拿奖金买了彩票。', grade: 1, NoRandom: true, effect: { MNY: -2, SPR: -1 }, postEvent: '这次没有中奖。' },
  +    { id: 53734, event: '你又拿奖金买了彩票。', grade: 1, NoRandom: true, effect: { MNY: -1, SPR: -1 }, postEvent: '这次没有中奖。' },
  -    { id: 53744, event: '这一年的收益全吐了回去。', grade: 1, NoRandom: true, effect: { MNY: -2, SPR: -1 }, postEvent: '你想起那句话：投资有风险。' },
  +    { id: 53744, event: '这一年的收益全吐了回去。', grade: 1, NoRandom: true, effect: { MNY: -1, SPR: -1 }, postEvent: '你想起那句话：投资有风险。' },
  -        effect: { MNY: -3, SPR: 2, flags: { F_REL_PARENT: 2 } },
  +        effect: { MNY: -2, SPR: 2, flags: { F_REL_PARENT: 2 } },
  -        effect: { MNY: -2, SPR: 2, flags: { F_REL_CHILD: 2 } },
  +        effect: { MNY: -1, SPR: 2, flags: { F_REL_CHILD: 2 } },
  -        effect: { SPR: -1, flags: { F_CASH: -18 } },
  +        effect: { SPR: -1, flags: { F_CASH: -12 } },
  -        effect: { SPR: -1, flags: { F_CASH: -15 } },
  +        effect: { SPR: -1, flags: { F_CASH: -10 } },
  -        effect: { MNY: -1, SPR: -2, flags: { F_CASH: -30 } },
  +        effect: { MNY: -1, SPR: -2, flags: { F_CASH: -18 } },
  -        effect: { SPR: -1, flags: { F_CASH: -18 }, setFlags: { F_CHECKUP: 1 } },
  +        effect: { SPR: -1, flags: { F_CASH: -12 }, setFlags: { F_CHECKUP: 1 } },
  -        effect: { SPR: -2, flags: { F_CASH: -30 } },
  +        effect: { SPR: -2, flags: { F_CASH: -18 } },
  -        effect: { STR: -1, SPR: -2, flags: { F_CASH: -45, F_HEALTH: 1 } },
  +        effect: { STR: -1, SPR: -2, flags: { F_CASH: -25, F_HEALTH: 1 } },
  -        effect: { CHR: -2, SPR: -2, flags: { F_CASH: -30, F_HEALTH: 1 } },
  +        effect: { CHR: -2, SPR: -2, flags: { F_CASH: -18, F_HEALTH: 1 } },
  -        effect: { SPR: -1, flags: { F_CASH: -20 } },
  +        effect: { SPR: -1, flags: { F_CASH: -12 } },
  -        effect: { STR: -1, SPR: -1, flags: { F_CASH: -40, F_HEALTH: 1 } },
  +        effect: { STR: -1, SPR: -1, flags: { F_CASH: -22, F_HEALTH: 1 } },
  -        effect: { SPR: -1, flags: { F_CASH: -25 } },
  +        effect: { SPR: -1, flags: { F_CASH: -10 } },
  -        effect: { CHR: -1, SPR: -2, flags: { F_CASH: -50, F_HEALTH: 1 } },
  +        effect: { CHR: -1, SPR: -2, flags: { F_CASH: -25, F_HEALTH: 1 } },
  -        effect: { SPR: -1, flags: { F_CASH: -20 } },
  +        effect: { SPR: -1, flags: { F_CASH: -12 } },
  -        effect: { STR: -1, SPR: -1, flags: { F_CASH: -35, F_HEALTH: 1 } },
  +        effect: { STR: -1, SPR: -1, flags: { F_CASH: -20, F_HEALTH: 1 } },
  -        effect: { SPR: -1, flags: { F_CASH: -15 } },
  +        effect: { SPR: -1, flags: { F_CASH: -10 } },
  -        effect: { STR: -1, CHR: -1, flags: { F_CASH: -25, F_HEALTH: 1 } },
  +        effect: { STR: -1, CHR: -1, flags: { F_CASH: -15, F_HEALTH: 1 } },
  -        effect: { SPR: -1, flags: { F_HEALTH: 2, F_CASH: -10 } },
  +        effect: { SPR: -1, flags: { F_HEALTH: 2, F_CASH: -6 } },
  ### packages/data/src/external.ts
  +import { MAX_EXTENSION_CASH_LOSS } from './economy'
  -        cash: -25,
  +        cash: -15,
  -        cash: -35,
  +        cash: -20,
  -        include: 'AGE>=25&AGE<=45',
  +        include: 'AGE>=25&AGE<=45&EVT?[50012,53032,53711]',
  -        cash: -50,
  +        cash: -25,
  -        achievement: { id: 1106, name: '看房', description: '转了一圈，还是先租着', grade: 0 },
  +        achievement: { id: 1106, name: '看房', description: '标价一年一个样，攒钱总慢半拍', grade: 0 },
  -        cash: -30,
  +        cash: -18,
  +        if (d.cash < MAX_EXTENSION_CASH_LOSS)
  +            issues.push(`外部事件 ${d.id} 单次支出过猛：${d.cash}`)
  ### packages/data/src/risk.ts
  +import { MAX_EXTENSION_CASH_LOSS } from './economy'
  -            { id: 53930, text: '你照着对方给的账号转了钱，之后再没人接。', grade: 1, chance: 35, cash: -60, health: 0 },
  +            { id: 53930, text: '你照着对方给的账号转了钱，之后再没人接。', grade: 1, chance: 35, cash: -30, health: 0 },
  -        cash: -30,
  +        cash: -18,
  -            { id: 53932, text: '平台关了，账户里的数字再也点不开。', grade: 2, chance: 45, cash: -80, health: 2 },
  -            { id: 53933, text: '你提早撤了出来，只当交了一笔学费。', grade: 0, chance: 55, cash: -15, health: 0 },
  +            { id: 53932, text: '平台关了，账户里的数字再也点不开。', grade: 2, chance: 45, cash: -30, health: 2 },
  +            { id: 53933, text: '你提早撤了出来，只当交了一笔学费。', grade: 0, chance: 55, cash: -10, health: 0 },
  -        cash: -20,
  +        cash: -12,
  -        cash: -50,
  +        cash: -25,
  -        cash: -35,
  +        cash: -18,
  -        cash: -18,
  +        cash: -12,
  -        cash: -25,
  +        cash: -15,
  -        cash: -40,
  +        cash: -20,
  +        if (d.cash < MAX_EXTENSION_CASH_LOSS)
  +            issues.push(`风险事件 ${d.id} 单次支出过猛：${d.cash}`)
  +            if (o.cash < MAX_EXTENSION_CASH_LOSS)
  +                issues.push(`风险结果 ${o.id} 单次支出过猛：${o.cash}`)
  ### packages/data/src/branch.ts
  -            { id: 54020, condition: 'CHR>=9', text: '你信了朋友，把钱转了过去。', grade: 1, effect: { SPR: -1, flags: { F_CASH: -50 } } },
  +            { id: 54020, condition: 'MNY>=6&CHR>=9', text: '你信了朋友，把钱转了过去。', grade: 1, effect: { SPR: -1, flags: { F_CASH: -30 } } },
  -            { id: 54038, condition: 'MNY>=8', text: '你当场付了半年，转身把门锁换掉。', grade: 0, effect: { SPR: 1, flags: { F_CASH: -40 } } },
  +            { id: 54038, condition: 'MNY>=8', text: '你当场付了半年，转身把门锁换掉。', grade: 0, effect: { SPR: 1, flags: { F_CASH: -25 } } },
  ### packages/core/src/relations.ts
  -import { events, extendedEventWeights, FLAVOR_TRACK_LIST } from '@remake/data'
  +import { events, extendedEventWeights, FLAVOR_TRACK_LIST, isCultivationBlocked } from '@remake/data'
  -/** 治愈后每年复查费：相对治疗期（25~50 点）大减，但不是零 */
  -const FOLLOWUP_FEE_PER_YEAR = 3
  +/** 治愈后每年复查费：相对治疗期（12~25 点）大减，但不是零；47 年约兑 −1.6 MNY */
  +const FOLLOWUP_FEE_PER_YEAR = 1
  +        // 3.12 修仙隔离：命中原版修仙锚点后，世俗自创风味不再进池
  +        if (isCultivationBlocked(id, state.events)) continue

- 兼容与实测：200 局固定种子四流基线为 `76766aee...`（改造前 HEAD）→ `42329290...`（整治后）；原版 6 张快照零 diff；329 项核心/数据测试 + 12 项 Web 测试全过，typecheck / lint / build:web / build:single 全绿。

## 2026-12-24 11:45 · 2.2 属性分叉扩量（目录化 10 组自动分叉，40 条结果 + 8 条成就）

> 用户拍板「2.2 属性分叉扩量」。把 50020 高考组的「按属性自动分流」范式推广为目录化 10 组，覆盖升学起步、年终述职、投资名额、饭桌争执、贵人名片、体检单、选拔公告、涨租、情书、晚年回望。原版词条一字不动、不跨轨；玩家不做选择、不中断推进；入口不读个人属性、不填 chance，属性只决定「走哪条剧情」，不改「有多容易发生」。

- 改了哪些文件：
  - `packages/data/src/branch.ts`（新增）：`attributeForkCatalog` 唯一真相源，派生 `attributeForkEvents`（10 入口 + 40 条 NoRandom 结果）/ `attributeForkEventWeights` / `attributeForkAchievements` + `validateAttributeForks()`（撞号 / 与既有 ID 冲突 / 入口读属性 / 分支缺兜底 / 分支不读属性 / 账本越界 / 覆盖账本 / 成就照抄与重名）。
  - `packages/data/src/extensions.ts` / `index.ts`：接入三条派生物并导出；新增分叉只改 `branch.ts` 目录一处，下游自动生效。
  - `packages/data/src/branch.spec.ts`（新增 5 项）、`packages/core/src/branch.spec.ts`（新增 6 项）：目录自检、不同属性走不同分支、任意组合必有兜底且只命中一条、概率闸门零属性参与、子事件 NoRandom 不进池、账本与成就发放。

- 横向接口与红线：只写既有账本 `F_SENIORITY` / `F_CASH` / `F_HEALTH`，由 3.6 兑现速率与 3.7 晋升阶梯自动接入原版量纲；不碰 `F_CAREER`（职业身份归 `career.ts` 目录），不新造账本或并行引擎。入口用低权重进主线池（不占风味轨），每组一生一次（`exclude: EVT?[自 id]`），子事件 NoRandom 不进池、不递归。

- 新增 10 组属性分叉（**此前不存在，以下是新增原文**，入口条件 / 权重，分支条件 → 结果原文一字不改）:

- 54000 毕业那天，有人给你递来一个去处。（`AGE>=18&AGE<=24&F_CAREER=0`，权重 70）
  - 54010 `INT>=8` → 你被分去技术岗，说明书看得比谁都快。
  - 54011 `CHR>=8` → 你被带去见客户，第一次有人记住你的名字。
  - 54012 `STR>=8` → 你扛着行李箱上了夜班，肩膀比从前宽。
  - 54013 `AGE>=0` → 你在人才市场排了很久，最后进了间小公司。
- 54001 年终述职那天，会议室的灯亮了很久。（`AGE>=24&AGE<=55&F_CAREER>=1&F_SENIORITY>=1`，权重 70）
  - 54014 `INT>=9` → 你把账目摊开，谁也没再打断。
  - 54015 `CHR>=9` → 散会时领导拍了拍你的肩，说下回带个项目。
  - 54016 `STR>=9` → 你连着熬了三个通宵，交付没出一点岔子。
  - 54017 `AGE>=0` → 该说的话都说完了，名单里没有你。
- 54002 有人给你留了个名额，说稳。（`AGE>=22&AGE<=60`，权重 70）
  - 54018 `INT>=10` → 你翻完合同，把笔放下了。
  - 54019 `MNY>=10` → 你投了一笔，不多，就当试水。
  - 54020 `CHR>=9` → 你信了朋友，把钱转了过去。
  - 54021 `AGE>=0` → 你没凑那个热闹，钱还在卡里。
- 54003 饭桌上有人把话说到脸上。（`AGE>=16&AGE<=70`，权重 80）
  - 54022 `CHR>=9` → 你笑了一句，把话题轻轻带过去。
  - 54023 `STR>=9` → 桌子震了一下，之后再没人接话。
  - 54024 `INT>=9` → 你慢慢把道理摆完，对方不吭声了。
  - 54025 `AGE>=0` → 你低头扒完那碗饭，没再抬头。
- 54004 散场时，有人把名片塞进你手里。（`AGE>=20&AGE<=55`，权重 70）
  - 54026 `CHR>=9` → 后来那通电话，真的打通了。
  - 54027 `INT>=9` → 你回了一条得体的短信，对方记了很久。
  - 54028 `MNY>=8` → 你请了一顿饭，席间话都说得体面。
  - 54029 `AGE>=0` → 名片夹在书里，再没翻出来过。
- 54005 体检单上有一行字，你反复看了两遍。（`AGE>=30&AGE<=70`，权重 70）
  - 54030 `STR>=10` → 医生说底子好，改两件小事就行。
  - 54031 `MNY>=8` → 你当天就挂了专家号，钱花得干脆。
  - 54032 `INT>=9` → 你把报告查了个明白，按时复查。
  - 54033 `AGE>=0` → 你把单子折起来，塞进抽屉最底下。
- 54006 公告贴出来那天，你站在人群里看了很久。（`AGE>=12&AGE<=30`，权重 80）
  - 54034 `STR>=9` → 你跑完全程，名字贴在第一行。
  - 54035 `INT>=9` → 笔试最后一题，只有你写对了。
  - 54036 `CHR>=9` → 面试时你没背稿，考官却点了头。
  - 54037 `AGE>=0` → 名单上没有你，你还是把标语收好了。
- 54007 房东临时涨了租，钥匙还攥在他手里。（`AGE>=18&AGE<=45`，权重 70）
  - 54038 `MNY>=8` → 你当场付了半年，转身把门锁换掉。
  - 54039 `CHR>=8` → 你陪他聊了半晌，价格落回原处。
  - 54040 `STR>=8` → 你扛着箱子搬去了更远的一间。
  - 54041 `AGE>=0` → 你在楼道里站了一会儿，给家里打了个电话。
- 54008 那封信在你抽屉里放了一整个春天。（`AGE>=16&AGE<=40`，权重 70）
  - 54042 `CHR>=9` → 你递出去的时候，手很稳。
  - 54043 `INT>=9` → 你写了很长一段，末尾却只留了一句。
  - 54044 `SPR>=9` → 你们没说破，只是后来总一起走那段路。
  - 54045 `AGE>=0` → 春天过去，信纸泛黄，你没再打开。
- 54009 傍晚的楼道里，有人问你这辈子值不值。（`AGE>=60`，权重 60）
  - 54046 `SPR>=9` → 你想了想，说，值。
  - 54047 `INT>=9` → 你摆摆手，说也说不清，反正都过来了。
  - 54048 `MNY>=9` → 你把存折收好，没接这话。
  - 54049 `AGE>=0` → 你没回答，只把窗子关上。
=== ACH ===
- 1121 说明书 / 那几页纸，后来翻得比谁都熟（`EVT?[54010]`，g0）
- 1122 述职 / 名单念到一半，你松了口气（`EVT?[54014]`，g1）
- 1123 最后一页 / 小字看完，那笔钱留在了卡里（`EVT?[54018]`，g1）
- 1124 一句带过 / 那顿饭，后来谁都没再提（`EVT?[54022]`，g0）
- 1125 名片 / 书里夹着的那张纸，多年后还在（`EVT?[54026]`，g0）
- 1126 复查 / 抽屉底下那张单子，终于被翻了出来（`EVT?[54032]`，g0）
- 1127 第一行 / 名次贴出来时，你没敢凑太近（`EVT?[54034]`，g0）
- 1128 一封 / 那年春天，信纸终究没寄出去（`EVT?[54045]`，g0）

- 新增 8 条配套成就（**此前不存在，以下是新增原文**，条件 / 稀有度，按 3.11 合并层降档后展示）:
  - 1121 说明书 / 那几页纸，后来翻得比谁都熟（`EVT?[54010]`，g0）
  - 1122 述职 / 名单念到一半，你松了口气（`EVT?[54014]`，g1）
  - 1123 最后一页 / 小字看完，那笔钱留在了卡里（`EVT?[54018]`，g1）
  - 1124 一句带过 / 那顿饭，后来谁都没再提（`EVT?[54022]`，g0）
  - 1125 名片 / 书里夹着的那张纸，多年后还在（`EVT?[54026]`，g0）
  - 1126 复查 / 抽屉底下那张单子，终于被翻了出来（`EVT?[54032]`，g0）
  - 1127 第一行 / 名次贴出来时，你没敢凑太近（`EVT?[54034]`，g0）
  - 1128 一封 / 那年春天，信纸终究没寄出去（`EVT?[54045]`，g0）

- 接线改动前后原文（`git diff` 原文，一字不改）：

```diff
diff --git a/packages/data/src/extensions.ts b/packages/data/src/extensions.ts
index fe81238..419bd6e 100644
--- a/packages/data/src/extensions.ts
+++ b/packages/data/src/extensions.ts
@@ -23,6 +23,9 @@ import {
 import {
     riskEvents, riskEventWeights, riskAchievements,
 } from './risk'
+import {
+    attributeForkEvents, attributeForkEventWeights, attributeForkAchievements,
+} from './branch'
 
 /**
  * 原版事件搬入风味轨：2026-12-12 新红线后此表**永久留空**。
@@ -2753,6 +2756,8 @@ const flavoredEvents: Event[] = [
     ...externalEvents,
     // 3.10 风险轨道：突发下行事件由 risk.ts 目录派生（含 branch group 结果子事件）。
     ...riskEvents,
+    // 2.2 属性分叉：按属性自动分流的入口与 NoRandom 结果由 branch.ts 目录派生。
+    ...attributeForkEvents,
 ]
 
 /** 癌症已确诊的事件集合：得过癌的判定只看这些旗标，与原版数值无关。 */
@@ -3157,6 +3162,8 @@ export const extendedEventWeights: Map<number, number> = new Map([
     ...externalEventWeights,
     // 3.10 风险轨道权重：由 risk.ts 目录派生。
     ...riskEventWeights,
+    // 2.2 属性分叉入口权重：由 branch.ts 目录派生。
+    ...attributeForkEventWeights,
 ])
 
 /**
@@ -3173,6 +3180,8 @@ export const extendedAchievements: Achievement[] = [
     ...externalAchievements,
     // 3.10 风险轨道成就：由 risk.ts 目录派生。
     ...riskAchievements,
+    // 2.2 属性分叉成就：由 branch.ts 目录派生。
+    ...attributeForkAchievements,
     { id: 936, name: '铲屎官', description: '取名之后，每天多了一件事', grade: 0, condition: 'EVT?[52202]', hide: false, opportunity: AchievementOpportunity.Trajectory },
     { id: 937, name: '送它走', description: '埋在楼下那棵树下', grade: 2, condition: 'EVT?[52204]', hide: true, opportunity: AchievementOpportunity.Trajectory },
     { id: 938, name: '天才少年', description: '做了一份超纲的卷子', grade: 1, condition: 'EVT?[52301]', hide: false, opportunity: AchievementOpportunity.Trajectory },
diff --git a/packages/data/src/index.ts b/packages/data/src/index.ts
index 791f54c..0a53046 100644
--- a/packages/data/src/index.ts
+++ b/packages/data/src/index.ts
@@ -41,6 +41,11 @@ import {
     buildRiskEvents, buildRiskEventWeights, buildRiskAchievements,
     validateRiskEvents,
 } from './risk'
+import {
+    attributeForkCatalog, attributeForkEvents, attributeForkEventWeights, attributeForkAchievements,
+    buildAttributeForkEvents, buildAttributeForkEventWeights, buildAttributeForkAchievements,
+    validateAttributeForks,
+} from './branch'
 
 for (const talent of extendedTalents) {
     if (!talentMap.has(talent.id)) talentMap.set(talent.id, talent)
@@ -126,4 +131,7 @@ export {
     riskCatalog, riskEvents, riskEventWeights, riskAchievements,
     buildRiskEvents, buildRiskEventWeights, buildRiskAchievements,
     validateRiskEvents,
+    attributeForkCatalog, attributeForkEvents, attributeForkEventWeights, attributeForkAchievements,
+    buildAttributeForkEvents, buildAttributeForkEventWeights, buildAttributeForkAchievements,
+    validateAttributeForks,
 }
```

- 为什么：原版 230 处分支散在 1734 个词条里，真正「因开局属性不同走向不同」的日常分叉点偏少。这组目录把 50020 的单点验证扩成可复制的骨架：新增一组只改 `branch.ts` 一处，漏写兜底、入口读属性、越界写账都会被自检拦下；成就只给 8 条耐人寻味的分支，沿用 3.11 稀有度对齐，避免稀释原版。

- 兼容与实测（固定种子 + 四流 200 局基线）：
  - 禁用 2.2 后精确回到 3.11 基线 `ef324349...` 逐字节一致；启用后 `d33e9d9e...`。
  - 300 局：属性分叉入口 1.23 条/局（每组 4%~20%，晚年 4%）；事件原版 33.9 / 自创 18.3 条（原版占 65%），成就原版 3.8 / 自创 10.7 次，平均寿命 33.3；原版关键链稳定（晚期癌症 2% / 癌症感慨 8% / 打工 16% / 考公 20% / 电竞 0%）。
  - 337 项测试全过（325 核心/数据 + 12 Web），typecheck / lint / build 全绿；`snapshots/event.json` 与 `snapshots/achievement.json` 零 diff。

## 2026-12-24 11:20 · 3.11 观望期实测整治（治疗链跨年推进 + 成就稀有度对齐与提示节流）

> 用户点名两处体验问题：「我早想给你提出这两点了」——① 自创成就触发占 75%，原版成就稀有感被稀释；② 自创早发现癌症链 53846→53851 六条经 branch 同年一次倒出，把跨越数年的治疗压进一年。原版词条一字未动；不新增玩家决策，不改引擎结算结构、不新造并行引擎。

- 改了哪些文件：
  - `packages/data/src/extensions.ts`：治疗链 53847~53850 / 53853~53869 / 53872~53873 的下游步骤从 `NoRandom + branch` 级联改为 `flavor: 'health'` 逐年进池（权重 100），入口 53846 的 15% branch 与两组结果分流 `earlyOutcome` / `cancerOutcome` 保持原样。
  - `packages/data/src/index.ts`：扩展成就合并层统一把自创成就（ID>=1000）稀有度降一档（g0 不变、最高 g2），一处收敛、新增自创成就自动生效。
  - `apps/web/src/toast/Achv.tsx`（新增 `pickToastAchvs`）：成就提示原版优先、高 grade 优先、每批最多两条；只有自创成就时只露一次脸。日志成就行与图鉴照常记录全部成就，不丢证据。
  - 测试：`packages/core/src/relations.spec.ts` 早发现线 4 项随新设计改写，`packages/core/src/career-achievement.spec.ts` 与 `packages/data/src/data.spec.ts` 补稀有度对齐断言，`apps/web/src/toast/Achv.spec.ts`（新增 3 项）。

- 为什么：
  - 治疗链：复用 3.5 风味轨（health 轨每年一抽、一生一次、不占主线位）与 3.6 账本兑现，让「查出→治疗→复查」一年一步自然展开；不碰原版「突然与戏剧性」，只让自创治疗有真实时间跨度。权重 100 远高于普通健康风味（默认 1），保证不中途断链、不被插队。
  - 成就层：自创成就多为「走过一步」即得（实测 g2 1.82 次/局 vs 原版 g2 0.16），合并层降档让 g3 只归原版、toast 原版优先，稀有度语义与玩家视野同时回到原版主体；不删成就、不改条件、不碰结算。

- 词条与合并层改动前后原文（一字不改，`git diff` 原文）：

```diff
diff --git a/packages/data/src/extensions.ts b/packages/data/src/extensions.ts
index 756cef9..fe81238 100644
--- a/packages/data/src/extensions.ts
+++ b/packages/data/src/extensions.ts
@@ -2585,7 +2585,9 @@ const flavoredEvents: Event[] = [
     // ===== 早发现线：体检是钥匙，早发现的癌症概率小、治愈率高 =====
     // 与撤回主线的晚发现（10290 突然晚期、命中即死）构成两条对照线：
     // 晚发现靠年龄权重突然砸下来；早发现靠花钱体检换一个温和的机会。
-    // 全链用 branch 级联、NoRandom 不进抽取池，一生一次；概率均为固定百分比，
+    // 入口照出阴影当年确诊（53846→53847 的 15% branch 保留），
+    // 此后的治疗与复查改为一年一步走 health 轨逐年推进（高权重，不占主线位），
+    // 不再把体检→化疗→掉发→虚弱→复查压进同一年；概率均为固定百分比，
     // 不读任何个人属性——守住"个人属性不得影响运气层"这条世界法则。
     {
         // 钥匙：花钱年年体检，养成习惯旗标。小概率照出早期阴影进化疗链。
@@ -2603,32 +2605,26 @@ const flavoredEvents: Event[] = [
         NoRandom: true,
         flavor: 'health',
         effect: { SPR: -2, flags: { F_CASH: -30 } },
-        branch: [{ condition: 'AGE>=28', event: 53848 }],
     },
     {
-        // 化疗第一步：开始治疗，钱与健康债一起上。
+        // 化疗第一步：开始治疗，钱与健康债一起上。次年由 health 轨推进。
         id: 53848, event: '你开始化疗。', grade: 2,
         include: 'EVT?[53847]',
-        NoRandom: true,
         flavor: 'health',
         effect: { STR: -1, SPR: -2, flags: { F_CASH: -45, F_HEALTH: 1 } },
-        branch: [{ condition: 'AGE>=0', event: 53849 }],
         postEvent: '第一次做完，你在洗手间吐了很久。',
     },
     {
         // 化疗第二笔：改编吸毒链"日渐消瘦"的重复恶化笔法。
         id: 53849, event: '化疗让头发一把把地掉。', grade: 2,
         include: 'EVT?[53848]',
-        NoRandom: true,
         flavor: 'health',
         effect: { CHR: -2, SPR: -2, flags: { F_CASH: -30, F_HEALTH: 1 } },
-        branch: [{ condition: 'AGE>=0', event: 53850 }],
     },
     {
         // 化疗第三笔：身体逐渐虚弱。结尾用互斥分支分康复 / 晚期。
         id: 53850, event: '你的身体一天比一天虚弱。', grade: 2,
         include: 'EVT?[53849]',
-        NoRandom: true,
         flavor: 'health',
         effect: { STR: -1, SPR: -2, flags: { F_HEALTH: 2 } },
         branch: [
@@ -2658,63 +2654,56 @@ const flavoredEvents: Event[] = [
     // ===== 男女分流的多癌种线：原版出生旗标分流，全部自创，原版一字不动 =====
     // 性别直接读原版 10001(男孩)/10002(女孩)，10110/10111 按原版恋爱线的写法并入双方。
     // 入口概率很小（1~2%/年）、年龄窗口错开；治疗有真实支出；治愈后每年留一笔小复查费。
+    // 查出→治疗→复查改为一年一步走 health 轨逐年推进（高权重、不占主线位），
     // 康复判定只读 F_CHECKUP（体检行为旗标），不读任何个人属性——守住世界法则。
     {
         id: 53853, event: '体检报告上写着一个你没见过的词：甲状腺结节。', grade: 2,
         include: 'AGE>=28&AGE<=52&EVT?[10002,10110,10111]&EVT![53853]',
         flavor: 'health', chance: 2, chanceLabel: '甲状腺问题被查出来',
         effect: { SPR: -1, flags: { F_CASH: -20 } },
-        branch: [{ condition: 'AGE>=0', event: 53854 }],
     },
     {
         id: 53854, event: '甲状腺手术做完了，接下来还要吃药和复查。', grade: 2,
-        include: 'EVT?[53853]', NoRandom: true, flavor: 'health',
+        include: 'EVT?[53853]', flavor: 'health',
         effect: { STR: -1, SPR: -1, flags: { F_CASH: -40, F_HEALTH: 1 } },
-        branch: [{ condition: 'AGE>=0', event: 53869 }],
     },
     {
         id: 53857, event: '乳腺彩超照出一小块阴影，医生说要再做一次。', grade: 2,
         include: 'AGE>=38&AGE<=68&EVT?[10002,10110,10111]&EVT![53857]',
         flavor: 'health', chance: 2, chanceLabel: '乳腺问题被查出来',
         effect: { SPR: -1, flags: { F_CASH: -25 } },
-        branch: [{ condition: 'AGE>=0', event: 53858 }],
     },
     {
         id: 53858, event: '手术后你做完了疗程，头发掉了一片。', grade: 2,
-        include: 'EVT?[53857]', NoRandom: true, flavor: 'health',
+        include: 'EVT?[53857]', flavor: 'health',
         effect: { CHR: -1, SPR: -2, flags: { F_CASH: -50, F_HEALTH: 1 } },
-        branch: [{ condition: 'AGE>=0', event: 53869 }],
     },
     {
         id: 53861, event: '体检的指标一路往上走，医生建议再查一次前列腺。', grade: 2,
         include: 'AGE>=52&AGE<=82&EVT?[10001,10110,10111]&EVT![53861]',
         flavor: 'health', chance: 2, chanceLabel: '前列腺问题被查出来',
         effect: { SPR: -1, flags: { F_CASH: -20 } },
-        branch: [{ condition: 'AGE>=0', event: 53862 }],
     },
     {
         id: 53862, event: '治疗结束，你开始按时吃药，夜里起身的次数多了。', grade: 2,
-        include: 'EVT?[53861]', NoRandom: true, flavor: 'health',
+        include: 'EVT?[53861]', flavor: 'health',
         effect: { STR: -1, SPR: -1, flags: { F_CASH: -35, F_HEALTH: 1 } },
-        branch: [{ condition: 'AGE>=0', event: 53869 }],
     },
     {
         id: 53865, event: '你摸到一处不对劲，去了医院，结果出来得很不妙。', grade: 2,
         include: 'AGE>=18&AGE<=45&EVT?[10001,10110,10111]&EVT![53865]',
         flavor: 'health', chance: 1, chanceLabel: '被查出问题',
         effect: { SPR: -1, flags: { F_CASH: -15 } },
-        branch: [{ condition: 'AGE>=0', event: 53866 }],
     },
     {
         id: 53866, event: '化疗做了几个疗程，你瘦了一圈，但医生说反应不错。', grade: 2,
-        include: 'EVT?[53865]', NoRandom: true, flavor: 'health',
+        include: 'EVT?[53865]', flavor: 'health',
         effect: { STR: -1, CHR: -1, flags: { F_CASH: -25, F_HEALTH: 1 } },
-        branch: [{ condition: 'AGE>=0', event: 53869 }],
     },
     {
         // 结果分流：同一组里按 F_CHECKUP 分两套份额——体检的人康复率明显更高。
         id: 53869, event: '一个疗程下来，你在等复查结果。', grade: 2,
-        include: 'EVT?[53854,53858,53862,53866]', NoRandom: true, flavor: 'health',
+        include: 'EVT?[53854,53858,53862,53866]', flavor: 'health',
         branch: [
             { condition: 'F_CHECKUP>=1', event: 53870, chance: 95, group: 'cancerOutcome', chanceLabel: '年年体检，复查过关' },
             { condition: 'F_CHECKUP>=1', event: 53871, chance: 5, group: 'cancerOutcome', chanceLabel: '还是复发了' },
@@ -2741,11 +2730,10 @@ const flavoredEvents: Event[] = [
         include: 'AGE>=15&AGE<=30&EVT![53872]',
         flavor: 'health', chance: 1, chanceLabel: '好奇尝了一口',
         effect: { SPR: -1, flags: { F_HEALTH: 2, F_CASH: -10 } },
-        branch: [{ condition: 'AGE>=0', event: 53873 }],
     },
     {
         id: 53873, event: '后来你把这个习惯戒掉了，说起那段日子只当是走错了一步。', grade: 1,
-        include: 'EVT?[53872]', NoRandom: true, flavor: 'health',
+        include: 'EVT?[53872]', flavor: 'health',
         effect: { SPR: 1, flags: { F_HEALTH: -1 } },
     },
 
@@ -3158,6 +3146,11 @@ export const extendedEventWeights: Map<number, number> = new Map([
     // 3.7 分配器兜底入口：只在成年漏网者（F_CAREER=0）命中，权重适中；
     // 三个结果事件 NoRandom，只由 branch 触发，不进池。
     [53890, 300],
+    // 3.11 治疗链跨年推进：后续步骤进 health 轨逐年抽，权重远高于普通健康风味（默认 1），
+    // 保证「查出→治疗→复查」一年一步，不再同年一次倒完；入口与结果事件仍不进池。
+    [53848, 100], [53849, 100], [53850, 100],
+    [53854, 100], [53858, 100], [53862, 100], [53866, 100], [53869, 100],
+    [53873, 100],
     // 3.7 第 4 层：下行入口权重同样从职业目录派生，新增跌落节点只改目录一处。
     ...careerSetbackWeights,
     // 3.9 外部事件轨道权重：由 external.ts 目录派生。
diff --git a/packages/data/src/index.ts b/packages/data/src/index.ts
index 8650983..791f54c 100644
--- a/packages/data/src/index.ts
+++ b/packages/data/src/index.ts
@@ -70,8 +70,19 @@ for (const [rawId, relocation] of Object.entries(flavorRelocations)) {
 // 成就原本没有扩展通道。core/achievement.ts 在 import 时就按
 // opportunity 分组建索引，所以合并必须发生在这里（模块顶层），
 // 晚了就进不了 OpportunityMap，扩展成就永远不会触发。
+//
+// 3.11 稀有度对齐：自创成就（1000+）多为「走过一步」即得，
+// 若与原版 g2/g3 同级，会让原版稀有结局失去分量。此处统一降一档
+// （g0 不变、g3 最高 g2），新增自创成就自动生效，不必在每处目录手工同步；
+// 只动展示稀有度，不动触发条件、事件池与结算。
 for (const achievement of extendedAchievements) {
-    if (!achievementMap.has(achievement.id)) achievementMap.set(achievement.id, achievement)
+    if (achievementMap.has(achievement.id)) continue
+    achievementMap.set(
+        achievement.id,
+        achievement.id >= 1000 && achievement.grade > 0
+            ? { ...achievement, grade: achievement.grade - 1 }
+            : achievement,
+    )
 }
 
 // 将扩展事件以低权重加入各年龄的事件池，使其偶尔可见。
```

- 实测与硬证据（固定种子 + 四流 200 局基线）：
  - 禁用 3.11 后精确回到风险轨基线 `68252edd...` 逐字节一致；启用后 `ef324349...`。
  - 单独去掉成就降档后哈希仍是 `ef324349...`，证明稀有度校准零结算影响。
  - 300 局：同年多条治疗链只剩设计内的「入口→确诊」「疗程结束→复查结果」（53869+53870 57 次 / 53846+53847 17 次 / 53850+53851 17 次 / 53869+53871 6 次），原 6 条同年连发消失；治疗链完整率 100%（确诊 6% → 化疗 6% → 掉发 6% → 虚弱 6% → 康复 6%）。
  - 原版关键链不变：吸毒 5% / 晚期癌症 2% / 癌症被攻克 7% / 打工 16% / 考公 20%；事件自创占比 32% 不变，平均寿命 31.3→32.7。
  - 326 项测试全过（314 核心/数据 + 12 Web），typecheck / lint / build 全绿；`snapshots/event.json` 与 `snapshots/achievement.json` 零 diff。

## 2026-12-23 10:50 · 3.10 风险轨道（突发下行，10 条自创事件 + 4 条互斥结果 + 10 条成就）

> 用户确认按 `external.ts` / `tracks.ts` 目录范式开风险轨道。原版词条一字未动；全部自创，不搬运、不改写原版。新增 `risk` 轨（每 7 年抽一次，7 与 2/3/4/5 互质，不与任何稀有轨同年叠加），沿用现有风味轨抽取引擎，不新造并行引擎。概率只认 AGE / EVT / F_ / TRIES，不读个人属性；玩家不做选择；概率文本隐藏。

- 改了哪些文件：
  - `packages/data/src/event.types.ts`：`EventFlavorTrack` 追加 `'risk'`（字面量联合供 v-transform 生成 schema，校验同步追加）。
  - `packages/data/src/tracks.ts`：`flavorTracks.risk = { label: '风险', interval: 7 }`，抽卡 / 间隔 / 标签全派生。
  - `packages/data/src/risk.ts`（新增）：`riskCatalog` 目录（唯一真相源），派生 `riskEvents`（含 `branch.group` 结果子事件）/ `riskEventWeights` / `riskAchievements` + `validateRiskEvents()`（撞号 / 概率读属性 / 账本越界 / 上行收益 / 结果份额超额 / 文案照抄 / 重名）。
  - `packages/data/src/extensions.ts` / `index.ts`：接入三条派生物并导出。
  - `packages/data/src/risk.spec.ts`（新增 7 项）、`packages/core/src/risk.spec.ts`（新增 8 项）、`packages/core/src/relations.spec.ts`（旧断言改为按目录派生；`runAt` 补齐四流种子，修复 era/risk 带固定概率时同种子测试退化到 Math.random 的隐患）。

- 横向接口（0.0a）：只写 `F_CASH` / `F_HEALTH` 两本既有账本，由 3.6 兑现速率（每 30 兑 ±1 MNY、每 6 兑 −1 STR）自动接入原版量纲；风险只带来下行代价（`cash<=0`、`health>=0`，自检硬拦上行收益），不直接改 `F_CAREER` / `F_SENIORITY`——职业跌落归职业目录 setback 层，两套不越界。复用 3.4d 结果互斥分流 `branch.group`，分流掷骰走风味流，不扰动主线 / 概率 / 时序三条随机流。

- 新增 10 条风险事件（**此前不存在，以下是新增原文**，格式：ID 事件文本，条件，固定概率，写账）：
  - 53920 一通电话催着你立刻转账，号码从没见过。（`AGE>=18&AGE<=75`，13%，由结果互斥分支写账）
    - 53930 你照着对方给的账号转了钱，之后再没人接。（35% 份额，F_CASH-60）
    - 53931 你去银行柜台问了一句，把电话挂了。（65% 份额，无账本变动）
  - 53921 一纸传票寄到了家里。（`AGE>=25&AGE<=65`，12%，F_CASH-30 / F_HEALTH+2）
  - 53922 朋友拉你进了一个稳赚的项目。（`AGE>=28&AGE<=60`，14%，由结果互斥分支写账）
    - 53932 平台关了，账户里的数字再也点不开。（45% 份额，F_CASH-80 / F_HEALTH+2）
    - 53933 你提早撤了出来，只当交了一笔学费。（55% 份额，F_CASH-15）
  - 53923 路口一声急刹，你被撞倒在斑马线上。（`AGE>=16&AGE<=75`，12%，F_CASH-20 / F_HEALTH+5）
  - 53924 替人签了担保，到了还款日才想起自己按过手印。（`AGE>=24&AGE<=58`，12%，F_CASH-50）
  - 53925 合同里夹了一行小字，签字时谁都没留意。（`AGE>=22&AGE<=55`，13%，F_CASH-35 / F_HEALTH+2）
  - 53926 买来的东西没用几天就坏了，店家翻脸不认。（`AGE>=20&AGE<=65`，12%，F_CASH-18）
  - 53927 家门虚掩着，抽屉里的东西少了一样。（`AGE>=18&AGE<=80`，12%，F_CASH-25 / F_HEALTH+1）
  - 53928 一段断章取义的截图在本地群里传开了。（`AGE>=18&AGE<=55`，11%，F_HEALTH+3）
  - 53929 干了大半年，工钱到了年底还没结清。（`AGE>=20&AGE<=60`，13%，F_CASH-40 / F_HEALTH+1）

- 新增 10 条配套成就（**此前不存在，以下是新增原文**，格式：ID 名称 / 描述，条件，稀有度）：
  - 1111 来电 / 那之后，陌生号码你都要多听两句（`EVT?[53920]`，g0）
  - 1112 传票 / 翻完那几页纸，你第一次认真找了律师（`EVT?[53921]`，g1）
  - 1113 项目 / 后来再提起这事，你只说看过一眼（`EVT?[53922]`，g0）
  - 1114 斑马线 / 躺了半个月，走路时总先看两边（`EVT?[53923]`，g1）
  - 1115 手印 / 从那以后，别人的事你不再轻易落笔（`EVT?[53924]`，g1）
  - 1116 小字 / 吃过亏之后，你学会把每一页都翻完（`EVT?[53925]`，g0）
  - 1117 来回 / 跑了几趟，最后还是自己认了（`EVT?[53926]`，g0）
  - 1118 换锁 / 出门前，你总要再拉一把门（`EVT?[53927]`，g0）
  - 1119 截图 / 解释了几句，最后懒得再说（`EVT?[53928]`，g0）
  - 1120 欠条 / 那张纸折了又折，一直夹在证件里（`EVT?[53929]`，g0）

- 为什么：外部事件轨解决「时代推着走」，风险轨补上「无常」——同样家底与健康的人，会不会撞上诈骗、官司、事故与暴雷，是命运另掷的骰子。同时首次把 3.4d 结果互斥分流接进风味轨，验证既有机制横向复用，不新造并行引擎。

- 兼容性（硬证据）：固定种子 + 四流 200 局基线，启用后 `68252edd...`；**禁用风险轨道（回退全部 risk 相关文件）后精确回到外部轨基线 `e06e7190...` 逐字节一致**。调参记录：初版健康债偏重（最高 F_HEALTH+8），300 局「癌症被攻克」从 8% 漂到 6%、死亡从 101% 漂到 99%；下调健康债定标后收敛到 7% / 100%，吸毒 5% / 晚期癌症 2% 不变。200 局风险轨每条命中 10%~19%，平均一局 1.94 条。313 项测试全过（新增 15 项专项）；typecheck / lint / build 全绿；`snapshots/event.json` 与 `snapshots/achievement.json` 零 diff。

## 2026-12-23 10:25 · 3.9 外部事件轨道（时代 / 不可控环境，10 条自创事件 + 10 条成就）

> 用户确认开外部事件轨道。原版词条一字未动；全部自创，不搬运、不改写原版。新增 `era` 轨（每 5 年抽一次，与现有 1/2/3/4 年轨全错开），沿用现有风味轨抽取引擎，不新造并行引擎。概率只认 AGE / EVT / F_ / TRIES，不读个人属性；玩家不做选择；概率文本隐藏。

- 改了哪些文件：
  - `packages/data/src/event.types.ts`：`EventFlavorTrack` 追加 `'era'`（字面量联合供 v-transform 生成 schema）。
  - `packages/data/src/tracks.ts`（新增）：全部轨道参数唯一真相源 `flavorTracks`（间隔 / 中文标签 / 亲情账本键）+ 派生 `FLAVOR_TRACK_IDS` / `FLAVOR_TRACK_LIST` + `validateFlavorTracks()`。新增轨道只改类型与目录两处相邻定义，下游全派生、漏改编译报错。
  - `packages/core/src/relations.ts`：抽卡列表 / 间隔 / 关系轨 / 亲情账本 / 中文标签全部从 `FLAVOR_TRACK_LIST` 派生，不再手写第二份清单。
  - `packages/data/src/external.ts`（新增）：`externalCatalog` 目录（唯一真相源），派生 `externalEvents` / `externalEventWeights` / `externalAchievements` + `validateExternalEvents()`（撞号 / 概率读属性 / 账本越界 / 文案照抄）。
  - `packages/data/src/extensions.ts` / `index.ts`：接入三条派生物并导出。
  - `packages/data/src/external.spec.ts`（新增 7 项）、`packages/core/src/external.spec.ts`（新增 7 项）、`packages/core/src/relations.spec.ts`（旧断言改为按目录派生）。

- 横向接口（0.0a）：只写 `F_CASH` / `F_HEALTH` 两本既有账本，由 3.6 兑现速率（每 30 兑 ±1 MNY、每 6 兑 −1 STR）自动接入原版量纲；不直接改 `F_CAREER` / `F_SENIORITY`——时代不替个人决定身份，只通过家底与健康影响职业线。

- 新增 10 条外部事件（**此前不存在，以下是新增原文**，格式：ID 事件文本，条件，固定概率，写账）：
  - 53910 老家那边传来了拆迁的消息。（`AGE>=6&AGE<=22`，14%，`F_CASH+60`）
  - 53911 东西忽然贵了一截，工资却没动。（`AGE>=18&AGE<=45`，16%，`F_CASH-25`）
  - 53912 你所在的行业一下子热了起来。（`AGE>=22&AGE<=38`，15%，`F_CASH+45 / F_HEALTH+6`）
  - 53913 行业缩编，办公室空了一半。（`AGE>=26&AGE<=48`，14%，`F_CASH-35 / F_HEALTH+4`）
  - 53914 老家通了高铁，回家只要半天。（`AGE>=12&AGE<=35`，12%，`F_CASH+20`）
  - 53915 房价翻了一倍，看房的人却更多了。（`AGE>=25&AGE<=45`，14%，`F_CASH-50`）
  - 53916 手续简化了，门槛低了不少。（`AGE>=30&AGE<=55`，12%，`F_CASH+30`）
  - 53917 医院添了新设备，排队短了些。（`AGE>=40&AGE<=70`，12%，`F_HEALTH-8`）
  - 53918 停工了小半个月，工资照旧扣。（`AGE>=20&AGE<=55`，13%，`F_CASH-30`）
  - 53919 时代翻过一页，你也没再赶那趟车。（`AGE>=60`，14%，`F_CASH+15 / F_HEALTH-6`）

- 新增 10 条配套成就（**此前不存在，以下是新增原文**，格式：ID 名称 / 描述，条件，稀有度）：
  - 1101 老宅 / 家里多了一笔说不清来由的钱（`EVT?[53910]`，g1）
  - 1102 涨价 / 同样的钱，买到的少了一点（`EVT?[53911]`，g0）
  - 1103 风口 / 那几年，机会自己找上门（`EVT?[53912]`，g1）
  - 1104 空了一半 / 工位还在，人少了（`EVT?[53913]`，g0）
  - 1105 半天到家 / 路变短了，人也常回去了（`EVT?[53914]`，g0）
  - 1106 看房 / 转了一圈，还是先租着（`EVT?[53915]`，g0）
  - 1107 松绑 / 原本办不成的事，这回办成了（`EVT?[53916]`，g0）
  - 1108 新设备 / 少跑了几次，身体缓过来一点（`EVT?[53917]`，g0）
  - 1109 停工 / 日子照过，进项断了一截（`EVT?[53918]`，g0）
  - 1110 翻篇 / 慢下来之后，反而睡得着了（`EVT?[53919]`，g1）

- 为什么：职业线解决「内部成长」，外部事件轨补上「时代推着走」——同样属性与天赋的人，赶上什么环境会走出不同人生，补计划 0.1 里「重开差异弱」的核心缺口。也为未来风险轨立好目录化范本：轨道参数一处、事件一处，下游派生、自检拦漏改。

- 兼容性（硬证据）：固定种子 + 四流 200 局基线，启用后 `9275c85f...`；**禁用外部轨道（移除 era 抽取与三条派生物）后精确回到第 5 层 `b16a1192...` 逐字节一致**。调参记录：初版每 2 年抽，每条命中 35%~64%（一局 5~6 条），原版 10290 晚期癌症从 4% 漂到 7%；改为每 5 年抽（与 1/2/3/4 年轨全错开）后收敛到 23%~46%（一局约 3 条），300 局原版链同步回到吸毒 5% / 晚期癌症 4% / 死亡 101%。298 项测试全过（新增 14 项专项）；typecheck / lint / build 全绿；`snapshots/event.json` 与 `snapshots/achievement.json` 零 diff。

## 2026-12-23 09:15 · 3.7 第五层「成就 / 图鉴」（三件套收口，24 条自创 + 4 条复用）

> 用户确认开第 5 层。原版成就 165 条一字未动，已有成就优先复用做载体，只有没覆盖的节点才自创；新增职业成就只改 `careerKinds` 一处，图鉴与自检全部派生。不写 flags、不掷骰、不改事件池，玩家不做选择。

- 改了哪些文件：
  - `packages/data/src/career.ts`：新增 `CareerAchievement` / `CareerAchievementReuse` / `CareerAchievementNew` 类型与 `achievements` 目录字段、`careerGlobalAchievements` 跨档成就表；派生 `careerAchievements`（24 条自创，进图鉴）、`buildCareerAchievementReuses`（复用登记）、`validateCareerAchievements()`（自检撞号 / 重名 / 读属性 / 照抄事件原文 / 复用不存在）。
  - `packages/data/src/extensions.ts` / `index.ts`：把 `...careerAchievements` 接入 `extendedAchievements` 并导出新符号。
  - `packages/data/src/career.spec.ts`（新增 6 项自检）、`packages/core/src/career-achievement.spec.ts`（新增 6 项运行专项）。

- 复用既有成就做载体（**成就原文未改，改动前 = 改动后**，只是在目录登记证据关系）：
  - 204「为公 / 考上公务员」→ 11127
  - 206「从头再来 / 创业失败」→ 11172
  - 169「江南皮革厂 / 工厂倒闭了」→ 10473
  - 982「除名 / 被开除党籍」→ 53511

- 新增 24 条职业成就（**此前不存在，以下是新增原文**，格式：ID 名称 / 描述，条件，稀有度）：
  - 1077 打卡 / 工牌挂上了，日子开始按周过（`EVT?[11123]`，g0）
  - 1078 自己干 / 招牌是你自己挑的字（`EVT?[11124]`，g1）
  - 1079 进组 / 工位在实验室最里头（`EVT?[11155]`，g1）
  - 1080 大厂 / 工牌刷开了旋转门（`EVT?[10737]`，g1）
  - 1081 进厂 / 换上工装，上了夜班（`EVT?[10468]`，g0）
  - 1082 将就 / 也算有了个去处（`EVT?[53890]`，g0）
  - 1083 带人 / 新人喊你师父（`EVT?[53894]`，g1）
  - 1084 拍板 / 会议室里等你点头（`EVT?[53895]`，g2）
  - 1085 第一个人 / 工资表上多了个名字（`EVT?[53896]`，g1）
  - 1086 不上手 / 你只管看报表了（`EVT?[53897]`，g2）
  - 1087 独当一面 / 材料最后都过你的手（`EVT?[53898]`，g1）
  - 1088 半级 / 调令上换了行字（`EVT?[53899]`，g2）
  - 1089 第二作者 / 名字排在了导师后面（`EVT?[53900]`，g1）
  - 1090 带学生 / 有人开始等你改论文（`EVT?[53901]`，g2）
  - 1091 里间 / 工位挪进了有窗的屋（`EVT?[53902]`，g1）
  - 1092 点名 / 会议室换了，座位也换了（`EVT?[53903]`，g2）
  - 1093 带班 / 线上的人听你安排（`EVT?[53904]`，g1）
  - 1094 管产线 / 线上出了问题都找你（`EVT?[53905]`，g2）
  - 1095 名单 / 工位清空只用了半小时（`EVT?[53906]`，g1）
  - 1096 忽然 / 那年你停下来算了一笔账（`EVT?[53907]`，g1）
  - 1097 没人劝了 / 第二次倒下，安静得多（`EVT?[53908]`，g2）
  - 1098 撤组 / 项目砍掉，钥匙也收走了（`EVT?[53909]`，g1）
  - 1099 老资历 / 这一行，没人比你更久（`F_SENIORITY>=4`，g2）
  - 1100 又坐稳了 / 换了个地方，还是撑了下来（`EVT?[53906,53908,53909,10473,11172]&F_SENIORITY>=1`，g2）

- 为什么：五层结构的最后一层，把「天赋（钥匙）+ 事件（经历）+ 成就（证据）」三件套收口。优先复用原版成就（为公 / 从头再来 / 江南皮革厂）与既有扩展成就（除名），不自创重复证据；补上入口 / 晋升 / 跌落与生涯里程碑的缺口，让上行与下行都有痕迹。文案按原版语感写短名 + 简短结果描述，自检硬拦照抄事件原文。

- 兼容性（硬证据）：固定种子 + 四流 200 局基线，第 4 层 `b16a1192...` → 第 5 层 `b16a1192...`，**逐字节一致**——成就层零事件/账本副作用。284 项测试全过（新增 12 项专项）；typecheck / lint 全绿。200 局实测命中：打卡 39 / 将就 31 / 为公 23 / 独当一面 2 / 名单 8 / 忽然 4 / 撤组 6 / 老资历 1 / 又坐稳了 6；L2 晋升与二次暴雷等稀有路径 0 命中，与第 3 层晋升本身稀疏一致，不为此改事件池。

## 2026-12-20 09:25 · 3.7 第四层「转型与跌落」（原版跌落挂账 + 自创概率入口）

> 用户确认开第 4 层。原版职业词条一字未动：3 个原版节点只挂账，4 条自创入口由目录派生。下行可以掷骰，但概率只认 AGE / EVT / F_ / TRIES，不读个人属性（守世界法则二）。玩家全程不做选择。

- 改了哪些文件：
  - `packages/data/src/career.ts`：新增 `CareerSetback` 类型 + 7 个节点的 `setbacks` 目录项；派生 `careerSetbackLedger`（账本表）、`careerSetbackEvents`（4 条自创入口）、`careerSetbackWeights`（权重）、`careerSetbackSuppression`（叙事互斥）、`validateCareerSetbacks()`（自检）。晋升条件加 `F_CAREER=本档` 守卫。
  - `packages/data/src/extensions.ts` / `index.ts`：接入四个派生产物，导出新符号。
  - `packages/core/src/event.ts`：`triggerCore()` 应用跌落账本；跨职业入口触发时旧资历清零重攒（转行）；档位守卫阻止旧档晋升。
  - `packages/core/src/setback.spec.ts`（新增 12 项）、`packages/data/src/career.spec.ts`（新增 5 项自检）、`career.spec.ts` / `promotion.spec.ts`（更新转行与条件断言）。

- 原版挂账节点（**词条未改，只按 ID 写账本**，改动前 = 改动后原文）：
  - 11172「你创业失败。/ 家人支持你继续创业。」→ 家底 −40、健康债 +6、资历归零，档位保留（原版写明继续创业）。
  - 10473「工厂倒闭了，厂长带着小姨子跑了。/ 你失业了。」→ 档位归零、资历归零、现金 −15、健康债 +3。
  - 53511「查了半年，你被开除了党籍。」→ 档位归零、资历归零、现金 −50、健康债 +9；判刑→出狱→找工作仍走原链。

- 新增 4 条自创跌落入口（**此前不存在，以下是新增原文**）：
  - 53906「名单贴出来的时候，你还在改上一版方案。」（AGE 30~50 & F_CAREER∈{1,5} & F_SENIORITY>=1；固定 12%；→ 无业，现金 −30，健康债 +8）
  - 53907「你忽然不知道这些年忙的是什么。」（AGE 38~50 & F_CAREER>=1 & F_SENIORITY>=1；固定 9%；不换档，资历 −1，现金 −20，健康债 +10）
  - 53908「这次没人再劝你从头来过。」（AGE>=35 & EVT?[11172] & F_CAREER=2；固定 15%；→ 打工人，现金 −50，健康债 +12）
  - 53909「项目砍了，工位也撤了。」（AGE>=40 & F_CAREER=4 & F_SENIORITY>=1；固定 12%；→ 打工人，现金 −25，健康债 +9）

- 机制改动（改动前 → 改动后）：
  - 转行资历：改动前「跨职业入口只覆盖 F_CAREER，旧资历累加保留」→ 改动后「跨职业入口覆盖 F_CAREER 且 F_SENIORITY 重置为 1」。例：打工 1 → 升职 2 → 创业，改动前资历 3，改动后 1。
  - 晋升条件：改动前 `F_SENIORITY>=N&能力&前一级EVT` → 改动后 `F_CAREER=本档&F_SENIORITY>=N&能力&前一级EVT`。防止转行后旧档宿主事件按旧资历晋升。
  - 叙事互斥：新增 3 组映射（被裁→原岗位日常/升迁退场、二次暴雷→创业资历节点退场、课题组解散→科研资历节点退场），既有映射一条未删。

- 为什么：五层原方案全是上升视角，但职业最有分量的部分是下行——戏剧性来自落差。原版本身就有这个基因（1116 被举报→开除→判刑→出狱），所以优先挂原版节点，自创只补原版没有的被裁 / 中年危机 / 二次暴雷 / 课题组解散。概率层用固定百分比，属性只决定「能不能进门、走多远」，不决定「会不会倒霉」。

- 兼容性（硬证据）：固定种子 + 四流 200 局基线，第 3 层改造前 `0da8ce57...` → 启用第 4 层 `b16a1192...`；**把第 4 层数据全部关掉并把引擎回退到 HEAD 后，哈希精确回到 `0da8ce57...` 逐字节一致**——所有变化都来自第 4 层。原版链 300 局命中率不变：吸毒 5%、癌症 4%、死亡 101%。272 项测试全过（新增 17 项专项）；typecheck / lint / build:web 全绿。实测下行入口命中：被裁 3%、中年危机 2%、课题组解散 2%（200 局）。

## 2026-12-19 11:15 · 3.7 第三层「阶段晋升」（资历+能力自动判定，横向接口接线）

> 用户拍板方向：资历达标自动晋升（挂在本档日常节点上，不掷骰、不给玩家选）。实测发现原版升迁词条 10746/10747「升职」、11259「副教授」命中率均为 0，资历只能靠 11147/11164 等日常词条缓慢累积（中位 1 / p90 2 / max 3），所以必须补真阶梯。原版词条一字未动。

- 改了哪些文件：
  - `packages/data/src/career.ts`：职业目录新增 `CareerPromotion` 类型 + 每个职业的 `promotion` 阶梯（6 档 × 2 级）；派生 `careerPromotionLedger`（宿主→检查表）、`careerPromotionEvents`（12 条结果事件）。阶梯数据登记在目录一处，下游全部派生（守 0.0b 红线）。
  - `packages/data/src/extensions.ts` / `index.ts`：晋升结果事件进 extendedEvents，导出新符号。
  - `packages/core/src/event.ts`：`trigger()` 结算宿主后查晋升表，资历达标 + 能力达标 + 该级未触发 → 自动触发结果事件；逐级晋升（第二级条件自动带前一级 EVT），一次只升一级，不递归。
  - `packages/core/src/promotion.spec.ts`（新增 11 项）、`career.spec.ts`（1 项断言隔离晋升）。

- 新增 12 条晋升结果事件（原版词条零改动，以下是新增原文）：
  - 打工人：53894「熬了几年，你终于带上了新人。」（INT>=6，F_CASH+15/F_HEALTH+6）
    53895「你被推到了台前，成了能拍板的人。」（CHR>=7，+25/+12）
  - 创业者：53896「生意站稳了脚跟，你雇了第一个人手。」（MNY>=6，+20/+9）
    53897「公司上了轨道，你不再事事亲力亲为。」（CHR>=7，+30/+12）
  - 公务员：53898「你熬成了科室里能独当一面的老人。」（INT>=6，+12/+6）
    53899「一纸调令下来，你升了半级。」（CHR>=7，+18/+9）
  - 科研/学术：53900「你的名字挂上了课题组的第二位。」（INT>=8，+15/+12）
    53901「评审通过，你终于带起了自己的学生。」（INT>=9，+25/+15）
  - 名企：53902「你带上了几个人，工位挪进了里间。」（INT>=7，+25/+12）
    53903「年会上你被点名，升了一级。」（CHR>=7，+35/+15）
  - 工厂工人：53904「你成了线上带班的师傅。」（STR>=6，+12/+9）
    53905「你被调去管整条产线。」（INT>=6，+20/+12）
  - 每条结果事件写入 F_CASH（每 30 兑 1 MNY 家境）/ F_HEALTH（每 6 兑 −1 STR 体质）/ F_SENIORITY +1（晋升本身是资历里程碑，让下一级能被逐级触发）。

- 为什么：第 3 层的核心不是加钱，是让职业线「从进门到走多远」有真实分叉——同是打工人，熬出资历且INT够的带新人、CHR够的进管理层，属性定结果不掷骰。横向接口 F_CASH/F_HEALTH 按 0.0a 红线写死，职业线接入 3.6 收支/健康账本，不再是孤岛。

- 兼容性（硬证据）：固定种子 + 四流的 200 局基线，**禁用晋升后哈希精确回到改造前 `222f875a...`，逐字节一致**——证明所有变化只来自晋升机制，原版逻辑零误伤。启用晋升后原版链命中率不变：吸毒 5%、癌症 4%、死亡 101%（300 局）。256 项测试全过（新增 11 项晋升专项）；typecheck、lint、build:web 通过。

## 2026-12-19 10:52 · 新增可扩展性红线（0.0b，纯文档，不动词条）

> 用户拍板：「所有的机制必须是方便后期加入，方便修改的，以这个新增职业为例」。本次只写设计红线与长期记忆，**没有增删改任何词条、没有改代码**，无需基线对比。

- 改了哪些文件：
  - `DEVELOPMENT_PLAN.md`：第 0 节新增 **0.0b 可扩展性红线**（法则四）——单一真相源 / 新增只改一处 / 漏改会报错 / 兼容底线用硬证据，附「以新增职业为例」的 8 条验收清单；3.7 节职业目录标明为首个范本。
  - `.workbuddy/memory/MEMORY.md`：同步到原则层，以后会话自动带上。
- 为什么：职业目录改造证明「散落 6 处、漏改不报错」是结构性问题；职业还剩晋升 / 转型 / 图鉴三层，未来还有外部事件 / 风险轨道，先立红线再铺量。技术债不清理就铺量，等于给以后每次修改加税。
- 适用范围：所有机制，不只是职业；已有概率层 / flags / 时序 / 关系轨 / 收支健康轨在新增条目时同样自检。

## 2026-12-19 10:50 · 3.7 职业目录 CareerKinds（扩展中心，纯重构行为零变化）

> 用户问「新增职业方便吗、给未来留白了吗」，拍板做完整目录。这是纯机制重构，**没有增删任何词条，同种子老局结果逐字节不变**（200 局基线哈希前后一致）。原版词条一字未动。

- 改了哪些文件：
  - `packages/data/src/career.ts`（新增）：唯一真相源 `careerKinds` 目录，每条职业含 档位号 / 中文名 / 入口事件 / 本档资历节点 / 兜底条件与结果事件；派生函数 `buildCareerLedger()` / `buildFallbackEvents()` / `careerName()`。
  - `packages/data/src/extensions.ts`：删掉手写的 53890~53893 与 `careerLedger` 表，改为从目录派生（保留注释说明）。
  - `packages/data/src/index.ts`：从 career 直接导出 `careerLedger / careerKinds / careerName`。
  - `apps/web/src/components/Dev.tsx`：账本面板 `F_CAREER` 显示中文名（如 `F_CAREER = 4（科研/学术）`）。
  - `scripts/simulate.ts`：删掉本地 `CAREER_NAMES` 常量，改用目录 `careerName()`。
  - `packages/data/src/career.spec.ts`（新增）：8 项目录自检——档位撞号 / 入口事件不存在 / 兜底 ID 冲突会被拦，逐字段兼容底线锁定，验证「加一条即派生」。
- 为什么：此前职业定义在 6 处散落（账本表、两处注释、兜底词条 ×2、面板、统计脚本），新增职业要手工同步 6 处且漏改不报错。目录化后新增职业只改 `careerKinds` 一处，下游全部自动派生，撞号/漏登由自检测试拦截。
- 快照说明：`snapshots/extensions.json` 唯一一行 diff 是 53890 的 `exclude` 里事件 ID 排列顺序变了（集合完全相同，`EVT?` 用 `includes` 集合判定、顺序不影响行为）；为保持「只改一处」没有另设手写顺序清单，行为已由逐字段兼容测试 + 200 局哈希双重锁定。
- 未来扩展：这就是「横向接口红线」的注册中心——外部事件 / 风险轨道要读职业档，统一从 `careerKinds` 读；第 3 层晋升节点、第 4 层转型互斥都从这里派生，不再散改。

## 2026-12-19 10:30 · 3.7 第二层「分配器」（成年漏网者兜底，原版词条零改动）

> 本轮只新增 4 条自创事件（53890~53893），原版词条一字未动。经用户拍板选「兜底分配器」方向：原版职业入口已自带属性分配（科研 INT>7、创业 MNY>7、名企靠重点大学、工厂靠低学历事件），不再重造入口；分配器只捞「活到成年、没进任何门、也没走电竞/修仙专门线」的漏网者。

- 改了哪些文件：
  - `packages/data/src/extensions.ts`：新增入口 53890（AGE>=24 & F_CAREER=0）+ 三个 NoRandom 结果事件 53891/53892/53893；权重表加 `[53890, 300]`。
  - `packages/core/src/career.spec.ts`：新增「分配器」describe 7 项专项。
- 为什么：探针实测 500 局有 131 个「纯漏网者」活过 22 岁却一辈子没职业身份（44% 走过低学历路径），根因是原版所有职业入口都挂在一组前置事件上，没触发这组事件的人属性再好也进不了门。补兜底让这群人有符合属性的归宿。

- 改动前后原文（原版词条零改动）：

**新增词条：分配器入口 53890（改前不存在 → 改后）**
```
改前：（无此词条）
改后：{ id: 53890, event: '这些年过去，你一直没个正经去处。', grade: 1,
        include: 'AGE>=24&F_CAREER=0',
        exclude: 'EVT?[53890,53601,10191,10323,10361,10737,11124,11127,11123,11126,11155,10468]',
        branch: [
          { condition: 'INT>=7', event: 53891 },   // 高智力→科研档
          { condition: 'MNY>=7', event: 53892 },   // 高家境→创业档
          { condition: 'AGE>-999', event: 53893 }, // 其余→打工人档（恒真兜底）
        ] }
```

**新增词条：三个结果事件（NoRandom，只由 branch 触发，不进随机池）**
```
改前：（无此词条）
改后：53891 '你进了间研究所，从最基础的活干起。'  effect:{ setFlags:{F_CAREER:4}, flags:{F_SENIORITY:1} }
      53892 '你盘了个小铺子，自己做起了老板。'    effect:{ setFlags:{F_CAREER:2}, flags:{F_SENIORITY:1} }
      53893 '你找了份工作，日子就这么定了下来。'  effect:{ setFlags:{F_CAREER:1}, flags:{F_SENIORITY:1} }
```

**红线自检**：属性定门走 branch 的看数值判定（命中即停，不掷骰），不碰概率层（守世界法则二）；玩家全程不做选择；原版入口后续触发仍覆盖身份档（原版优先）；结果事件只写 F_CAREER/F_SENIORITY，横向接口 F_CASH/F_HEALTH 留待第三层晋升节点。

**验证**：237 项测试全过（新增 7 项分配器专项）；typecheck、lint、build:web 通过。300 局模拟（权重 300）：无业率 46%→35%，兜底命中 59 局（20%，科研 22 / 创业 3 / 打工 34）；电竞线 46 局误伤 0、修仙线误伤 0、兜底后仍无业 0；原版癌症/吸毒/死亡链命中率不变。剩余 35% 无业多为 24 岁前早死（原版死亡率，不强行捞）。

---

## 2026-12-19 09:58 · 3.7 职业身份账本第一层（注册表挂账，原版词条零改动）

> 本轮无事件/天赋/成就词条的增删改。原版职业词条（11123/11124/11127/10746 等）文本、数值、条件、分支一字不动；账本由新增注册表按事件 ID「挂」上去，是 3.7 五层结构的第一层落地。

- 改了哪些文件：
  - `packages/data/src/event.types.ts`：新增 `CareerLedgerEntry` 类型（career 覆盖档 / seniority 累加资历）。
  - `packages/data/src/extensions.ts`：新增 `careerLedger` 注册表（21 个原版职业节点）。
  - `packages/data/src/index.ts`：导出 `careerLedger`。
  - `packages/core/src/event.ts`：`triggerCore()` 的 produce 内按事件 ID 查表累加账本，放在 `!effect` 提前返回之前。
  - `packages/core/src/career.spec.ts`（新建，8 项专项）、`scripts/simulate.ts`（加职业账本统计输出）。
  - `DEVELOPMENT_PLAN.md`：补 3.7 节（下行线、横向接口、未来轨道规划）+ 新增 0.0a 横向接口红线。
- 为什么：用户拍板 3.7 职业五层结构，第一层先让 `F_CAREER`（身份档）/ `F_SENIORITY`（资历）在原版职业事件上自动累积，跑几局看数值对不对；并授权把"轨道间横向接口"写入计划与红线，为未来外部事件 / 风险轨道预留。

- 改动前后原文：

**1. 原版职业词条（零改动，仅登记到注册表）**

改前 = 改后，原版词条一字未动。以打工人 11123 为例，原版始终是：
```
{ id: 11123, event: "你成为了打工人。", grade: 0,
  include: "EVT?[11077,...]", exclude: "EVT?[11123,11124,...]" }
```
没有 effect 字段。账本不是在词条里加字段，而是注册表新增一条：
```
careerLedger[11123] = { career: 1, seniority: 1 }
```

**2. 新增 careerLedger 注册表（extensions.ts，纯新增）**

改前：无。
改后：21 个原版职业节点挂账——
```
入口写档 + 起点资历：11123 打工人→1 / 11126 考公落榜→1（原版 postEvent 成为打工人）
                      11124 创业→2 / 11127 公务员→3 / 11155 科研→4
                      10737 名企→5 / 10468 工厂→6（各 seniority+1）
资历节点（不重写档）：10746 升职+1 / 10747 又升职+2 / 11147 打工日常+1
                      11164 铁饭碗+1 / 11162 讲师+1 / 11259 副教授+2 / 10669 副教授+2
                      11174~11178 开公司各+1 / 10471 攒钱+1 / 10487 工作顺利+1
```

**3. 引擎结算（core/event.ts triggerCore）**

改前：
```
if (event.cooldown !== undefined) { ... }
if (!effect) return
// 通用状态账本...
```
改后：在 `if (!effect) return` 之前插入查表累加——
```
const careerEntry = careerLedger[eventId]
if (careerEntry) {
    if (careerEntry.career !== undefined)
        draft.flags.set('F_CAREER', careerEntry.career)
    if (careerEntry.seniority !== undefined)
        draft.flags.set('F_SENIORITY', (draft.flags.get('F_SENIORITY') ?? 0) + careerEntry.seniority)
}
if (!effect) return
```
关键点：放在 `!effect` 提前返回之前——多数职业入口事件（11123 等）本身没有 effect，放后面会漏记。

**4. 横向接口（设计红线，本轮不接线）**

原版 10746/10747 升职已自带 `MNY+1`，若本轮再写 F_CASH 会双重加薪。故第一层只记身份/资历，F_CASH（升职加薪）/ F_HEALTH（996 债）留到第三层「阶段晋升」用自创晋升节点接线，不破坏数值平衡。已写入 DEVELOPMENT_PLAN.md 0.0a 节与 3.7 节。

**验证**：230 项测试全过（新增 9 项职业账本专项）；lint、typecheck、build:web 通过。400 局模拟：打工人 18%、公务员 14%、工厂 4%、创业 2%、科研 1%、名企 <1%，无业/未定 61%（修正前），资历中位 1 / 最高 3。原版癌症 / 吸毒 / 死亡链命中率与改动前一致，兼容底线守住。

**探针复核（2026-12-19，用户质疑"无业 61% 归因电竞/修仙"后实测）**：原归因错误，实测 245 个无业者里电竞线仅 25 局（10%）、修仙线 0——都不是主因。真正构成：42%（104 局）30 岁前死亡（原版早死率高，没机会进职业线）；13%（32 局）考公落榜——原版 11126 的 postEvent 明明是"你成为了打工人"，却漏登记身份档，导致实际走打工人链、账本记"无业"。已补 11126 登记与专项测试，修正后无业率应下降约 13 个百分点。临时探针脚本 `scripts/career-probe.ts` 用完即删，不入库。

---

## 2026-12-12 23:05 · 名人天赋替换 + 还原（开发者面板调试职业线）

> 本轮无词条增删改，是开发者工具：不动任何事件/天赋/成就，原版 100 个人物数据零改动。

- 改了哪些文件：`packages/hooks/src/character.ts`（覆盖 atom + sanitize + effective + 提交挂接）、`apps/web/src/devConfig.ts`（独立覆盖存档 load/save）、`apps/web/src/hooks/storage.ts`（启动时注入）、`apps/web/src/components/Dev.tsx` + `Dev.css`（选人 + 勾天赋 + 还原按钮）、`packages/hooks/src/charaOverride.spec.ts`（5 项专项）。
- 为什么：用户要"替换历史人物天赋 + 还原"。调职业线需要固定一组原版天赋反复跑同一条线，不能靠运气撞。也呼应新原则"机制与原版完美融合"——用原版人物做载体，不必自造调试角色。

- 改动前后原文：

**1. useCharaSubmit（hooks/character.ts）**

改前：
```
result = startChara(picked.id)
setPicked(new Set(result.talents))
```
改后：
```
const talents = effectiveCharaTalents(picked.id, overrides)
result = { ...startChara(picked.id), talents }
setPicked(new Set(result.talents))
```
`effectiveCharaTalents(id, overrides) = overrides[id] ?? characters.get(id)!.talent`；
`startChara` 与原版 `characters` Map 一个字未动，覆盖只在提交这一层替换。

**2. 覆盖存档（web/devConfig.ts）**

改前：无角色天赋覆盖，只有配置覆盖 `remake-dev-overrides`。
改后：新增独立 key `remake-chara-talent-overrides`，`loadCharaTalentOverrides()` / `saveCharaTalentOverrides()`；两份存档互不牵连，"恢复默认"清配置不会误删调好的角色天赋。

**3. 启动注入（web/hooks/storage.ts）**

改前：`useInit` 只注入 config / profile / unique。
改后：多注入一项 `charaTalentInject(loadCharaTalentOverrides())`，经 sanitize 过滤后才进 atom。

**4. 开发者面板（web/components/Dev.tsx / Dev.css）**

改前：名人模式只有一个"跳到名人模式"按钮 + 本局天赋池 / 抽卡列表两处天赋编辑，没有"针对某个历史人物替换天赋"的入口。
改后：新增「名人天赋替换」区——下拉选 100 个人物 → 用共用 TalentBoard 勾选天赋（即时存盘）→「还原原版」删掉该角色覆盖、回退原版固定天赋；新增 `.dev-select` 样式。

- 验证：220 项测试全过（新增 5 项：原版数据零改动、覆盖/空数组/回退、sanitize 去重与非法项、脏数据、atom 默认）；typecheck 通过。

## 2026-12-12 06:55 · 成就文案去照抄 + 癌症被攻克伴生追加文本

- 改了哪些文件：`packages/data/src/extensions.ts`（10 条成就描述、新增 53874/53875 两条纯文本事件与 eventAddenda 映射）、`packages/data/src/index.ts`（导出 eventAddenda）、`packages/core/src/event.ts`（trigger 挂接伴生追加）、`packages/core/src/event.spec.ts`（6 项专项）。
- 为什么：用户截图指出成就 1052「薪资榜 / 名字上了行业薪资榜」照抄事件原句，重申「成就名和描述不要抄文本」；又点名原版「癌症被攻克了」要双向追加风味——已得癌的人抽到攻克追加「恭喜你的好运气，癌症被攻克了，你能延续属于你自己的人生了」，攻克之后再确诊癌症追加「癌症只是听话的吞金兽，肯花钱能保命」。
- 改动前后原文：

**1. 成就描述（10 条，照抄 → 结果判断）**

改前：
```
1052 薪资榜 / 名字上了行业薪资榜
1056 一场病 / 积蓄去了大半
1063 年年体检 / 报告收在抽屉底下
1064 发现得早 / 幸亏查出来了
1065 化疗 / 第一次做完吐了很久
1066 头发掉了 / 一把一把地掉
1067 一天不如一天 / 身体渐渐虚了
1071 乳腺阴影 / 疗程做完头发掉了一片
1073 瘦了一圈 / 睾丸癌的疗程反应不错
1074 慢慢好了 / 治疗结束， 往后每年都去复查
```
改后：
```
1052 薪资榜 / 收入挤进同行前列
1056 一场病 / 看病掏空了存款
1063 年年体检 / 体检成了每年的习惯
1064 发现得早 / 查得早，还有得治
1065 化疗 / 治疗比想象的难过
1066 头发掉了 / 头发没能保住
1067 一天不如一天 / 疗程里日渐虚弱
1071 乳腺阴影 / 治疗是一段煎熬
1073 瘦了一圈 / 治疗的反应还算好
1074 慢慢好了 / 康复后年年复查
```

**2. 原版词条 11305：一字未动**

```
11305 癌症被攻克了。 include EVT?[10010] exclude EVT?[11305] grade 1
（无 branch、无 effect、无 postEvent）
```
改动方式：只在 `eventAddenda` 里登记宿主 ID 与追加条件，不改词条本身。

**3. 伴生追加机制（core/event.ts）**

改前：`trigger()` 直接结算宿主并返回。
改后：原函数改名 `triggerCore()`，新增 `export function trigger()` 包装——拿到 core 结果后查 `eventAddenda[eventId]`，条件在**宿主结算后的状态**上判定，命中就用 `triggerCore` 追一段纯文本事件，一生一次，不递归再查伴生表。

**4. 新增纯文本事件（自创）**

改前：无。
改后：
```
53874 好消息是，现在的癌症对人类来说只是一只听话的吞金兽——只要肯花钱，总能保住你这条小命。 grade 2 NoRandom 无 effect
53875 恭喜你的好运气，癌症被攻克了，你能延续属于你自己的人生了。 grade 3 NoRandom 无 effect
```
映射：
```
11305 → [{ condition: EVT?[已得癌集合], event: 53875 }]
[10290,11306,53847,53852,53853,53857,53861,53865,53871] → [{ condition: EVT?[11305], event: 53874 }]
```

- 验证：215 项测试全过（新增 6 项伴生专项：原版零改动、已得癌+攻克、攻克后+确诊、无前置不追加、一生一次、纯文本无数值）；typecheck 通过。

## 2026-12-12 06:30 · 原版不跨轨红线 + 男女多癌种线 + 五轨独立节奏 + 统计纳入原版链

- 改了哪些文件：`packages/data/src/extensions.ts`（搬池清单清空、53846 康复率 85→95、新增 53853~53873 共 13 条自创 health 词条、成就 1070~1076）、`packages/core/src/relations.ts`（每轨独立间隔 + 治愈后复查年费）、`packages/core/src/relations.spec.ts`（4 项专项）、`scripts/simulate.ts`（原版重点链统计 + 修事件名显示）。
- 为什么：用户明确三条：①「原版也不能随意跨轨，但有相关的可以参考然后进行拓展和增轨，数值必须合理」——撤回之前搬进 health 轨的全部 8 条原版吸毒/癌症词条；②「得那些容易治愈的癌症（写成多条，男人和女人容易得的也不一样）」「最后被治疗成功但是支出每年都要大减的」「每年体检的人康复概率也大」「得癌症治疗没支出也太不合理了吧」；③「统计的时候为什么不带着原版的癌症和吸毒一起统计」「不会咱们的风味轨道每一个都是 3 年抽一次吧，这儿很不合理呀」。用户另纠正：性别照原版出生事件判定，不自己造状态；节奏选「每轨独立节奏」。
- 改动前后原文（逐处）：

**1. 搬池清单（extensions.ts 顶部）**

改前：
```
export const flavorRelocations: Record<number, FlavorRelocation> = {
    10217: { track: 'health', delay: [12, 20], chance: 8 },
    10220: { track: 'health' },
    10221: { track: 'health' },
    10222: { track: 'health' },
    10803: { track: 'health' },
    11305: { track: 'health', delay: [40, 55] },
}
```
改后：
```
export const flavorRelocations: Record<number, FlavorRelocation> = {}
```
说明：新红线要求原版不跨轨。原版 8 条（含此前已撤回的 10290/11306）全部留主线，一个字不改；健康轨内容全部自创。

**2. 早发现康复率（53850 branch）**

改前：
```
{ condition: 'AGE>=0', event: 53851, chance: 85, chanceLabel: '复查指标正常', group: 'earlyOutcome' },
{ condition: 'AGE>=0', event: 53852, chance: 15, chanceLabel: '癌症到了晚期', group: 'earlyOutcome' },
```
改后：
```
{ condition: 'AGE>=0', event: 53851, chance: 95, chanceLabel: '复查指标正常', group: 'earlyOutcome' },
{ condition: 'AGE>=0', event: 53852, chance: 5, chanceLabel: '癌症到了晚期', group: 'earlyOutcome' },
```
理由：每年体检的人康复概率要明显更大。

**3. 新增多癌种线（extensions.ts，全部自创 health 词条）**

- 入口（进池，概率小）：53853 甲状腺结节（女，AGE 28~52，chance 2）、53857 乳腺阴影（女，AGE 38~68，chance 2）、53861 前列腺指标（男，AGE 52~82，chance 2）、53865 摸到不对劲（男，AGE 18~45，chance 1）。include 照原版恋爱线写法：女 `EVT?[10002,10110,10111]`、男 `EVT?[10001,10110,10111]`——性别完全用原版出生旗标，不造新状态。
- 治疗（NoRandom，branch 级联）：53854／53858／53862／53866，各扣 F_CASH 25~50、F_HEALTH+1，接 53869。
- 结局分流 53869：按 F_CHECKUP 分两组互斥——体检者康复 95%/晚期 5%，未体检者 60%/40%。只读行为旗标，不读任何个人属性。
- 结局 53870 康复（setFlags F_FOLLOWUP=1，往后每年复查费）/ 53871 晚期（接原版 10000）。
- 自创吸毒风味 53872→53873（参考原版日渐消瘦笔法，不搬原版词条），chance 1。

改前：无这些词条。
改后：见 `extensions.ts` 53853~53873（13 条），成就 1070~1076（7 条，短名+短结果描述）。

**4. 风味轨节奏（relations.ts）**

改前：
```
const FLAVOR_INTERVAL = 3
// 从 3 岁起每 3 年一次
if (age < 3 || age % FLAVOR_INTERVAL !== 0) return ...
for (const track of TRACKS) { ... }
```
改后：
```
const TRACK_INTERVAL = { parent: 3, child: 2, sibling: 4, cash: 1, health: 1 }
const FOLLOWUP_FEE_PER_YEAR = 3
if (age < 1) return ...
const followup = next.flags.get('F_FOLLOWUP') ?? 0
if (followup > 0) { F_CASH -= 3 * followup }
for (const track of TRACKS) {
    if (age % TRACK_INTERVAL[track] !== 0) continue
    ...
}
```
理由：五轨同步每 3 年抽一次不合理——工资、体检、治疗费、复查费都是按年发生的；关系轨才按联系频率拉长间隔。

**5. 统计脚本（simulate.ts）**

改前：只统计 `id >= 50000` 的扩展词条，输出标题「扩展词条命中（>=50000）」。
改后：加 `ORIGINAL_WATCH`（10001/10002/10110/10111 出生性别、10217/10220/10221/10222 吸毒、10290/10803/11305/11306 癌症、10000 死亡）与独立输出段「原版重点链命中」；顺手把事件名从 `?.name` 改成 `?.event`（原来全部显示 `?`）。

- 实测（120 局）：体检 68%、甲状腺 15%、乳腺 13%、前列腺 9%、睾丸 8%、康复 41%、晚期 8%；原版晚发现 4%、去世 1%、原版吸毒 5%；寿命中位 62（此前 60）。数值未再调整（吸毒自创线从 3% 降到 1%，目标约 10%）。
- 验证：209 项测试全过 + typecheck；HTML / Excel 同步重建。

## 2026-12-12 05:50 · 晚发现癌症撤回主线 + 早发现体检化疗链

- 改了哪些文件：`packages/data/src/extensions.ts`（搬池清单删 10290/11306、新增 53846~53852 共 7 条自创词条、成就 1063~1069 共 7 条）、`packages/core/src/relations.spec.ts`（搬池断言改 40 条、新增早发现链 4 项专项）。
- 为什么：用户拍板「原版关于病的突然性和戏剧性不能少了，同时增加健康轨」「癌症得分早发现、晚发现」「前置是抽到最近每年检查身体，这个加支出」「然后的癌症概率也会很小」「都要」「吸毒以及日渐消瘦的重复文案也可以改编到癌症，开始化疗、头发秃了、身体逐渐虚弱、到最后的晚期」。用户选「撤回主线」——晚发现恢复原版突然致命的戏剧性，早发现另起一条温和链，两条并存。
- 处理方式：
  1. **晚发现（原版零改动，只改搬池清单）**：把 10290（查出晚期癌症）/11306（癌症去世）从 `flavorRelocations` 删除，回主线按原版年龄权重（41 岁起、81 岁 300、92 岁 10000）触发，命中即原版 branch 致死。原版词条文本/数值/条件/分支一字未动，只删我们自己清单里的两行。非致命的 10803/11305 和吸毒链继续留 health 轨。
  2. **早发现线（全自创，health 轨）**：53846 年年体检（`F_CASH-18` 支出 + `F_CHECKUP=1` 旗标，15% 照出早期阴影）→ 53847 早发现确诊 → 53848 开始化疗 → 53849 头发一把把掉 → 53850 身体一天比一天虚弱 → 互斥结局 53851 康复（85%）/ 53852 晚期（15%，接原版 10000）。改编吸毒「日渐消瘦」的逐步恶化笔法，化疗三步各扣 STR/CHR/SPR 并追加健康债与支出。
  3. **世界法则**：全链概率均为固定百分比（体检 15%、结局 85/15），不读任何个人属性；实测体质 2 与体质 15 康复率完全一致。化疗链各步标 `NoRandom` 只由 branch 级联、不进抽取池，一生一次；玩家日志不显示概率文本，仍只念事件文字。
  4. **实测数值**（400 局，起始种子 20261203）：体检 69%、早发现确诊 14%、化疗三步各 14%、康复 12%（化疗者中 86%）、晚期 2%（14%）；寿命平均 53.9 / 中位 60 / p10 17 / p90 86，健康分布未破坏。概率无需调整。
  5. **成就**：新增 1063~1069 共 7 条，短名+简短结果描述（年年体检/发现得早/化疗/头发掉了/一天不如一天/指标正常/还是晚期），隐藏标记按剧情轻重分配。

**改动前后原文（一字不改）**

搬池清单（`packages/data/src/extensions.ts`）—— 删除两行：

```ts
// 改前
    10290: { track: 'health', delay: [35, 50], chance: 8 },
    11306: { track: 'health', delay: [40, 55], chance: 8 },
    10803: { track: 'health' },                  // 感叹医学（无致死）
    11305: { track: 'health', delay: [40, 55] }, // 癌症被攻克（与去世互斥，同步进池）
// 改后
    10803: { track: 'health' },                  // 感叹医学（无致死）
    11305: { track: 'health', delay: [40, 55] }, // 癌症被攻克（与去世互斥，同步进池）
```

早发现链与成就为新增词条，改前为空，改后见 `extensions.ts` 53846~53852 与成就 1063~1069（本文件指令上方已贴完整定义）。

---

## 2026-12-11 13:50 · 收支 / 健康风味轨 + 账本兑现 + 原版吸毒癌症搬池

- 改了哪些文件：`packages/data/src/event.types.ts`（`EventFlavorTrack` 加 cash/health 与校验）、`packages/data/src/index.ts`（搬池合并层）、`packages/core/src/relations.ts`（五轨抽取、账本兑现、时序/概率闸门接入）、`packages/core/src/game.ts`（传时序/概率账本给风味轨）、`packages/core/src/relations.spec.ts`（新增 6 项专项）；词条在 `packages/data/src/extensions.ts`（搬池映射 8 条、遗产 53808、cash 8 条、health 5 条、成就 13 条）。
- 为什么：用户拍板「遗产给 30 点」「这俩（收支、健康）也要有风味轨道」「把原本版关于吸毒和癌症的都搬进来」「挣钱或者负债的你也要写」「别忘了和其他轨其他线联动」。上几轮已定标：1 点账本 = 1 万元、30 点兑 1 MNY；健康债另算、每满若干点兑 −1 STR，重病判死交给概率层。
- 处理方式：
  1. **原版只增不改**：8 条原版词条的文本 / 数值 / 名字 / include / exclude / branch 一字未动。搬池只在合并层克隆对象、附加 `flavor` 与轨道元信息（delay / chance），主线池按 flavor 自动过滤，由 health 轨每 3 年抽一条、一生一次。
  2. **致死词条加保护**：原版晚期癌症 10290 / 癌症去世 11306 的 branch 指向「你死了」，搬到每 3 年抽的风味轨后，实测 3 岁儿童 STR<6 命中即死（148/200 局活不过 3 岁）。给搬运副本加 delay（中年才进池）+ 8% 概率闸门（查出≠必死），原版字段不变；400 局实测寿命中位从 27 回到 33，接近不搬池基线 36。
  3. **账本兑现**：F_CASH 每满 30 兑 ±1 MNY（遗产 30 点兑 +1、房贷/养娃/大额支出兑负）；F_HEALTH 每满 6 兑 −1 STR（原版 STR 中位仅 2~3，且 11220「心脏病」STR<2 即致死，每 4 点扣 1 会让熬夜人群大量早夭，故放宽到 6）。兑现只动 MNY/STR，绝不直接扣 LIF；重病判死由 health 轨词条 53844 用 `chance:25 / chanceStep:15 / chanceCap:85` 决定。兑现放在抽卡之后，且只结算「上一轮攒下的」账本，避免刚进账就被扣光、高位重病判定永远够不到。
  4. **联动**：遗产 53808 改走 F_CASH；工资/奖金接原版打工人链，房贷接结婚，养娃接生子，大病花钱接癌症/重病，加班费同时写 F_CASH 与 F_HEALTH；抽烟喝酒/996 加健康债，锻炼减债；省吃俭用 53838 查 MNY<3 与 F_CASH 净额。收支与健康各开独立轨，不与三代关系轨抢位。
  5. **概率文本**：闸门文案只留引擎 notes 给测试/开发者，玩家日志仍只念事件文字，与前一轮规矩一致。

**改动前后原文（一字不改）**

`packages/data/src/event.types.ts` — 风味轨类型：
- 改前：
```
export type EventFlavorTrack = 'parent' | 'child' | 'sibling'
```
- 改后：
```
export type EventFlavorTrack = 'parent' | 'child' | 'sibling' | 'cash' | 'health'
```

`packages/data/src/index.ts` — 合并层（新增搬池段，原合并循环未改）：
- 改前：
```
for (const event of extendedEvents) {
    if (!eventMap.has(event.id)) eventMap.set(event.id, event)
}

// 成就原本没有扩展通道。core/achievement.ts 在 import 时就按
```
- 改后（紧接原循环之后新增）：
```
for (const event of extendedEvents) {
    if (!eventMap.has(event.id)) eventMap.set(event.id, event)
}

// 原版事件搬入风味轨：克隆原版对象、只附加 flavor 标记，
// 词条的文本 / 数值 / include / exclude / branch 完全不动。
// 主线池按 flavor 过滤，改由对应风味轨每 3 年抽一条、一生一次。
for (const [rawId, relocation] of Object.entries(flavorRelocations)) {
    const id = Number(rawId)
    const original = eventMap.get(id)
    if (original && !original.flavor) {
        // 只加轨道元信息（flavor / delay / chance），原版文本、数值、条件、分支全不动。
        eventMap.set(id, {
            ...original,
            flavor: relocation.track,
            delay: relocation.delay,
            chance: relocation.chance,
        })
    }
}

// 成就原本没有扩展通道。core/achievement.ts 在 import 时就按
```

`packages/core/src/relations.ts` — 轨道常量：
- 改前：
```
const TRACKS: readonly EventFlavorTrack[] = ['parent', 'child', 'sibling']
/** 每条关系轨道对应的 flag 键与亲情初值 */
const TRACK_FLAG: Record<EventFlavorTrack, string> = {
    parent: 'F_REL_PARENT',
    child: 'F_REL_CHILD',
    sibling: 'F_REL_SIBLING',
}
const TRACK_INIT: Record<EventFlavorTrack, number> = {
    parent: 3,
    child: 3,
    sibling: 2,
}
```
- 改后：
```
const TRACKS: readonly EventFlavorTrack[] = ['parent', 'child', 'sibling', 'cash', 'health']
/** 只有前三条是关系轨，参与联系/衰减；cash/health 是生活账本轨 */
const RELATION_TRACKS: readonly EventFlavorTrack[] = ['parent', 'child', 'sibling']
const isRelationTrack = (t: EventFlavorTrack) => RELATION_TRACKS.includes(t)
/** 每条关系轨道对应的 flag 键与亲情初值（生活轨无亲情值） */
const TRACK_FLAG: Partial<Record<EventFlavorTrack, string>> = {
    parent: 'F_REL_PARENT',
    child: 'F_REL_CHILD',
    sibling: 'F_REL_SIBLING',
}
const TRACK_INIT: Partial<Record<EventFlavorTrack, number>> = {
    parent: 3,
    child: 3,
    sibling: 2,
}
/** 账本兑现速率：F_CASH 每满 30 兑 1 MNY，F_HEALTH 每满 6 兑 −1 STR */
const CASH_PER_MNY = 30
const HEALTH_PER_STR = 6
```

`packages/data/src/extensions.ts` — 遗产 53808（改为收支账本）：
- 改前：
```
        id: 53808, event: '父母先后走了，留下一笔遗产和一些旧照片。', grade: 2,
        include: `AGE>=45&EVT?[${PARENT_GONE}]&EVT![53808]`,
        flavor: 'parent',
        effect: { MNY: 3, SPR: -3, flags: { F_REL_PARENT: -1 } },
        postEvent: '你翻着照片，很久没说话。',
```
- 改后：
```
        id: 53808, event: '父母先后走了，留下一笔遗产和一些旧照片。', grade: 2,
        include: `AGE>=45&EVT?[${PARENT_GONE}]&EVT![53808]`,
        flavor: 'parent',
        // 遗产走收支账本：30 点按定标兑 1 点家境，语义是"父母一辈子的积蓄"。
        // 不直接写 MNY，保留原版 ±1 量纲，由引擎每 3 年结算兑现。
        effect: { SPR: -3, flags: { F_REL_PARENT: -1, F_CASH: 30 } },
        postEvent: '你翻着照片，很久没说话。',
```

**新增词条（本次全是新增，无改前原文）**

- 搬池映射（8 条原版词条只加轨道元信息）：吸毒 10217（delay 12~20、chance 8）/10220/10221/10222；癌症 10290（delay 35~50、chance 8）/11305（delay 40~55）/11306（delay 40~55、chance 8）/10803。
- 收支轨 53831~53838：工资 / 奖金 / 薪资榜 / 加班费 / 房贷 / 养娃 / 大病花积蓄 / 省吃俭用。
- 健康轨 53841~53845：熬夜 / 996 加烟酒 / 锻炼还债 / 重病判死（chance 25 + step 15 + cap 85）/ 小病住院。
- 成就 1050~1062：第一笔积蓄 / 年终奖 / 薪资榜 / 加班费 / 月供 / 养娃 / 一场病 / 没买新衣 / 熬夜 / 报告塞进抽屉 / 回到正常 / 没挺过去 / 住了几天院（短名 + 简短结果描述，沿用原版语感）。

**原版词条复核**：10217 / 10220 / 10221 / 10222 / 10290 / 10803 / 11305 / 11306 的 `event` / `postEvent` / `grade` / `include` / `exclude` / `branch` / `effect` 均未在源码中改动，只在运行时副本上附加 flavor / delay / chance；原 xlsx 与 snapshots 一字未动。

## 2026-12-11 12:10 · 风味去重 / 隐藏概率提示 / 家境门槛 / 成就文案学原版

- 改了哪些文件：`packages/core/src/relations.ts`（风味池去重）、`packages/core/src/relations.spec.ts`（四项专项测试）、`apps/web/src/containers/Play.tsx`（不再把 notes 显示成「概率」日志行）、`apps/web/src/containers/Guide.tsx`、`DEVELOPMENT_PLAN.md`、`.人生模拟器词条总表.ref/build.py`（说明同步）；词条在 `packages/data/src/extensions.ts`（53803 / 53806 / 53825 与 77 条成就）。
- 为什么：用户明确四点——①「风味出现过一次就不要出现了，特别是像买了车，还有家里省吃俭用」；②「概率文本谁让你显示出来的，学原版不好吗」；③「省吃俭用，你不检测家境吗，你财富这么高省啥吃用呀，注意和数值还有其他线的联动和冲突」；④「成就名和成就描述越来越敷衍，完全就是抄的文本，你能学学人家原版吗」。
- 处理方式：① 风味池进池前按 EVT 过滤已触发过的风味事件，一生一次，引擎统一保证（含以后新增风味）；概率文本仍留在引擎 notes 供测试/开发者查看，但玩家日志只念事件文字，与原版一致；③ 只给自创风味补条件，原版词条一字未动；④ 对照原版 165 条成就「短名 + 简短结果描述」的写法，重写 77 条自创成就，ID / 条件 / 稀有度 / 隐藏标记一律不动，红传承线点名的写实词汇保留。

**改动前原文 / 改动后原文（事件条件，一字不改）**

`packages/data/src/extensions.ts` — 53803：
- 改前：
```
    {
        id: 53803, event: '家里省吃俭用，供你读书。', grade: 2,
        include: `AGE>=12&AGE<22&EVT![${PARENT_GONE}]`,
        flavor: 'parent', flavorContact: true,
        effect: { INT: 1, SPR: 1, flags: { F_REL_PARENT: 1 } },
        postEvent: '母亲说，砸锅卖铁也供你。',
    },
```
- 改后：
```
    {
        id: 53803, event: '家里省吃俭用，供你读书。', grade: 2,
        // 只有家境不宽裕才谈得上省吃俭用；有钱人家不会突然开始砸锅卖铁。
        include: `AGE>=12&AGE<22&MNY<3&EVT![${PARENT_GONE}]`,
        flavor: 'parent', flavorContact: true,
        effect: { INT: 1, SPR: 1, flags: { F_REL_PARENT: 1 } },
        postEvent: '母亲说，砸锅卖铁也供你。',
    },
```

`packages/data/src/extensions.ts` — 53806（补上父母死亡停轨；遗产另由 53808 接）：
- 改前：
```
    {
        id: 53806, event: '你给父母买了套带电梯的房子。', grade: 2,
        include: 'AGE>=35&AGE<70&MNY>=5',
        flavor: 'parent', flavorContact: true,
        effect: { MNY: -3, SPR: 2, flags: { F_REL_PARENT: 2 } },
        postEvent: '父亲嘴上说乱花钱，钥匙却收得很快。',
    },
```
- 改后：
```
    {
        id: 53806, event: '你给父母买了套带电梯的房子。', grade: 2,
        // 父母已走就停止上轨日常；遗产另由 53808 接，不会串戏。
        include: `AGE>=35&AGE<70&MNY>=5&EVT![${PARENT_GONE}]`,
        flavor: 'parent', flavorContact: true,
        effect: { MNY: -3, SPR: 2, flags: { F_REL_PARENT: 2 } },
        postEvent: '父亲嘴上说乱花钱，钥匙却收得很快。',
    },
```

`packages/data/src/extensions.ts` — 53825（家徒四壁时不包大红包）：
- 改前：
```
    {
        id: 53825, event: '兄弟姐妹结婚了，你包了个大红包。', grade: 1,
        include: 'AGE>=25&EVT?[10012,10014]',
        flavor: 'sibling', flavorContact: true,
        effect: { MNY: -1, SPR: 1, flags: { F_REL_SIBLING: 1 } },
        postEvent: '宴席上，你们聊起小时候的事。',
    },
```
- 改后：
```
    {
        id: 53825, event: '兄弟姐妹结婚了，你包了个大红包。', grade: 1,
        // 家徒四壁时包不起大红包，留给手头有余的人。
        include: 'AGE>=25&MNY>=1&EVT?[10012,10014]',
        flavor: 'sibling', flavorContact: true,
        effect: { MNY: -1, SPR: 1, flags: { F_REL_SIBLING: 1 } },
        postEvent: '宴席上，你们聊起小时候的事。',
    },
```

**改动前原文 / 改动后原文（77 条成就，逐条贴全行）**

- **938**
  改前：
  ```
  { id: 938, name: '天才少年', description: '被叫去办公室做一份不属于这个年级的卷子', grade: 1, condition: 'EVT?[52301]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 938, name: '天才少年', description: '做了一份超纲的卷子', grade: 1, condition: 'EVT?[52301]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **939**
  改前：
  ```
  { id: 939, name: '保送', description: '省一等奖贴在走廊最显眼的那面墙上', grade: 2, condition: 'EVT?[52302]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 939, name: '保送', description: '拿了省一等奖', grade: 2, condition: 'EVT?[52302]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **940**
  改前：
  ```
  { id: 940, name: '清华', description: '报到那天，在校门口站了很久', grade: 3, condition: 'EVT?[52313]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 940, name: '清华', description: '到清华报到了', grade: 3, condition: 'EVT?[52313]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **949**
  改前：
  ```
  { id: 949, name: '上天', description: '发射那天，家里人挤在电视机前，谁都没说话', grade: 3, condition: 'EVT?[52712]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 949, name: '上天', description: '把人送上了天', grade: 3, condition: 'EVT?[52712]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **951**
  改前：
  ```
  { id: 951, name: '停飞', description: '体检报告上写着脊柱的问题', grade: 1, condition: 'EVT?[52714]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 951, name: '停飞', description: '体检没过，停飞了', grade: 1, condition: 'EVT?[52714]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **952**
  改前：
  ```
  { id: 952, name: '借尸还魂', description: '奖杯里那位瑞典人没打招呼就住了进来', grade: 3, condition: 'EVT?[52720]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 952, name: '借尸还魂', description: '瑞典人借尸还魂', grade: 3, condition: 'EVT?[52720]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **953**
  改前：
  ```
  { id: 953, name: '火药味', description: '把诺贝尔奖章吃了，从此打嗝都带硝烟', grade: 2, condition: 'EVT?[52721]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 953, name: '火药味', description: '吞下诺贝尔奖章', grade: 2, condition: 'EVT?[52721]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **956**
  改前：
  ```
  { id: 956, name: '诺贝尔飞升', description: '一个十九世纪的瑞典人，成了仙', grade: 3, condition: '(EVT?[52721])&(EVT?[10409,40050])', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 956, name: '诺贝尔飞升', description: '瑞典人借你飞升', grade: 3, condition: '(EVT?[52721])&(EVT?[10409,40050])', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **957**
  改前：
  ```
  { id: 957, name: '爆炸就是艺术', description: '炸死一个筑基修士，搜走他的财物', grade: 2, condition: 'EVT?[52724]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 957, name: '爆炸就是艺术', description: '炸修士后搜走财物', grade: 2, condition: 'EVT?[52724]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **958**
  改前：
  ```
  { id: 958, name: '诈尸', description: '你复活了，他们吓了一跳', grade: 2, condition: 'EVT?[52730,52731,52732,52733,52735,52736,52737]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 958, name: '诈尸', description: '复活吓了一跳', grade: 2, condition: 'EVT?[52730,52731,52732,52733,52735,52736,52737]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **960**
  改前：
  ```
  { id: 960, name: '教子有方', description: '孩子的成绩慢慢跟了上来', grade: 1, condition: 'EVT?[52801]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 960, name: '教子有方', description: '孩子成绩跟上了', grade: 1, condition: 'EVT?[52801]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **961**
  改前：
  ```
  { id: 961, name: '望子成龙', description: '家里不宽裕，钱都花在孩子的功课上', grade: 1, condition: 'EVT?[52803]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 961, name: '望子成龙', description: '钱都花在孩子功课上', grade: 1, condition: 'EVT?[52803]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **962**
  改前：
  ```
  { id: 962, name: '管不了', description: '孩子不听你的话，你也没能力管教', grade: 0, condition: 'EVT?[52802]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 962, name: '管不了', description: '孩子不服管', grade: 0, condition: 'EVT?[52802]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **966**
  改前：
  ```
  { id: 966, name: '记得', description: '你从很小就开始等一个人', grade: 2, condition: 'EVT?[52931]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 966, name: '记得', description: '从小等到大', grade: 2, condition: 'EVT?[52931]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **967**
  改前：
  ```
  { id: 967, name: '先知', description: '你知道这一百年会发生什么', grade: 2, condition: 'EVT?[52941]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 967, name: '先知', description: '知道未来一百年', grade: 2, condition: 'EVT?[52941]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **971**
  改前：
  ```
  { id: 971, name: '够上清华', description: '你的分数够上清华', grade: 2, condition: 'EVT?[53023]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 971, name: '够上清华', description: '分数够上清华', grade: 2, condition: 'EVT?[53023]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **972**
  改前：
  ```
  { id: 972, name: '有房', description: '家里凑了首付，你在北京买了房', grade: 2, condition: 'EVT?[53032]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 972, name: '有房', description: '在北京买了房', grade: 2, condition: 'EVT?[53032]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **976**
  改前：
  ```
  { id: 976, name: '不用问', description: '你从小就知道，有些事不用问', grade: 2, condition: 'EVT?[53301]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 976, name: '不用问', description: '有些事不用问', grade: 2, condition: 'EVT?[53301]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **979**
  改前：
  ```
  { id: 979, name: '跟当年一样', description: '你进了人大附中，孩子也进了最好的学校', grade: 3, condition: 'EVT?[53412]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 979, name: '跟当年一样', description: '两代人进同一所学校', grade: 3, condition: 'EVT?[53412]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **980**
  改前：
  ```
  { id: 980, name: '熬出头', description: '你熬成了科室负责人', grade: 2, condition: 'EVT?[53505,53531]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 980, name: '熬出头', description: '熬成科室负责人', grade: 2, condition: 'EVT?[53505,53531]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **982**
  改前：
  ```
  { id: 982, name: '除名', description: '查了半年，你被开除了党籍', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 982, name: '除名', description: '被开除党籍', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **983**
  改前：
  ```
  { id: 983, name: '人大', description: '你主持召开了一次全国人民代表大会', grade: 3, condition: 'EVT?[53306]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 983, name: '人大', description: '主持全国人民代表大会', grade: 3, condition: 'EVT?[53306]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **984**
  改前：
  ```
  { id: 984, name: '主席令', description: '你签发了第一道主席令', grade: 3, condition: 'EVT?[53307]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 984, name: '主席令', description: '签发第一道主席令', grade: 3, condition: 'EVT?[53307]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **986**
  改前：
  ```
  { id: 986, name: '当然选择原谅TA', description: '对方说，先别告诉你妈', grade: 1, condition: 'EVT?[53521]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 986, name: '当然选择原谅TA', description: '先别告诉你妈', grade: 1, condition: 'EVT?[53521]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **988**
  改前：
  ```
  { id: 988, name: '世道变了', description: '你出来了，街上的招牌换了一批', grade: 1, condition: 'EVT?[53524]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 988, name: '世道变了', description: '出来后招牌换了一批', grade: 1, condition: 'EVT?[53524]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **989**
  改前：
  ```
  { id: 989, name: '联合公报', description: '你出访了美国，并和美国总统签订了联合公报', grade: 3, condition: 'EVT?[53308]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 989, name: '联合公报', description: '访美并签联合公报', grade: 3, condition: 'EVT?[53308]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **990**
  改前：
  ```
  { id: 990, name: '反腐败', description: '你领导了反腐败斗争，清理了一批地方大员', grade: 3, condition: 'EVT?[53310]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 990, name: '反腐败', description: '清理一批地方大员', grade: 3, condition: 'EVT?[53310]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **991**
  改前：
  ```
  { id: 991, name: '超级大国', description: '中国成为世界上唯一的超级大国', grade: 3, condition: 'EVT?[53311]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 991, name: '超级大国', description: '中国成为唯一超级大国', grade: 3, condition: 'EVT?[53311]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **992**
  改前：
  ```
  { id: 992, name: '忧心', description: '你对西方白左思想的渗透感到担忧', grade: 3, condition: 'EVT?[53312]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 992, name: '忧心', description: '担忧西方白左渗透', grade: 3, condition: 'EVT?[53312]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **993**
  改前：
  ```
  { id: 993, name: '头疼', description: '年轻人不愿结婚生育，社会矛盾加剧', grade: 3, condition: 'EVT?[53313]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 993, name: '头疼', description: '生育率下降，矛盾加剧', grade: 3, condition: 'EVT?[53313]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **994**
  改前：
  ```
  { id: 994, name: '格外客气', description: '幼儿园的阿姨记得你爸妈的单位', grade: 1, condition: 'EVT?[53314]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 994, name: '格外客气', description: '幼儿园阿姨格外客气', grade: 1, condition: 'EVT?[53314]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **995**
  改前：
  ```
  { id: 995, name: '没人敢惹', description: '别的小孩抢不过你，没人告诉你是为什么', grade: 2, condition: 'EVT?[53317]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 995, name: '没人敢惹', description: '没人告诉你为什么', grade: 2, condition: 'EVT?[53317]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **996**
  改前：
  ```
  { id: 996, name: '全票当选', description: '你以全票当选了中华人民共和国主席', grade: 3, condition: 'EVT?[53318]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 996, name: '全票当选', description: '全票当选国家主席', grade: 3, condition: 'EVT?[53318]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **997**
  改前：
  ```
  { id: 997, name: '总书记', description: '你成功当选了党中央总书记', grade: 3, condition: 'EVT?[53319]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 997, name: '总书记', description: '当选党中央总书记', grade: 3, condition: 'EVT?[53319]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **998**
  改前：
  ```
  { id: 998, name: '封疆', description: '你做上了省委书记，一方水土都归你管', grade: 2, condition: 'EVT?[53320]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 998, name: '封疆', description: '当上省委书记', grade: 2, condition: 'EVT?[53320]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **999**
  改前：
  ```
  { id: 999, name: '被拿下', description: '你作为省长/省党委书记被现任主席以贪污罪拿下', grade: 1, condition: 'EVT?[53322]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 999, name: '被拿下', description: '以贪污罪被拿下', grade: 1, condition: 'EVT?[53322]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1002**
  改前：
  ```
  { id: 1002, name: '下半辈子', description: '日子一天天地过，没有什么事发生', grade: 0, condition: 'EVT?[53326]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1002, name: '下半辈子', description: '日子照旧过', grade: 0, condition: 'EVT?[53326]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1004**
  改前：
  ```
  { id: 1004, name: '听到大', description: '饭桌上的话题，你从小听到大', grade: 1, condition: 'EVT?[53328]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1004, name: '听到大', description: '饭桌话题从小听到大', grade: 1, condition: 'EVT?[53328]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1007**
  改前：
  ```
  { id: 1007, name: '哪一级', description: '父亲让你叫伯伯，你后来才知道那是哪一级', grade: 2, condition: 'EVT?[53331]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1007, name: '哪一级', description: '后来才知道是哪一级', grade: 2, condition: 'EVT?[53331]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1011**
  改前：
  ```
  { id: 1011, name: '写进那几年', description: '有人整理材料，把你的名字写进了那几年', grade: 2, condition: 'EVT?[53335]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1011, name: '写进那几年', description: '名字写进那几年', grade: 2, condition: 'EVT?[53335]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1012**
  改前：
  ```
  { id: 1012, name: '大家一起', description: '后辈问起当年，你说，都是大家一起做的', grade: 2, condition: 'EVT?[53336]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1012, name: '大家一起', description: '功劳归于大家一起', grade: 2, condition: 'EVT?[53336]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1013**
  改前：
  ```
  { id: 1013, name: '不关心', description: '年轻人抱怨党和国家的声音传到耳边，你一点都不关心', grade: 3, condition: 'EVT?[53337]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1013, name: '不关心', description: '听见抱怨，没放心上', grade: 3, condition: 'EVT?[53337]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1014**
  改前：
  ```
  { id: 1014, name: '取消任期', description: '你取消了任期制度，国内有不少人很不满意', grade: 3, condition: 'EVT?[53338]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1014, name: '取消任期', description: '取消任期制度', grade: 3, condition: 'EVT?[53338]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1015**
  改前：
  ```
  { id: 1015, name: '第一排', description: '你出席了二十国集团峰会，坐在第一排', grade: 3, condition: 'EVT?[53339]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1015, name: '第一排', description: 'G20 峰会坐第一排', grade: 3, condition: 'EVT?[53339]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1016**
  改前：
  ```
  { id: 1016, name: '私下见面', description: '几位大国领导人和你私下见了面，全世界震惊你的影响力', grade: 3, condition: 'EVT?[53340]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1016, name: '私下见面', description: '与大国领导人私下会面', grade: 3, condition: 'EVT?[53340]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1017**
  改前：
  ```
  { id: 1017, name: '第一位', description: '议程上，你的发言排在第一位', grade: 3, condition: 'EVT?[53341]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1017, name: '第一位', description: '议程上第一个发言', grade: 3, condition: 'EVT?[53341]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1018**
  改前：
  ```
  { id: 1018, name: '休会', description: '两国代表为一句话争了半个钟头，最后休会', grade: 3, condition: 'EVT?[53342]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1018, name: '休会', description: '谈判争到休会', grade: 3, condition: 'EVT?[53342]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1019**
  改前：
  ```
  { id: 1019, name: '记在日程表', description: '几个常任理事国先后打来电话，你让秘书记在日程表上', grade: 3, condition: 'EVT?[53343]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1019, name: '记在日程表', description: '常任理事国排队约见', grade: 3, condition: 'EVT?[53343]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1020**
  改前：
  ```
  { id: 1020, name: '翻纸的声音', description: '你在联合国大会发言，会场安静得能听见翻纸', grade: 3, condition: 'EVT?[53344]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1020, name: '翻纸的声音', description: '联大发言，全场安静', grade: 3, condition: 'EVT?[53344]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1021**
  改前：
  ```
  { id: 1021, name: '第六常', description: '印度成为联合国第六常，你投了赞成票', grade: 3, condition: 'EVT?[53345]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1021, name: '第六常', description: '赞成印度入常', grade: 3, condition: 'EVT?[53345]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1022**
  改前：
  ```
  { id: 1022, name: '否决票', description: '安理会上，你手里有一张否决票', grade: 3, condition: 'EVT?[53346]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1022, name: '否决票', description: '手握安理会否决票', grade: 3, condition: 'EVT?[53346]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1023**
  改前：
  ```
  { id: 1023, name: '遴选卡住', description: '秘书长的遴选卡住了，五个常任理事国各有一张否决票', grade: 3, condition: 'EVT?[53347]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1023, name: '遴选卡住', description: '秘书长遴选卡住', grade: 3, condition: 'EVT?[53347]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1024**
  改前：
  ```
  { id: 1024, name: '没点头', description: '有个候选人只差你一张票，你没点头', grade: 3, condition: 'EVT?[53348]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1024, name: '没点头', description: '只差你一票，你没点头', grade: 3, condition: 'EVT?[53348]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1025**
  改前：
  ```
  { id: 1025, name: '登在报纸上', description: '你出访的行程，提前一周就登在了报纸上', grade: 3, condition: 'EVT?[53349]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1025, name: '登在报纸上', description: '出访行程上了报纸', grade: 3, condition: 'EVT?[53349]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1026**
  改前：
  ```
  { id: 1026, name: '没有卸任', description: '任期取消后，你没再有卸任那天，会照旧开，日子照旧过', grade: 3, condition: 'EVT?[53350]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1026, name: '没有卸任', description: '任期取消，再无卸任', grade: 3, condition: 'EVT?[53350]', hide: true, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1028**
  改前：
  ```
  { id: 1028, name: 'LPL', description: '你站上了 LPL 的赛场', grade: 2, condition: 'EVT?[53621,53643,53644,53645,53646]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1028, name: 'LPL', description: '打进 LPL', grade: 2, condition: 'EVT?[53621,53643,53644,53645,53646]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1029**
  改前：
  ```
  { id: 1029, name: 'KPL', description: '你站上了 KPL 的赛场', grade: 2, condition: 'EVT?[53623]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1029, name: 'KPL', description: '打进 KPL', grade: 2, condition: 'EVT?[53623]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1030**
  改前：
  ```
  { id: 1030, name: 'VCT CN', description: '你站上了 VCT CN 的赛场', grade: 2, condition: 'EVT?[53625]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1030, name: 'VCT CN', description: '打进 VCT CN', grade: 2, condition: 'EVT?[53625]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1031**
  改前：
  ```
  { id: 1031, name: 'TI', description: '你拿到了 TI 的门票', grade: 3, condition: 'EVT?[53627]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1031, name: 'TI', description: '拿到 TI 门票', grade: 3, condition: 'EVT?[53627]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1032**
  改前：
  ```
  { id: 1032, name: 'CS2', description: '你打上了 CS2 的职业比赛', grade: 2, condition: 'EVT?[53629]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1032, name: 'CS2', description: '打上 CS2 职业赛', grade: 2, condition: 'EVT?[53629]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1033**
  改前：
  ```
  { id: 1033, name: 'PEL', description: '你站上了 PEL 的赛场', grade: 2, condition: 'EVT?[53631]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1033, name: 'PEL', description: '打进 PEL', grade: 2, condition: 'EVT?[53631]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1034**
  改前：
  ```
  { id: 1034, name: '又赢一次', description: '你在项目决赛里又举了一次奖杯', grade: 3, condition: 'EVT?[53622,53624,53626,53628,53630,53632]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1034, name: '又赢一次', description: '又举起一座奖杯', grade: 3, condition: 'EVT?[53622,53624,53626,53628,53630,53632]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1035**
  改前：
  ```
  { id: 1035, name: '女首发', description: 'IVL 里只有你一个女选手', grade: 3, condition: 'EVT?[53633]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1035, name: '女首发', description: 'IVL 唯一的女选手', grade: 3, condition: 'EVT?[53633]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1036**
  改前：
  ```
  { id: 1036, name: '亚运金牌', description: '你说自己只是普通职业选手', grade: 3, condition: 'EVT?[53634]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1036, name: '亚运金牌', description: '拿了亚运金牌', grade: 3, condition: 'EVT?[53634]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1037**
  改前：
  ```
  { id: 1037, name: '翻过那座山', description: '半决赛，你跨过了 Faker 和 T1', grade: 3, condition: 'EVT?[53654]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1037, name: '翻过那座山', description: '越过 Faker 和 T1', grade: 3, condition: 'EVT?[53654]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1038**
  改前：
  ```
  { id: 1038, name: '第二种人生', description: '全职主播之后，生活又拐了一个弯', grade: 1, condition: 'EVT?[53680,53681,53682]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1038, name: '第二种人生', description: '主播之后又拐弯', grade: 1, condition: 'EVT?[53680,53681,53682]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1039**
  改前：
  ```
  { id: 1039, name: '名人堂', description: '你的名字被刻在场馆外的那面墙上', grade: 3, condition: 'EVT?[53691]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1039, name: '名人堂', description: '名字刻上名人堂', grade: 3, condition: 'EVT?[53691]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1040**
  改前：
  ```
  { id: 1040, name: '掌心的温度', description: '母亲整夜抱着你，你攥着她的衣角', grade: 1, condition: 'EVT?[53801]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1040, name: '掌心的温度', description: '被母亲抱了整夜', grade: 1, condition: 'EVT?[53801]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1041**
  改前：
  ```
  { id: 1041, name: '砸锅卖铁', description: '家里那么穷，还是供你读到了书', grade: 2, condition: 'EVT?[53803]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1041, name: '砸锅卖铁', description: '穷家里供你读书', grade: 2, condition: 'EVT?[53803]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1042**
  改前：
  ```
  { id: 1042, name: '一桌菜', description: '过年回家，母亲做了一桌子你爱吃的', grade: 1, condition: 'EVT?[53805]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1042, name: '一桌菜', description: '回家吃了一桌菜', grade: 1, condition: 'EVT?[53805]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1043**
  改前：
  ```
  { id: 1043, name: '带电梯的房子', description: '你给父母买了套带电梯的房子', grade: 2, condition: 'EVT?[53806]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1043, name: '电梯房', description: '给父母买了电梯房', grade: 2, condition: 'EVT?[53806]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1044**
  改前：
  ```
  { id: 1044, name: '旧照片', description: '父母走了，留下遗产和一些旧照片', grade: 2, condition: 'EVT?[53808]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1044, name: '旧照片', description: '父母留下遗产和照片', grade: 2, condition: 'EVT?[53808]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1045**
  改前：
  ```
  { id: 1045, name: '第一抱', description: '你整夜抱着刚出生的孩子，不敢睡', grade: 1, condition: 'EVT?[53811]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1045, name: '初抱', description: '抱了孩子一整夜', grade: 1, condition: 'EVT?[53811]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1046**
  改前：
  ```
  { id: 1046, name: '首付', description: '你拿出积蓄，帮孩子付了首付', grade: 2, condition: 'EVT?[53814]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1046, name: '首付', description: '帮孩子付了首付', grade: 2, condition: 'EVT?[53814]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1047**
  改前：
  ```
  { id: 1047, name: '满屋子人', description: '孩子带着孙辈回来看你', grade: 2, condition: 'EVT?[53816]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1047, name: '儿孙满堂', description: '孩子带孙辈回家', grade: 2, condition: 'EVT?[53816]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1048**
  改前：
  ```
  { id: 1048, name: '抢电视', description: '你和兄弟姐妹吵得不可开交', grade: 0, condition: 'EVT?[53823]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1048, name: '抢电视', description: '和兄弟姐妹抢电视', grade: 0, condition: 'EVT?[53823]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
- **1049**
  改前：
  ```
  { id: 1049, name: '大红包', description: '兄弟姐妹结婚，你包了个大红包', grade: 1, condition: 'EVT?[53825]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```
  改后：
  ```
  { id: 1049, name: '大红包', description: '给兄弟姐妹包大红包', grade: 1, condition: 'EVT?[53825]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ```

其余 29 条自创成就（936 / 937 / 950 / 954 / 955 / 959 / 963~965 / 968~970 / 973~975 / 977 / 978 / 1000 / 1001 / 1003 / 1005 / 1006 / 1008~1010 / 1027 / 981 / 985 / 987）原文已经符合原版风格，未改动。

# 词条更新清单

> 天赋、事件、成就等**内容**的改动台账。追加式，最新在最上面，旧条目只读不改。

## 2026-12-11 11:35 · 3.5 社会关系系统：三代风味轨道 + 关系演化 + 大事优先

- 改了哪些文件：`packages/data/src/event.types.ts`（加 `flavor`/`flavorContact`/`milestone` 字段与 `RelationMemory`）、`packages/core/src/state.ts`（GameState 加 `relationContact`/`relationDecayTries`）、新建 `packages/core/src/relations.ts`（风味抽取 + 关系衰减 + 大事扫描）、`packages/core/src/game.ts`（主线排除风味/大事、接入风味轨道）、`packages/hooks/src/{seed,play}.ts`（独立 `:flavor` 随机流）、`packages/data/src/index.ts`（导出权重表）；词条在 `packages/data/src/extensions.ts`。
- 为什么：用户要「加很多亲子风味」，但引擎一年只抽一条主线，亲子小事永远抢不到位。用户提出「一年多个事件」，并明确「亲子是三代人，你是中间一代」——向上对父母、向下对子女、同辈兄弟姐妹三条关系轨。原版社会关系事件不删不改。用户拍板：① 三代三轨各每 3 年抽一条、带年龄区间；② 关系对象死了就停轨；③ 风味事件保留完整 effect（遗产 +MNY、教诲 +INT/STR、悲伤 −SPR），推翻「只加关系值」旧设定；④ 大事复用 branch 强制链、优先级最高；⑤ 关系演化做，久不联系按累加概率衰减；⑥ 风味日志独立一行、不加标记。

**改动前原文**（本次全是新增词条；下面三条是同类已有词条原文，说明未在它们身上改动）：
- 原版 10019「你的父母对你视若珍宝，呵护备至。」`effect: { STR:1, SPR:1 }` —— 未改动
- 原版 10229「你结婚了。」`effect: { SPR:1 }` —— 未改动
- 自创 52801「你经常教孩子写作业。」`effect: { SPR:2 }`，`include: 'INT>6&EVT?[10268,10269,10272,11240,10621]&EVT![11311]&AGE<50'` —— 未改动

**改动后原文**（新增 21 条风味词条，全部带 `flavor` 标记、不进主线池）：
- 上轨父母 53801~53808：怀抱哄睡(SPR+1,F_PARENT+1) / 教骑车(STR+1,+1) / 砸锅供读(INT+1,SPR+1,+1) / 吵架摔门(SPR−2,−2) / 过年回家(SPR+2,+1) / 买带电梯房(MNY−3,SPR+2,+2) / 父亲住院(MNY−1,SPR−2,+1) / 父母遗产(MNY+3,SPR−3,−1)
- 下轨子女 53811~53817：初抱(SPR+2,F_CHILD+1) / 教作业(SPR+1,+1) / 吵架(SPR−2,−2) / 付首付(MNY−2,SPR+2,+2) / 买车兜风(SPR+2,+1) / 孙辈回家(SPR+3,+1) / 城市安家少回(SPR−2,−1)
- 同轨兄弟姐妹 53821~53826：弟弟出生(SPR+1,F_SIB+1) / 姐姐旧衣(SPR+1,+1) / 抢电视(SPR−1,−1) / 替背锅(SPR−1,+2) / 结婚红包(MNY−1,SPR+1,+1) / 成了叔姨(SPR+1,+1)
- 新增 10 条成就 1040~1049：掌心温度 / 砸锅卖铁 / 一桌菜 / 带电梯的房子 / 旧照片 / 第一抱 / 首付 / 满屋子人 / 抢电视 / 大红包
- 每条 `include` 写年龄区间 + 前置 EVT + 死亡停轨（`EVT![父母死亡全集]` / `EVT![11311]`）；联系类标 `flavorContact: true` 刷新时间戳。

## 2026-12-11 10:40 · 结果互斥分流 branch group：四条投资线落地

- 改动文件：`packages/data/src/event.types.ts`（`EventBranch.group` 字段与 transformer）、`packages/core/src/event.ts`（`trigger()` 内同组共掷一次骰、份额互斥）、`packages/core/src/event.spec.ts`（6 项专项测试）、`packages/condition/index.ts`（`hasPersonalAttribute` 世界法则校验）、`packages/data/src/data.spec.ts`（概率字段属性键硬拦）；词条在 `packages/data/src/extensions.ts`。
- 为什么：用户提出「分支点应该在事件发生之前判断走向，比特币和投资都有大小跌涨、带来不同属性变化，这样才合理」。现有 `chanceGroup` 管的是事件进池互斥，`branch` 是条件顺序判定，都不覆盖「一个事件触发后按概率互斥走多结果」。给 `branch` 加 `group` 字段，同组共掷一次骰、chance 当份额，与 `chanceGroup` 对称。用户同时拍板两条世界法则写入 `DEVELOPMENT_PLAN.md` 0.0 节：① 原版词条只增不改（数值/文本/名字/include/exclude 全不动，只能在原节点上挂自创分支）；② 个人属性不得影响运气概率层（chanceBy 的条件串禁止出现六大属性及历史值，branch.condition/include/exclude 的数值判定不受限）。
- 落地四条线，全部用自创节点接原版旗标，原版一个字未改：
  1. **比特币四档**：新增 53701 入口读 `EVT?[52954]`，group `btcGain` 分流到暴涨/小涨/小跌/大跌（53711~53714，15/35/30/20）。
  2. **普通投资四档**：新增 53720 入口（`AGE>=22&AGE<60`，人人可遇），group `invest` 分流到翻倍/小赚/保本/亏光（53721~53724，15/35/30/20）。
  3. **彩票续篇**：新增 53730 读原版 `EVT?[10159]`，group `lotteryAfter` 分流到全花/存起来/分一半/又买了（53731~53734，20/30/30/20）。原版 10159 的文本与 `MNY+2 SPR+2` 原样不动。
  4. **理财续篇**：新增 53740 读原版 `EVT?[10756]`，group `financeAfter` 分流到大赚/小赚/持平/亏了（53741~53744，15/35/30/20）。原版 10756 的文本与 `MNY+1` 原样不动。
- 结果事件全部 `NoRandom`，只由 group 触发，不进随机池；入口权重：53701=5、53720=150、53730=120、53740=120。
- 兼容底线：不写 `group` 的 branch 走原顺序判定、不消耗额外随机骰；原版词条零改动；份额从 0~99 掷，不足 100 留空档，与事件层概率组一致。

**改动前后原文（一字不改）**

`packages/data/src/extensions.ts` — 自创事件 52955（新增互斥 exclude，避免和 53701 重复结算）：
- 改前：
```
        include: 'EVT?[52954]',
        exclude: 'EVT?[52955]',
        delay: [4, 10],
        effect: { MNY: 5 },
        postEvent: '你把比特币卖了。',
```
- 改后：
```
        include: 'EVT?[52954]',
        // 53701 是同样读 52954 的四档结果分流线，两者互斥，避免同一笔比特币结算两次。
        exclude: 'EVT?[52955,53701,53702,53703,53704]',
        delay: [4, 10],
        effect: { MNY: 5 },
        postEvent: '你把比特币卖了。',
```

`packages/data/src/extensions.ts` — 权重表：
- 改前：
```
    [52954, 5],
    [52955, 5],
```
- 改后：
```
    [52954, 5],
    [52955, 5],
    // 结果分流入口：比特币用低权重（有 52954 才命中），普通投资人人可遇给 150，
    // 彩票续篇和理财续篇挂原版 EVT，权重 120。四组结果事件 NoRandom，只由 group 触发。
    [53701, 5],
    [53720, 150],
    [53730, 120],
    [53740, 120],
```

新增事件 53701~53744（改前：不存在；改后：见 `packages/data/src/extensions.ts` 的「结果分流线（53701~53740）」段）。原版词条 10159 / 10756 全文未动，仅在自创入口的 `include` 中读其 EVT 旗标。

## 2026-12-11 09:56 · 时序随机化：delay 支持 [min,max] 区间，宠物与比特币改随机年数

- 改动文件：`packages/data/src/event.types.ts`（`delay`/`cooldown` 类型扩为 `number | [min,max]`，账本新增 `delayYears`/`cooldownYears`）、`packages/core/src/timing.ts`（首次命中掷定年数并落账）、`packages/core/src/game.ts` + `packages/hooks/src/{seed,play}.ts`（新增独立 `:timing` 随机流）；词条改动在 `packages/data/src/extensions.ts`。
- 为什么：用户指出「时序还不够完整，不能模拟时序的随机性，也不能每一局都固定 delay」。原来两个时序词条都是写死的年数（宠物 8 年、比特币 7 年），每局一模一样。改为 `[min,max]` 闭区间后，首次命中条件那一代掷一个年数存进账本，同局不再重掷；倒流清空账本时连带掷定年数一起清掉，倒流后重新命中会重新掷。不写区间的老词条不掷骰、同种子结果不变。区间在首次用到时掷，没命中条件的事件不掷；用户先提出"绑定倒流事件再掷"，澄清后确认首世也需要随机，因此定稿为"命中时掷一次 + 倒流重掷"。
- 词条改动：52203 宠物「它老了」`delay: 8 → [5, 12]`；52955 比特币收益 `delay: 7 → [4, 10]`。两个区间都是不对称的，所以选了数组写法而不是 `delayJitter` 对称抖动。

**改动前后原文（一字不改）**

`packages/data/src/extensions.ts` — 事件 52203：
- 改前：
```
    { id: 52203, event: '它老了，动作慢下来了。', grade: 1, include: 'EVT?[52202]', exclude: 'EVT?[52203]', effect: { SPR: -1 }, delay: 8 },
```
- 改后：
```
    { id: 52203, event: '它老了，动作慢下来了。', grade: 1, include: 'EVT?[52202]', exclude: 'EVT?[52203]', effect: { SPR: -1 }, delay: [5, 12] },
```

`packages/data/src/extensions.ts` — 52955 注释：
- 改前：
```
    // 再过 7 年才涨、才加家境。原来用 AGE>=25 硬卡年龄，倒流后年龄拨回去会等更久；
    // 改用 delay 按真实流逝年数计时，倒流清账本后自动重算——这才是时序联动的落点。
    // 买进本身不给钱，收益延后到 52955。
```
- 改后：
```
    // 再过 4~10 年才涨、才加家境。原来用 AGE>=25 硬卡年龄，倒流后年龄拨回去会等更久；
    // 改用 delay 区间按真实流逝年数计时，首次命中掷定年数，倒流清账本后重新掷——这才是时序联动的落点。
    // 买进本身不给钱，收益延后到 52955。
```

`packages/data/src/extensions.ts` — 事件 52955：
- 改前：
```
        delay: 7,
```
- 改后：
```
        delay: [4, 10],
```

## 2026-12-11 09:36 · 倒流重置时序账本：比特币收益改用 delay，倒流后按真实年数重算

- 改动文件：`packages/core/src/event.ts`（触发层识别负 AGE 事件首次触发时清空 `timeMemory`）、`packages/core/src/event.spec.ts`（6 项倒流联动测试）；词条改动在 `packages/data/src/extensions.ts`。
- 为什么：用户指出时间倒流与时序联动是"最有趣"的部分，且倒流后一切回到过去才真实。原实现里时序账本记绝对年龄，倒流把年龄拨回后，`delay` 等待进度与 `cooldown` 冷却会错乱（等待被拉长甚至永远等不到）。现改为：负 AGE 事件第一次触发时清空时序账本，所有时序从倒流后的年龄重新计时；同一倒流事件重复触发不再清账本（用 EVT 判"首次"），避免反复清零。原版四个倒流事件（11468/11469/20390/20409）都是负 AGE，天然成为入口，原版词条零改动。用户先质疑"宠物会老了→倒流→再老一次是串戏"，核实后确认不会：`52203` 的 `exclude: EVT?[52203]` 保证只触发一次，倒流不清 EVT，所以已老的宠物不会被再触发；该质疑促使方案从"单调年钟"改为更真实的"倒流重置"。
- 配套词条改动：52955 把 `AGE>=25` 的年龄硬卡换成 `delay: 7`——原来倒流把年龄拨回后会等更久，现在按真实流逝年数计时，倒流清账本后自动重算。这是时序联动在倒流线上的真实落点，不是空机制。

**改动前后原文（一字不改）**

`packages/data/src/extensions.ts` — 52955 注释：
- 改前：
```
    // 比特币与彩票分开：彩票记得号码，立刻中奖；比特币记得会涨，先买进，
    // 到 25 岁才涨、才加家境。买进本身不给钱，收益延后到 52955。
```
- 改后：
```
    // 比特币与彩票分开：彩票记得号码，立刻中奖；比特币记得会涨，先买进，
    // 再过 7 年才涨、才加家境。原来用 AGE>=25 硬卡年龄，倒流后年龄拨回去会等更久；
    // 改用 delay 按真实流逝年数计时，倒流清账本后自动重算——这才是时序联动的落点。
    // 买进本身不给钱，收益延后到 52955。
```

`packages/data/src/extensions.ts` — 事件 52955：
- 改前：
```
    {
        id: 52955,
        event: '比特币涨了。',
        grade: 2,
        include: 'EVT?[52954]&AGE>=25',
        exclude: 'EVT?[52955]',
        effect: { MNY: 5 },
        postEvent: '你把比特币卖了。',
    },
```
- 改后：
```
    {
        id: 52955,
        event: '比特币涨了。',
        grade: 2,
        include: 'EVT?[52954]',
        exclude: 'EVT?[52955]',
        delay: 7,
        effect: { MNY: 5 },
        postEvent: '你把比特币卖了。',
    },
```

`packages/core/src/event.ts` — trigger 开头：
- 改前：
```
    const newState = produce(state, draft => {
        draft.events.add(eventId)
        // 概率化 v2：真正触发才算发生，累计账本清零（只影响写了概率字段的事件）
        draft.chanceMemory?.delete(eventId)
        // 时序：真正触发时登记年龄，供 cooldown 在之后 N 年内挡下同类事件。
```
- 改后：
```
    // 倒流联动：负 AGE 的事件第一次触发时，清空时序账本——
    // 年龄被拨回过去，delay 的等待进度与 cooldown 的冷却也该回到过去重算。
    // 用 EVT 判"首次"：倒流事件若重复触发（如 11468 无 exclude），第二次起不再清，
    // 避免账本被反复清零导致等待中的 delay 永远等不到。不改任何原版词条。
    const isFirstRewind =
        effect?.AGE !== undefined &&
        effect.AGE < 0 &&
        !state.events.has(eventId)
    const newState = produce(state, draft => {
        draft.events.add(eventId)
        // 概率化 v2：真正触发才算发生，累计账本清零（只影响写了概率字段的事件）
        draft.chanceMemory?.delete(eventId)
        if (isFirstRewind) draft.timeMemory?.clear()
        // 时序：真正触发时登记年龄，供 cooldown 在之后 N 年内挡下同类事件。
```

## 2026-12-11 09:18 · 时序机制 delay / cooldown：宠物线用显式延迟替掉压权重

- 改动文件：`packages/data/src/event.types.ts`（新字段 `Event.delay` / `Event.cooldown`、`EventTimingMemory`、transformers）、`packages/core/src/timing.ts`（新时序闸门）、`packages/core/src/state.ts`（`GameState.timeMemory`）、`packages/core/src/event.ts`（触发时写 `lastTriggerAge`）、`packages/core/src/game.ts`（判定链接入时序闸门）、`packages/core/src/event.spec.ts`、`packages/data/src/data.spec.ts`；词条改动在 `packages/data/src/extensions.ts`。
- 为什么：用户拍板机制路线图的 3.4——概率层解决"多少概率发生"、flags 解决"发生过什么积累"，还缺"什么时候发生"。原来靠压低权重拖时间（宠物 52203 权重 60）和屏蔽表硬撑，越铺越难维护。新增 `delay`（首次命中后等 N 年才进池）与 `cooldown`（触发后 N 年内不再进池），局内账本 `GameState.timeMemory` 跨年保留、重开清零。时序闸门在概率闸门之前，等待期不掷骰；某层被时序挡光时看下一层，不误判寿终。落地宠物线：`52203` 加 `delay: 8`，权重从 60 恢复到 400。原版词条零改动，不新增玩家决策点，不写字段的事件零感知，同种子老局结果不变。

### 宠物线词条 52203 改动前后原文（一字不改）

改动前（`packages/data/src/extensions.ts`）：
```ts
    { id: 52203, event: '它老了，动作慢下来了。', grade: 1, include: 'EVT?[52202]', exclude: 'EVT?[52203]', effect: { SPR: -1 } },
```
改动后：
```ts
    { id: 52203, event: '它老了，动作慢下来了。', grade: 1, include: 'EVT?[52202]', exclude: 'EVT?[52203]', effect: { SPR: -1 }, delay: 8 },
```

权重表改动前：
```ts
    [52201, 2500],
    [52202, 450],
    [52203, 60],
    [52204, 400],
```
权重表改动后：
```ts
    [52201, 2500],
    [52202, 450],
    // 52203 权重从 60 恢复到 400：拖时间交给 delay:8，权重只管"到点后多常见"。
    [52203, 400],
    [52204, 400],
```

宠物线注释块改动前（相关句）：
```
     * 52203 的权重刻意低于 52204——它不是 bug，是用现有机制拖几年，
     * 让"它老了"不要紧跟在"取名字"第二年就出现。
```
改动后：
```
     * 52203 用时序机制的 delay：取名后不是第二年就"它老了"，
     * 而是等 8 年——用显式时序替掉原来"把权重压到 60 拖几年"的 hack。
     * 等待期不进池、不掷骰，账本跨年保留，到点自动放行。
```

## 2026-12-11 08:51 · 通用状态账本 flags：夺冠累积荣誉，退役自动分叉

- 改动文件：`packages/data/src/event.types.ts`、`packages/core/src/state.ts`、`packages/core/src/event.ts`、`packages/condition/index.ts`、`packages/data/src/data.spec.ts`、`packages/core/src/event.spec.ts`、`packages/condition/index.spec.ts`；词条改动在 `packages/data/src/extensions.ts`。
- 为什么：用户拍板机制路线图的下一步——概率层只解决"多少概率发生"，还缺"发生过什么积累"。`EVT?[]` 只能问"有没有触发过"，问不了"触发过几次"。新增局内命名变量账本 `GameState.flags`（重开清零、不写跨局档案），事件用 `effect.flags` 增减、`effect.setFlags` 覆盖，条件串用 `F_` 前缀读取。落到电竞线：四个夺冠节点各 +1 的 `F_GLORY`，退役入口按荣誉档位自动分三个结局。原版词条零改动，不新增玩家决策点，flags 不消耗随机流，同种子老局结果不变。
- 改动前原文（`extensions.ts`，四节点只有属性效果）：
  ```
  effect: { SPR: 3, CHR: 1 },        // 53634 亚运金牌
  effect: { SPR: 2 },                // 53651 TI 神盾
  effect: { SPR: 1 },                // 53652 召唤师杯
  effect: { MNY: 3, SPR: 4, CHR: 1 },// 53675 教练夺冠
  ```
- 改动后原文：
  ```
  effect: { SPR: 3, CHR: 1, flags: { F_GLORY: 1 } },        // 53634
  effect: { SPR: 2, flags: { F_GLORY: 1 } },                // 53651
  effect: { SPR: 1, flags: { F_GLORY: 1 } },                // 53652
  effect: { MNY: 3, SPR: 4, CHR: 1, flags: { F_GLORY: 1 } },// 53675
  ```
- 改动前原文（`extensions.ts`，53675 之后直接是电竞线结尾，无退役分叉节点）：
  ```
      effect: { MNY: 3, SPR: 4, CHR: 1 },
  },
  ]
  ```
- 改动后原文（新增 53690 入口 + 53691~53693 三结局，均 NoRandom 只由 branch 触发）：
  ```
      effect: { MNY: 3, SPR: 4, CHR: 1, flags: { F_GLORY: 1 } },
  },
  // 通用状态账本 flags 的落地：退役后按这一生累计的冠军数自动分叉。
  {
      id: 53690,
      event: '你终于从赛场上退了下来。',
      grade: 1,
      include: 'EVT?[53641,53660,53670]&AGE>=30',
      exclude: 'EVT?[53690]',
      branch: [
          { condition: 'F_GLORY>=3', event: 53691 },
          { condition: 'F_GLORY>=1', event: 53692 },
          { condition: 'F_GLORY<1', event: 53693 },
      ],
  },
  {
      id: 53691,
      event: '你的名字被刻进了场馆外的名人堂。',
      grade: 3,
      include: 'EVT?[53690]',
      exclude: 'EVT?[53691]',
      NoRandom: true,
      postEvent: '那面墙上全是别人，你是少数几个自己打上来的。',
      effect: { SPR: 3 },
  },
  {
      id: 53692,
      event: '多年以后，还有人记得你那场比赛。',
      grade: 1,
      include: 'EVT?[53690]',
      exclude: 'EVT?[53692]',
      NoRandom: true,
      postEvent: '不是最亮的那一届，但总有人翻出录像。',
      effect: { SPR: 1 },
  },
  {
      id: 53693,
      event: '你没拿过冠军，但带过你的人记得你。',
      grade: 0,
      include: 'EVT?[53690]',
      exclude: 'EVT?[53693]',
      NoRandom: true,
      postEvent: '退役那天，教练把他用了很久的战术板递给你。',
      effect: { SPR: 1 },
  },
  ]
  ```
- 改动前原文（权重表末尾）：
  ```
  [53675, 1500],
  [53676, 8000],
  ])
  ```
- 改动后原文：
  ```
  [53675, 1500],
  [53676, 8000],
  [53690, 6000],
  ])
  ```
- 改动前原文（屏蔽表 `esportsFullChain` 末尾）：
  ```
      53670, 53673, 53674, // 教练线（53671/53672/53675/53676 由 branch/互斥触发，不进池）
  ]
  ```
- 改动后原文：
  ```
      53670, 53673, 53674, // 教练线（53671/53672/53675/53676 由 branch/互斥触发，不进池）
      53690, // 退役收尾入口（53691~53693 由 branch 触发，不进池）
  ]
  ```
- 改动前原文（成就表末尾）：
  ```
  { id: 1038, name: '第二种人生', description: '全职主播之后，生活又拐了一个弯', grade: 1, condition: 'EVT?[53680,53681,53682]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ]
  ```
- 改动后原文：
  ```
  { id: 1038, name: '第二种人生', description: '全职主播之后，生活又拐了一个弯', grade: 1, condition: 'EVT?[53680,53681,53682]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  { id: 1039, name: '名人堂', description: '你的名字被刻在场馆外的那面墙上', grade: 3, condition: 'EVT?[53691]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ]
  ```

## 2026-12-11 08:25 · 概率化 v2：累计概率 / 局内状态记忆 / 互斥概率组

- 改动文件：`packages/data/src/event.types.ts`、`packages/core/src/state.ts`、`packages/core/src/chance.ts`、`packages/core/src/event.ts`、`packages/core/src/game.ts`、`packages/data/src/data.spec.ts`、`packages/core/src/event.spec.ts`；文档同步 `apps/web/src/containers/Guide.tsx`、工作区《人生模拟器词条总表.xlsx》与 `.人生模拟器词条总表.ref/build.py`、`DEVELOPMENT_PLAN.md`。
- 为什么：用户原话「v2也做，继续深挖概率层，一个随机模拟游戏没有概率真是笑话」。v1 只做了单次百分比闸门，且**没有任何一条词条实际使用**；v2 补齐每年累计概率、局内尝试账本、互斥概率组，并把它们落进真实剧情。所有新字段缺省等于 v1 行为，原版词条零改动，不新增玩家决策点；概率骰子仍走独立的 `:chance` 流，账本只存在本局。
- 改动前原文（`event.types.ts`，v1 字段之后）：
  ```
  /** 分支路线 */
  export type EventBranch = {
  ```
  ```
      /** 日志里替代条件串的人话，可省略 */
      readonly chanceLabel?: string
      /** 是否需要格式化 */
      readonly format?: boolean
  ```
- 改动后原文（`event.types.ts`）：
  ```
  /**
   * 概率化 v2：局内事件尝试账本。
   * tries = 连续未真正触发的次数（进池但没被抽中也算），触发后清零。
   * 只存在本局 GameState，不写进跨局 ProfileState。
   */
  export type EventChanceMemory = {
      readonly tries: number
      readonly lastAge: number
      readonly firstAge: number
      /** 上次百分比判定是否通过；0/1 */
      readonly lastPassed: number
  }
  ```
  ```
      /**
       * 概率化 v2：每次未真正触发后，下一次判定的百分比增量。
       * 例：chance=5, chanceStep=5 → 第 1 年 5%、第 2 年 10%……直到触发清零。
       * 不填等于不累计，行为与 v1 完全一致。
       */
      readonly chanceStep?: number
      /** 累计概率的上限，默认 100；仅在写了 chanceStep 时生效 */
      readonly chanceCap?: number
      /**
       * 概率化 v2：互斥概率组名。同组事件共掷一次骰，chance 作为组内份额，
       * 份额总和不足 100 时剩余概率为「什么都没发生」；超过 100 按比例归一化。
       * 不填的事件仍走 v1 的独立判定。
       */
      readonly chanceGroup?: string
  ```

## 2026-12-11 08:25 · 概率化 v2 首次落地到词条（宠物线 + 主播结局组）

- 改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`。
- 为什么：v1 上线后词条表里没有一条使用概率字段，"随机模拟游戏"里看不到概率。按用户要求把机制用起来：宠物入口改为逐年累加，主播线加三条互斥结局。原版词条零改动，不新增玩家选择点。
- 改动前原文（`extensions.ts` 52201）：
  ```
      {
          id: 52201,
          event: '你养的小家伙终于肯在你面前吃东西了。',
          grade: 0,
          include: 'EVT?[10906,10907,11189,11190,11191,11192,11193,11194,11195,11225,10742,10743]',
          exclude: 'EVT?[52201]|EVT?[10744,10745,10908,10909]',
      },
  ```
- 改动后原文（`extensions.ts` 52201）：
  ```
      {
          id: 52201,
          event: '你养的小家伙终于肯在你面前吃东西了。',
          grade: 0,
          include: 'EVT?[10906,10907,11189,11190,11191,11192,11193,11194,11195,11225,10742,10743]',
          exclude: 'EVT?[52201]|EVT?[10744,10745,10908,10909]',
          chance: 15,
          chanceStep: 15,
          chanceCap: 90,
          chanceLabel: '养过小家伙',
      },
  ```
- 改动前原文（`extensions.ts`：53663 之后直接是教练线注释；权重表无 53680~53682；成就表止于 1037）：
  ```
      // 电竞线通用的教练线：不当主播的人去带队伍。
  ```
  ```
      [53663, 6000],
      [53670, 12000],
  ```
  ```
      { id: 1037, name: '翻过那座山', description: '半决赛，你跨过了 Faker 和 T1', grade: 3, condition: 'EVT?[53654]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ]
  ```
- 改动后原文（`extensions.ts` 新增事件 / 权重 / 成就）：
  ```
      {
          id: 53680,
          event: '你熬夜剪的合集突然上了热门，弹幕刷到看不清。',
          grade: 2,
          include: 'EVT?[53663]&AGE>=30&AGE<65',
          exclude: 'EVT?[53680,53681,53682]',
          chance: 35,
          chanceGroup: 'streamerAfter',
          chanceLabel: '爆红',
          effect: { MNY: 3, SPR: 2 },
      },
      {
          id: 53681,
          event: '品牌方找你念十秒钟口播，你发现恰饭比冲分轻松。',
          grade: 1,
          include: 'EVT?[53663]&AGE>=30&AGE<65',
          exclude: 'EVT?[53680,53681,53682]',
          chance: 30,
          chanceGroup: 'streamerAfter',
          chanceLabel: '恰饭',
          effect: { MNY: 4, SPR: -1 },
      },
      {
          id: 53682,
          event: '你关掉摄像头，发现窗外天已经亮了，忽然不想再播了。',
          grade: 1,
          include: 'EVT?[53663]&AGE>=30&AGE<65',
          exclude: 'EVT?[53680,53681,53682]',
          chance: 15,
          chanceGroup: 'streamerAfter',
          chanceLabel: '退网',
          effect: { MNY: -1, SPR: 2 },
      },
  ```
  ```
      [53663, 6000],
      // 三种主播结局的权重只用来和同年事件竞争；组内概率由 chanceGroup 决定。
      [53680, 5000],
      [53681, 5000],
      [53682, 5000],
      [53670, 12000],
  ```
  ```
      { id: 1037, name: '翻过那座山', description: '半决赛，你跨过了 Faker 和 T1', grade: 3, condition: 'EVT?[53654]', hide: false, opportunity: AchievementOpportunity.Trajectory },
      // 概率化 v2 互斥组的证据：三种主播后续任一走到都算，不区分是哪一条。
      { id: 1038, name: '第二种人生', description: '全职主播之后，生活又拐了一个弯', grade: 1, condition: 'EVT?[53680,53681,53682]', hide: false, opportunity: AchievementOpportunity.Trajectory },
  ]
  ```

## 2026-12-11 08:15 · 概率化 v1：事件字段结构扩展（未改任何词条正文）

- 改动文件：`packages/data/src/event.types.ts`、`packages/data/src/data.spec.ts`、`packages/core/src/chance.ts`、`packages/core/src/event.ts`、`packages/core/src/game.ts`、`packages/hooks/src/seed.ts`、`packages/hooks/src/play.ts`、`apps/web/src/containers/Play.tsx`、`Guide.tsx`。
- 为什么：用户指出百分比触发是数据结构问题，要求启动独立 v1。新增 `chance` / `chanceBy` / `chanceLabel` 字段与概率闸门；**所有既有词条一个字未改**，新字段缺省 100%，原版与自创词条行为完全不变。
- 改动前原文（`event.types.ts`）：
  ```
  /** 分支路线 */
  export type EventBranch = {
      /** 分支条件 */
      condition: string
      /** 分支事件ID */
      event: number
  }
  ```
  ```
      /** 分支路线 */
      readonly branch?: EventBranch[]
      /** 是否需要格式化 */
      readonly format?: boolean
  ```
- 改动后原文（`event.types.ts`）：
  ```
  /** 概率化 v1：条件不同则用不同百分比 */
  export type EventChanceRule = {
      /** 该规则生效的条件 */
      readonly condition: string
      /** 0~100 的整数百分比 */
      readonly chance: number
      /** 日志里替代条件串的人话，可省略 */
      readonly chanceLabel?: string
  }

  /** 分支路线 */
  export type EventBranch = {
      /** 分支条件 */
      condition: string
      /** 分支事件ID */
      event: number
      /** 条件命中后再掷百分比，0~100；不填等于 100 */
      chance?: number
      /** 日志里替代条件串的人话，可省略 */
      chanceLabel?: string
  }
  ```
  ```
      /** 分支路线 */
      readonly branch?: EventBranch[]
      /** 条件命中后进入随机池的百分比，0~100；不填等于 100 */
      readonly chance?: number
      /** 按条件覆盖 chance，按顺序取第一条命中的规则 */
      readonly chanceBy?: readonly EventChanceRule[]
      /** 日志里替代条件串的人话，可省略 */
      readonly chanceLabel?: string
      /** 是否需要格式化 */
      readonly format?: boolean
  ```

## 2026-12-11 07:12 · D6 宠物线改接原版养宠旗标（文案中性化，不写死猫）

- 改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`、`STORYLINE_PLAN.md`。
- 为什么：用户指出原版本来就有宠物事件，而且能养不少。核查后确认原版有 10906/10907 童年养猫狗、11189~11195 七种小宠（鱼/鸟/龟/仓鼠/猫/狗/守宫）、11225 数十万的猫、10742/10743 中年养猫狗及对应意外死亡事件。原先 52201 写死"楼道里的猫跟着你上了六层楼"、入口只有 `AGE>=12`，等于用一只猫覆盖原版七种、与原版养宠平行。按用户拍板：保留新增事件与成就，改为原版养宠之后的**续篇**，文案改成对七种宠物都成立；80 岁走到也算风味文本，不设年龄上限。原版词条零改动，不新增玩家决策点。
- 改动前原文（`extensions.ts`）：
  ```
     * D6 宠物线（52201~52204）
     * 六条自创线里唯一不配天赋的一条：它的价值就是"人人可遇"，
     * 入口只有 AGE>=12。四级节点靠 include 串成一条线，玩家不做选择。
     * 52203 的权重刻意低于 52204——它不是 bug，是用现有机制拖几年，
     * 让"它老了"不要紧跟在"取名字"第二年就出现。
     * -------------------------------------------------------------- */
    {
        id: 52201,
        event: '楼道里有一只猫，跟着你上了六层楼。',
        grade: 0,
        include: 'AGE>=12',
        exclude: 'EVT?[52201]',
    },
    { id: 52202, event: '你给它取了个名字，从此每天多了一件事。', grade: 1, include: 'EVT?[52201]', exclude: 'EVT?[52202]', effect: { SPR: 2 } },
    { id: 52203, event: '它老了，跳不上窗台了。', grade: 1, include: 'EVT?[52202]', exclude: 'EVT?[52203]', effect: { SPR: -1 } },
    { id: 52204, event: '你把它埋在楼下那棵树下。', grade: 1, include: 'EVT?[52203]', exclude: 'EVT?[52204]', effect: { SPR: -3 } },
  ```
  ```
    // D6 宠物线：人人可遇，四级权重 400/450/60/400。
    // 52203 压到 60 是刻意的——没有计时器，只能用低权重把"它老了"拖后几年。
    [52201, 400],
  ```
- 改动后原文（`extensions.ts`）：
  ```
     * D6 宠物线（52201~52204）
     * 原版已经有 10906/10907 童年养猫狗、11189~11195 七种小宠
     * （鱼/鸟/龟/仓鼠/猫/狗/守宫）、11225 数十万的猫、10742/10743
     * 中年养猫狗。这条线是它们之后的续篇，不另造一只猫、也不写死
     * "楼道"场景——文案对七种宠物都成立。
     * 不设年龄上限：80 岁才走到"它老了"也算风味文本，不是 bug。
     * 10744/10745/10908/10909（猫狗意外死亡）先发生就不进续篇。
     * 四级节点靠 include 自动串成线，玩家不做选择。
     * 52203 的权重刻意低于 52204——它不是 bug，是用现有机制拖几年，
     * 让"它老了"不要紧跟在"取名字"第二年就出现。
     * -------------------------------------------------------------- */
    {
        id: 52201,
        event: '你养的小家伙终于肯在你面前吃东西了。',
        grade: 0,
        include: 'EVT?[10906,10907,11189,11190,11191,11192,11193,11194,11195,11225,10742,10743]',
        exclude: 'EVT?[52201]|EVT?[10744,10745,10908,10909]',
    },
    { id: 52202, event: '你给它取了个名字，从此每天多了一件事。', grade: 1, include: 'EVT?[52201]', exclude: 'EVT?[52202]', effect: { SPR: 2 } },
    { id: 52203, event: '它老了，动作慢下来了。', grade: 1, include: 'EVT?[52202]', exclude: 'EVT?[52203]', effect: { SPR: -1 } },
    { id: 52204, event: '你最后送它走，在楼下那棵树下给它留了个位置。', grade: 1, include: 'EVT?[52203]', exclude: 'EVT?[52204]', effect: { SPR: -3 } },
  ```
  ```
    // D6 宠物线：接原版养宠旗标的续篇，四级权重 2500/450/60/400。
    // 入口只在原版养过宠物后进池，不稀释公共池；不设年龄上限。
    // 52203 压到 60 是刻意的——没有计时器，只能用低权重把"它老了"拖后几年。
    [52201, 2500],
  ```
- 实测（400 局，seed 20261211）：入口命中 76/400（19%），52202 67、52203 29、52204 21；四个节点触发年龄中位数 13 / 20 / 47 / 51 岁。仅接成年七种时入口只有 20/400，补上童年猫狗后升到 76/400。

## 2026-12-11 06:55 · 落地 D6 宠物线（52201~52204 / 成就 936~937）

- 改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`、`STORYLINE_PLAN.md`、`DEVELOPMENT_PLAN.md`。
- 为什么：按 `STORYLINE_PLAN.md` 推荐顺序，E1 天才少年线与 E5 航天线已落地，下一个是成本最低的 D6 宠物线。它是六条自创线里**唯一不配天赋**的一条——入口只有 `AGE>=12`，价值就是"人人可遇"。原版词条零改动；不新增玩家决策点，四级节点靠 include 自动串成线。
- 权重沿用方案原值 400/450/60/400。52203 压到 60 是刻意用低权重拖时间，不用引擎计时器。实测 400 局：52201 83%、52202 74%、52203 45%、52204 39%；触发年龄中位数 16 / 20 / 47 / 54 岁，确实隔了多年。

### 改动前原文

```ts
// 无。D6 宠物线此前只有 STORYLINE_PLAN.md 的设计表，extensions.ts 里没有 52201~52204 与成就 936/937。
```

### 改动后原文

```ts
// packages/data/src/extensions.ts · 事件
    /* -------------------------------------------------------------- *
     * D6 宠物线（52201~52204）
     * 六条自创线里唯一不配天赋的一条：它的价值就是"人人可遇"，
     * 入口只有 AGE>=12。四级节点靠 include 串成一条线，玩家不做选择。
     * 52203 的权重刻意低于 52204——它不是 bug，是用现有机制拖几年，
     * 让"它老了"不要紧跟在"取名字"第二年就出现。
     * -------------------------------------------------------------- */
    {
        id: 52201,
        event: '楼道里有一只猫，跟着你上了六层楼。',
        grade: 0,
        include: 'AGE>=12',
        exclude: 'EVT?[52201]',
    },
    { id: 52202, event: '你给它取了个名字，从此每天多了一件事。', grade: 1, include: 'EVT?[52201]', exclude: 'EVT?[52202]', effect: { SPR: 2 } },
    { id: 52203, event: '它老了，跳不上窗台了。', grade: 1, include: 'EVT?[52202]', exclude: 'EVT?[52203]', effect: { SPR: -1 } },
    { id: 52204, event: '你把它埋在楼下那棵树下。', grade: 1, include: 'EVT?[52203]', exclude: 'EVT?[52204]', effect: { SPR: -3 } },

// packages/data/src/extensions.ts · 权重
    // D6 宠物线：人人可遇，四级权重 400/450/60/400。
    // 52203 压到 60 是刻意的——没有计时器，只能用低权重把"它老了"拖后几年。
    [52201, 400],
    [52202, 450],
    [52203, 60],
    [52204, 400],

// packages/data/src/extensions.ts · 成就
    { id: 936, name: '铲屎官', description: '取名之后，每天多了一件事', grade: 0, condition: 'EVT?[52202]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 937, name: '送它走', description: '埋在楼下那棵树下', grade: 2, condition: 'EVT?[52204]', hide: true, opportunity: AchievementOpportunity.Trajectory },

// packages/core/src/event.spec.ts · 测试
describe('D6 宠物线（社区扩展 52201~52204 / 成就 936~937）', () => {
    ...
    test('12 岁起可遇，一生只遇一次，不设天赋门', () => { ... })
    test('四级链按 include 递进，效果与成就条件正确', () => { ... })
})
```

## 2026-12-06 10:00 · 撤回 53540 考公捷径，育儿互动不再高龄触发

- 改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`、`DEVELOPMENT_PLAN.md`。
- 为什么：用户拍板「改回原版吧，因为原版考上大学能考公才是真实的」——上一轮新增的 53540 让 1116「为人民服务」绕过大学门槛直接开始考公，属于改原版规则，撤回。另据截图「80 岁：你经常教孩子写作业」，自创育儿事件年龄上限 `AGE<90` 太宽，压到 `AGE<50`，对齐原版辅导功课事件最晚 44 岁的窗口；52804「白发人送黑发人」不限年龄，保留。
- 原版词条零改动；1116 仍保底考上（原版 11126 被天赋排除），但必须先考上大学才能进 11125。

### 改动前原文

```ts
// packages/data/src/extensions.ts · 亲子互动
        include: 'INT>6&EVT?[10268,10269,10272,11240,10621]&EVT![11311]&AGE<90',
        include: 'INT<4&EVT?[10283]&EVT?[10268,10269,10272,11240,10621]&EVT![11311]&AGE<90',
        include: 'MNY<4&EVT?[10268,10269,10272,11240,10621]&EVT![10283,11311]&AGE<90',

// packages/data/src/extensions.ts · 官员线入口
    // 1116 保底考公入口：原版 11125「开始考公」要先考上大学，没上大学的人
    // 抽到了「为人民服务」也进不了门。这里给 1116 一条自创入口，22 岁起
    // 直接接原版 11125；之后 1116 的保底（11126 被排除）自然让他考上。
    // 已开始考公/已考上的人不再进池，9332 红传承排除。
    {
        id: 53540,
        event: '你想起了为人民服务这四个字，去报了名。',
        grade: 1,
        include: 'TLT?[1116]&AGE>=22&AGE<35&EVT![11125,11126,11127]',
        exclude: 'EVT?[53540]|TLT?[9332]',
        branch: [{ condition: 'EVT?[53540]', event: 11125 }],
    },

// packages/data/src/extensions.ts · extendedEventWeights
    // 官员线入口：考上公务员（11127）就能进，红传承 9332 除外。
    [53540, 8000],

// packages/core/src/event.spec.ts
    test('1116 保底考公：没上大学也能进考公线，考过的人不重复，红传承排除', () => {
        expect(check(53540, stateWith([], { age: 22, talents: [1116] }), profile)).toBe(true)
        expect(check(53540, stateWith([], { age: 30, talents: [1116] }), profile)).toBe(true)
        expect(check(53540, stateWith([], { age: 21, talents: [1116] }), profile)).toBe(false)
        expect(check(53540, stateWith([], { age: 40, talents: [1116] }), profile)).toBe(false)
        // 没抽到 1116 的人没有这条保底入口
        expect(check(53540, stateWith([], { age: 25 }), profile)).toBe(false)
        // 已经考过/考上的人不再重复进池
        for (const e of [11125, 11126, 11127]) {
            expect(check(53540, stateWith([e], { age: 25, talents: [1116] }), profile)).toBe(false)
        }
        // 红传承 9332 排除
        expect(check(53540, stateWith([], { age: 25, talents: [1116, 9332] }), profile)).toBe(false)
        // 触发后直接接原版 11125 开始考公
        expect(trigger(53540, stateWith([], { age: 25, talents: [1116] }), profile).triggers).toEqual([53540, 11125])
    })
```

### 改动后原文

```ts
// packages/data/src/extensions.ts · 亲子互动
     * 前三条是"孩子还在上学"的育儿场景，年龄上限压到 50 岁前
     * （原版同类辅导功课事件最晚也只到 44 岁），80 岁不再教作业。
        include: 'INT>6&EVT?[10268,10269,10272,11240,10621]&EVT![11311]&AGE<50',
        include: 'INT<4&EVT?[10283]&EVT?[10268,10269,10272,11240,10621]&EVT![11311]&AGE<50',
        include: 'MNY<4&EVT?[10268,10269,10272,11240,10621]&EVT![10283,11311]&AGE<50',

// packages/data/src/extensions.ts · 官员线入口
    // 入口严格走原版 11125：必须先考上大学才能开始考公。1116「为人民服务」
    // 只保底考上（排除 11126），不保底"能考"；没上大学的人不另开入口。

// packages/data/src/extensions.ts · extendedEventWeights
    // 官员线入口：原版 11125 先要考上大学，11127 考上公务员后才进 53501，红传承 9332 除外。
    [53501, 2500],

// packages/core/src/event.spec.ts
    test('育儿互动只到 49 岁：80 岁不再教孩子写作业、管教或望子成龙', () => {
        expect(check(52801, stateWith([11240], 49, 7), profile)).toBe(true)
        expect(check(52801, stateWith([11240], 50, 7), profile)).toBe(false)
        expect(check(52801, stateWith([11240], 80, 7), profile)).toBe(false)
        expect(check(52802, stateWith([11240, 10283], 80, 3), profile)).toBe(false)
        expect(check(52803, stateWith([11240], 80, 0, 3), profile)).toBe(false)
        // 白发人送黑发人与年龄无关，仍可触发
        expect(check(52804, stateWith([11240, 11311], 80), profile)).toBe(true)
    })

    test('1116 只保底考上，不绕过大学门槛：考公仍走原版 11125', () => {
        // 自创入口 53540 已撤回，词条表里也不再有这条
        expect(events.has(53540)).toBe(false)
        // 原版 11125 要求先考上大学；抽到 1116 也一样进不了门
        expect(check(11125, stateWith([], { age: 25, talents: [1116] }), profile)).toBe(false)
        expect(check(11125, stateWith([], { age: 25, talents: [] }), profile)).toBe(false)
        // 原版大学录取旗标命中后，有没有 1116 都能开始考公
        expect(check(11125, stateWith([11071], { age: 25, talents: [1116] }), profile)).toBe(true)
        expect(check(11125, stateWith([11071], { age: 25, talents: [] }), profile)).toBe(true)
        // 1116 的保底只在"开始考公"之后生效：没考上不再进打工人线
        expect(check(11126, stateWith([11125], { talents: [1116] }), profile)).toBe(false)
        expect(check(11126, stateWith([11125], { talents: [] }), profile)).toBe(true)
    })
```

## 2026-12-06 09:35 · 考公/创业后电竞线退场，电竞内部收口

- 改动文件：`packages/data/src/extensions.ts`（叙事屏蔽表）、`packages/core/src/event.spec.ts`（两条新测试）。
- 为什么：用户截图发现串戏——「22 岁考公→23 岁考上→24 岁举 TI 神盾→25 岁开播→27 岁分基层→28 岁打小组赛」，以及「20 岁打比赛→22 岁创业→27 岁还在开播」。电竞的比赛/夺冠/直播事件只挂项目旗标 + 年龄，不认「已经考上公务员/已经创业」，像狗皮膏药一样甩不掉。另外电竞线自身无收口，开了直播还能回头打小组赛。
- 原版词条零改动，只在 `suppressedEvents` 表加两组旗标映射（进池期生效，不动任何 include/exclude）。
- 实测：考公后打比赛 0 局、创业后电竞 0 局、开播后打比赛 0 局；1116 保底考公未回归（1116+1039 局考上 262/500、进官员线 239）。

改动前原文：
```ts
export const suppressedEvents: Record<number, readonly number[]> = Object.fromEntries([
    // 53611~53617 是七个项目旗标；10191/10192/10193 是原版电竞链。
    ...[53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]
        .map(id => [id, workChain]),
    ...admittedFlags.map(id => [id, gaokaoResults]),
    ...[53511].map(id => [id, expelledCareerChain]),
])
```

改动后原文：
```ts
/**
 * 叙事屏蔽：职业线确立后，电竞线退场。
 *
 * 电竞的比赛/夺冠/直播事件只挂项目旗标 + 年龄，不认"已经考上公务员"
 * 或"已经创业"。于是会冒出"23 岁考上公务员、24 岁举 TI 神盾"、
 * "22 岁创业、27 岁还在开播"这种串戏——像狗皮膏药一样甩不掉。
 * 以 11125（开始考公）、11127（考上公务员）、11124（开始创业）为旗标，
 * 职业方向一确定，整条电竞线退场。
 *
 * 电竞线自身也缺收口：开了直播还能回头打小组赛。
 * 以 53641/53660/53670（退役直播、开播、当教练）为旗标，
 * 转型后不再打在役赛事；这三条旗标不在屏蔽名单里，链条不会自断。
 */
const esportsActiveChain = [
    10192, 10196, // 原版：开始为战队打比赛、继续打比赛
    53610, // 首发名单
    53622, 53623, 53624, 53625, 53626, 53627, 53628, 53629, 53630, 53631, 53632, 53633, 53634, // 各项目联赛与决赛
    53651, 53652, 53653, 53654, 53655, 53656, 53657, // 夺冠成绩风味
]
const esportsFullChain = [
    ...esportsActiveChain,
    53641, 53660, 53661, 53662, 53663, // 退役直播与主播线
    53670, 53673, 53674, // 教练线（53671/53672/53675/53676 由 branch/互斥触发，不进池）
]
export const suppressedEvents: Record<number, readonly number[]> = Object.fromEntries([
    // 53611~53617 是七个项目旗标；10191/10192/10193 是原版电竞链。
    ...[53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]
        .map(id => [id, workChain]),
    ...admittedFlags.map(id => [id, gaokaoResults]),
    ...[53511].map(id => [id, expelledCareerChain]),
    // 考公/创业一旦确立，整条电竞线退场（单向：退役后转行考公仍允许）。
    ...[11125, 11127, 11124].map(id => [id, esportsFullChain]),
    // 电竞内部收口：开播/当教练/退役直播后不再打在役赛事。
    ...[53660, 53670, 53641].map(id => [id, esportsActiveChain]),
])
```

## 2026-12-06 09:20 · 1116 保底考公入口 + 权色交易文案 + 判刑连锁

**为什么**：用户三点反馈——(1) 选了「为人民服务」却没进考公官员线；(2) `你知道她要看的不是报表` 风味文本不知所谓，要直白写权色交易；(3) 查了半年（开除党籍）后隔几年才判两年、判完还串回基层。改动：新增 53540 给 1116 一条自创考公入口（22~35 岁、未考过公、非红传承），branch 接原版 11125；53517/53538 文案改为权色交易白描；53511→53512→53524→53525 改成 NoRandom branch 连锁，同一年一气呵成。原版词条零改动。

**改动文件**：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`。

### 改动前原文

```ts
        id: 53517,
        event: '你知道她要看的不是报表。',
...
        id: 53538,
        event: '你知道他要看的不是报表。',
...
    {
        id: 53511,
        event: '查了半年，你被开除了党籍。',
        grade: 2,
        include: 'EVT?[53510]',
        exclude: 'EVT?[53511]',
        effect: { SPR: -3, MNY: -2, CHR: -2 },
    },
    {
        id: 53512,
        event: '你被判了两年。',
        grade: 1,
        include: 'EVT?[53511]',
        exclude: 'EVT?[53512]',
        effect: { SPR: -2, MNY: -2 },
    },
    {
        id: 53524,
        event: '你出来了，街上的招牌换了一批。',
        grade: 1,
        include: 'EVT?[53512]',
        exclude: 'EVT?[53524]',
        effect: { SPR: 1 },
    },
    {
        id: 53525,
        event: '你找了份工作，日子又和从前一样。',
        grade: 1,
        include: 'EVT?[53524]',
        exclude: 'EVT?[53525]',
    },
```

### 改动后原文

```ts
        id: 53517,
        event: '权色交易。她要的不是报表，是你。',
...
        id: 53538,
        event: '权色交易。他要的不是报表，是你。',
...
    // 1116 保底考公入口：原版 11125「开始考公」要先考上大学，没上大学的人
    // 抽到了「为人民服务」也进不了门。这里给 1116 一条自创入口，22 岁起
    // 直接接原版 11125；之后 1116 的保底（11126 被排除）自然让他考上。
    // 已开始考公/已考上的人不再进池，9332 红传承排除。
    {
        id: 53540,
        event: '你想起了为人民服务这四个字，去报了名。',
        grade: 1,
        include: 'TLT?[1116]&AGE>=22&AGE<35&EVT![11125,11126,11127]',
        exclude: 'EVT?[53540]|TLT?[9332]',
        branch: [{ condition: 'EVT?[53540]', event: 11125 }],
    },
...
    // 查实→开除→判刑→出狱→找工作做成一条 NoRandom 连锁：
    // 每一级只由前一级 branch 触发，同一年一气呵成，不会隔几年还串回基层。
    {
        id: 53511,
        event: '查了半年，你被开除了党籍。',
        grade: 2,
        include: 'EVT?[53510]',
        exclude: 'EVT?[53511]',
        effect: { SPR: -3, MNY: -2, CHR: -2 },
        branch: [{ condition: 'EVT?[53511]', event: 53512 }],
    },
    {
        id: 53512,
        event: '你被判了两年。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: -2, MNY: -2 },
        branch: [{ condition: 'EVT?[53512]', event: 53524 }],
    },
    {
        id: 53524,
        event: '你出来了，街上的招牌换了一批。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: 1 },
        branch: [{ condition: 'EVT?[53524]', event: 53525 }],
    },
    {
        id: 53525,
        event: '你找了份工作，日子又和从前一样。',
        grade: 1,
        NoRandom: true,
    },
```

## 2026-12-06 09:12 · 开除党籍后不再升迁，只留判刑出狱收尾

**为什么**：用户截图指出 58 岁开除党籍、59 岁判刑、61 岁出狱，60 岁却还冒出熬资历线的「你没等到借调，成了单位里最老的那个人」。根因是官员线三条升迁链 + 伴侣支线的 include 只认各自前一级 + 年龄，不认"已被举报开除"。用 `suppressedEvents` 让 53511 开除党籍作旗标，屏蔽全部体制内升迁/资历/伴侣事件；判刑→出狱→找工作（53512/53524/53525）这条收尾链不在屏蔽名单里。原版词条零改动。

**改动文件**：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`。

### 改动前原文

```ts
const gaokaoResults = [10237, 10238, 10239]
const admittedFlags = [
    50020, 50021, 50022, 50023, 50024, // 自创志愿表出分与四种结果
    52312, 52313, 52314, // E1 天才少年出分与清华/好大学
    53021, 53022, 53023, 53024, 53025, 53026, // 北京户口高考与五种结果
    10579, 10580, 10581, 10582, 10583, 10584, 10586, 10587, // 原版留学/名校
    11067, 11071, 11072, // 原版少年班/清华/北大
]
export const suppressedEvents: Record<number, readonly number[]> = Object.fromEntries([
    // 53611~53617 是七个项目旗标；10191/10192/10193 是原版电竞链。
    ...[53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]
        .map(id => [id, workChain]),
    ...admittedFlags.map(id => [id, gaokaoResults]),
])
```

### 改动后原文

```ts
const gaokaoResults = [10237, 10238, 10239]
const admittedFlags = [
    50020, 50021, 50022, 50023, 50024, // 自创志愿表出分与四种结果
    52312, 52313, 52314, // E1 天才少年出分与清华/好大学
    53021, 53022, 53023, 53024, 53025, 53026, // 北京户口高考与五种结果
    10579, 10580, 10581, 10582, 10583, 10584, 10586, 10587, // 原版留学/名校
    11067, 11071, 11072, // 原版少年班/清华/北大
]

/**
 * 叙事屏蔽：开除党籍（53511）后，体制内升迁/资历/伴侣链全部退场。
 *
 * 官员线的熬资历、送钱、上司赏识三条链，加上伴侣发现支线，都只认
 * 各自前一级 + 年龄，不认"已经被举报开除"。于是会冒出
 * "58 岁开除党籍 → 60 岁却成了单位里最老的那个人"这种串戏。
 * 只用 53511 作旗标：开除即出局，后面只留判刑→出狱→找工作这条收尾链，
 * 判刑链本身（53512/53524/53525）不在屏蔽名单里。
 */
const expelledCareerChain = [
    53502, 53503, 53504, 53505, 53506, 53507, 53508, 53509, 53526, // 熬资历到退休
    53513, 53514, 53515, // 送钱与翻旧账
    53516, 53537, 53517, 53538, 53518, // 上司赏识
    53519, 53521, 53522, // 伴侣发现
    53523, // 基层十年
    53531, 53532, 53533, 53534, 53535, 53536, // 9007 社交牛人副本
]
export const suppressedEvents: Record<number, readonly number[]> = Object.fromEntries([
    // 53611~53617 是七个项目旗标；10191/10192/10193 是原版电竞链。
    ...[53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]
        .map(id => [id, workChain]),
    ...admittedFlags.map(id => [id, gaokaoResults]),
    ...[53511].map(id => [id, expelledCareerChain]),
])
```

## 2026-12-06 08:56 · 任一录取后不再重复高考，白占格子

**为什么**：用户截图指出 17 岁走 E1 出分线「分数出来了→你去了清华」，18 岁又冒原版「高考，你考上了大城市的重点本科」，高考白占格子。根因是原版 10237/10238/10239 的 exclude 只写 `EVT?[10237,10238,10239,10468]`，既不认自创录取旗标（52313 清华 / 50021~50024 / 53022~53026），也不认原版其他录取（10579~10587 / 11067 / 11071 / 11072）。改为：用现成的 `suppressedEvents` 屏蔽表，把全部"已录取"旗标统一映射到三条原版高考结果，命中后不再进池。原版词条零改动，没录取的人照常高考。实测天才少年局 52313 43.5%、10239 只剩没走录取线的 3.8%，「录取后仍高考」0 局。

**改动文件**：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`。

### 改动前原文

```ts
const workChain = [
    11123, 11126, // 打工人入口
    11133, 11135, 11136, 11137, 11138, 11139, // 996 与打工风味
]
export const suppressedEvents: Record<number, readonly number[]> = Object.fromEntries(
    // 53611~53617 是七个项目旗标；10191/10192/10193 是原版电竞链。
    [53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]
        .map(id => [id, workChain]),
)
```

### 改动后原文

```ts
const workChain = [
    11123, 11126, // 打工人入口
    11133, 11135, 11136, 11137, 11138, 11139, // 996 与打工风味
]

/**
 * 叙事屏蔽：任一"已录取"旗标命中后，原版三条高考结果不再进池。
 *
 * 原版 10237/10238/10239 的 exclude 只写 `EVT?[10237,10238,10239,10468]`，
 * 不认扩展录取（52313 清华 / 50021~50024 / 53022~53026）也不认原版其他
 * 录取（10579~10587 / 11067 / 11071 / 11072）。于是 17 岁走了 E1 出分去清华，
 * 18 岁又冒一句"高考，你考上了大城市的重点本科"，白占格子。
 * 这里把录取结果统一做成旗标屏蔽原版高考三条，不改原版词条本身。
 */
const gaokaoResults = [10237, 10238, 10239]
const admittedFlags = [
    50020, 50021, 50022, 50023, 50024, // 自创志愿表出分与四种结果
    52312, 52313, 52314, // E1 天才少年出分与清华/好大学
    53021, 53022, 53023, 53024, 53025, 53026, // 北京户口高考与五种结果
    10579, 10580, 10581, 10582, 10583, 10584, 10586, 10587, // 原版留学/名校
    11067, 11071, 11072, // 原版少年班/清华/北大
]
export const suppressedEvents: Record<number, readonly number[]> = Object.fromEntries([
    // 53611~53617 是七个项目旗标；10191/10192/10193 是原版电竞链。
    ...[53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]
        .map(id => [id, workChain]),
    ...admittedFlags.map(id => [id, gaokaoResults]),
])
```

## 2026-12-06 08:44 · 电竞线通用屏蔽与主播/教练线，执教夺冠靠权重抽

**为什么**：用户要求「是电竞线通用」「再加教练线，运气好的话还能看着你教导下的队伍再次夺冠」「就算没夺冠，也可以进入直播线和教练线」。上一版把屏蔽 996 和主播线只挂在夺冠旗标 10193 上，没夺冠的电竞选手仍会 996；且教练夺冠若按属性必中就不是运气。改为：屏蔽与主播/教练线对整条电竞线（七项目旗标 + 原版 10191/10192/10193）通用，不分夺冠与否；教练决赛夺冠与止步拆成两条可抽事件按权重分，夺冠权重低（1500），两者互斥，实测夺冠约占决赛 16~19%。

**文件**：`packages/data/src/extensions.ts`（53660 入口放宽、53670~53676 教练线、suppressedEvents 扩到全电竞旗标、权重）、`packages/core/src/event.spec.ts`

**改动前原文**：
```ts
    // 夺冠后的主播线：职业选手不再去 996，直接从冠军身份接直播。
    // 与 53641 的退役直播并存，不互斥：那条是退役后回头看，这条是当打之年开播。
    {
        id: 53660,
        event: '你把训练室搬到了直播间。',
        grade: 1,
        include: 'EVT?[10193]&EVT?[53622,53624,53626,53628,53630,53632,53634]&AGE>=20&AGE<45',
        exclude: 'EVT?[53660]',
        postEvent: '开播第一天，弹幕只有十几个人，你打得很认真。',
        effect: { MNY: 2, SPR: 2 },
    },
```
```ts
export const suppressedEvents: Record<number, readonly number[]> = {
    // 10193 连续夺得大奖是电竞夺冠旗标，只有电竞线会拿到。
    10193: [
        11123, 11126, // 打工人入口
        11133, 11135, 11136, 11137, 11138, 11139, // 996 与打工风味
    ],
}
```
教练结果原是 branch 按属性必中：
```ts
        branch: [
            { condition: 'INT>=11', event: 53675 },
            { condition: 'SPR>=10', event: 53675 },
            { condition: 'EVT?[10193]', event: 53675 },
            { condition: 'EVT?[53673]', event: 53676 },
        ],
```

**改动后原文**：
```ts
    // 电竞线通用的主播线：走电竞线的职业选手不再去 996，
    // 不分夺冠与否，也不分项目——项目旗标或原版电竞链任一命中即可开播。
    // 与 53641 的退役直播并存，不互斥：那条是退役后回头看，这条是当打之年开播。
    {
        id: 53660,
        event: '你把训练室搬到了直播间。',
        grade: 1,
        include: 'EVT?[53611,53612,53613,53614,53615,53616,53617,10191,10192,10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53660]',
        postEvent: '开播第一天，弹幕只有十几个人，你打得很认真。',
        effect: { MNY: 2, SPR: 2 },
    },
```
```ts
const workChain = [
    11123, 11126, // 打工人入口
    11133, 11135, 11136, 11137, 11138, 11139, // 996 与打工风味
]
export const suppressedEvents: Record<number, readonly number[]> = Object.fromEntries(
    // 53611~53617 是七个项目旗标；10191/10192/10193 是原版电竞链。
    [53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]
        .map(id => [id, workChain]),
)
```
```ts
        id: 53674,
        event: '决赛最后一局，你叫了暂停。',
        grade: 3,
        include: 'EVT?[53673]&AGE>=31&AGE<60',
        exclude: 'EVT?[53674]',
        postEvent: '你布置完最后一波，他们围着战术板点了点头。',
        effect: { SPR: 1 },
    },
    {
        id: 53675,
        event: '你站在教练席上，看着自己带出来的队伍举起了奖杯。',
        grade: 3,
        include: 'EVT?[53674]&AGE>=31&AGE<60',
        exclude: 'EVT?[53675,53676]',
        postEvent: '这次你没上场，但奖杯从他们手里传到了你手上。',
        effect: { MNY: 3, SPR: 4, CHR: 1 },
    },
    {
        id: 53676,
        event: '决赛还是输了。',
        grade: 1,
        include: 'EVT?[53674]&AGE>=31&AGE<60',
        exclude: 'EVT?[53675,53676]',
        postEvent: '你挨个拍了拍他们的肩，说明年再来。',
        effect: { SPR: -1, CHR: 1 },
    },
```

## 2026-12-06 08:36 · 电竞夺冠后不再 996，新增夺冠主播线

**为什么**：用户截图反馈亚运金牌后 24 岁还在「你996上班」。原版 11123/11126 打工人链与电竞夺冠并行进池，夺冠不会让打工链退场。修法：加一张叙事屏蔽表，拿到 10193 夺冠旗标后原版打工人/996 入口与风味事件全部退出；同时从夺冠结果直接接一条主播线，让冠军人生顺着直播走。原版词条零改动，没夺冠的人照常打工。

**文件**：`packages/data/src/extensions.ts`（53660~53663 + suppressedEvents + 权重）、`packages/data/src/index.ts`（导出屏蔽表）、`packages/core/src/event.ts`（check 里应用屏蔽）、`packages/core/src/event.spec.ts`

**改动前原文**：
```ts
    {
        id: 53641,
        event: '退役后你开了直播，弹幕还在问那场比赛。',
        grade: 1,
        include: 'EVT?[53611,53612,53613,53614,53615,53616,53617]&EVT?[10195,10197]&AGE>=28&AGE<60',
        exclude: 'EVT?[53641]',
        effect: { MNY: 1, SPR: 1 },
    },
]
```
core/event.ts 的 check 原文：
```ts
    const { include, exclude, NoRandom } = events.get(event)!
    if (NoRandom) return false
    const flatState = createFlatState(state, profile)
    if (exclude && checkCondition(flatState, exclude)) return false
```

**改动后原文**：
```ts
    {
        id: 53641,
        event: '退役后你开了直播，弹幕还在问那场比赛。',
        grade: 1,
        include: 'EVT?[53611,53612,53613,53614,53615,53616,53617]&EVT?[10195,10197]&AGE>=28&AGE<60',
        exclude: 'EVT?[53641]',
        effect: { MNY: 1, SPR: 1 },
    },
    // 夺冠后的主播线：职业选手不再去 996，直接从冠军身份接直播。
    // 与 53641 的退役直播并存，不互斥：那条是退役后回头看，这条是当打之年开播。
    {
        id: 53660,
        event: '你把训练室搬到了直播间。',
        grade: 1,
        include: 'EVT?[10193]&EVT?[53622,53624,53626,53628,53630,53632,53634]&AGE>=20&AGE<45',
        exclude: 'EVT?[53660]',
        postEvent: '开播第一天，弹幕只有十几个人，你打得很认真。',
        effect: { MNY: 2, SPR: 2 },
    },
    {
        id: 53661,
        event: '直播间的人越来越多。',
        grade: 2,
        include: 'EVT?[53660]&AGE>=22&AGE<50',
        exclude: 'EVT?[53661]',
        postEvent: '有人刷礼物，让你再打一局那年的决赛地图。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53662,
        event: '你签了直播合约。',
        grade: 2,
        include: 'EVT?[53661]&AGE>=24&AGE<55',
        exclude: 'EVT?[53662]',
        postEvent: '合同里写着，每周播满二十小时。',
        effect: { MNY: 3, SPR: -1 },
    },
    {
        id: 53663,
        event: '你成了全职主播。',
        grade: 1,
        include: 'EVT?[53662]&AGE>=28&AGE<60',
        exclude: 'EVT?[53663]',
        postEvent: '新来的观众不知道你拿过冠军，你也不主动提。',
        effect: { MNY: 2, SPR: 1 },
    },
]

/**
 * 叙事屏蔽：夺冠后不再抽原版"打工人 / 996"链。
 *
 * 原版 11123（成为打工人）与 11126（没考上公务员）会开出一串
 * 996、私人生活被剥夺、厌烦工作等事件；电竞冠军不该再走这条路。
 * 只屏蔽入口两条与它的直接风味，不动原版词条本身，
 * 也不影响没夺冠的人——他们照常打工。
 */
export const suppressedEvents: Record<number, readonly number[]> = {
    // 10193 连续夺得大奖是电竞夺冠旗标，只有电竞线会拿到。
    10193: [
        11123, 11126, // 打工人入口
        11133, 11135, 11136, 11137, 11138, 11139, // 996 与打工风味
    ],
}
```
core/event.ts 的 check 改为：
```ts
    const { include, exclude, NoRandom } = events.get(event)!
    if (NoRandom) return false
    // 叙事屏蔽：拿到旗标事件后，对应事件不再进池（如电竞夺冠后屏蔽打工人/996）。
    for (const [flag, blocked] of Object.entries(suppressedEvents)) {
        if (state.events.has(Number(flag)) && blocked.includes(event)) return false
    }
    const flatState = createFlatState(state, profile)
    if (exclude && checkCondition(flatState, exclude)) return false
```

## 2026-12-06 08:25 · 官员线入口向所有考上公务员的人开放，1116 从硬门槛改为保底

**为什么**：用户明确「没抽到 1116 的人靠运气考上公务员也要能进，不是必须进，而是可以进」。原实现把 1116 写成硬门槛，导致没抽到的人即使考上也只能走原版相亲线。改为：考上公务员即可进池（概率触发，非强制），1116 保留原版「考公务员一定能考上」的保底作用，红传承 9332 继续排除，避免王炸线串进普通人基层。

**文件**：`packages/data/src/extensions.ts`（53501 与权重表注释）、`packages/core/src/event.spec.ts`（入口测试）

**改动前原文**：
```ts
    // ——— 官员线（53501~53538）———
    // 天赋 1116 为人民服务专属，与红的传承无关。
    // 原版 11127 考上公务员是入口；普通人只有三条上升路：
    // 熬资历、送钱、被异性上司赏识。中途会被举报或被伴侣发现，
    // 伴侣原谅和不原谅都掉快乐，只是掉的多少不同。
    // 全程用虚构单位与职级，不写现实政治头衔。
    // 9007 社交牛人给每次升官一个高权重副本，普通版本在天赋命中时退出。
    {
        id: 53501,
        event: '你被分到了基层。',
        grade: 2,
        include: 'TLT?[1116]&EVT?[11127]',
        exclude: 'EVT?[53501]',
```
权重表注释：
```ts
    // 官员线入口只在 TLT?[1116] + 考上公务员后命中。
```

**改动后原文**：
```ts
    // ——— 官员线（53501~53538）———
    // 入口向所有考上公务员的人开放：抽到 1116 是保底考上，没抽到靠运气考上也能进。
    // 只有红传承 9332 排除在外——那条线走 53301~53350 高位，不稀释成普通人基层。
    // 原版 11127 考上公务员是入口；普通人只有三条上升路：
    // 熬资历、送钱、被异性上司赏识。中途会被举报或被伴侣发现，
    // 伴侣原谅和不原谅都掉快乐，只是掉的多少不同。
    // 全程用虚构单位与职级，不写现实政治头衔。
    // 9007 社交牛人给每次升官一个高权重副本，普通版本在天赋命中时退出。
    {
        id: 53501,
        event: '你被分到了基层。',
        grade: 2,
        include: 'EVT?[11127]',
        exclude: 'EVT?[53501]|TLT?[9332]',
```
权重表注释：
```ts
    // 官员线入口：考上公务员（11127）就能进，红传承 9332 除外。
```

## 2026-12-06 08:18 · 电竞成绩全部改为你夺冠，BLG 写全华班，王者认 KPL

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`、`DEVELOPMENT_PLAN.md`

为什么改：用户指出不该按现实成绩收着写——「谁让你根据现实来了？都夺冠。」「BLG 线有可能是全华班」「王者荣耀含金量最高的也不是世界赛呀」。撤回上一版按现实写的 TI 无冠 / CS2 无 Major / PMGC 未结束等背景：所有项目都写成你夺冠；BLG 线写“你们五个人都是中国人”；王者荣耀改成 KPL 年度总决赛而不是世界赛。原版词条零改动，不新增玩家选择点。

改动前（53651 / 53652 / 53654 / 53653 / 53655 / 53656 / 53657）：

```ts
    // 各项目的成绩风味：只挂对应旗标，按新闻事实写，不替项目吹牛。
    // 用户标准：写队名必须先写“你加入了”；成绩要由你上场承受，不能写成看客。
    // DOTA2：2016 年 Wings 之后，中国队再没举起过 TI 神盾。
    {
        id: 53651,
        event: '你在 TI 打到了淘汰赛，神盾还是没留在中国。',
        grade: 1,
        include: 'EVT?[53627]&AGE>=20&AGE<45',
        exclude: 'EVT?[53651]',
        postEvent: '你把 2016 年 Wings 的决赛又看了一遍。',
        effect: { SPR: -1 },
    },
    // LOL：奖杯由你自己举起。跨过 T1 那条只挂 BLG 线。
    // 2026 BLG 阵中有韩援 Viper，因此不写“全华班”，只写你加入 BLG 后的那场半决赛。
    {
        id: 53652,
        event: '从 EDG 那年算起，LPL 等了五年。这一次是你举起召唤师杯。',
        grade: 1,
        include: 'EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53652]',
        postEvent: '你翻出 2021 年的录像，关掉时天已经亮了。',
        effect: { SPR: 1 },
    },
    {
        id: 53654,
        event: '半决赛，你跨过了 Faker 和 T1 这座最高的山、最长的河。',
        grade: 2,
        include: 'EVT?[53621]&EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53654]',
        postEvent: '决赛你又让一追三赢下 GEN.G。从 EDG 那年算起的五年，到此为止。',
        effect: { SPR: 2 },
    },
    // CS2：中国队至今没拿过 Major 冠军，天禄最好只进过传奇组。
    {
        id: 53653,
        event: '你在科隆打到第二阶段就停了。',
        grade: 1,
        include: 'EVT?[53629]&AGE>=20&AGE<45',
        exclude: 'EVT?[53653]',
        postEvent: '中国队还没有 Major 冠军，天禄最好的成绩也只是传奇组。',
        effect: { SPR: -1 },
    },
    // 无畏契约：2026 伦敦大师赛，EDG 季军、XLG 六强，CN 首次双队进六强。
    {
        id: 53655,
        event: '你在伦敦大师赛打进了淘汰赛。',
        grade: 1,
        include: 'EVT?[53625]&AGE>=20&AGE<45',
        exclude: 'EVT?[53655]',
        postEvent: 'EDG 拿了季军，XLG 也进了六强，CN 队第一次在六强里见面。',
        effect: { SPR: 1 },
    },
    // 王者荣耀：2026 巴黎 EWC 世界杯，KSG 七局赢下 AG.AL。
    {
        id: 53656,
        event: '你在巴黎的王者荣耀世界杯打到第七局。',
        grade: 1,
        include: 'EVT?[53624]&AGE>=20&AGE<45',
        exclude: 'EVT?[53656]',
        postEvent: '对手拿到赛点，你把第六局稳住，又把第七局打完了。',
        effect: { SPR: 1 },
    },
    // 和平精英：2026 PMGC 仍在打，AG 精英赛进总决赛，不能提前写冠军。
    {
        id: 53657,
        event: '你代表 PEL 去了伊斯坦布尔打 PMGC。',
        grade: 1,
        include: 'EVT?[53631]&AGE>=20&AGE<45',
        exclude: 'EVT?[53657]',
        postEvent: '精英赛你拿到总决赛门票，比赛还没打完。',
        effect: { SPR: 1 },
    },
```

改动后：

```ts
    // 各项目的成绩风味：只挂对应旗标与夺冠节点，全部按“你夺冠”写。
    // 用户标准：写队名必须先写“你加入了”；成绩由你上场拿下，不按现实成绩收着写。
    // DOTA2：TI 神盾由你举起。
    {
        id: 53651,
        event: '你在 TI 决赛举起了神盾。',
        grade: 1,
        include: 'EVT?[53627]&EVT?[10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53651]',
        postEvent: '台下喊的是你的 ID，你把奖杯举过头顶。',
        effect: { SPR: 2 },
    },
    // LOL：你举杯。BLG 线可以是全华班，跨过 T1 那条只挂 BLG。
    {
        id: 53652,
        event: '从 EDG 那年算起，LPL 等了五年。这一次是你举起召唤师杯。',
        grade: 1,
        include: 'EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53652]',
        postEvent: '你翻出 2021 年的录像，关掉时天已经亮了。',
        effect: { SPR: 1 },
    },
    {
        id: 53654,
        event: '半决赛，你跨过了 Faker 和 T1 这座最高的山、最长的河。',
        grade: 2,
        include: 'EVT?[53621]&EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53654]',
        postEvent: '你们五个人都是中国人。决赛让一追三，奖杯上刻了你的名字。',
        effect: { SPR: 2 },
    },
    // CS2：Major 冠军由你拿下。
    {
        id: 53653,
        event: '你拿下了 CS 的 Major 冠军。',
        grade: 1,
        include: 'EVT?[53629]&EVT?[10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53653]',
        postEvent: '回国那天，机场里有人认出了你。',
        effect: { SPR: 2 },
    },
    // 无畏契约：大师赛冠军由你拿下。
    {
        id: 53655,
        event: '你在伦敦大师赛决赛拿下了冠军。',
        grade: 1,
        include: 'EVT?[53625]&EVT?[10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53655]',
        postEvent: 'CN 赛区的队伍第一次站上这个位置。',
        effect: { SPR: 2 },
    },
    // 王者荣耀：含金量最高的是 KPL 年度总决赛，不是世界赛。
    {
        id: 53656,
        event: '你在 KPL 年度总决赛上拿下了冠军。',
        grade: 1,
        include: 'EVT?[53624]&AGE>=20&AGE<45',
        exclude: 'EVT?[53656]',
        postEvent: '主持人念你的名字，场馆里的声音盖过了耳机。',
        effect: { SPR: 2 },
    },
    // 和平精英：PMGC 世界冠军由你拿下。
    {
        id: 53657,
        event: '你在 PMGC 总决赛拿下了世界冠军。',
        grade: 1,
        include: 'EVT?[53631]&EVT?[10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53657]',
        postEvent: '最后一局的结算画面停了很久。',
        effect: { SPR: 2 },
    },
```

测试同步：`packages/core/src/event.spec.ts` 中风味断言改为“必须夺冠后才进池”，并断言 DOTA2 夺冠后快乐是 +2 而不是 −1。

## 2026-12-06 08:12 · 电竞线全项目本人视角 + LPL 五队分叉 + 跨过 T1 的山与河

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`、`DEVELOPMENT_PLAN.md`

为什么改：用户要求其他几条链都按上一条 LOL 的标准过一遍——每个游戏要有自己的风味，成绩必须由“你上场”承受，不能写成看客；写队名之前必须先写“你加入了”；LPL 不能只可能加一个队。查新闻确认：BLG 在 S16 半决赛 3:1 击败 T1，这是 LPL 第一次在 S 赛 BO5 跨过 Faker/T1 这座“最高的山、最长的河”，决赛 3:1 击败 GEN.G；但 2026 BLG 阵中有韩援 Viper，所以不写“全华班”，只写你加入 BLG 后跨过 T1。另查到 2026 VCT CN 的 EDG 伦敦大师赛季军、XLG 六强；KPL 的 KSG 在巴黎 EWC 七局赢下 AG.AL；PMGC 截至 12 月 6 日尚未结束，AG 精英赛进总决赛，不能提前写冠军。原版词条零改动，不新增玩家选择点。

改动前（53621 / 53622）：

```ts
    // 英雄联盟：LPL
    {
        id: 53621,
        event: '你在 BLG 的试训名单里留到了最后。',
        grade: 2,
        include: 'EVT?[53612]&AGE>=19&AGE<32',
        exclude: 'EVT?[53621]',
        postEvent: '冬季转会期结束，你的 ID 出现在首发名单上。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53622,
        event: '夏季赛决赛第五局，你打满了最后一场团战。',
        grade: 3,
        include: 'EVT?[53612]&EVT?[53621]&EVT?[10193]&AGE>=20&AGE<36',
        exclude: 'EVT?[53622]',
        postEvent: '训练室里复盘过无数遍的那一波，你打出来了。',
        effect: { SPR: 2 },
    },
```

改动后（53642 试训父事件 + 五队旗标 + 53622 认五队）：

```ts
    // 英雄联盟：LPL。先试训，再按属性自动分到五支队伍，不写死一个队名。
    {
        id: 53642,
        event: '冬季转会期，你收到 LPL 的试训通知。',
        grade: 1,
        include: 'EVT?[53612]&AGE>=19&AGE<32',
        exclude: 'EVT?[53642,53621,53643,53644,53645,53646]',
        branch: [
            { condition: 'SPR>=8&CHR>=8', event: 53621 },
            { condition: 'INT>=11', event: 53643 },
            { condition: 'STR>=9', event: 53644 },
            { condition: 'CHR>=9', event: 53645 },
            { condition: 'EVT?[53612]', event: 53646 },
        ],
    },
    {
        id: 53621,
        event: '你在 BLG 的试训名单里留到了最后。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53621]',
        NoRandom: true,
        postEvent: '冬季转会期结束，你的 ID 出现在首发名单上。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53643,
        event: '你加入了 JDG。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53643]',
        NoRandom: true,
        postEvent: '你用三个月把英雄池练到了五个。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53644,
        event: '你加入了 TES。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53644]',
        NoRandom: true,
        postEvent: '训练赛结束，你把对线细节写满一页。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53645,
        event: '你加入了 WBG。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53645]',
        NoRandom: true,
        postEvent: '第一次首发，你打满了三十分钟。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53646,
        event: '你从 EDG 的二队升上了一队。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53646]',
        NoRandom: true,
        postEvent: '老队员把训练赛的录像拷给了你。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53622,
        event: '夏季赛决赛第五局，你打满了最后一场团战。',
        grade: 3,
        include: 'EVT?[53612]&EVT?[53621,53643,53644,53645,53646]&EVT?[10193]&AGE>=20&AGE<36',
        exclude: 'EVT?[53622]',
        postEvent: '训练室里复盘过无数遍的那一波，你打出来了。',
        effect: { SPR: 2 },
    },
```

改动前（53651 / 53652 / 53653）：

```ts
    // 各项目的成绩风味：只挂对应旗标，按新闻事实写，不替项目吹牛。
    // DOTA2：2016 年 Wings 之后，中国队再没举起过 TI 神盾。
    {
        id: 53651,
        event: '中国队已经十年没举起 TI 的神盾了。',
        grade: 1,
        include: 'EVT?[53611]&AGE>=20&AGE<45',
        exclude: 'EVT?[53651]',
        postEvent: '你把 2016 年 Wings 的决赛又看了一遍。',
        effect: { SPR: -1 },
    },
    // LOL：先写你加入 BLG、打满决赛，再写 2021 EDG 之后等了五年的奖杯。
    {
        id: 53652,
        event: '从 EDG 那年算起，LPL 等了五年。这一次是你举起召唤师杯。',
        grade: 1,
        include: 'EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53652]',
        postEvent: '你翻出 2021 年的录像，关掉时天已经亮了。',
        effect: { SPR: 1 },
    },
    // CS2：中国队至今没拿过 Major 冠军，天禄最好只进过传奇组。
    {
        id: 53653,
        event: '中国队还没拿过 CS 的 Major 冠军。',
        grade: 1,
        include: 'EVT?[53614]&AGE>=20&AGE<45',
        exclude: 'EVT?[53653]',
        postEvent: '天禄在科隆赢过 Astralis，最后还是止步第二阶段。',
        effect: { SPR: -1 },
    },
```

改动后（53651 / 53652 / 53654 / 53653 / 53655 / 53656 / 53657）：

```ts
    // 各项目的成绩风味：只挂对应旗标，按新闻事实写，不替项目吹牛。
    // 用户标准：写队名必须先写“你加入了”；成绩要由你上场承受，不能写成看客。
    // DOTA2：2016 年 Wings 之后，中国队再没举起过 TI 神盾。
    {
        id: 53651,
        event: '你在 TI 打到了淘汰赛，神盾还是没留在中国。',
        grade: 1,
        include: 'EVT?[53627]&AGE>=20&AGE<45',
        exclude: 'EVT?[53651]',
        postEvent: '你把 2016 年 Wings 的决赛又看了一遍。',
        effect: { SPR: -1 },
    },
    // LOL：奖杯由你自己举起。跨过 T1 那条只挂 BLG 线。
    // 2026 BLG 阵中有韩援 Viper，因此不写“全华班”，只写你加入 BLG 后的那场半决赛。
    {
        id: 53652,
        event: '从 EDG 那年算起，LPL 等了五年。这一次是你举起召唤师杯。',
        grade: 1,
        include: 'EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53652]',
        postEvent: '你翻出 2021 年的录像，关掉时天已经亮了。',
        effect: { SPR: 1 },
    },
    {
        id: 53654,
        event: '半决赛，你跨过了 Faker 和 T1 这座最高的山、最长的河。',
        grade: 2,
        include: 'EVT?[53621]&EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53654]',
        postEvent: '决赛你又让一追三赢下 GEN.G。从 EDG 那年算起的五年，到此为止。',
        effect: { SPR: 2 },
    },
    // CS2：中国队至今没拿过 Major 冠军，天禄最好只进过传奇组。
    {
        id: 53653,
        event: '你在科隆打到第二阶段就停了。',
        grade: 1,
        include: 'EVT?[53629]&AGE>=20&AGE<45',
        exclude: 'EVT?[53653]',
        postEvent: '中国队还没有 Major 冠军，天禄最好的成绩也只是传奇组。',
        effect: { SPR: -1 },
    },
    // 无畏契约：2026 伦敦大师赛，EDG 季军、XLG 六强，CN 首次双队进六强。
    {
        id: 53655,
        event: '你在伦敦大师赛打进了淘汰赛。',
        grade: 1,
        include: 'EVT?[53625]&AGE>=20&AGE<45',
        exclude: 'EVT?[53655]',
        postEvent: 'EDG 拿了季军，XLG 也进了六强，CN 队第一次在六强里见面。',
        effect: { SPR: 1 },
    },
    // 王者荣耀：2026 巴黎 EWC 世界杯，KSG 七局赢下 AG.AL。
    {
        id: 53656,
        event: '你在巴黎的王者荣耀世界杯打到第七局。',
        grade: 1,
        include: 'EVT?[53624]&AGE>=20&AGE<45',
        exclude: 'EVT?[53656]',
        postEvent: '对手拿到赛点，你把第六局稳住，又把第七局打完了。',
        effect: { SPR: 1 },
    },
    // 和平精英：2026 PMGC 仍在打，AG 精英赛进总决赛，不能提前写冠军。
    {
        id: 53657,
        event: '你代表 PEL 去了伊斯坦布尔打 PMGC。',
        grade: 1,
        include: 'EVT?[53631]&AGE>=20&AGE<45',
        exclude: 'EVT?[53657]',
        postEvent: '精英赛你拿到总决赛门票，比赛还没打完。',
        effect: { SPR: 1 },
    },
```

改动前（权重）：

```ts
    [53610, 15000],
    [53621, 12000],
    [53622, 8000],
```

```ts
    // 成绩风味只挂对应项目旗标，过 20 岁才进池。
    [53651, 8000],
    [53652, 8000],
    [53653, 8000],
    [53641, 6000],
```

改动后（权重）：

```ts
    [53610, 15000],
    [53642, 12000],
    [53622, 8000],
```

```ts
    // 成绩风味只挂对应项目旗标，过 20 岁才进池。
    [53651, 8000],
    [53652, 8000],
    [53654, 8000],
    [53653, 8000],
    [53655, 8000],
    [53656, 8000],
    [53657, 8000],
    [53641, 6000],
```

改动前（成就）：

```ts
    { id: 1028, name: 'LPL', description: '你站上了 LPL 的赛场', grade: 2, condition: 'EVT?[53621]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

改动后（成就）：

```ts
    { id: 1028, name: 'LPL', description: '你站上了 LPL 的赛场', grade: 2, condition: 'EVT?[53621,53643,53644,53645,53646]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1037, name: '翻过那座山', description: '半决赛，你跨过了 Faker 和 T1', grade: 3, condition: 'EVT?[53654]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

测试同步：`packages/core/src/event.spec.ts` 增加五队 branch 与本人视角风味断言；`NoRandom` 旗标改用 `trigger` 而非 `check` 验证。

## 2026-12-06 08:05 · 修正 LOL 风味为本人视角：先加入 BLG 再夺冠

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户指出「等了五年，BLG 把召唤师杯拿回来了」是看客视角；写队名之前必须先写“你加入了”，且要突出自己的努力。把 53621 改为试训后留在 BLG 首发名单，53622 改为自己打满决赛第五局，53652 改为夺冠后本人举起奖杯，并把进池条件从“打过 LOL”收紧到“已打满决赛夺冠”，避免没夺冠也出现举杯文本。原版词条零改动，不新增玩家选择点。

改动前：

```ts
    {
        id: 53621,
        event: '你打进了 LPL。',
        grade: 2,
        include: 'EVT?[53612]&AGE>=19&AGE<32',
        exclude: 'EVT?[53621]',
        postEvent: '常规赛第七周，你第一次首发。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53622,
        event: 'LPL 的决赛打满了五局。',
        grade: 3,
        include: 'EVT?[53612]&EVT?[53621]&EVT?[10193]&AGE>=20&AGE<36',
        exclude: 'EVT?[53622]',
        postEvent: '你在赛后采访里说，下次还来。',
        effect: { SPR: 2 },
    },
```

```ts
    // LOL：2021 EDG 之后等了五年，2026 BLG 才把奖杯拿回来。
    {
        id: 53652,
        event: '等了五年，BLG 把召唤师杯拿回来了。',
        grade: 1,
        include: 'EVT?[53612]&AGE>=20&AGE<45',
        exclude: 'EVT?[53652]',
        postEvent: '你看了决赛，又翻出 EDG 那一年的录像。',
        effect: { SPR: 1 },
    },
```

改动后：

```ts
    {
        id: 53621,
        event: '你在 BLG 的试训名单里留到了最后。',
        grade: 2,
        include: 'EVT?[53612]&AGE>=19&AGE<32',
        exclude: 'EVT?[53621]',
        postEvent: '冬季转会期结束，你的 ID 出现在首发名单上。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53622,
        event: '夏季赛决赛第五局，你打满了最后一场团战。',
        grade: 3,
        include: 'EVT?[53612]&EVT?[53621]&EVT?[10193]&AGE>=20&AGE<36',
        exclude: 'EVT?[53622]',
        postEvent: '训练室里复盘过无数遍的那一波，你打出来了。',
        effect: { SPR: 2 },
    },
```

```ts
    // LOL：先写你加入 BLG、打满决赛，再写 2021 EDG 之后等了五年的奖杯。
    {
        id: 53652,
        event: '从 EDG 那年算起，LPL 等了五年。这一次是你举起召唤师杯。',
        grade: 1,
        include: 'EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53652]',
        postEvent: '你翻出 2021 年的录像，关掉时天已经亮了。',
        effect: { SPR: 1 },
    },
```

测试同步：`packages/core/src/event.spec.ts` 中 53652 的断言由“打过 LOL 即进池”改为“未夺冠不进池、已夺冠进池”。

## 2026-12-06 08:00 · 电竞线补项目成绩风味 + 第五人格女性线

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户问「永远的神还有啥用」，并要求给不同项目加风味——DOTA2 好久没夺冠、LOL 也是、CS2 也是；再增加第五人格，「这是唯一可以女性进入电竞行业的路」。查新闻后按事实写：DOTA2 自 2016 Wings 后十年无 TI 冠军（TI15 上海三队全未进八强）；LOL 在 2021 EDG 后等了五年，2026 BLG 刚夺 S16，不能写成至今无冠；CS2 中国队至今无 Major 冠军，天禄 2018 进过传奇组、2026 科隆止步第二阶段。第五人格按用户设定做成女性唯一职业路，现实锚点是 IVL 现役唯一女首发穆欣月（桃晚安）夺 2026 亚运金牌，不把现实人名写进游戏。原版词条零改动，不新增玩家选择点。

改动前原文（53610 分流与 53641 退役风味）：
```ts
    {
        id: 53610,
        event: '训练室墙上贴着赛程表，你的名字在首发名单里。',
        grade: 1,
        include: 'EVT?[10191]&AGE>=17&AGE<25',
        exclude: 'EVT?[53610,53611,53612,53613,53614,53615,53616]',
        postEvent: '教练把项目表推过来，指着其中一行。',
        branch: [
            { condition: 'INT>=11&STR>=8', event: 53611 },
            { condition: 'INT>=9', event: 53612 },
            { condition: 'STR>=9', event: 53613 },
            { condition: 'STR>=7&CHR>=8', event: 53614 },
            { condition: 'CHR>=8|SPR>=8', event: 53615 },
            { condition: 'EVT?[10191]', event: 53616 },
        ],
    },
    {
        id: 53641,
        event: '退役后你开了直播，弹幕还在问那场比赛。',
        grade: 1,
        include: 'EVT?[53611,53612,53613,53614,53615,53616]&EVT?[10195,10197]&AGE>=28&AGE<60',
        exclude: 'EVT?[53641]',
        effect: { MNY: 1, SPR: 1 },
    },
// 改动前没有 53617、53633、53634、53651、53652、53653，也没有成就 1035/1036。
```

改动后原文（53610 分流与 53641 退役风味）：
```ts
    {
        id: 53610,
        event: '训练室墙上贴着赛程表，你的名字在首发名单里。',
        grade: 1,
        include: 'EVT?[10191]&AGE>=17&AGE<25',
        exclude: 'EVT?[53610,53611,53612,53613,53614,53615,53616,53617]',
        postEvent: '教练把项目表推过来，指着其中一行。',
        // 按用户设定：本局里女性职业选手只走第五人格线。
        // 现实对应是 IVL 现役唯一的女首发穆欣月（桃晚安），
        // 不把这些现实人名写进游戏，只写这条线的位置。
        branch: [
            { condition: 'EVT?[10002]', event: 53617 },
            { condition: 'INT>=11&STR>=8', event: 53611 },
            { condition: 'INT>=9', event: 53612 },
            { condition: 'STR>=9', event: 53613 },
            { condition: 'STR>=7&CHR>=8', event: 53614 },
            { condition: 'CHR>=8|SPR>=8', event: 53615 },
            { condition: 'EVT?[10191]', event: 53616 },
        ],
    },
    {
        id: 53641,
        event: '退役后你开了直播，弹幕还在问那场比赛。',
        grade: 1,
        include: 'EVT?[53611,53612,53613,53614,53615,53616,53617]&EVT?[10195,10197]&AGE>=28&AGE<60',
        exclude: 'EVT?[53641]',
        effect: { MNY: 1, SPR: 1 },
    },
```

改动后原文（新增第五人格旗标、IVL 与亚运结果）：
```ts
    {
        id: 53617,
        event: '你开始打第五人格。',
        grade: 1,
        NoRandom: true,
        postEvent: '你练的是求生者，机械师。',
        effect: { SPR: 1 },
    },
    // 第五人格：IVL。女性在本局里只能走这条线。
    {
        id: 53633,
        event: '你打进了 IVL。',
        grade: 2,
        include: 'EVT?[53617]&AGE>=18&AGE<30',
        exclude: 'EVT?[53633]',
        postEvent: '队里只有你一个女首发。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53634,
        event: '你拿了亚运金牌。',
        grade: 3,
        include: 'EVT?[53617]&EVT?[53633]&EVT?[10193]&AGE>=19&AGE<35',
        exclude: 'EVT?[53634]',
        postEvent: '赛后采访里，你说自己只是普通职业选手。',
        effect: { SPR: 3, CHR: 1 },
    },
```

改动后原文（新增三个项目成绩风味）：
```ts
    // 各项目的成绩风味：只挂对应旗标，按新闻事实写，不替项目吹牛。
    // DOTA2：2016 年 Wings 之后，中国队再没举起过 TI 神盾。
    {
        id: 53651,
        event: '中国队已经十年没举起 TI 的神盾了。',
        grade: 1,
        include: 'EVT?[53611]&AGE>=20&AGE<45',
        exclude: 'EVT?[53651]',
        postEvent: '你把 2016 年 Wings 的决赛又看了一遍。',
        effect: { SPR: -1 },
    },
    // LOL：2021 EDG 之后等了五年，2026 BLG 才把奖杯拿回来。
    {
        id: 53652,
        event: '等了五年，BLG 把召唤师杯拿回来了。',
        grade: 1,
        include: 'EVT?[53612]&AGE>=20&AGE<45',
        exclude: 'EVT?[53652]',
        postEvent: '你看了决赛，又翻出 EDG 那一年的录像。',
        effect: { SPR: 1 },
    },
    // CS2：中国队至今没拿过 Major 冠军，天禄最好只进过传奇组。
    {
        id: 53653,
        event: '中国队还没拿过 CS 的 Major 冠军。',
        grade: 1,
        include: 'EVT?[53614]&AGE>=20&AGE<45',
        exclude: 'EVT?[53653]',
        postEvent: '天禄在科隆赢过 Astralis，最后还是止步第二阶段。',
        effect: { SPR: -1 },
    },
```

改动后原文（新增权重与成就）：
```ts
    [53633, 12000],
    [53634, 8000],
    // 成绩风味只挂对应项目旗标，过 20 岁才进池。
    [53651, 8000],
    [53652, 8000],
    [53653, 8000],
    { id: 1035, name: '女首发', description: 'IVL 里只有你一个女选手', grade: 3, condition: 'EVT?[53633]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1036, name: '亚运金牌', description: '你说自己只是普通职业选手', grade: 3, condition: 'EVT?[53634]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-06 07:58 · 扩展电竞线：城市入口 + 六个热门项目职业线

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户要求「开始扩展电竞线，有现在几个热门的游戏的职业选手选择，还有电竞线不能只有村里人才能搞」。原版电竞入口 10188/10194/10190 全挂农村事件 10009，城市孩子只有抽到 1039 才能绕 10942 进门。此次只从自创侧补城市入口、项目分流和联赛结果，原版词条零改动；项目按属性自动判定，不给玩家新增选择点。项目按 2026 年国内实况取 LOL/王者荣耀/无畏契约/DOTA2/CS2/和平精英， 联赛名称用 LPL/KPL/VCT CN/TI/邀请赛/PEL。

改动前原文（原版电竞节点，未改）：
```ts
[10188,{"id":10188,"event":"开始去网吧，沉迷游戏。","grade":0,"effect":{"SPR":1},"include":"EVT?[10009]","exclude":"EVT?[10188,10194,10002]"}]
[10190,{"id":10190,"event":"游戏水平很高，远近网吧闻名。","grade":1,"postEvent":"网吧老板允许你免费上网。","effect":{"SPR":1},"include":"(STR>2)&(INT>7)&(EVT?[10188,10194])","exclude":"EVT?[10190]"}]
[10191,{"id":10191,"event":"被公司发掘，进入电竞培训队。","grade":1,"postEvent":"前往大城市。","include":"EVT?[10190,10942]","exclude":"EVT?[10191]"}]
[10192,{"id":10192,"event":"开始为战队打比赛。","grade":0,"postEvent":"但并没有打出什么成绩。","effect":{"STR":-1,"SPR":-1},"include":"EVT?[10191]","exclude":"EVT?[10192]","branch":[{"condition":"TLT?[1039]","event":10193},{"condition":"SPR>6","event":10193}]}]
[10194,{"id":10194,"event":"开始去网吧，沉迷游戏。","grade":0,"include":"(TLT?[1039])&(EVT?[10009])","exclude":"EVT?[10194,10188]"}]
// 改动前没有 53601~53641，也没有对应扩展成就。
```

改动后原文（新增事件 53601~53641）：
```ts
    /* -------------------------------------------------------------- *
     * 电竞线扩展（53601~53641）
     *
     * 原版电竞线只有农村入口：10188/10194/10190 全挂 10009。
     * 这里从自创侧补城市入口，仍用原版天赋 1039 当钥匙；
     * 没有 1039 的人，智力/体质/颜值/快乐任一项够高也能挨门，
     * 判定阈值与下面六个项目的分流条件一一对应，不靠玩家点选。
     * 9332 红传承线排除在外，免得王炸人生稀释到职业比赛。
     *
     * 项目不设玩家选项：53610 按属性自动分流到六个 NoRandom 旗标，
     * 每个旗标再开自己的联赛结果。原版 10191/10192/10193 仍是共同主线。
     * -------------------------------------------------------------- */
    {
        id: 53601,
        event: '同学把手机递过来，你在排位里打了一晚上。',
        grade: 0,
        include: 'EVT?[10010]&AGE>=10&AGE<16&(TLT?[1039]|(INT>=9&STR>=3)|(STR>=9)|(STR>=7&CHR>=8)|(CHR>=8)|(SPR>=8))',
        exclude: 'TLT?[9332]|EVT?[53601,10188,10194,10190,10191,10192,10942]',
        effect: { SPR: 1 },
        postEvent: '你开始在游戏里熬夜。',
    },
    {
        id: 53602,
        event: '你用攒下的零花钱买了台二手电脑。',
        grade: 0,
        include: 'EVT?[53601]&AGE>=12&AGE<19',
        exclude: 'EVT?[53602]',
        effect: { MNY: -1, SPR: 1 },
    },
    {
        id: 53603,
        event: '你在网赛里打出了名次，战队教练加了你。',
        grade: 1,
        include: 'EVT?[53602]&EVT![10191]&AGE>=15&AGE<21',
        exclude: 'EVT?[53603]',
        branch: [{ condition: 'EVT?[53602]', event: 10191 }],
    },
    {
        id: 53610,
        event: '训练室墙上贴着赛程表，你的名字在首发名单里。',
        grade: 1,
        include: 'EVT?[10191]&AGE>=17&AGE<25',
        exclude: 'EVT?[53610,53611,53612,53613,53614,53615,53616]',
        postEvent: '教练把项目表推过来，指着其中一行。',
        branch: [
            { condition: 'INT>=11&STR>=8', event: 53611 },
            { condition: 'INT>=9', event: 53612 },
            { condition: 'STR>=9', event: 53613 },
            { condition: 'STR>=7&CHR>=8', event: 53614 },
            { condition: 'CHR>=8|SPR>=8', event: 53615 },
            { condition: 'EVT?[10191]', event: 53616 },
        ],
    },
    // 六个项目旗标只由 53610 的 branch 触发，不进随机池。
    {
        id: 53611,
        event: '你开始打 DOTA2。',
        grade: 1,
        NoRandom: true,
        postEvent: '训练赛从晚上打到天亮。',
        effect: { SPR: -1 },
    },
    {
        id: 53612,
        event: '你开始打英雄联盟。',
        grade: 1,
        NoRandom: true,
        postEvent: '教练让你把每一波兵线背下来。',
        effect: { INT: 1, SPR: -1 },
    },
    {
        id: 53613,
        event: '你开始打无畏契约。',
        grade: 1,
        NoRandom: true,
        postEvent: '每天五百次压枪，手腕肿了。',
        effect: { STR: 1, SPR: -1 },
    },
    {
        id: 53614,
        event: '你开始打 CS2。',
        grade: 1,
        NoRandom: true,
        postEvent: '你对着墙练了一年爆头线。',
        effect: { STR: 1, SPR: -1 },
    },
    {
        id: 53615,
        event: '你开始打王者荣耀。',
        grade: 0,
        NoRandom: true,
        postEvent: '手机屏幕上磨出了茧。',
        effect: { SPR: 1, STR: -1 },
    },
    {
        id: 53616,
        event: '你开始打和平精英。',
        grade: 0,
        NoRandom: true,
        postEvent: '你把每张地图的跳点都背熟了。',
        effect: { STR: 1, SPR: -1 },
    },
    // 英雄联盟：LPL
    {
        id: 53621,
        event: '你打进了 LPL。',
        grade: 2,
        include: 'EVT?[53612]&AGE>=19&AGE<32',
        exclude: 'EVT?[53621]',
        postEvent: '常规赛第七周，你第一次首发。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53622,
        event: 'LPL 的决赛打满了五局。',
        grade: 3,
        include: 'EVT?[53612]&EVT?[53621]&EVT?[10193]&AGE>=20&AGE<36',
        exclude: 'EVT?[53622]',
        postEvent: '你在赛后采访里说，下次还来。',
        effect: { SPR: 2 },
    },
    // 王者荣耀：KPL
    {
        id: 53623,
        event: '你打进了 KPL。',
        grade: 2,
        include: 'EVT?[53615]&AGE>=18&AGE<30',
        exclude: 'EVT?[53623]',
        postEvent: '比赛在城里打，场馆坐满了人。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53624,
        event: 'KPL 的年度总决赛在成都打。',
        grade: 3,
        include: 'EVT?[53615]&EVT?[53623]&EVT?[10193]&AGE>=19&AGE<35',
        exclude: 'EVT?[53624]',
        postEvent: '你听了三遍主持人念你的名字。',
        effect: { SPR: 2 },
    },
    // 无畏契约：VCT CN
    {
        id: 53625,
        event: '你打进了 VCT CN。',
        grade: 2,
        include: 'EVT?[53613]&AGE>=19&AGE<32',
        exclude: 'EVT?[53625]',
        postEvent: '第一场国际赛，你打出了两张地图。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53626,
        event: 'VCT CN 的赛季结束了。',
        grade: 3,
        include: 'EVT?[53613]&EVT?[53625]&EVT?[10193]&AGE>=20&AGE<35',
        exclude: 'EVT?[53626]',
        postEvent: '你把比赛录像看了三遍。',
        effect: { SPR: 2 },
    },
    // DOTA2：TI
    {
        id: 53627,
        event: '你拿到了 TI 的门票。',
        grade: 2,
        include: 'EVT?[53611]&AGE>=19&AGE<34',
        exclude: 'EVT?[53627]',
        postEvent: '门票开售几分钟就没了。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53628,
        event: 'TI 的小组赛打完了。',
        grade: 3,
        include: 'EVT?[53611]&EVT?[53627]&EVT?[10193]&AGE>=20&AGE<38',
        exclude: 'EVT?[53628]',
        postEvent: '你在休息室里睡了一觉。',
        effect: { SPR: 2 },
    },
    // CS2：国际邀请赛
    {
        id: 53629,
        event: '你开始打 CS2 的职业比赛。',
        grade: 2,
        include: 'EVT?[53614]&AGE>=19&AGE<32',
        exclude: 'EVT?[53629]',
        postEvent: '队伍去了欧洲打邀请赛。',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 53630,
        event: '你在 CS2 邀请赛上打进了淘汰赛。',
        grade: 3,
        include: 'EVT?[53614]&EVT?[53629]&EVT?[10193]&AGE>=20&AGE<35',
        exclude: 'EVT?[53630]',
        postEvent: '回去的飞机上，你一直在看回放。',
        effect: { SPR: 2 },
    },
    // 和平精英：PEL
    {
        id: 53631,
        event: '你打进了 PEL。',
        grade: 2,
        include: 'EVT?[53616]&AGE>=18&AGE<30',
        exclude: 'EVT?[53631]',
        postEvent: '比赛打到深夜，你还在复盘跳点。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53632,
        event: 'PEL 的决赛打到了最后一局。',
        grade: 3,
        include: 'EVT?[53616]&EVT?[53631]&EVT?[10193]&AGE>=19&AGE<35',
        exclude: 'EVT?[53632]',
        postEvent: '结算画面停了很久。',
        effect: { SPR: 2 },
    },
    {
        id: 53641,
        event: '退役后你开了直播，弹幕还在问那场比赛。',
        grade: 1,
        include: 'EVT?[53611,53612,53613,53614,53615,53616]&EVT?[10195,10197]&AGE>=28&AGE<60',
        exclude: 'EVT?[53641]',
        effect: { MNY: 1, SPR: 1 },
    },
]
```

改动后原文（新增权重）：
```ts
    // 电竞扩展：城市入口只在 10010 + 属性/1039 命中时进池，不稀释别人。
    // 项目旗标 53611~53616 由 53610 的 branch 直接触发，不进池。
    // 联赛结果都挂了对应旗标，只有走过那条线的人才看得见。
    [53601, 15000],
    [53602, 15000],
    [53603, 15000],
    [53610, 15000],
    [53621, 12000],
    [53622, 8000],
    [53623, 12000],
    [53624, 8000],
    [53625, 12000],
    [53626, 8000],
    [53627, 12000],
    [53628, 8000],
    [53629, 12000],
    [53630, 8000],
    [53631, 12000],
    [53632, 8000],
    [53641, 6000],
```

改动后原文（新增成就 1027~1034）：
```ts
    // 电竞扩展：城市入口与六个项目的联赛门票。原版「我们是冠军」仍认 10193。
    { id: 1027, name: '城里来的', description: '家里有电脑，你照样打了进去', grade: 1, condition: 'EVT?[53601]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1028, name: 'LPL', description: '你站上了 LPL 的赛场', grade: 2, condition: 'EVT?[53621]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1029, name: 'KPL', description: '你站上了 KPL 的赛场', grade: 2, condition: 'EVT?[53623]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1030, name: 'VCT CN', description: '你站上了 VCT CN 的赛场', grade: 2, condition: 'EVT?[53625]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1031, name: 'TI', description: '你拿到了 TI 的门票', grade: 3, condition: 'EVT?[53627]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1032, name: 'CS2', description: '你打上了 CS2 的职业比赛', grade: 2, condition: 'EVT?[53629]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1033, name: 'PEL', description: '你站上了 PEL 的赛场', grade: 2, condition: 'EVT?[53631]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1034, name: '又赢一次', description: '你在项目决赛里又举了一次奖杯', grade: 3, condition: 'EVT?[53622,53624,53626,53628,53630,53632]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 14:07 · 修两处 bug：一生只高考一次、修仙延寿后不再抽世俗政治

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户截图反馈三个现象——18 岁北大、19 岁出分去清华、23 岁北京高考又出国，同一个人高考三次；101 岁练气修仙后，102 岁还在抽"安理会否决票"、103 岁还在抽"抱怨党和国家"。另「无我—快乐大于20」是原版成就 127（HSPR>20），属正常触发，未改。

根因：三条自创录取入口（50020/52312/53021）各自进池互不排斥；红传承政治/外交线只有 `AGE>=` 下限没有上限，修仙延寿后链条滑到百岁。

改动前原文：
```ts
{ id: 50020, include: 'AGE>15&AGE<25' },                              // 无 exclude
{ id: 52312, include: '(EVT?[52302,52303])&(AGE>=17)', exclude: 'EVT?[52312]' },
{ id: 53021, include: 'TLT?[1010]&AGE>=18&AGE<25', exclude: 'EVT?[53021]' },
// 红传承世俗事件只有下限，例如
{ id: 53310, include: 'TLT?[9332]&EVT?[53309]&AGE>=58' },
{ id: 53346, include: 'EVT?[53344]&AGE>=68' },
{ id: 53337, include: 'EVT?[53312]&AGE>=68' },
// 53304 / 53305~53350 共 33 条同类，全部只有 AGE>= 下限
```

改动后原文：
```ts
{ id: 50020, exclude: 'EVT?[50020,10237,10238,10239,10579,10580,10581,10582,10583,10584,10586,10587,11067,11071,11072,50021,50022,50023,50024,52313,52314,53022,53023,53024,53025,53026]' },
{ id: 52312, exclude: 'EVT?[52312,10237,...,53026]' },  // 同一互斥列表
{ id: 53021, exclude: 'EVT?[53021,10237,...,53026]' },  // 同一互斥列表
// 任一录取事件（原版清北/名校/专科本科 + 自创三条线结果）已触发，其余入口退出，
// 保证一生只高考一次。原版词条零改动，从自创侧做互斥。
{ id: 53310, include: 'TLT?[9332]&EVT?[53309]&AGE>=58&AGE<90' },
{ id: 53346, include: 'EVT?[53344]&AGE>=68&AGE<90' },
{ id: 53337, include: 'EVT?[53312]&AGE>=68&AGE<90' },
// 53304 / 53305~53350 共 33 条世俗事件统一追加 &AGE<90：
// 53304, 53305~53313, 53318, 53319, 53320, 53323~53326, 53335, 53336,
// 53337, 53338, 53339~53350。修仙延寿到 100+ 岁后不再抽到世俗政治剧情。
```

## 2026-12-05 13:58 · 秘书长线按事实重写：主角不当秘书长，五常行使否决权

改动文件：`packages/data/src/extensions.ts`

为什么改：用户指出"主席难道能担任联合国秘书长吗"，要求先搜新闻再改，别自己胡寻思。查证事实：联合国秘书长由安理会推荐、联大任命，候选人须得至少 9 票"鼓励"且五个常任理事国均不"劝阻"（来源：新华社 2026-11-30、联合国官网秘书长角色说明）；按地区轮换惯例秘书长一般不来自五常国家。所以主角作为五常国家主席不可能去当秘书长，只手里握一票否决。触发条件与数值全部不动。

改动前原文：
```ts
{ id: 53346, event: '你成了联合国里说话最算数的人。' },
{ id: 53347, event: '新秘书长的人选报上来时，几个国家先来问你的意见。' },
{ id: 53348, event: '名单最后定了三个人，你投了其中一个。' },
// 成就
{ id: 1022, name: '说话最算数', description: '你成了联合国里说话最算数的人' },
{ id: 1023, name: '先来问你', description: '新秘书长的人选报上来时，几个国家先来问你的意见' },
{ id: 1024, name: '投了一个', description: '名单最后定了三个人，你投了其中一个' },
```

改动后原文：
```ts
{ id: 53346, event: '安理会上，你手里有一张否决票。' },
{ id: 53347, event: '秘书长的遴选卡住了，五个常任理事国各有一张否决票。' },
{ id: 53348, event: '有个候选人只差你一张票，你没点头。' },
// 成就
{ id: 1022, name: '否决票', description: '安理会上，你手里有一张否决票' },
{ id: 1023, name: '遴选卡住', description: '秘书长的遴选卡住了，五个常任理事国各有一张否决票' },
{ id: 1024, name: '没点头', description: '有个候选人只差你一张票，你没点头' },
```

## 2026-12-05 13:53 · 外交线去浮夸：53340 用户指定文案、53341/42/43/47/48/49 吹牛逼改白描、53350 去掉卸任

改动文件：`packages/data/src/extensions.ts`

为什么改：用户给出 53340 的原话「几位大国领导人和你私下见了面，照片是后来才登出来的。全世界震惊你的影响力」；点名 53347/53348/53342/53343/53341/53349 是吹牛逼，要改成平铺直叙的具体事实；53350 因为前面 53338 已取消任期制度，不能再写卸任。触发条件与数值全部不动，只改事件文案与对应成就名/描述。

改动前原文：
```ts
{ id: 53340, event: '几位大国领导人私下见了面，照片是后来才登出来的。' },
{ id: 53341, event: '会场上有人提议，让你先说。没人反对。' },
{ id: 53342, event: '两个国家在你面前吵了起来，最后都看向你。' },
{ id: 53343, event: '五常的电话打到你这里，你把时间约在了第二天。' },
{ id: 53347, event: '秘书长的位子空出来那天，很多人给你打电话。' },
{ id: 53348, event: '你没去。你推荐了一个更听话的人。' },
{ id: 53349, event: '各国的地图上，都开始标你常去的那几个地方。' },
{ id: 53350, event: '你卸任那天，联合国总部降了半旗。' },
// 成就
{ id: 1016, name: '私下见面', description: '几位大国领导人私下见了面' },
{ id: 1017, name: '你先说', description: '会场上有人提议，让你先说，没人反对' },
{ id: 1018, name: '都看向你', description: '两个国家吵了起来，最后都看向你' },
{ id: 1019, name: '五常', description: '五常的电话打到你这里' },
{ id: 1023, name: '打电话', description: '秘书长的位子空出来那天，很多人给你打电话' },
{ id: 1024, name: '更听话的人', description: '你推荐了一个更听话的人' },
{ id: 1025, name: '常去的地方', description: '各国的地图上，都开始标你常去的那几个地方' },
{ id: 1026, name: '降半旗', description: '你卸任那天，联合国总部降了半旗' },
```

改动后原文：
```ts
{ id: 53340, event: '几位大国领导人和你私下见了面，照片是后来才登出来的。全世界震惊你的影响力。' },
{ id: 53341, event: '议程上，你的发言排在第一位。' },
{ id: 53342, event: '两国代表为一句话争了半个钟头，最后休会。' },
{ id: 53343, event: '几个常任理事国先后打来电话，你让秘书记在日程表上。' },
{ id: 53347, event: '新秘书长的人选报上来时，几个国家先来问你的意见。' },
{ id: 53348, event: '名单最后定了三个人，你投了其中一个。' },
{ id: 53349, event: '你出访的行程，提前一周就登在了报纸上。' },
{ id: 53350, event: '任期取消后，你没再有卸任那天。会照旧开，日子照旧过。' },
// 成就
{ id: 1016, name: '私下见面', description: '几位大国领导人和你私下见了面，全世界震惊你的影响力' },
{ id: 1017, name: '第一位', description: '议程上，你的发言排在第一位' },
{ id: 1018, name: '休会', description: '两国代表为一句话争了半个钟头，最后休会' },
{ id: 1019, name: '记在日程表', description: '几个常任理事国先后打来电话，你让秘书记在日程表上' },
{ id: 1023, name: '先来问你', description: '新秘书长的人选报上来时，几个国家先来问你的意见' },
{ id: 1024, name: '投了一个', description: '名单最后定了三个人，你投了其中一个' },
{ id: 1025, name: '登在报纸上', description: '你出访的行程，提前一周就登在了报纸上' },
{ id: 1026, name: '没有卸任', description: '任期取消后，你没再有卸任那天，会照旧开，日子照旧过' },
```

## 2026-12-05 13:48 · 元首外交线 53339~53350（峰会/巨头/五常/联合国）

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户指出外交大场面素材太少，要求按新闻手法多写——峰会、几巨头见面、五常、成联合国的大王。按白描短句写，只挂 9332，接出访美国 53308 之后逐级进池；联动原版 11432「印度成为联合国第六常」，原版一字不动。

改动前原文：53338 之后直接是官员线注释，没有外交线。

改动后新增事件原文（`extensions.ts`）：
```
    // ——— 元首外交线（53339~53350）———
    // 接在出访美国 53308 之后。用户要的手法：按新闻上的大场面白描短句，
    // 峰会、巨头会面、五常、联合国，不评论、不加感情词。只挂 9332，
    // 按年龄逐级进池，引用原版 11432「印度成为联合国第六常」，原版一字不动。
    {
        id: 53339,
        event: '你出席了二十国集团峰会，坐在第一排。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53308]&AGE>=56',
        exclude: 'EVT?[53339]',
        effect: { CHR: 2, SPR: 1 },
    },
    {
        id: 53340,
        event: '几位大国领导人私下见了面，照片是后来才登出来的。',
        grade: 3,
        include: 'EVT?[53339]&AGE>=58',
        exclude: 'EVT?[53340]',
        effect: { CHR: 2, MNY: 1 },
    },
    {
        id: 53341,
        event: '会场上有人提议，让你先说。没人反对。',
        grade: 3,
        include: 'EVT?[53340]&AGE>=60',
        exclude: 'EVT?[53341]',
        effect: { CHR: 2, SPR: 1 },
    },
    {
        id: 53342,
        event: '两个国家在你面前吵了起来，最后都看向你。',
        grade: 3,
        include: 'EVT?[53341]&AGE>=61',
        exclude: 'EVT?[53342]',
        effect: { CHR: 2, INT: 1 },
    },
    {
        id: 53343,
        event: '五常的电话打到你这里，你把时间约在了第二天。',
        grade: 3,
        include: 'EVT?[53342]&AGE>=62',
        exclude: 'EVT?[53343]',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53344,
        event: '联合国大会上，你发言时，会场安静得能听见翻纸的声音。',
        grade: 3,
        include: 'EVT?[53343]&AGE>=64',
        exclude: 'EVT?[53344]',
        effect: { CHR: 3, SPR: 1 },
    },
    {
        id: 53345,
        event: '印度成为联合国第六常，你投了赞成票。',
        grade: 3,
        include: 'EVT?[53344]&EVT?[11432]&AGE>=66',
        exclude: 'EVT?[53345]',
        effect: { CHR: 2, MNY: 2 },
    },
    {
        id: 53346,
        event: '你成了联合国里说话最算数的人。',
        grade: 3,
        include: 'EVT?[53344]&AGE>=68',
        exclude: 'EVT?[53346]',
        effect: { CHR: 3, SPR: 2 },
    },
    {
        id: 53347,
        event: '秘书长的位子空出来那天，很多人给你打电话。',
        grade: 3,
        include: 'EVT?[53346]&AGE>=70',
        exclude: 'EVT?[53347]',
        effect: { CHR: 2, MNY: 1 },
    },
    {
        id: 53348,
        event: '你没去。你推荐了一个更听话的人。',
        grade: 3,
        include: 'EVT?[53347]&AGE>=72',
        exclude: 'EVT?[53348]',
        effect: { CHR: 2, SPR: -1 },
    },
    {
        id: 53349,
        event: '各国的地图上，都开始标你常去的那几个地方。',
        grade: 3,
        include: 'EVT?[53346]&AGE>=74',
        exclude: 'EVT?[53349]',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53350,
        event: '你卸任那天，联合国总部降了半旗。',
        grade: 3,
        include: 'EVT?[53348]&AGE>=78',
        exclude: 'EVT?[53350]',
        effect: { SPR: 2, CHR: 2 },
    },
```

新增成就 1015~1026：第一排 / 私下见面 / 你先说 / 都看向你 / 五常 / 翻纸的声音 / 第六常 / 说话最算数 / 打电话 / 更听话的人 / 常去的地方 / 降半旗，条件分别挂 EVT?[53339~53350]。

## 2026-12-05 13:22 · 53337/53338 快乐改为下降

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户要求这两条掉快乐，不要跟着快乐涨。文案与触发不变，只调 effect。

改动前：
```
        effect: { SPR: 1, CHR: -1 },   // 53337
        effect: { SPR: 2, CHR: -2 },   // 53338
```

改动后：
```
        effect: { SPR: -1, CHR: -1 },  // 53337
        effect: { SPR: -2, CHR: -2 },  // 53338
```

## 2026-12-05 13:19 · 晚年治国线补两条：抱怨不关心、取消任期

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户要求补两条晚年风味——年轻人抱怨党和国家的声音传到你这边但你一点都不关心、取消任期制度让一些人不满意。原版词条零改动，按年龄逐级进池。

改动前原文：53313 之后直接是官员线注释，无晚年这两条。

改动后原文（`extensions.ts`，接在 53313 之后）：
```
    {
        id: 53337,
        event: '常有年轻人抱怨党和国家的声音传到耳边，你一点都不关心。',
        grade: 3,
        include: 'EVT?[53312]&AGE>=68',
        exclude: 'EVT?[53337]',
        effect: { SPR: 1, CHR: -1 },
    },
    {
        id: 53338,
        event: '你取消了任期制度，国内有不少人很不满意。',
        grade: 3,
        include: 'EVT?[53337]&AGE>=72',
        exclude: 'EVT?[53338]',
        effect: { SPR: 2, CHR: -2 },
    },
```

新增成就：
```
    { id: 1013, name: '不关心', description: '年轻人抱怨党和国家的声音传到耳边，你一点都不关心', grade: 3, condition: 'EVT?[53337]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1014, name: '取消任期', description: '你取消了任期制度，国内有不少人很不满意', grade: 3, condition: 'EVT?[53338]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 13:10 · 入园只入一次、出生北京、传承线家族政治风味

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户指出 9 岁才入园、和 3 岁双语幼儿园时间线倒挂，要求"园只入一个、随机入一个、入完就全关"；要求天龙人直接出生在北京；觉得传承线风味太少，要家族人讲述政治、后期治国理政出成果。原版词条零改动。

入园判定改动前：
```
        id: 53001,
        event: '你到了入园的年纪。',
        grade: 1,
        include: 'TLT?[1010]&AGE>=4&AGE<12',
        exclude: 'EVT?[53001]',
```

入园判定改动后：
```
        id: 53001,
        event: '你到了入园的年纪。',
        grade: 1,
        // 窗口收窄到 4~8 岁，跟原版双语幼儿园同步；已上过双语幼儿园就不再入园，
        // 保证"只入一个园"，不会 9 岁才入园、和 3 岁幼儿园打架。
        include: 'TLT?[1010]&AGE>=4&AGE<9&EVT![10822,10823]',
        exclude: 'EVT?[53001,10822,10823]',
```

新增 53327~53336（改动前：无，此处原本直接是红传承单独事件 53301）：
```
    // ——— 红传承：出生与家族政治风味（53327~53336）———
    // 只挂 9332，按年龄窗口可抽。用户要的是"家族人讲述政治、后面治国理政出成果"：
    // 童年听大人说话、少年见过来人、成年旁听与签字、晚年看成果。白描不加评论。
    {
        id: 53327,
        event: '你出生在北京。',
        grade: 2,
        include: 'TLT?[9332]&AGE<1',
        exclude: 'EVT?[53327]',
        effect: { SPR: 1 },
    },
    {
        id: 53328,
        event: '饭桌上的话题，你从小听到大。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=4&AGE<12',
        exclude: 'EVT?[53328]',
        effect: { INT: 1 },
    },
    {
        id: 53329,
        event: '家里的电话，你很早就学会了不追问。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=6&AGE<16',
        exclude: 'EVT?[53329]',
        effect: { SPR: 1 },
    },
    {
        id: 53330,
        event: '长辈当着你的面谈事，你只负责倒茶。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=10&AGE<20',
        exclude: 'EVT?[53330]',
        effect: { CHR: 1 },
    },
    {
        id: 53331,
        event: '有人来家里，父亲让你叫伯伯。你后来才知道那是哪一级。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=12&AGE<22',
        exclude: 'EVT?[53331]',
        effect: { INT: 1 },
    },
    {
        id: 53332,
        event: '你旁听了一次会，全程没说话。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=22&AGE<40',
        exclude: 'EVT?[53332]',
        effect: { INT: 1, CHR: 1 },
    },
    {
        id: 53333,
        event: '一份文件递到你手上，你签了字。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=30&AGE<50',
        exclude: 'EVT?[53333]',
        effect: { MNY: 1, CHR: 1 },
    },
    {
        id: 53334,
        event: '你早年定下的事，如今还在办。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=50&AGE<70',
        exclude: 'EVT?[53334]',
        effect: { SPR: 2 },
    },
    {
        id: 53335,
        event: '有人整理材料，把你的名字写进了那几年。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=60',
        exclude: 'EVT?[53335]',
        effect: { CHR: 2 },
    },
    {
        id: 53336,
        event: '后辈问起当年，你说，都是大家一起做的。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=65',
        exclude: 'EVT?[53336]',
        effect: { SPR: 1, CHR: 1 },
    },
```

成就 976 描述改动前：`你从小就知道，有些事不必问`
成就 976 描述改动后：`你从小就知道，有些事不用问`

新增成就 1003~1012：北京出生 / 听到大 / 不追问 / 倒茶 / 哪一级 / 旁听 / 签字 / 还在办 / 写进那几年 / 大家一起，条件分别挂 EVT?[53327~53336]。

## 2026-12-05 13:01 · 53322 文案改为最高权力斗争中被现任主席以贪污罪拿下

改动文件：`packages/data/src/extensions.ts`

为什么改：用户要求把 53322 的前半句改成具体的权力斗争与罪名表述。原版词条零改动，仅改文案，数值与触发条件不变。

事件改动前：
```
        id: 53322,
        event: '新官上任三把火，第一个被拿下的就是你。',
```

事件改动后：
```
        id: 53322,
        event: '在一场关于中国最高权力的斗争中，你作为省长/省党委书记被现任主席以贪污罪拿下。',
```

成就改动前：
```
    { id: 999, name: '被拿下', description: '新官上任三把火，第一个被拿下的就是你', grade: 1, condition: 'EVT?[53322]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

成就改动后：
```
    { id: 999, name: '被拿下', description: '你作为省长/省党委书记被现任主席以贪污罪拿下', grade: 1, condition: 'EVT?[53322]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 12:58 · 被拿下重扣，续私人监狱→被看管→下半辈子（53322 / 53324~53326）

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户指出 53322 扣得太少、前半句不好，并要求被拿下后接私人监狱、被看管、无聊的下半辈子。原版词条零改动，仍是属性自动分叉，玩家不参与选择。

改动前原文（`extensions.ts`）：
```
    {
        id: 53322,
        event: '现任上来后，第一个被拿下的就是你。',
        grade: 2,
        NoRandom: true,
        effect: { MNY: -3, CHR: -2, SPR: -3 },
    },
    {
        id: 53323,
        event: '调查组进驻了你原来的办公室。',
        grade: 2,
        include: 'EVT?[53322]&AGE>=34',
        exclude: 'EVT?[53323]',
        effect: { SPR: -2, MNY: -2 },
    },
```

改动后原文（`extensions.ts`）：
```
    {
        id: 53322,
        event: '新官上任三把火，第一个被拿下的就是你。',
        grade: 2,
        NoRandom: true,
        effect: { MNY: -5, CHR: -3, SPR: -5 },
    },
    {
        id: 53323,
        event: '调查组进驻了你原来的办公室。',
        grade: 2,
        include: 'EVT?[53322]&AGE>=34',
        exclude: 'EVT?[53323]',
        effect: { SPR: -2, MNY: -2 },
    },
    // 被拿下之后：私人监狱、被看管、无聊的下半辈子。
    // 这一段接在 53322 之后，和仕途上升链彻底分开，进不了人大。
    {
        id: 53324,
        event: '你被送进了一座私人监狱。',
        grade: 2,
        include: 'EVT?[53323]&AGE>=36',
        exclude: 'EVT?[53324]',
        effect: { MNY: -3, CHR: -2, SPR: -3 },
    },
    {
        id: 53325,
        event: '有人看着你，你走到哪儿都有人跟着。',
        grade: 1,
        include: 'EVT?[53324]&AGE>=42',
        exclude: 'EVT?[53325]',
        effect: { SPR: -2, INT: -1 },
    },
    {
        id: 53326,
        event: '日子一天天地过，没有什么事发生。',
        grade: 1,
        include: 'EVT?[53325]&AGE>=50',
        exclude: 'EVT?[53326]',
        effect: { SPR: -4, CHR: -1 },
    },
```

成就改动前：
```
    { id: 999, name: '被拿下', description: '现任上来后，第一个被拿下的就是你', grade: 1, condition: 'EVT?[53322]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

成就改动后：
```
    { id: 999, name: '被拿下', description: '新官上任三把火，第一个被拿下的就是你', grade: 1, condition: 'EVT?[53322]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1000, name: '私人监狱', description: '你被送进了一座私人监狱', grade: 1, condition: 'EVT?[53324]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1001, name: '被看管', description: '你走到哪儿都有人跟着', grade: 0, condition: 'EVT?[53325]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1002, name: '下半辈子', description: '日子一天天地过，没有什么事发生', grade: 0, condition: 'EVT?[53326]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 12:54 · 省委书记被现任拿下分支（53320~53323）

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户要求做"干着省委书记或者省长被现任拿下"的剧情，并设置条件判断。按项目铁律，用属性自动分叉，玩家不参与选择。原版词条零改动。

改动前原文（`extensions.ts`，53305 之后直接是人大 53306）：
```
    {
        id: 53306,
        event: '你主持召开了一次全国人民代表大会。',
        grade: 3,
        include: 'EVT?[53305]&AGE>=38',
        exclude: 'EVT?[53306]',
        effect: { CHR: 2 },
    },
```

改动后原文（`extensions.ts`，插入风险分支并改人大入口）：
```
    // ——— 地方任职风险分支（53320~53323）———
    // 做到省委书记/省长后，由属性自动判定是被现任拿下还是稳住，
    // 玩家不参与选择。被拿下的人进不了后面的人大链，仕途断在这里。
    {
        id: 53320,
        event: '你做上了省委书记，一方水土都归你管。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53305]&AGE>=32',
        exclude: 'EVT?[53320]',
        effect: { MNY: 2, CHR: 1 },
        branch: [
            { condition: 'INT>=8&CHR>=8', event: 53321 },
            { condition: 'INT<8|CHR<8', event: 53322 },
        ],
    },
    {
        id: 53321,
        event: '换届那关你稳稳过了，没人动得了你。',
        grade: 3,
        NoRandom: true,
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53322,
        event: '现任上来后，第一个被拿下的就是你。',
        grade: 2,
        NoRandom: true,
        effect: { MNY: -3, CHR: -2, SPR: -3 },
    },
    {
        id: 53323,
        event: '调查组进驻了你原来的办公室。',
        grade: 2,
        include: 'EVT?[53322]&AGE>=34',
        exclude: 'EVT?[53323]',
        effect: { SPR: -2, MNY: -2 },
    },
    {
        id: 53306,
        event: '你主持召开了一次全国人民代表大会。',
        grade: 3,
        include: 'EVT?[53305,53321]&EVT![53322]&AGE>=38',
        exclude: 'EVT?[53306]',
        effect: { CHR: 2 },
    },
```

权重表新增（改动前无，改动后）：
```
    [53320, 2500],
    [53323, 2500],
```

成就新增（改动前无，改动后）：
```
    { id: 998, name: '封疆', description: '你做上了省委书记，一方水土都归你管', grade: 2, condition: 'EVT?[53320]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 999, name: '被拿下', description: '现任上来后，第一个被拿下的就是你', grade: 1, condition: 'EVT?[53322]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 12:48 · 红二代幼儿期与当选主席/总书记线

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户要求幼儿时期大胆反映红二代真实情况，并新增借助家族政治力量和人脉全票当选主席、当选总书记的事件。全部按用户原文写实写。原版词条零改动。

改动前原文（`extensions.ts`，53304 之后直接接王炸线）：
```
    {
        id: 53304,
        event: '家里的事，你从不往外说。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=18',
        exclude: 'EVT?[53304]',
        effect: { SPR: 1 },
    },

    // ——— 王炸线（53401~53412）———
```

改动后原文（`extensions.ts`，插入红二代幼儿期四条）：
```
    {
        id: 53304,
        event: '家里的事，你从不往外说。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=18',
        exclude: 'EVT?[53304]',
        effect: { SPR: 1 },
    },

    // ——— 红二代幼儿期（53314~53317）———
    // 只挂 9332，按年龄窗口可抽。用户要大胆反映真实情况：幼儿园的差别、
    // 出门的排场、家里来往的人、学校里没人敢惹，都是白描，不加评论。
    {
        id: 53314,
        event: '幼儿园的阿姨记得你爸妈的单位，对你格外客气。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=4&AGE<12',
        exclude: 'EVT?[53314]',
        effect: { CHR: 1 },
    },
    {
        id: 53315,
        event: '你小时候坐的车，从来不按喇叭。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=4&AGE<12',
        exclude: 'EVT?[53315]',
        effect: { SPR: 1 },
    },
    {
        id: 53316,
        event: '家里来往的人，你从小就知道该叫叔叔还是伯伯。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=6&AGE<16',
        exclude: 'EVT?[53316]',
        effect: { INT: 1 },
    },
    {
        id: 53317,
        event: '别的小孩抢不过你，没人告诉你是为什么。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=6&AGE<14',
        exclude: 'EVT?[53317]',
        effect: { CHR: 1, SPR: 1 },
    },

    // ——— 王炸线（53401~53412）———
```

当选链改动前原文（`extensions.ts`）：
```
    {
        id: 53307,
        event: '你签发了第一道主席令。',
        grade: 3,
        include: 'EVT?[53306]&AGE>=45',
        exclude: 'EVT?[53307]',
        effect: { MNY: 3, SPR: 2 },
    },
```

当选链改动后原文（`extensions.ts`，53306 人大与 53307 主席令之间插入两条）：
```
    {
        id: 53318,
        event: '借助你和你家族的政治力量和人脉，你以全票当选了中华人民共和国主席。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53306]&AGE>=40',
        exclude: 'EVT?[53318]',
        effect: { SPR: 5, CHR: 3, MNY: 3 },
    },
    {
        id: 53319,
        event: '你成功当选了党中央总书记。',
        grade: 3,
        include: 'EVT?[53318]&AGE>=43',
        exclude: 'EVT?[53319]',
        effect: { SPR: 4, CHR: 2, MNY: 2 },
    },
    {
        id: 53307,
        event: '你签发了第一道主席令。',
        grade: 3,
        include: 'EVT?[53306,53318,53319]&AGE>=45',
        exclude: 'EVT?[53307]',
        effect: { MNY: 3, SPR: 2 },
    },
```

权重表新增（改动前无，改动后）：
```
    [53314, 2500],
    [53315, 2500],
    [53316, 2500],
    [53317, 2500],
    [53318, 2500],
    [53319, 2500],
```

成就新增（改动前无，改动后）：
```
    { id: 994, name: '格外客气', description: '幼儿园的阿姨记得你爸妈的单位', grade: 1, condition: 'EVT?[53314]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 995, name: '没人敢惹', description: '别的小孩抢不过你，没人告诉你是为什么', grade: 2, condition: 'EVT?[53317]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 996, name: '全票当选', description: '你以全票当选了中华人民共和国主席', grade: 3, condition: 'EVT?[53318]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 997, name: '总书记', description: '你成功当选了党中央总书记', grade: 3, condition: 'EVT?[53319]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 12:42 · 写实词改回与治国线数值调整

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户明确这是本地模拟小游戏，词只为风味，坚决拥护党的领导，要求把之前被虚构化的现实词改回来（最高议事会→全国人民代表大会、议事令→主席令、开除公职→开除党籍），并按指定值调整治国线四条数值。原版词条零改动。

改动前原文（`extensions.ts`）：
```
    // ——— 红传承高位线（53305~53313）———
    // 关键岗位和后半段治国事件都只留给 9332，
    // 1116 的普通人线最高只到科室负责人/借调/闲职。
    // 53305~53309 写法学原版美国线的大场面，机构与职务虚构，出访对象写实为美国；
    // 53310~53313 按用户要求写治国题材：反腐败、超级大国、思潮渗透、生育率，都配了数值。
...
        id: 53306,
        event: '你主持了一次最高议事会。',
...
        id: 53307,
        event: '你签发了第一道议事令。',
...
        id: 53310,
        event: '你领导了反腐败斗争，清理了一批地方大员。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53309]&AGE>=58',
        exclude: 'EVT?[53310]',
        effect: { SPR: 3, CHR: 1, MNY: -1 },
    },
    {
        id: 53311,
        event: '在你的英明领导下，中国成为世界上唯一的超级大国，形成了以中国为核心的世界和平局面。',
        grade: 3,
        include: 'EVT?[53310]&AGE>=60',
        exclude: 'EVT?[53311]',
        effect: { SPR: 4, CHR: 2, MNY: 2 },
    },
    {
        id: 53312,
        event: '你对西方白左思想的渗透感到担忧。',
        grade: 3,
        include: 'EVT?[53311]&AGE>=62',
        exclude: 'EVT?[53312]',
        effect: { SPR: -2, INT: 1 },
    },
    {
        id: 53313,
        event: '新一代年轻人的生育率和结婚意愿显著降低，社会矛盾加剧，你感到很头疼。',
        grade: 3,
        include: 'EVT?[53312]&AGE>=64',
        exclude: 'EVT?[53313]',
        effect: { SPR: -3, INT: 2 },
    },
...
        id: 53511,
        event: '查了半年，你被开除了公职。',
...
    { id: 983, name: '议事会', description: '你主持了一次最高议事会', grade: 3, condition: 'EVT?[53306]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 984, name: '议事令', description: '你签发了第一道议事令', grade: 3, condition: 'EVT?[53307]', hide: true, opportunity: AchievementOpportunity.Trajectory },
...
    { id: 982, name: '除名', description: '查了半年，你被开除了公职', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

改动后原文（`extensions.ts`）：
```
    // ——— 红传承高位线（53305~53313）———
    // 关键岗位和后半段治国事件都只留给 9332，
    // 1116 的普通人线最高只到科室负责人/借调/闲职。
    // 这是本地小游戏，词只为风味：53306 人大、53307 主席令、53308 出访美国签联合公报，
    // 53310~53313 写治国题材：反腐败、超级大国、思潮渗透、生育率，胜利与代价都配数值。
...
        id: 53306,
        event: '你主持召开了一次全国人民代表大会。',
...
        id: 53307,
        event: '你签发了第一道主席令。',
...
        id: 53310,
        event: '你领导了反腐败斗争，清理了一批地方大员。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53309]&AGE>=58',
        exclude: 'EVT?[53310]',
        effect: { SPR: 3, MNY: 3 },
    },
    {
        id: 53311,
        event: '在你的英明领导下，中国成为世界上唯一的超级大国，形成了以中国为核心的世界和平局面。',
        grade: 3,
        include: 'EVT?[53310]&AGE>=60',
        exclude: 'EVT?[53311]',
        effect: { SPR: 4, MNY: 2 },
    },
    {
        id: 53312,
        event: '你对西方白左思想的渗透感到担忧。',
        grade: 3,
        include: 'EVT?[53311]&AGE>=62',
        exclude: 'EVT?[53312]',
        effect: { SPR: -2 },
    },
    {
        id: 53313,
        event: '新一代年轻人的生育率和结婚意愿显著降低，社会矛盾加剧，你感到很头疼。',
        grade: 3,
        include: 'EVT?[53312]&AGE>=64',
        exclude: 'EVT?[53313]',
        effect: { SPR: -3 },
    },
...
        id: 53511,
        event: '查了半年，你被开除了党籍。',
...
    { id: 983, name: '人大', description: '你主持召开了一次全国人民代表大会', grade: 3, condition: 'EVT?[53306]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 984, name: '主席令', description: '你签发了第一道主席令', grade: 3, condition: 'EVT?[53307]', hide: true, opportunity: AchievementOpportunity.Trajectory },
...
    { id: 982, name: '除名', description: '查了半年，你被开除了党籍', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 12:35 · 新增治国线 53310~53313（红传承后半段）

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户要求再写几个跟治国有关的事件——反腐败清理地方大员、中国成唯一超级大国与世界和平、担忧西方白左思想渗透、年轻人结婚生育意愿下降社会矛盾加剧，并按胜利/代价加减数值。全部按用户给的原文写，不虚构。挂在红传承 53309 之后，只给 9332，逐级进池。原版词条零改动。

改动前原文（`extensions.ts`，53309 之后直接接 53501 官员线）：
```
    {
        id: 53309,
        event: '回国那天，门口站满了人。',
        grade: 3,
        include: 'EVT?[53308]&AGE>=55',
        exclude: 'EVT?[53309]',
        effect: { SPR: 2, CHR: 1 },
    },

    // ——— 官员线（53501~53538）———
```

改动后原文（`extensions.ts`，新增治国线四条）：
```
    {
        id: 53309,
        event: '回国那天，门口站满了人。',
        grade: 3,
        include: 'EVT?[53308]&AGE>=55',
        exclude: 'EVT?[53309]',
        effect: { SPR: 2, CHR: 1 },
    },

    // ——— 治国线（53310~53313）———
    // 红传承线后半段，按用户给的原文写，胜利与代价都配数值。
    // 逐级挂前一级 + 年龄门槛，一年最多一件，不连锁跑完。
    {
        id: 53310,
        event: '你领导了反腐败斗争，清理了一批地方大员。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53309]&AGE>=58',
        exclude: 'EVT?[53310]',
        effect: { SPR: 3, CHR: 1, MNY: -1 },
    },
    {
        id: 53311,
        event: '在你的英明领导下，中国成为世界上唯一的超级大国，形成了以中国为核心的世界和平局面。',
        grade: 3,
        include: 'EVT?[53310]&AGE>=60',
        exclude: 'EVT?[53311]',
        effect: { SPR: 4, CHR: 2, MNY: 2 },
    },
    {
        id: 53312,
        event: '你对西方白左思想的渗透感到担忧。',
        grade: 3,
        include: 'EVT?[53311]&AGE>=62',
        exclude: 'EVT?[53312]',
        effect: { SPR: -2, INT: 1 },
    },
    {
        id: 53313,
        event: '新一代年轻人的生育率和结婚意愿显著降低，社会矛盾加剧，你感到很头疼。',
        grade: 3,
        include: 'EVT?[53312]&AGE>=64',
        exclude: 'EVT?[53313]',
        effect: { SPR: -3, INT: 2 },
    },

    // ——— 官员线（53501~53538）———
```

权重表新增（改动前无，改动后）：
```
    [53309, 2500],
    [53310, 2500],
    [53311, 2500],
    [53312, 2500],
    [53313, 2500],
    [53401, 2500],
```

成就新增（改动前无，改动后）：
```
    { id: 990, name: '反腐败', description: '你领导了反腐败斗争，清理了一批地方大员', grade: 3, condition: 'EVT?[53310]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 991, name: '超级大国', description: '中国成为世界上唯一的超级大国', grade: 3, condition: 'EVT?[53311]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 992, name: '忧心', description: '你对西方白左思想的渗透感到担忧', grade: 3, condition: 'EVT?[53312]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 993, name: '头疼', description: '年轻人不愿结婚生育，社会矛盾加剧', grade: 3, condition: 'EVT?[53313]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 12:26 · 红传承出访事件改为出访美国、签联合公报

改动文件：`packages/data/src/extensions.ts`

为什么改：用户要求把红传承线 53308 的出访对象从虚构「遥远的友邦」写实为美国，并与美国总统签订联合公报。属于外国元首与外交公报的白描剧情，不写现实政治立场。原版词条零改动。

改动前原文（`extensions.ts`）：
```
    // 写法学原版美国线的大场面，但机构、职务、出访对象全部虚构。
...
    {
        id: 53308,
        event: '你出访了一个遥远的友邦。',
        grade: 3,
        include: 'EVT?[53307]&AGE>=52',
        exclude: 'EVT?[53308]',
        effect: { MNY: 2, CHR: 1 },
    },
...
    { id: 989, name: '友邦', description: '你出访了一个遥远的友邦', grade: 3, condition: 'EVT?[53308]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```

改动后原文（`extensions.ts`）：
```
    // 写法学原版美国线的大场面：机构、职务虚构；按用户要求，53308 出访对象写实为美国。
...
    {
        id: 53308,
        event: '你出访了美国，并和美国总统签订了联合公报。',
        grade: 3,
        include: 'EVT?[53307]&AGE>=52',
        exclude: 'EVT?[53308]',
        effect: { MNY: 2, CHR: 1 },
    },
...
    { id: 989, name: '联合公报', description: '你出访了美国，并和美国总统签订了联合公报', grade: 3, condition: 'EVT?[53308]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 12:21 · 社交牛人加成、男女上司分叉、红传承大场面与服务线后果

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户要求——9007「社交牛人」增加每一次升官概率；异性上司线先按男女分叉、文案不同；红传承风味要学美国线的大场面，但按既定边界改成虚构最高议事会/议事令/出访友邦；服务线退休就是领退休金度日，被举报后开除公职、判刑、出狱后世界变化再回归日常。原版词条零改动。

改动前原文（`extensions.ts` 红传承高位 + 官员线 53305~53523）：
```
    // ——— 红传承高位线（53305~53308）———
    // 只写虚构单位与职级，不写现实政治头衔。关键岗位留给 9332，
    // 1116 的普通人线最高只到科室负责人/借调/闲职。
    {
        id: 53305,
        event: '家里给你安排了一个关键岗位。',
        grade: 3,
        include: 'TLT?[9332]&AGE>=28',
        exclude: 'EVT?[53305]',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53306,
        event: '会上没人问你的意见，但都看向你。',
        grade: 3,
        include: 'EVT?[53305]&AGE>=38',
        exclude: 'EVT?[53306]',
        effect: { CHR: 2 },
    },
    {
        id: 53307,
        event: '你成了那个最后拍板的人。',
        grade: 3,
        include: 'EVT?[53306]&AGE>=45',
        exclude: 'EVT?[53307]',
        effect: { MNY: 3, SPR: 2 },
    },
    {
        id: 53308,
        event: '文件递上来，你签了字。',
        grade: 3,
        include: 'EVT?[53307]&AGE>=52',
        exclude: 'EVT?[53308]',
        effect: { MNY: 2, SPR: 1 },
    },

    // ——— 官员线（53501~53523）———
    // 天赋 1116 为人民服务专属，与红的传承无关。
    // 原版 11127 考上公务员是入口；普通人只有三条上升路：
    // 熬资历、送钱、被异性上司赏识。中途会被举报或被伴侣发现，
    // 伴侣原谅和不原谅都掉快乐，只是掉的多少不同。
    // 全程用虚构单位与职级，不写现实政治头衔。
    {
        id: 53501,
        event: '你被分到了基层。',
        grade: 2,
        include: 'TLT?[1116]&EVT?[11127]',
        exclude: 'EVT?[53501]',
        effect: { SPR: 1 },
        branch: [
            { condition: 'MNY>=7', event: 53513 },
            { condition: 'CHR>=8', event: 53516 },
            { condition: 'INT>=7', event: 53502 },
            { condition: 'MNY<7&CHR<8&INT<7', event: 53523 },
        ],
    },
    // 熬资历：最慢，但最干净。每一级挂前一级 + 年龄/属性，逐年进池。
    {
        id: 53502,
        event: '基层两年，你见了不少人。',
        grade: 2,
        include: 'EVT?[53501]&EVT![53513,53516,53523]',
        exclude: 'EVT?[53502]',
        effect: { INT: 1 },
    },
    {
        id: 53503,
        event: '有人问你愿不愿意去更难的地方。',
        grade: 2,
        include: 'EVT?[53502]&AGE>=26',
        exclude: 'EVT?[53503]',
        effect: { SPR: 1 },
    },
    {
        id: 53504,
        event: '你被列进了后备名单。',
        grade: 2,
        include: 'EVT?[53503]&AGE>=30',
        exclude: 'EVT?[53504]',
    },
    {
        id: 53505,
        event: '你熬成了科室负责人。',
        grade: 2,
        include: 'EVT?[53504]&AGE>=35',
        exclude: 'EVT?[53505]',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53506,
        event: '上级单位借调你帮忙。',
        grade: 2,
        include: 'EVT?[53505]&AGE>=45&INT>=9',
        exclude: 'EVT?[53506]',
        effect: { MNY: 1 },
    },
    {
        id: 53507,
        event: '你在借调的岗位上留了下来。',
        grade: 2,
        include: 'EVT?[53506]&AGE>=50',
        exclude: 'EVT?[53507]',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 53508,
        event: '你没等到借调，成了单位里最老的那个人。',
        grade: 2,
        include: 'EVT?[53505]&AGE>=55&EVT![53506]',
        exclude: 'EVT?[53508]',
        effect: { SPR: 1 },
    },
    {
        id: 53509,
        event: '退休那天，单位给你开了个小会。',
        grade: 2,
        include: 'EVT?[53507]&AGE>=58',
        exclude: 'EVT?[53509]',
        effect: { SPR: 2 },
    },
    // 送钱：起步快，旧账也来得快。
    {
        id: 53513,
        event: '你把奖金装进信封，放在桌上。',
        grade: 2,
        include: 'EVT?[53501]&MNY>=7',
        exclude: 'EVT?[53513]',
        effect: { MNY: -2, SPR: -1 },
    },
    {
        id: 53514,
        event: '你被调去了好一点的岗位。',
        grade: 2,
        include: 'EVT?[53513]&AGE>=30',
        exclude: 'EVT?[53514]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53515,
        event: '有人开始翻旧账。',
        grade: 2,
        include: 'EVT?[53514]&AGE>=38',
        exclude: 'EVT?[53515]',
        effect: { SPR: -1 },
    },
    // 上司赏识：不说破，但都知道是怎么回事。
    {
        id: 53516,
        event: '异性上司总在下班后找你谈话。',
        grade: 2,
        include: 'EVT?[53501]&CHR>=8',
        exclude: 'EVT?[53516]',
        effect: { CHR: 1 },
    },
    {
        id: 53517,
        event: '你知道他要看的不是报表。',
        grade: 2,
        include: 'EVT?[53516]&AGE>=28',
        exclude: 'EVT?[53517]',
        effect: { MNY: 1, SPR: -1 },
    },
    {
        id: 53518,
        event: '你被调到了上司身边。',
        grade: 3,
        include: 'EVT?[53517]&AGE>=32',
        exclude: 'EVT?[53518]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53519,
        event: '伴侣看到了那条消息。',
        grade: 2,
        include: 'EVT?[53517]&EVT?[10229,10235,10236,10611,10612,11093,11171]&AGE>=33',
        exclude: 'EVT?[53519]',
        effect: { SPR: -2 },
        branch: [
            { condition: 'CHR>=8', event: 53521 },
            { condition: 'CHR<8', event: 53522 },
        ],
    },
    {
        id: 53521,
        event: '对方说，先别告诉你妈。',
        grade: 1,
        include: 'EVT?[53519]',
        exclude: 'EVT?[53521]',
        effect: { SPR: -1 },
    },
    {
        id: 53522,
        event: '你把手机摔了，谁也没再提。',
        grade: 0,
        include: 'EVT?[53519]',
        exclude: 'EVT?[53522]',
        effect: { SPR: -3, CHR: -1 },
    },
    // 举报：送钱与上司赏识两条捷径共用，都是真风险，不是冤枉。
    {
        id: 53510,
        event: '有人举报了你。',
        grade: 2,
        include: '(EVT?[53514]|EVT?[53517])&AGE>=40',
        exclude: 'EVT?[53510]',
        effect: { SPR: -2 },
    },
    {
        id: 53511,
        event: '查了半年，有些事说不清。',
        grade: 2,
        include: 'EVT?[53510]',
        exclude: 'EVT?[53511]',
        effect: { SPR: -3, MNY: -2, CHR: -1 },
    },
    {
        id: 53512,
        event: '你被调去了清闲岗位。',
        grade: 1,
        include: 'EVT?[53511]',
        exclude: 'EVT?[53512]',
        effect: { SPR: -2, MNY: -2 },
    },
    // 没本钱也没门路：留在原地，也是一种现实。
    {
        id: 53523,
        event: '你在基层一待就是十年。',
        grade: 1,
        include: 'EVT?[53501]&MNY<7&CHR<8&INT<7',
        exclude: 'EVT?[53523]',
        effect: { SPR: -1 },
    },
]
```

改动后原文（`extensions.ts` 红传承高位 + 官员线 53305~53538）：
```
    // ——— 红传承高位线（53305~53309）———
    // 只写虚构单位与职级，不写现实政治头衔。关键岗位留给 9332，
    // 1116 的普通人线最高只到科室负责人/借调/闲职。
    // 写法学原版美国线的大场面，但机构、职务、出访对象全部虚构。
    {
        id: 53305,
        event: '家里给你安排了一个关键岗位。',
        grade: 3,
        include: 'TLT?[9332]&AGE>=28',
        exclude: 'EVT?[53305]',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53306,
        event: '你主持了一次最高议事会。',
        grade: 3,
        include: 'EVT?[53305]&AGE>=38',
        exclude: 'EVT?[53306]',
        effect: { CHR: 2 },
    },
    {
        id: 53307,
        event: '你签发了第一道议事令。',
        grade: 3,
        include: 'EVT?[53306]&AGE>=45',
        exclude: 'EVT?[53307]',
        effect: { MNY: 3, SPR: 2 },
    },
    {
        id: 53308,
        event: '你出访了一个遥远的友邦。',
        grade: 3,
        include: 'EVT?[53307]&AGE>=52',
        exclude: 'EVT?[53308]',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53309,
        event: '回国那天，门口站满了人。',
        grade: 3,
        include: 'EVT?[53308]&AGE>=55',
        exclude: 'EVT?[53309]',
        effect: { SPR: 2, CHR: 1 },
    },

    // ——— 官员线（53501~53538）———
    // 天赋 1116 为人民服务专属，与红的传承无关。
    // 原版 11127 考上公务员是入口；普通人只有三条上升路：
    // 熬资历、送钱、被异性上司赏识。中途会被举报或被伴侣发现，
    // 伴侣原谅和不原谅都掉快乐，只是掉的多少不同。
    // 全程用虚构单位与职级，不写现实政治头衔。
    // 9007 社交牛人给每次升官一个高权重副本，普通版本在天赋命中时退出。
    {
        id: 53501,
        event: '你被分到了基层。',
        grade: 2,
        include: 'TLT?[1116]&EVT?[11127]',
        exclude: 'EVT?[53501]',
        effect: { SPR: 1 },
        branch: [
            { condition: 'MNY>=7', event: 53513 },
            { condition: 'CHR>=8&EVT?[10001]', event: 53516 },
            { condition: 'CHR>=8&EVT?[10002]', event: 53537 },
            { condition: 'INT>=7', event: 53502 },
            { condition: 'MNY<7&CHR<8&INT<7', event: 53523 },
        ],
    },
    // 熬资历：最慢，但最干净。每一级挂前一级 + 年龄/属性，逐年进池。
    {
        id: 53502,
        event: '基层两年，你见了不少人。',
        grade: 2,
        include: 'EVT?[53501]&EVT![53513,53516,53523,53537]',
        exclude: 'EVT?[53502]',
        effect: { INT: 1 },
    },
    {
        id: 53503,
        event: '有人问你愿不愿意去更难的地方。',
        grade: 2,
        include: 'EVT?[53502]&AGE>=26',
        exclude: 'EVT?[53503]',
        effect: { SPR: 1 },
    },
    {
        id: 53504,
        event: '你被列进了后备名单。',
        grade: 2,
        include: 'EVT?[53503]&AGE>=30',
        exclude: 'EVT?[53504]',
    },
    {
        id: 53505,
        event: '你熬成了科室负责人。',
        grade: 2,
        include: 'EVT?[53504]&AGE>=35',
        exclude: 'EVT?[53505]|TLT?[9007]',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53506,
        event: '上级单位借调你帮忙。',
        grade: 2,
        include: 'EVT?[53505,53531]&AGE>=45&INT>=9',
        exclude: 'EVT?[53506]|TLT?[9007]',
        effect: { MNY: 1 },
    },
    {
        id: 53507,
        event: '你在借调的岗位上留了下来。',
        grade: 2,
        include: 'EVT?[53506,53532]&AGE>=50',
        exclude: 'EVT?[53507]|TLT?[9007]',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 53508,
        event: '你没等到借调，成了单位里最老的那个人。',
        grade: 2,
        include: 'EVT?[53505,53531]&AGE>=55&EVT![53506,53532]',
        exclude: 'EVT?[53508]',
        effect: { SPR: 1 },
    },
    {
        id: 53509,
        event: '你领着退休金，日子一天天过。',
        grade: 2,
        include: 'EVT?[53507,53533]&AGE>=58',
        exclude: 'EVT?[53509]|TLT?[9007]',
        effect: { SPR: 2 },
    },
    {
        id: 53526,
        event: '世界变得很快，你只看得懂新闻标题。',
        grade: 1,
        include: 'EVT?[53509,53534]&AGE>=65',
        exclude: 'EVT?[53526]',
        effect: { SPR: 1 },
    },
    // 送钱：起步快，旧账也来得快。
    {
        id: 53513,
        event: '你把奖金装进信封，放在桌上。',
        grade: 2,
        include: 'EVT?[53501]&MNY>=7',
        exclude: 'EVT?[53513]',
        effect: { MNY: -2, SPR: -1 },
    },
    {
        id: 53514,
        event: '你被调去了好一点的岗位。',
        grade: 2,
        include: 'EVT?[53513]&AGE>=30',
        exclude: 'EVT?[53514]|TLT?[9007]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53515,
        event: '有人开始翻旧账。',
        grade: 2,
        include: 'EVT?[53514,53535]&AGE>=38',
        exclude: 'EVT?[53515]',
        effect: { SPR: -1 },
    },
    // 上司赏识：先看男女，上司性别相反，文案也分开写。
    {
        id: 53516,
        event: '女上司总在下班后找你谈话。',
        grade: 2,
        include: 'EVT?[53501]&CHR>=8&EVT?[10001]',
        exclude: 'EVT?[53516]',
        effect: { CHR: 1 },
    },
    {
        id: 53537,
        event: '男上司总在下班后找你谈话。',
        grade: 2,
        include: 'EVT?[53501]&CHR>=8&EVT?[10002]',
        exclude: 'EVT?[53537]',
        effect: { CHR: 1 },
    },
    {
        id: 53517,
        event: '你知道她要看的不是报表。',
        grade: 2,
        include: 'EVT?[53516]&AGE>=28',
        exclude: 'EVT?[53517]',
        effect: { MNY: 1, SPR: -1 },
    },
    {
        id: 53538,
        event: '你知道他要看的不是报表。',
        grade: 2,
        include: 'EVT?[53537]&AGE>=28',
        exclude: 'EVT?[53538]',
        effect: { MNY: 1, SPR: -1 },
    },
    {
        id: 53518,
        event: '你被调到了上司身边。',
        grade: 3,
        include: 'EVT?[53517,53538]&AGE>=32',
        exclude: 'EVT?[53518]|TLT?[9007]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53519,
        event: '伴侣看到了那条消息。',
        grade: 2,
        include: 'EVT?[53517,53538]&EVT?[10229,10235,10236,10611,10612,11093,11171]&AGE>=33',
        exclude: 'EVT?[53519]',
        effect: { SPR: -2 },
        branch: [
            { condition: 'CHR>=8', event: 53521 },
            { condition: 'CHR<8', event: 53522 },
        ],
    },
    {
        id: 53521,
        event: '对方说，先别告诉你妈。',
        grade: 1,
        include: 'EVT?[53519]',
        exclude: 'EVT?[53521]',
        effect: { SPR: -1 },
    },
    {
        id: 53522,
        event: '你把手机摔了，谁也没再提。',
        grade: 0,
        include: 'EVT?[53519]',
        exclude: 'EVT?[53522]',
        effect: { SPR: -3, CHR: -1 },
    },
    // 举报：送钱与上司赏识两条捷径共用，都是真风险，不是冤枉。
    {
        id: 53510,
        event: '有人举报了你。',
        grade: 2,
        include: '(EVT?[53514,53535]|EVT?[53517,53538])&AGE>=40',
        exclude: 'EVT?[53510]',
        effect: { SPR: -2 },
    },
    {
        id: 53511,
        event: '查了半年，你被开除了公职。',
        grade: 2,
        include: 'EVT?[53510]',
        exclude: 'EVT?[53511]',
        effect: { SPR: -3, MNY: -2, CHR: -2 },
    },
    {
        id: 53512,
        event: '你被判了两年。',
        grade: 1,
        include: 'EVT?[53511]',
        exclude: 'EVT?[53512]',
        effect: { SPR: -2, MNY: -2 },
    },
    {
        id: 53524,
        event: '你出来了，街上的招牌换了一批。',
        grade: 1,
        include: 'EVT?[53512]',
        exclude: 'EVT?[53524]',
        effect: { SPR: 1 },
    },
    {
        id: 53525,
        event: '你找了份工作，日子又和从前一样。',
        grade: 1,
        include: 'EVT?[53524]',
        exclude: 'EVT?[53525]',
    },
    // 没本钱也没门路：留在原地，也是一种现实。
    {
        id: 53523,
        event: '你在基层一待就是十年。',
        grade: 1,
        include: 'EVT?[53501]&MNY<7&CHR<8&INT<7',
        exclude: 'EVT?[53523]',
        effect: { SPR: -1 },
    },
    // 社交牛人副本：每次升官都多一条高权重事件，普通版在天赋命中时不进池。
    {
        id: 53531,
        event: '你熬成了科室负责人。',
        grade: 2,
        include: 'EVT?[53504]&AGE>=35&TLT?[9007]',
        exclude: 'EVT?[53531,53505]',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53532,
        event: '上级单位借调你帮忙。',
        grade: 2,
        include: 'EVT?[53505,53531]&AGE>=45&INT>=9&TLT?[9007]',
        exclude: 'EVT?[53532,53506]',
        effect: { MNY: 1 },
    },
    {
        id: 53533,
        event: '你在借调的岗位上留了下来。',
        grade: 2,
        include: 'EVT?[53506,53532]&AGE>=50&TLT?[9007]',
        exclude: 'EVT?[53533,53507]',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 53534,
        event: '你领着退休金，日子一天天过。',
        grade: 2,
        include: 'EVT?[53507,53533]&AGE>=58&TLT?[9007]',
        exclude: 'EVT?[53534,53509]',
        effect: { SPR: 2 },
    },
    {
        id: 53535,
        event: '你被调去了好一点的岗位。',
        grade: 2,
        include: 'EVT?[53513]&AGE>=30&TLT?[9007]',
        exclude: 'EVT?[53535,53514]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53536,
        event: '你被调到了上司身边。',
        grade: 3,
        include: 'EVT?[53517,53538]&AGE>=32&TLT?[9007]',
        exclude: 'EVT?[53536,53518]',
        effect: { MNY: 2, SPR: -1 },
    },
]
```

改动前原文（权重表相关行）：
```
    [53305, 2500],
    [53306, 2500],
    [53307, 2500],
    [53308, 2500],
```
```
    [53501, 2500],
    [53502, 2500],
    [53503, 2500],
    [53504, 2500],
    [53505, 2500],
    [53506, 2500],
    [53507, 2500],
    [53508, 2500],
    [53509, 2500],
    [53510, 2500],
    [53511, 2500],
    [53512, 2500],
    [53513, 2500],
    [53514, 2500],
    [53515, 2500],
    [53516, 2500],
    [53517, 2500],
    [53518, 2500],
    [53519, 2500],
    [53521, 2500],
    [53522, 2500],
    [53523, 2500],
```

改动后原文（权重表相关行）：
```
    [53305, 2500],
    [53306, 2500],
    [53307, 2500],
    [53308, 2500],
    [53309, 2500],
```
```
    [53501, 2500],
    [53502, 2500],
    [53503, 2500],
    [53504, 2500],
    [53505, 2500],
    [53506, 2500],
    [53507, 2500],
    [53508, 2500],
    [53509, 2500],
    [53510, 2500],
    [53511, 2500],
    [53512, 2500],
    [53513, 2500],
    [53514, 2500],
    [53515, 2500],
    [53516, 2500],
    [53517, 2500],
    [53518, 2500],
    [53519, 2500],
    [53521, 2500],
    [53522, 2500],
    [53523, 2500],
    [53524, 2500],
    [53525, 2500],
    [53526, 2500],
    [53537, 2500],
    [53538, 2500],
    // 9007 社交牛人：升官副本权重 7500，普通版本 2500 且天赋命中时退出。
    [53531, 7500],
    [53532, 7500],
    [53533, 7500],
    [53534, 7500],
    [53535, 7500],
    [53536, 7500],
```

改动前原文（成就表相关行）：
```
    // 红传承高位只给 9332；1116 普通人最高只到虚构的科室负责人/借调/闲职。
    { id: 983, name: '关键岗位', description: '家里给你安排了一个关键岗位', grade: 3, condition: 'EVT?[53305]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 984, name: '拍板', description: '你成了那个最后拍板的人', grade: 3, condition: 'EVT?[53307]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    // 官员线：为人民服务专属，三条上升路各有代价；举报是风险，不是冤枉。
    { id: 980, name: '熬出头', description: '你熬成了科室负责人', grade: 2, condition: 'EVT?[53505]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 981, name: '借调', description: '上级单位借调你帮忙', grade: 2, condition: 'EVT?[53506]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 982, name: '查实', description: '查了半年，有些事说不清', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 985, name: '信封', description: '你把奖金装进信封，放在桌上', grade: 1, condition: 'EVT?[53513]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 986, name: '当然选择原谅TA', description: '对方说，先别告诉你妈', grade: 1, condition: 'EVT?[53521]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 987, name: '崩', description: '你把手机摔了，谁也没再提', grade: 0, condition: 'EVT?[53522]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

改动后原文（成就表相关行）：
```
    // 红传承高位只给 9332；1116 普通人最高只到虚构的科室负责人/借调/闲职。
    { id: 983, name: '议事会', description: '你主持了一次最高议事会', grade: 3, condition: 'EVT?[53306]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 984, name: '议事令', description: '你签发了第一道议事令', grade: 3, condition: 'EVT?[53307]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 989, name: '友邦', description: '你出访了一个遥远的友邦', grade: 3, condition: 'EVT?[53308]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    // 官员线：为人民服务专属，三条上升路各有代价；举报是风险，不是冤枉。
    // 980/981 同时认社交牛人副本 53531/53532，否则抽到 9007 反而拿不到成就。
    { id: 980, name: '熬出头', description: '你熬成了科室负责人', grade: 2, condition: 'EVT?[53505,53531]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 981, name: '借调', description: '上级单位借调你帮忙', grade: 2, condition: 'EVT?[53506,53532]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 982, name: '除名', description: '查了半年，你被开除了公职', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 985, name: '信封', description: '你把奖金装进信封，放在桌上', grade: 1, condition: 'EVT?[53513]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 986, name: '当然选择原谅TA', description: '对方说，先别告诉你妈', grade: 1, condition: 'EVT?[53521]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 987, name: '崩', description: '你把手机摔了，谁也没再提', grade: 0, condition: 'EVT?[53522]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 988, name: '世道变了', description: '你出来了，街上的招牌换了一批', grade: 1, condition: 'EVT?[53524]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 12:10 · 官员线改写：1116 普通人三路，红传承保留高位

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

为什么改：用户纠正——现实政治头衔和红二代占位不能套在普通人 1116 身上。1116 只能靠熬资历、送钱、异性上司赏识三条路；中途可能被举报或被伴侣发现，伴侣原谅和不原谅都掉快乐。关键岗位留给 9332 红的传承。原版词条零改动；全部职务改成虚构单位与职级。

改动前原文（`extensions.ts` 官员线 53501~53512）：
```
    // ——— 官员线（53501~53512）———
    // 天赋 1116 为人民服务专属，与红的传承无关（用户明确）。
    // 原版 11127 考上公务员是入口，升官链走 attribute + 年龄自动判定，
    // 落马分叉写的是被陷害、暗算，不是真受贿。
    // 每级结果是 NoRandom，由上一级 branch 触发；条件不满足就止步本级。
    {
        id: 53501,
        event: '你被分到了基层。',
        grade: 2,
        include: 'TLT?[1116]&EVT?[11127]',
        exclude: 'EVT?[53501]',
        effect: { SPR: 1 },
        branch: [
            { condition: 'INT>=7&CHR>=6', event: 53502 },
            { condition: 'INT<7|CHR<6', event: 53510 },
        ],
    },
    // 升迁链每一级都是可抽事件：include 挂前一级 + 年龄/属性门槛，
    // exclude 靠自己 ID 防止重复。这样一年最多升一级，逐级推进。
    // 不用 branch 连锁——那会在同一年把整条链一次跑完。
    {
        id: 53502,
        event: '基层两年，你见过不少人。',
        grade: 2,
        include: 'EVT?[53501]',
        exclude: 'EVT?[53502]',
        effect: { INT: 1 },
    },
    {
        id: 53503,
        event: '有人问你愿不愿意去更难的地方。',
        grade: 2,
        include: 'EVT?[53502]&AGE>=26',
        exclude: 'EVT?[53503]',
        effect: { SPR: 1 },
    },
    {
        id: 53504,
        event: '你被列进了后备名单。',
        grade: 2,
        include: 'EVT?[53503]&AGE>=28',
        exclude: 'EVT?[53504]',
    },
    {
        id: 53505,
        event: '你当上了镇党委书记。',
        grade: 2,
        include: 'EVT?[53504]&AGE>=30',
        exclude: 'EVT?[53505]',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53506,
        event: '你进了县委班子。',
        grade: 2,
        include: 'EVT?[53505]&AGE>=38&INT>=9',
        exclude: 'EVT?[53506]',
        effect: { MNY: 2 },
    },
    {
        id: 53507,
        event: '你当上了市委书记。',
        grade: 3,
        include: 'EVT?[53506]&AGE>=45&CHR>=8',
        exclude: 'EVT?[53507]',
        effect: { MNY: 3, SPR: 1 },
    },
    {
        id: 53508,
        event: '你当上了省委书记。',
        grade: 3,
        include: 'EVT?[53507]&AGE>=52&MNY>=10',
        exclude: 'EVT?[53508]',
        effect: { MNY: 3 },
    },
    {
        id: 53509,
        event: '你当选了主席。',
        grade: 3,
        include: 'EVT?[53508]&AGE>=58&INT>=12&CHR>=10',
        exclude: 'EVT?[53509]',
        effect: { MNY: 5, SPR: 3 },
    },
    {
        id: 53510,
        event: '有人举报了你。',
        grade: 2,
        include: 'EVT?[53501]',
        exclude: 'EVT?[53510]',
        effect: { SPR: -2 },
    },
    {
        id: 53511,
        event: '查了半年，是有人暗算你。',
        grade: 2,
        include: 'EVT?[53510]',
        exclude: 'EVT?[53511]',
        effect: { SPR: -3, CHR: -1 },
    },
    {
        id: 53512,
        event: '你被调去了清闲岗位。',
        grade: 1,
        include: 'EVT?[53511]',
        exclude: 'EVT?[53512]',
        effect: { SPR: -2, MNY: -2 },
    },
]
```

改动前原文（权重表相关行）：
```
    // 红传承系只在 TLT?[9332] 命中时进池，不稀释别人。
    // 红档本就极稀有且绑定天龙人，权重给足，抽到就能看见线。
    [53301, 2500],
    [53302, 2500],
    [53303, 2500],
    [53304, 2500],
    [53401, 2500],
```
```
    // 官员线入口只在 TLT?[1116] + 考上公务员后命中。
    // 53501 一次性分叉到升迁线(53502)或陷害线(53510)，之后每级靠
    // include 挂前一级 + 年龄门槛逐年进池，一年最多升一级。
    // 两条线权重相同，所以升官和被陷害各约一半——用户要的分叉。
    [53501, 2500],
    [53502, 2500],
    [53503, 2500],
    [53504, 2500],
    [53505, 2500],
    [53506, 2500],
    [53507, 2500],
    [53508, 2500],
    [53509, 2500],
    [53510, 2500],
    [53511, 2500],
    [53512, 2500],
```

改动前原文（成就表相关行）：
```
    // 官员线：为人民服务专属，升到顶是主席，被陷害是另一条分叉。
    { id: 980, name: '书记', description: '你当上了镇党委书记', grade: 2, condition: 'EVT?[53505]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 981, name: '主席', description: '你当选了主席', grade: 3, condition: 'EVT?[53509]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 982, name: '暗算', description: '查了半年，是有人害你', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

改动后原文（`extensions.ts` 红传承高位 53305~53308 + 官员线 53501~53523）：
```
    // ——— 红传承高位线（53305~53308）———
    // 只写虚构单位与职级，不写现实政治头衔。关键岗位留给 9332，
    // 1116 的普通人线最高只到科室负责人/借调/闲职。
    {
        id: 53305,
        event: '家里给你安排了一个关键岗位。',
        grade: 3,
        include: 'TLT?[9332]&AGE>=28',
        exclude: 'EVT?[53305]',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53306,
        event: '会上没人问你的意见，但都看向你。',
        grade: 3,
        include: 'EVT?[53305]&AGE>=38',
        exclude: 'EVT?[53306]',
        effect: { CHR: 2 },
    },
    {
        id: 53307,
        event: '你成了那个最后拍板的人。',
        grade: 3,
        include: 'EVT?[53306]&AGE>=45',
        exclude: 'EVT?[53307]',
        effect: { MNY: 3, SPR: 2 },
    },
    {
        id: 53308,
        event: '文件递上来，你签了字。',
        grade: 3,
        include: 'EVT?[53307]&AGE>=52',
        exclude: 'EVT?[53308]',
        effect: { MNY: 2, SPR: 1 },
    },

    // ——— 官员线（53501~53523）———
    // 天赋 1116 为人民服务专属，与红的传承无关。
    // 原版 11127 考上公务员是入口；普通人只有三条上升路：
    // 熬资历、送钱、被异性上司赏识。中途会被举报或被伴侣发现，
    // 伴侣原谅和不原谅都掉快乐，只是掉的多少不同。
    // 全程用虚构单位与职级，不写现实政治头衔。
    {
        id: 53501,
        event: '你被分到了基层。',
        grade: 2,
        include: 'TLT?[1116]&EVT?[11127]',
        exclude: 'EVT?[53501]',
        effect: { SPR: 1 },
        branch: [
            { condition: 'MNY>=7', event: 53513 },
            { condition: 'CHR>=8', event: 53516 },
            { condition: 'INT>=7', event: 53502 },
            { condition: 'MNY<7&CHR<8&INT<7', event: 53523 },
        ],
    },
    // 熬资历：最慢，但最干净。每一级挂前一级 + 年龄/属性，逐年进池。
    {
        id: 53502,
        event: '基层两年，你见了不少人。',
        grade: 2,
        include: 'EVT?[53501]&EVT![53513,53516,53523]',
        exclude: 'EVT?[53502]',
        effect: { INT: 1 },
    },
    {
        id: 53503,
        event: '有人问你愿不愿意去更难的地方。',
        grade: 2,
        include: 'EVT?[53502]&AGE>=26',
        exclude: 'EVT?[53503]',
        effect: { SPR: 1 },
    },
    {
        id: 53504,
        event: '你被列进了后备名单。',
        grade: 2,
        include: 'EVT?[53503]&AGE>=30',
        exclude: 'EVT?[53504]',
    },
    {
        id: 53505,
        event: '你熬成了科室负责人。',
        grade: 2,
        include: 'EVT?[53504]&AGE>=35',
        exclude: 'EVT?[53505]',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53506,
        event: '上级单位借调你帮忙。',
        grade: 2,
        include: 'EVT?[53505]&AGE>=45&INT>=9',
        exclude: 'EVT?[53506]',
        effect: { MNY: 1 },
    },
    {
        id: 53507,
        event: '你在借调的岗位上留了下来。',
        grade: 2,
        include: 'EVT?[53506]&AGE>=50',
        exclude: 'EVT?[53507]',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 53508,
        event: '你没等到借调，成了单位里最老的那个人。',
        grade: 2,
        include: 'EVT?[53505]&AGE>=55&EVT![53506]',
        exclude: 'EVT?[53508]',
        effect: { SPR: 1 },
    },
    {
        id: 53509,
        event: '退休那天，单位给你开了个小会。',
        grade: 2,
        include: 'EVT?[53507]&AGE>=58',
        exclude: 'EVT?[53509]',
        effect: { SPR: 2 },
    },
    // 送钱：起步快，旧账也来得快。
    {
        id: 53513,
        event: '你把奖金装进信封，放在桌上。',
        grade: 2,
        include: 'EVT?[53501]&MNY>=7',
        exclude: 'EVT?[53513]',
        effect: { MNY: -2, SPR: -1 },
    },
    {
        id: 53514,
        event: '你被调去了好一点的岗位。',
        grade: 2,
        include: 'EVT?[53513]&AGE>=30',
        exclude: 'EVT?[53514]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53515,
        event: '有人开始翻旧账。',
        grade: 2,
        include: 'EVT?[53514]&AGE>=38',
        exclude: 'EVT?[53515]',
        effect: { SPR: -1 },
    },
    // 上司赏识：不说破，但都知道是怎么回事。
    {
        id: 53516,
        event: '异性上司总在下班后找你谈话。',
        grade: 2,
        include: 'EVT?[53501]&CHR>=8',
        exclude: 'EVT?[53516]',
        effect: { CHR: 1 },
    },
    {
        id: 53517,
        event: '你知道他要看的不是报表。',
        grade: 2,
        include: 'EVT?[53516]&AGE>=28',
        exclude: 'EVT?[53517]',
        effect: { MNY: 1, SPR: -1 },
    },
    {
        id: 53518,
        event: '你被调到了上司身边。',
        grade: 3,
        include: 'EVT?[53517]&AGE>=32',
        exclude: 'EVT?[53518]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53519,
        event: '伴侣看到了那条消息。',
        grade: 2,
        include: 'EVT?[53517]&EVT?[10229,10235,10236,10611,10612,11093,11171]&AGE>=33',
        exclude: 'EVT?[53519]',
        effect: { SPR: -2 },
        branch: [
            { condition: 'CHR>=8', event: 53521 },
            { condition: 'CHR<8', event: 53522 },
        ],
    },
    {
        id: 53521,
        event: '对方说，先别告诉你妈。',
        grade: 1,
        include: 'EVT?[53519]',
        exclude: 'EVT?[53521]',
        effect: { SPR: -1 },
    },
    {
        id: 53522,
        event: '你把手机摔了，谁也没再提。',
        grade: 0,
        include: 'EVT?[53519]',
        exclude: 'EVT?[53522]',
        effect: { SPR: -3, CHR: -1 },
    },
    // 举报：送钱与上司赏识两条捷径共用，都是真风险，不是冤枉。
    {
        id: 53510,
        event: '有人举报了你。',
        grade: 2,
        include: '(EVT?[53514]|EVT?[53517])&AGE>=40',
        exclude: 'EVT?[53510]',
        effect: { SPR: -2 },
    },
    {
        id: 53511,
        event: '查了半年，有些事说不清。',
        grade: 2,
        include: 'EVT?[53510]',
        exclude: 'EVT?[53511]',
        effect: { SPR: -3, MNY: -2, CHR: -1 },
    },
    {
        id: 53512,
        event: '你被调去了清闲岗位。',
        grade: 1,
        include: 'EVT?[53511]',
        exclude: 'EVT?[53512]',
        effect: { SPR: -2, MNY: -2 },
    },
    // 没本钱也没门路：留在原地，也是一种现实。
    {
        id: 53523,
        event: '你在基层一待就是十年。',
        grade: 1,
        include: 'EVT?[53501]&MNY<7&CHR<8&INT<7',
        exclude: 'EVT?[53523]',
        effect: { SPR: -1 },
    },
]
```

改动后原文（权重表相关行）：
```
    // 红传承系只在 TLT?[9332] 命中时进池，不稀释别人。
    // 红档本就极稀有且绑定天龙人，权重给足，抽到就能看见线。
    [53301, 2500],
    [53302, 2500],
    [53303, 2500],
    [53304, 2500],
    [53305, 2500],
    [53306, 2500],
    [53307, 2500],
    [53308, 2500],
    [53401, 2500],
```
```
    // 官员线入口只在 TLT?[1116] + 考上公务员后命中。
    // 53501 一次性分叉到熬资历(53502)/送钱(53513)/上司赏识(53516)/留在基层(53523)。
    // 之后每级靠 include 挂前一级 + 年龄门槛逐年进池，一年最多升一级。
    // 所有事件都只在天赋命中或前一级达成后进池，不稀释公共事件池。
    [53501, 2500],
    [53502, 2500],
    [53503, 2500],
    [53504, 2500],
    [53505, 2500],
    [53506, 2500],
    [53507, 2500],
    [53508, 2500],
    [53509, 2500],
    [53510, 2500],
    [53511, 2500],
    [53512, 2500],
    [53513, 2500],
    [53514, 2500],
    [53515, 2500],
    [53516, 2500],
    [53517, 2500],
    [53518, 2500],
    [53519, 2500],
    [53521, 2500],
    [53522, 2500],
    [53523, 2500],
```

改动后原文（成就表相关行）：
```
    // 红传承高位只给 9332；1116 普通人最高只到虚构的科室负责人/借调/闲职。
    { id: 983, name: '关键岗位', description: '家里给你安排了一个关键岗位', grade: 3, condition: 'EVT?[53305]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 984, name: '拍板', description: '你成了那个最后拍板的人', grade: 3, condition: 'EVT?[53307]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    // 官员线：为人民服务专属，三条上升路各有代价；举报是风险，不是冤枉。
    { id: 980, name: '熬出头', description: '你熬成了科室负责人', grade: 2, condition: 'EVT?[53505]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 981, name: '借调', description: '上级单位借调你帮忙', grade: 2, condition: 'EVT?[53506]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 982, name: '查实', description: '查了半年，有些事说不清', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 985, name: '信封', description: '你把奖金装进信封，放在桌上', grade: 1, condition: 'EVT?[53513]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 986, name: '当然选择原谅TA', description: '对方说，先别告诉你妈', grade: 1, condition: 'EVT?[53521]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 987, name: '崩', description: '你把手机摔了，谁也没再提', grade: 0, condition: 'EVT?[53522]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

## 2026-12-05 11:58 · 红的传承（绑定天龙人）、王炸线、1116 官员线

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`

用户要求：加一个快乐+5 的红档天赋「红的传承」，描述红二代；抽到它天龙人必定一起出现（王炸）；王炸线事件 10 条以上；双语幼儿园别丢；官员线单独给天赋 1116「为人民服务」拓展，升官到党委书记、主席，落马分叉写被陷害、暗算。原版词条零改动。

**新增天赋（绑定用现成 replacement 机制，抽到 9332 自动补 1010）**
```
（原本无 9332，9331 之后直接是 ]）
{ id: 9332, name: '红的传承', description: '快乐+5。家里有些事，不必说得太明白', grade: 3, max: 1, effect: { SPR: 5 }, replacement: { talent: [[1010, 1]] }, exclude: [1012, 1013, 1014] },
```

**新增事件：红传承单独线 53301~53304（只挂 TLT?[9332]）**
```
{ id: 53301, event: '你从小就知道，有些事不用问。', grade: 1, include: 'TLT?[9332]&AGE>=4&AGE<12', exclude: 'EVT?[53301]', effect: { SPR: 1 } },
{ id: 53302, event: '大人带你见过一次世面。你没看懂，但记住了。', grade: 1, include: 'TLT?[9332]&AGE>=12&AGE<18', exclude: 'EVT?[53302]', effect: { CHR: 1 } },
{ id: 53303, event: '同学家里是做什么的，你一眼就看得出来。', grade: 1, include: 'TLT?[9332]&AGE>=12&AGE<22', exclude: 'EVT?[53303]', effect: { INT: 1 } },
{ id: 53304, event: '家里的事，你从不往外说。', grade: 2, include: 'TLT?[9332]&AGE>=18', exclude: 'EVT?[53304]', effect: { SPR: 1 } },
```

**新增事件：王炸线 53401~53412（TLT?[9332]&TLT?[1010] 双钥匙，接双语幼儿园 10822 / 人大附中 10946）**
```
{ id: 53401, event: '双语幼儿园的学费单，你一次都没见过。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&EVT?[10822]&AGE>=4&AGE<12', exclude: 'EVT?[53401]', effect: { SPR: 2 } },
{ id: 53402, event: '园长记得你的名字，也记得你家里人的名字。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&AGE>=4&AGE<12', exclude: 'EVT?[53402]', effect: { CHR: 1 } },
{ id: 53403, event: '你的同桌家里，也认识你家里人。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&AGE>=12&AGE<18', exclude: 'EVT?[53403]', effect: { CHR: 1 } },
{ id: 53404, event: '老师问你长大想做什么。你说没想过。', grade: 1, include: 'TLT?[9332]&TLT?[1010]&AGE>=12&AGE<18', exclude: 'EVT?[53404]', effect: { SPR: 1 } },
{ id: 53405, event: '学校组织参观。你以前来过。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&AGE>=12&AGE<18', exclude: 'EVT?[53405]', effect: { INT: 1 } },
{ id: 53406, event: '有人想把孩子调到你那个班。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&AGE>=12&AGE<18', exclude: 'EVT?[53406]', effect: { MNY: 1 } },
{ id: 53407, event: '你的分数够了，家里也够。', grade: 3, include: 'TLT?[9332]&TLT?[1010]&EVT?[10946]', exclude: 'EVT?[53407]', effect: { INT: 2 }, postEvent: '你进了人大附中，跟当年一样。' },
{ id: 53408, event: '填志愿那天，没人催你。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&AGE>=18&AGE<25', exclude: 'EVT?[53408]', effect: { SPR: 1 } },
{ id: 53409, event: '第一份工作，家里没问你。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&AGE>=22', exclude: 'EVT?[53409]', effect: { MNY: 2 } },
{ id: 53410, event: '同事管你叫某哥。你没纠正。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&AGE>=22', exclude: 'EVT?[53410]', effect: { CHR: 1 } },
{ id: 53411, event: '相亲对象家里，跟你家是世交。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&AGE>=25&AGE<40', exclude: 'EVT?[53411]', effect: { CHR: 1, SPR: 1 } },
{ id: 53412, event: '孩子在最好的学校读书，跟当年的你一样。', grade: 2, include: 'TLT?[9332]&TLT?[1010]&AGE>=40&EVT?[10268,10269,10272,11240,10621]', exclude: 'EVT?[53412]', effect: { SPR: 2 } },
```

**新增事件：1116 官员线 53501~53512（升官到主席 / 被陷害两路）**
```
{ id: 53501, event: '你被分到了基层。', grade: 2, include: 'TLT?[1116]&EVT?[11127]', exclude: 'EVT?[53501]', effect: { SPR: 1 }, branch: [{ condition: 'INT>=7&CHR>=6', event: 53502 }, { condition: 'INT<7|CHR<6', event: 53510 }] },
{ id: 53502, event: '基层两年，你见过不少人。', grade: 2, include: 'EVT?[53501]', exclude: 'EVT?[53502]', effect: { INT: 1 } },
{ id: 53503, event: '有人问你愿不愿意去更难的地方。', grade: 2, include: 'EVT?[53502]&AGE>=26', exclude: 'EVT?[53503]', effect: { SPR: 1 } },
{ id: 53504, event: '你被列进了后备名单。', grade: 2, include: 'EVT?[53503]&AGE>=28', exclude: 'EVT?[53504]' },
{ id: 53505, event: '你当上了镇党委书记。', grade: 2, include: 'EVT?[53504]&AGE>=30', exclude: 'EVT?[53505]', effect: { MNY: 2, SPR: 1 } },
{ id: 53506, event: '你进了县委班子。', grade: 2, include: 'EVT?[53505]&AGE>=38&INT>=9', exclude: 'EVT?[53506]', effect: { MNY: 2 } },
{ id: 53507, event: '你当上了市委书记。', grade: 3, include: 'EVT?[53506]&AGE>=45&CHR>=8', exclude: 'EVT?[53507]', effect: { MNY: 3, SPR: 1 } },
{ id: 53508, event: '你当上了省委书记。', grade: 3, include: 'EVT?[53507]&AGE>=52&MNY>=10', exclude: 'EVT?[53508]', effect: { MNY: 3 } },
{ id: 53509, event: '你当选了主席。', grade: 3, include: 'EVT?[53508]&AGE>=58&INT>=12&CHR>=10', exclude: 'EVT?[53509]', effect: { MNY: 5, SPR: 3 } },
{ id: 53510, event: '有人举报了你。', grade: 2, include: 'EVT?[53501]', exclude: 'EVT?[53510]', effect: { SPR: -2 } },
{ id: 53511, event: '查了半年，是有人暗算你。', grade: 2, include: 'EVT?[53510]', exclude: 'EVT?[53511]', effect: { SPR: -3, CHR: -1 } },
{ id: 53512, event: '你被调去了清闲岗位。', grade: 1, include: 'EVT?[53511]', exclude: 'EVT?[53512]', effect: { SPR: -2, MNY: -2 } },
```

**新增成就（原本到 975 燕郊为止）**
```
{ id: 976, name: '不用问', description: '你从小就知道，有些事不必问', grade: 2, condition: 'EVT?[53301]', hide: false, opportunity: AchievementOpportunity.Trajectory },
{ id: 977, name: '世面', description: '大人带你见过一次世面', grade: 2, condition: 'EVT?[53302]', hide: false, opportunity: AchievementOpportunity.Trajectory },
{ id: 978, name: '王炸', description: '户口和家世，你都有', grade: 3, condition: 'EVT?[53401]', hide: true, opportunity: AchievementOpportunity.Trajectory },
{ id: 979, name: '跟当年一样', description: '你进了人大附中，孩子也进了最好的学校', grade: 3, condition: 'EVT?[53412]', hide: false, opportunity: AchievementOpportunity.Trajectory },
{ id: 980, name: '书记', description: '你当上了镇党委书记', grade: 2, condition: 'EVT?[53505]', hide: false, opportunity: AchievementOpportunity.Trajectory },
{ id: 981, name: '主席', description: '你当选了主席', grade: 3, condition: 'EVT?[53509]', hide: true, opportunity: AchievementOpportunity.Trajectory },
{ id: 982, name: '暗算', description: '查了半年，是有人害你', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

**权重变更**：在 `[53031, 2500]` 之后追加 53301~53512 全部 2500（都只在天赋/前一级命中时进池，不稀释别人）。

## 2026-12-05 11:40 · 北京户口四阶段判定线（24 事件 + 8 成就）

改了哪个文件：`packages/data/src/extensions.ts`（事件、权重表、成就表）、`packages/core/src/event.spec.ts`（新增测试）。

为什么改：用户指出「现在的北京户口有线吗」——原版天赋 1010 天龙人只铺了幼儿园（10822）→双语（10828）→人大附中（10946）→清北（11071/11072），三十岁之后是空的，10828/10839/10851 三条还都是断头。用户要求「尽量写实一点，北京户口加不同属性的条件到一定年龄进行判定，导向不同的结局」，并拍板：四个阶段（幼儿园/中学/大学/30 岁）都判定、五档加颜值、智力档接清北。

改动前原文（北京户口相关，改动区）：扩展事件数组结尾为 52955「比特币涨了。」之后直接闭合 `]`；权重表结尾为 `[52955, 5],`；成就表结尾为 `{ id: 967, name: '先知', … },`。原版词条 1010/10822/10828/10839/10851/10946/11071/11072 一个字未动。

改动后原文（新增，全部在此追加，未替换任何既有行）：

```
事件：53001~53006 入园判定（AGE>=4&AGE<12，TLT?[1010]）
  53001 '你到了入园的年纪。' branch: MNY>=7→53002 / INT>=7→53003 / CHR>=7→53004 / SPR>=7→53005 / 恒真→53006
  53002 '你家在学区买了房。' SPR+1 postEvent:'对口一所好幼儿园。'
  53003 '老师让你跳了一级。' INT+1
  53004 '你被选去拍幼儿园的宣传照。' CHR+1
  53005 '你在幼儿园里玩得很开心。' SPR+1
  53006 '你上了一家普通的幼儿园。'
事件：53011~53016 中考判定（AGE>=12&AGE<18，TLT?[1010]）
  53011 '你能在北京参加中考。' branch: MNY>=7→53012 / INT>=7→53013 / CHR>=7→53014 / SPR>=7→53015 / 恒真→53016
  53012 '家里给你报了最贵的补习班。' INT+1
  53013 '你的分数够了。' NoRandom branch→10946（原版人大附中）
  53014 '你在学校里很受欢迎。' CHR+1 SPR+1
  53015 '你没怎么补课，过得很快活。' SPR+1
  53016 '你上了一所普通的中学。'
事件：53021~53026 高考判定（AGE>=18&AGE<25，TLT?[1010]）
  53021 '你能在北京参加高考。' branch: MNY>=7→53022 / INT>=9→53023 / CHR>=7→53024 / SPR>=7→53025 / 恒真→53026
  53022 '家里出钱，你去了国外读书。' INT+2 MNY-2
  53023 '你的分数够上清华。' NoRandom branch→11071（原版清华）
  53024 '你在大学里谈了一场恋爱。' CHR+1 SPR+1
  53025 '你上了一所离家近的大学。' SPR+1
  53026 '你上了一所普通的大学。'
事件：53031~53036 三十岁判定（AGE>=30&AGE<45，TLT?[1010]）
  53031 '你三十岁了，户口还在北京。' branch: MNY>=8→53032 / INT>=9→53033 / CHR>=8→53034 / SPR>=8→53035 / 恒真→53036
  53032 '家里凑了首付，你在北京买了房。' MNY-3 SPR+3 postEvent:'从此你不用再解释户口的事。'
  53033 '你靠学历留在了北京。' MNY+1 SPR+1 postEvent:'租的房子离公司很近。'
  53034 '你结了婚，对方也是北京人。' SPR+2
  53035 '你觉得在哪都一样，回了老家。' SPR+2 MNY-1 postEvent:'户口本还留着。'
  53036 '你住在燕郊，每天通勤两小时去北京上班。' SPR-2
结果事件全部 NoRandom:true，只由 branch 触发，不进随机池。
权重新增：[53001,2500] [53011,2500] [53021,2500] [53031,2500]
成就新增：
  968 学区房 EVT?[53002] / 969 人大附中 EVT?[53013] / 970 出国 EVT?[53022]
  971 够上清华 EVT?[53023] / 972 有房 EVT?[53032] / 973 留下 EVT?[53033]
  974 回老家 EVT?[53035] / 975 燕郊 EVT?[53036]
```

## 2026-12-05 10:46 · 考题恢复按智力分大学

改了 `packages/data/src/extensions.ts`。用户改主意，10:42 那次「直接升好大学」撤销，恢复成按智力分流。改动前后原文：

```diff
 52913 branch
- branch: [{ condition: 'EVT?[52912]', event: 52314 }]
+ branch: [
+   { condition: 'INT>=9', event: 52313 },
+   { condition: 'INT<9', event: 52314 },
+ ]
```

INT>=9 接 52313 清华，INT<9 接 52314 好大学。超忆症钥匙与电竞概率赢输保持 10:42 那次的结果，不动。

## 2026-12-05 10:42 · 超忆症当彩票钥匙，电竞改概率赢输，考题直接升好大学

改了 `packages/data/src/extensions.ts`。原版词条零改动。用户要求：彩票要抽到超忆症且时光倒流才能触发；电竞不再稳赢，要有概率再输；考题重考直接升好大学（比前世专科高一层），不再按智力分清华。数值由用户拍板：超忆症稀有档智力+2 快乐-4、电竞赢六输四。

改动前后原文：

```diff
 天赋新增
+ { id: 9331, name: '超忆症', description: '什么都忘不掉，智力+2 快乐-4。时光倒流后，你记得彩票的开奖号码', grade: 1, max: 1, effect: { INT: 2, SPR: -4 } },

 52951 彩票
- event: '你记得中奖号码。'
- include: 'EVT?[11468,11469,20390,20409]&AGE>=18'
+ event: '由于你的逆天记忆，你记得中奖号码。'
+ include: 'TLT?[9331]&EVT?[11468,11469,20390,20409]&AGE>=18'

 52913 考题
- branch: [
-   { condition: 'INT>=9', event: 52313 },
-   { condition: 'INT<9', event: 52314 },
- ]
+ branch: [{ condition: 'EVT?[52912]', event: 52314 }]

 52923 进决赛
- branch: [
-   { condition: 'TLT?[1039]|SPR>6', event: 10193 },
-   { condition: 'TLT![1039]&SPR<=6', event: 52925 },
- ]
+ (去掉 branch，只进决赛)

 52924 新增（赢，跳原版夺冠）
+ event: '你又赢了。'
+ include: 'EVT?[52923]'
+ exclude: 'EVT?[52924,52925]'
+ branch: [{ condition: 'EVT?[52923]', event: 10193 }]

 52925（输，改为可随机抽）
- NoRandom: true
+ include: 'EVT?[52923]'
+ exclude: 'EVT?[52924,52925]'

 权重表
+ [52924, 6],
+ [52925, 4],
```

引擎 branch 只做属性判定、没有概率分支，所以电竞把赢/输拆成两条互斥可抽事件，靠权重实现 6:4。成就 965「重赛」仍挂 52923，不变。

## 2026-12-05 10:34 · 考题文案改为记得范围并刻苦学习，新增比特币先买后涨两条风味

改了 `packages/data/src/extensions.ts`。原版词条零改动。用户要求：52952 写"记得考题和范围"再加刻苦训练努力学习；比特币和彩票分开——彩票记得号码立刻中奖，比特币记得会涨、先买进、到涨的时候才加家境。数值由用户拍板：比特币家境 +5、AGE>=25 才涨。

改动前后原文：

```diff
 52952
- event: '你还记得那年的考题。'
+ event: '你记得考题和范围。'
  (无 postEvent)
+ postEvent: '你刻苦训练，努力学习。'

 新增 52954（买进，不给钱）
+ event: '你记得比特币以后会涨。'
+ include: 'EVT?[11468,11469,20390,20409]&AGE>=18'
+ exclude: 'EVT?[52954]'
+ postEvent: '你把钱都换成比特币。'

 新增 52955（涨了才加家境）
+ event: '比特币涨了。'
+ include: 'EVT?[52954]&AGE>=25'
+ exclude: 'EVT?[52955]'
+ effect: { MNY: 5 }
+ postEvent: '你把比特币卖了。'

 权重表
+ [52954, 5],
+ [52955, 5],
```

彩票 52951 维持原样（'你记得中奖号码。' / '你买了两注，中了奖。' / effect MNY+5，立刻加钱）。两条比特币风味按定位不配成就。

## 2026-12-05 10:28 · 倒流三条风味文案再修时态与因果

改了 `packages/data/src/extensions.ts`。只改文案，条件、数值、权重、成就全不动。原因：52951「下一期」是相对时间词，倒流后时点已变，且只写「买了两注」不写结果；52952「把那年的考题提前做了一遍」——倒流回去考题还没出，做不了，只能记得；52953「记得那场病是怎么来的」——病还没生，记得的是生过这场病，不是病因。

改动前后原文：

```diff
 52951
- event: '你记得下一期彩票的号码。'
- postEvent: '你买了两注。'
+ event: '你记得中奖号码。'
+ postEvent: '你买了两注，中了奖。'

 52952
- event: '你把那年的考题提前做了一遍。'
+ event: '你还记得那年的考题。'

 52953
- event: '你记得那场病是怎么来的。'
+ event: '你记得自己生过那场病。'
```

## 2026-12-05 10:24 · 倒流线补三条风味（彩票/提前做题/避病），比赛文案去掉"录像还在"

改了 `packages/data/src/extensions.ts`。原版词条零改动。

**背景**：用户指出 52921「那场比赛的录像还在。」不对——倒流的只有你自己，录像这种外物不会跟着回去。原版 10192 之后写"你在网吧坐了很久"是当时的场景，52922 才写倒流后的记忆。用户同时要求再补两三条风味。

**改动前原文（逐字照抄）**：
```
        id: 52921,
        event: '那场比赛的录像还在。',
```

**改动后原文（逐字照抄）**：
```
        id: 52921,
        event: '比赛结束，你在网吧坐了很久。',
```

新增事件（52951~52953，改动前无）：
```
    /* 倒流风味：只有记忆跟着你回去，外面的东西都还没发生。
     * 每条挂一条原版倒流做入口，再联动一个原版锚点，不碰原版词条。 */
    {
        id: 52951,
        event: '你记得下一期彩票的号码。',
        grade: 2,
        include: 'EVT?[11468,11469,20390,20409]&AGE>=18',
        exclude: 'EVT?[52951]',
        effect: { MNY: 5 },
        postEvent: '你买了两注。',
    },
    {
        id: 52952,
        event: '你把那年的考题提前做了一遍。',
        grade: 1,
        include: 'EVT?[11468,11469,20390,20409]&EVT?[10101]',
        exclude: 'EVT?[52952]',
        effect: { INT: 2, SPR: 1 },
    },
    {
        id: 52953,
        event: '你记得那场病是怎么来的。',
        grade: 1,
        include: 'EVT?[11468,11469,20390,20409]&EVT?[10003]',
        exclude: 'EVT?[52953]',
        effect: { STR: 2, SPR: 1 },
        postEvent: '那一年你没病。',
    },
```

权重表（追加在 `[52941, 6],` 之后）：
```
    [52951, 5],
    [52952, 5],
    [52953, 5],
```

无新增成就：按"随机事件只调味、不改线归属"的定位，这三条是风味，不配成就。

---

## 2026-12-05 10:19 · 倒流线文案归位：被动见证 + 倒流后的记忆，不再写成"看了就倒流"

改了 `packages/data/src/extensions.ts`。只改文案与 52901 的 `effect`，所有 `include` / `exclude` / `branch` / 权重 / 成就都不变，原版词条零改动。

**背景**：用户指出上一版因果写反了——"你在电视上看完了颁奖典礼"读起来像主动看一眼就触发倒流，"你回到了十八岁"读起来像看成绩单就立刻回青春。实际上倒流只能由原版天赋事件 11468 / 11469 触发；自创事件只负责"记住"和"利用记忆"。

**改动前原文（逐字照抄）**：
```
    {
        id: 52901,
        event: '你在电视上看完了诺贝尔奖颁奖典礼。',
        grade: 2,
        include: 'INT>=15&AGE>=25',
        exclude: 'EVT?[52901]',
        effect: { SPR: 1 },
        postEvent: '获奖论文你记住了。',
    },
    {
        id: 52902,
        event: '你回到了颁奖之前。',
        grade: 2,
        include: 'EVT?[52901]&EVT?[11468]&INT>=15',
        exclude: 'EVT?[52902]',
    },
    {
        id: 52911,
        event: '成绩单发下来，你看了很久。',
        grade: 0,
        include: 'EVT?[10237]',
        exclude: 'EVT?[52911]',
    },
    {
        id: 52912,
        event: '你回到了十八岁。',
        grade: 2,
        include: 'EVT?[52911]&EVT?[11469]',
        exclude: 'EVT?[52912]',
    },
    {
        id: 52921,
        event: '你把比赛录像看了很多遍。',
        grade: 0,
        include: 'EVT?[10192]',
        exclude: 'EVT?[52921]',
    },
    {
        id: 52922,
        event: '你回到了赛季开始前。',
        grade: 1,
        include: 'EVT?[52921]&EVT?[11468]',
        exclude: 'EVT?[52922]',
    },
```

**改动后原文（逐字照抄）**：
```
    {
        id: 52901,
        event: '电视里在直播诺贝尔奖颁奖。',
        grade: 2,
        include: 'INT>=15&AGE>=25',
        exclude: 'EVT?[52901]',
        postEvent: '获奖论文你记住了。',
    },
    {
        id: 52902,
        event: '你还记得那篇论文。',
        grade: 2,
        include: 'EVT?[52901]&EVT?[11468]&INT>=15',
        exclude: 'EVT?[52902]',
    },
    {
        id: 52911,
        event: '成绩单发下来了。',
        grade: 0,
        include: 'EVT?[10237]',
        exclude: 'EVT?[52911]',
    },
    {
        id: 52912,
        event: '你记得那张成绩单。',
        grade: 2,
        include: 'EVT?[52911]&EVT?[11469]',
        exclude: 'EVT?[52912]',
    },
    {
        id: 52921,
        event: '那场比赛的录像还在。',
        grade: 0,
        include: 'EVT?[10192]',
        exclude: 'EVT?[52921]',
    },
    {
        id: 52922,
        event: '你还记得那场比赛。',
        grade: 1,
        include: 'EVT?[52921]&EVT?[11468]',
        exclude: 'EVT?[52922]',
    },
```

---

## 2026-12-05 10:15 · 时间倒流联动：四条倒流线（14 事件 / 5 成就），诺奖亡灵链接自创得奖

改了 `packages/data/src/extensions.ts`。原版词条一个字没动；倒流节点 11468 / 11469 / 20390 / 20409、天赋 1133 / 1132 / 1134 / 1039、电竞 10192→10193、高考失利 10237、学术链 10674~10681、复活 11504 全部只读不碰。

**用户拍板**：抄论文门槛 `INT>=15`；一次做四条倒流线（诺奖抄论文 / 高考重考 / 电竞重赛 / 转世带记忆，另加时间大道风味）。

**关键约束**：原版 10679~10681 的 `include` 与复活 11504 的 branch 都锁死，不能改。所以"抄论文得奖"走自创 52904，再把我们自己的诺贝尔亡灵 52720 / 52721 的 `include` 扩到 52904；**不会**触发原版 11504 复活。倒流不清 `EVT`，所以"见过"会留着，这是联动基础。

**改动前原文（52720 / 52721 的 include，逐字照抄）**：
```
        include: 'EVT?[10679,10680,10681]',
```
（两条事件各有一行此串。）

**改动后原文（逐字照抄）**：
```
        include: 'EVT?[10679,10680,10681,52904]',
```

新增事件（52901~52941，改动前无）：
```
    {
        id: 52901,
        event: '你在电视上看完了诺贝尔奖颁奖典礼。',
        grade: 2,
        include: 'INT>=15&AGE>=25',
        exclude: 'EVT?[52901]',
        effect: { SPR: 1 },
        postEvent: '获奖论文你记住了。',
    },
    {
        id: 52902,
        event: '你回到了颁奖之前。',
        grade: 2,
        include: 'EVT?[52901]&EVT?[11468]&INT>=15',
        exclude: 'EVT?[52902]',
    },
    {
        id: 52903,
        event: '你把那篇论文抄了一遍，署上自己的名字。',
        grade: 2,
        include: 'EVT?[52902]',
        exclude: 'EVT?[52903]',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 52904,
        event: '你获得了诺贝尔奖。',
        grade: 3,
        include: 'EVT?[52903]',
        exclude: 'EVT?[52904]',
        effect: { MNY: 1, SPR: 2 },
    },
    {
        id: 52911,
        event: '成绩单发下来，你看了很久。',
        grade: 0,
        include: 'EVT?[10237]',
        exclude: 'EVT?[52911]',
    },
    {
        id: 52912,
        event: '你回到了十八岁。',
        grade: 2,
        include: 'EVT?[52911]&EVT?[11469]',
        exclude: 'EVT?[52912]',
    },
    {
        id: 52913,
        event: '你把志愿表重新填了一遍。',
        grade: 2,
        include: 'EVT?[52912]',
        exclude: 'EVT?[52913]',
        branch: [
            { condition: 'INT>=9', event: 52313 },
            { condition: 'INT<9', event: 52314 },
        ],
    },
    {
        id: 52921,
        event: '你把比赛录像看了很多遍。',
        grade: 0,
        include: 'EVT?[10192]',
        exclude: 'EVT?[52921]',
    },
    {
        id: 52922,
        event: '你回到了赛季开始前。',
        grade: 1,
        include: 'EVT?[52921]&EVT?[11468]',
        exclude: 'EVT?[52922]',
    },
    {
        id: 52923,
        event: '你重新打进了决赛。',
        grade: 1,
        include: 'EVT?[52922]',
        exclude: 'EVT?[52923]',
        branch: [
            { condition: 'TLT?[1039]|SPR>6', event: 10193 },
            { condition: 'TLT![1039]&SPR<=6', event: 52925 },
        ],
    },
    {
        id: 52925,
        event: '你还是输了。这次你打得比上次好。',
        grade: 0,
        NoRandom: true,
        effect: { SPR: 1 },
    },
    {
        id: 52931,
        event: '你记得上一世。',
        grade: 2,
        include: 'EVT?[20409]&INT>=15',
        exclude: 'EVT?[52931]',
        effect: { INT: 2, SPR: 1 },
        postEvent: '你从很小就开始等一个人。',
    },
    {
        id: 52932,
        event: '你按记忆里的地址找过去。',
        grade: 1,
        include: 'EVT?[52931]&AGE>=20',
        exclude: 'EVT?[52932]',
        effect: { SPR: 2 },
        postEvent: '他把你也认出来了。',
    },
    {
        id: 52941,
        event: '你在一百年前醒来。',
        grade: 2,
        include: 'EVT?[20390]',
        exclude: 'EVT?[52941]',
        effect: { SPR: 1 },
        postEvent: '你知道这一百年会发生什么。',
    },
```

权重表（追加在 `[52804, 6],` 之后）：
```
    [52901, 6],
    [52902, 8],
    [52903, 8],
    [52904, 8],
    [52911, 8],
    [52912, 8],
    [52913, 8],
    [52921, 8],
    [52922, 8],
    [52923, 8],
    [52931, 6],
    [52932, 6],
    [52941, 6],
```
（52925 是 `NoRandom` 子事件，不进权重表。）

成就（追加在 962 之后）：
```
    { id: 963, name: '抄来的', description: '获奖论文你早就背下来了', grade: 2, condition: 'EVT?[52903]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 964, name: '重来一次', description: '志愿表重新填了一遍', grade: 2, condition: 'EVT?[52912]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 965, name: '重赛', description: '决赛又打了一场', grade: 1, condition: 'EVT?[52923]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 966, name: '记得', description: '你从很小就开始等一个人', grade: 2, condition: 'EVT?[52931]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 967, name: '先知', description: '你知道这一百年会发生什么', grade: 2, condition: 'EVT?[52941]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

---

## 2026-12-05 10:07 · 复活风味收紧：孩子去世并入护士兜底，删掉 52734 独占分叉

改了 `packages/data/src/extensions.ts`。原版词条一个字没动。

**背景**：用户指出孩子死了、不婚不育没孩子，直接走护士线就行，不需要单写一条「孩子已经不在了。没有人吓一跳。」。删掉 52734，护士兜底同时覆盖「没有孩子标记」与「孩子已死」两种情形。

**改动前原文（逐字照抄）**：

52734（整条删除）：
```
    {
        id: 52734,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '孩子已经不在了。没有人吓一跳。',
    },
```

52737：
```
    {
        id: 52737,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT![10268,10269,10272,11240,10621,11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '护士吓了一跳。',
    },
```

其余 52730~52733、52735~52736 六条的 `exclude` 均为：
```
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
```

权重表：
```
    [52733, 4],
    [52734, 4],
    [52735, 4],
```

成就 958：
```
    { id: 958, name: '诈尸', description: '你复活了，他们吓了一跳', grade: 2, condition: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```

**改动后原文（逐字照抄）**：

52734 已删除。52737：
```
    {
        id: 52737,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&(EVT![10268,10269,10272,11240,10621]|EVT?[11311])',
        exclude: 'EVT?[52730,52731,52732,52733,52735,52736,52737]',
        postEvent: '护士吓了一跳。',
    },
```

其余 52730~52733、52735~52736 六条的 `exclude` 均为：
```
        exclude: 'EVT?[52730,52731,52732,52733,52735,52736,52737]',
```

权重表：
```
    [52733, 4],
    [52735, 4],
```

成就 958：
```
    { id: 958, name: '诈尸', description: '你复活了，他们吓了一跳', grade: 2, condition: 'EVT?[52730,52731,52732,52733,52735,52736,52737]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```

---

## 2026-12-05 10:02 · 亲子互动补全：4 条正负分叉事件 / 4 条成就，复活风味补孩子去世与无性别分支

改了 `packages/data/src/extensions.ts`。原版词条一个字没动：11311「你的孩子去世」（SPR−1）、10283「孩子经常和你吵架」、11398「你的智慧指导孩子功课绰绰有余」（INT>6）全部保持原样，只把它们当信号来读。

**背景**：用户指出缺「白发人送黑发人」的成就，且亲子互动该按属性与关系自动分正负——「经常教孩子写作业」「孩子不听你的话，你也没能力管教」「家里不怎么样但孩子听话，你望子成龙」——再由正负判断复活后是高兴还是脸色不好看；孩子先死的，快乐要减。

**门槛拍板**：教作业用 `INT>6`，与原版 11398 同档（用户在选项里选了这一档）。管不了用 `INT<4&EVT?[10283]`；家贫听话用 `MNY<4&EVT![10283]`；孩子去世直接读 `EVT?[11311]`。

**改动前原文（52730~52734 五条事件、958 一条成就，逐字照抄）**：
```
    {
        id: 52730,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10268]&EVT![10283]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '女儿吓了一跳。她高兴地抱住你。',
    },
    {
        id: 52731,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10268]&EVT?[10283]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '女儿吓了一跳。她脸色不太好看。',
    },
    {
        id: 52732,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10269]&EVT![10283]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '儿子吓了一跳。他高兴地抱住你。',
    },
    {
        id: 52733,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10269]&EVT?[10283]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '儿子吓了一跳。他脸色不太好看。',
    },
    {
        id: 52734,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT![10268,10269]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '护士吓了一跳。',
    },
```
```
    { id: 958, name: '诈尸', description: '你复活了，他们吓了一跳', grade: 2, condition: 'EVT?[52730,52731,52732,52733,52734]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```
```
    [52730, 4],
    [52731, 4],
    [52732, 4],
    [52733, 4],
    [52734, 4],
```

**改动后原文（逐字照抄）**：

复活风味 52730~52737：
```
    {
        id: 52730,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10268]&EVT![10283,11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '女儿吓了一跳。她高兴地抱住你。',
    },
    {
        id: 52731,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10268]&EVT?[10283]&EVT![11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '女儿吓了一跳。她脸色不太好看。',
    },
    {
        id: 52732,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10269]&EVT![10283,11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '儿子吓了一跳。他高兴地抱住你。',
    },
    {
        id: 52733,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10269]&EVT?[10283]&EVT![11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '儿子吓了一跳。他脸色不太好看。',
    },
    {
        id: 52734,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '孩子已经不在了。没有人吓一跳。',
    },
    {
        id: 52735,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10272,11240,10621]&EVT![10268,10269,10283,11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '孩子吓了一跳。抱住你。',
    },
    {
        id: 52736,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10272,11240,10621]&EVT?[10283]&EVT![11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '孩子吓了一跳。脸色不太好看。',
    },
    {
        id: 52737,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT![10268,10269,10272,11240,10621,11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]',
        postEvent: '护士吓了一跳。',
    },
```

亲子互动 52801~52804（新增，改动前无）：
```
    {
        id: 52801,
        event: '你经常教孩子写作业。',
        grade: 1,
        include: 'INT>6&EVT?[10268,10269,10272,11240,10621]&EVT![11311]&AGE<90',
        exclude: 'EVT?[52801,52802,52803,52804]',
        effect: { SPR: 2 },
        postEvent: '孩子的成绩慢慢跟了上来。',
    },
    {
        id: 52802,
        event: '孩子不听你的话，你也没能力管教。',
        grade: 0,
        include: 'INT<4&EVT?[10283]&EVT?[10268,10269,10272,11240,10621]&EVT![11311]&AGE<90',
        exclude: 'EVT?[52801,52802,52803,52804]',
        effect: { SPR: -2 },
    },
    {
        id: 52803,
        event: '你们生活得不怎么样，孩子却很听话。你望子成龙。',
        grade: 1,
        include: 'MNY<4&EVT?[10268,10269,10272,11240,10621]&EVT![10283,11311]&AGE<90',
        exclude: 'EVT?[52801,52802,52803,52804]',
        effect: { SPR: 2, MNY: -1 },
        postEvent: '你把攒下的钱都花在孩子的功课上。',
    },
    {
        id: 52804,
        event: '白发人送黑发人。',
        grade: 1,
        include: 'EVT?[11311]&EVT?[10268,10269,10272,11240,10621]',
        exclude: 'EVT?[52804]',
        effect: { SPR: -1 },
        postEvent: '你再也高兴不起来了。',
    },
```

权重表（替换原 52730~52734 五行，并追加 52735~52737、52801~52804）：
```
    [52730, 4],
    [52731, 4],
    [52732, 4],
    [52733, 4],
    [52734, 4],
    [52735, 4],
    [52736, 4],
    [52737, 4],
    // 亲子互动只在有孩子且条件命中时进池，给 8 保证可见但不压原版主线。
    [52801, 8],
    [52802, 8],
    [52803, 8],
    [52804, 6],
```

成就（958 条件扩写，追加 959~962）：
```
    { id: 958, name: '诈尸', description: '你复活了，他们吓了一跳', grade: 2, condition: 'EVT?[52730,52731,52732,52733,52734,52735,52736,52737]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 959, name: '白发人送黑发人', description: '孩子先你一步走了', grade: 2, condition: 'EVT?[11311]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 960, name: '教子有方', description: '孩子的成绩慢慢跟了上来', grade: 1, condition: 'EVT?[52801]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 961, name: '望子成龙', description: '家里不宽裕，钱都花在孩子的功课上', grade: 1, condition: 'EVT?[52803]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 962, name: '管不了', description: '孩子不听你的话，你也没能力管教', grade: 0, condition: 'EVT?[52802]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

---

## 2026-12-05 09:50 · 新增通用复活风味（5 事件 / 1 成就）：三种复活共用「你复活了。」主文案，按儿女与亲子关系分支

改了 `packages/data/src/extensions.ts`。原版复活事件 10000 的三个分支（1147 死者苏生 / 1148 恶魔交易 / 2024 诺贝尔）一个字没动。

**背景**：用户指出复活该有风味——断气后醒来吓到女儿、儿子或护士；孩子对你好就高兴抱住你，不好就脸色难看；儿女都有时随机抽。用户同时要求主文案三条统一「你复活了。」，风味只写"吓了一跳"，不写动作描写。

**亲子好坏的判定**：原版没有亲子关系字段，用 `EVT?[10283]`（孩子经常和你吵架，SPR−1）当"关系不好"信号；没吵过算好。

**改动前原文**：无此词条（5 条事件、5 条权重、1 条成就均为新增）。

**改动后原文（逐字照抄）**：

事件（追加在 52724 之后）：
```
    {
        id: 52730,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10268]&EVT![10283]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '女儿吓了一跳。她高兴地抱住你。',
    },
    {
        id: 52731,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10268]&EVT?[10283]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '女儿吓了一跳。她脸色不太好看。',
    },
    {
        id: 52732,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10269]&EVT![10283]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '儿子吓了一跳。他高兴地抱住你。',
    },
    {
        id: 52733,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10269]&EVT?[10283]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '儿子吓了一跳。他脸色不太好看。',
    },
    {
        id: 52734,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT![10268,10269]',
        exclude: 'EVT?[52730,52731,52732,52733,52734]',
        postEvent: '护士吓了一跳。',
    },
```

权重表（追加在 `[52724, 4],` 之后）：
```
    [52730, 4],
    [52731, 4],
    [52732, 4],
    [52733, 4],
    [52734, 4],
```

成就（追加在 957 之后）：
```
    { id: 958, name: '诈尸', description: '你复活了，他们吓了一跳', grade: 2, condition: 'EVT?[52730,52731,52732,52733,52734]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```

---

## 写这条清单的规则

1. **什么时候写**：只要动了词条——新增、删除、改文案、改效果、改条件、改权重、挪年龄位置——就必须写，没有例外。纯代码重构、修 UI、改文档不算，但要是一并动了词条，就得写。
2. **写什么**：时间（北京时间，精确到分钟）、改了哪个文件、干了什么，然后把**改动前后的原文一字不改地贴进去**（`event` / `description` / `effect` / `condition` / `include` / `exclude` / `branch` / 权重，全都照抄，不要"意思差不多"的转述）。
3. **写在哪**：本文件顶部，`##` 标题格式为 `## YYYY-MM-DD HH:mm · 一句话说明`。
4. **同步**：写完跟代码一起提交推送。清单和代码不同步，清单就不算数。

改动落点只有两处：`packages/data/src/extensions.ts`（手写增量，ID 段 天赋 9001+ / 事件 50000+）与 `packages/data/src/*.xlsx`（原版数据，改完必须 `pnpm build:data`）。

---

## 2026-12-05 09:10 · 定位 52720 两句文案：主文案归还"亡灵借走身体"，"从此你死了…"改作风味文本

用户用表格确认四条文案的归属，指出上一轮把附体原本的主文案弄丢了、还错把第二句放成主文案。52721 无需改动（已是目标状态），只改 52720。

文件：`packages/data/src/extensions.ts`

**改动：52720 事件（成就 952「借尸还魂」不变）**

改前：
```
event: '从此你死了，现在我是诺贝尔，一个十九世纪的瑞典人。',
postEvent: '这副身体，他没打算还。',
```
改后：
```
event: '诺贝尔的亡灵从奖章里出来，借走了你的身体。',
postEvent: '从此你死了，现在我是诺贝尔，一个十九世纪的瑞典人。',
```

**52721（成就 953「火药味」）保持现状，已是用户确认的目标**：
```
event: '你把诺贝尔奖章连带着诺贝尔老不死的灵魂咬下来一块，吞了。',
postEvent: '从此打嗝都带着火药味。',
```

两条互斥、effect（附体 set / 吃到叠加）、权重（6:3）均不变。原版词条零改动。

---

## 2026-12-05 09:06 · 拆分诺贝尔两种后果文案；炸药数值对齐一次正经修炼；新增炸死修士事件 52724

用户指出两点：一是 52721 里那句话中间有句号，是**两个不同后果**的文案（"吞了" / "从此你死了，现在我是诺贝尔"），不该合并；二是炸药事件是拿来替代修炼的，给 INT+5 STR+5 玩家太亏，要和修炼同等。

文件：`packages/data/src/extensions.ts`

**改动 1：52720 主文案与风味文本**（把"从此你死了…"这句归还给附体线）

改前：
```
event: '诺贝尔的亡灵从奖章里出来，借走了你的身体。',
postEvent: '从此你像一个十九世纪的瑞典人那样活着。',
```
改后：
```
event: '从此你死了，现在我是诺贝尔，一个十九世纪的瑞典人。',
postEvent: '这副身体，他没打算还。',
```

**改动 2：52721 主文案**（删掉误并入的第二句）

改前：
```
event: '你把诺贝尔奖章连带着诺贝尔老不死的灵魂咬下来一块，吞了。从此你死了，现在我是诺贝尔，一个十九世纪的瑞典人。',
```
改后：
```
event: '你把诺贝尔奖章连带着诺贝尔老不死的灵魂咬下来一块，吞了。',
```

**改动 3：52723 炸药数值**（对齐金丹一层 10345 的 INT+2 STR+20 / 无垢筑基 40010 的 STR+20）

改前：`effect: { INT: 5, STR: 5 },`
改后：`effect: { INT: 2, STR: 20 },`

**改动 4：新增 52724 炸死修士**（原版斩杀修士给"少量资源"，这里对应家境 +2）

改前：无
改后：
```
{
    id: 52724,
    event: '你用炸药炸死了一个筑基修士，拿走了他的储物袋。',
    grade: 2,
    include: 'EVT?[52723]',
    exclude: 'EVT?[52724]',
    effect: { MNY: 2 },
    postEvent: '袋子里有些散碎银钱。',
},
```

**改动 5：权重表**

改前：
```
[52723, 6],
])
```
改后：
```
[52723, 6],
[52724, 4],
])
```

**改动 6：新增成就 957**

改前：无（表尾为 956 诺贝尔飞升）
改后：
```
{ id: 957, name: '爆炸就是艺术', description: '炸死一个筑基修士，搜走他的财物', grade: 2, condition: 'EVT?[52724]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

原版词条零改动。飞升成就 956 仍挂 52721（吞灵魂那条线）。

---

## 2026-12-05 09:02 · 诺贝尔修仙线：52721 文案改为"吞下灵魂变成诺贝尔"；新增炸药事件 52723 + 成就 955/956

改动文件：`packages/data/src/extensions.ts`。用户设定：吞下奖章连同诺贝尔灵魂后"现在我是诺贝尔"，若以诺贝尔身份修仙，途中制作炸弹并说"爆炸就是艺术"（瑞典语+中文括号），飞升后给成就。只挂自定义事件与原版修仙节点，不改任何原版词条。

### 一、52721 主文案改写（原文照抄）

改动前：
```ts
event: '你把诺贝尔奖章咬下来一块，吞了。',
```

改动后：
```ts
event: '你把诺贝尔奖章连带着诺贝尔老不死的灵魂咬下来一块，吞了。从此你死了，现在我是诺贝尔，一个十九世纪的瑞典人。',
```

（`postEvent: '从此打嗝都带着火药味。'` 与 `effect: { CHR: 5, INT: 6, STR: 3, MNY: 6 }` 未动。）

### 二、新增炸药事件 52723（原文照抄）

改动前：无。改动后：
```ts
{
    id: 52723,
    event: '你在洞府里配出一种黄色粉末，点着了。整座山都响了一声。',
    grade: 3,
    include: 'EVT?[52721]&(EVT?[10345,10361,40010,40028])',
    exclude: 'EVT?[52723]',
    effect: { INT: 5, STR: 5 },
    postEvent: 'Explosion är konst（爆炸就是艺术）。',
},
```

挂点为"吞了诺贝尔 + 已在修仙途中"（金丹 10345/10361、无垢筑基 40010、灵脉巅峰 40028 任一），`EVT?[...]` 是"属于该集合"语义。原版修仙词条零改动。权重 `[52723, 6]`。

### 三、新增成就（原文照抄）

改动前：无。改动后：
```ts
{ id: 955, name: '炸药艺术家', description: 'Explosion är konst（爆炸就是艺术）', grade: 3, condition: '(EVT?[52721])&(EVT?[52723])', hide: false, opportunity: AchievementOpportunity.Trajectory },
{ id: 956, name: '诺贝尔飞升', description: '一个十九世纪的瑞典人，成了仙', grade: 3, condition: '(EVT?[52721])&(EVT?[10409,40050])', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

956 的飞升终点取原版 `10409`（渡劫飞升）与 `40050`（羽化飞升）之一，与诺贝尔身份（52721）同时满足才给。原版飞升成就条件写法 `(EVT?[10409,40050])&(EVT?[20409])` 同款复合式。

验证：`pnpm typecheck` / `pnpm test` / `pnpm lint` / `pnpm build:web` 通过。

---

## 2026-12-05 08:56 ·  Nobel 亡灵风味改写：主文案与 postEvent 改白描短句、呼应成就名；复活线补事件 52722 + 成就 954

改动文件：`packages/data/src/extensions.ts`。用户指出上一条的风味文本"人机味儿太重"（太长、抖机灵）、"不合成就名匹配"，并要求复活（抽到天赋 2024 得奖后复活）这条线也补风味。文风改为原版那种白描短句。

### 一、两条事件主文案 + postEvent 改写（原文照抄）

52720 附体（呼应成就 952「借尸还魂」）：

改动前：
```ts
event: '奖杯里住着一位脾气不好的瑞典亡灵。他嫌你活得太复杂，没打招呼就接管了这具身体——从此你的才华、容貌、体质和钱包，全都变得和他生前一模一样。你试图抗议，但一个死了百年的人显然更有话语权。',
postEvent: '他翻了翻你的履历，皱眉：「就这？也配叫诺贝尔奖得主？」——然后把自己的分数填了进去。你从今天起活成了一座瑞典雕像，体面，且不太结实。',
```

改动后：
```ts
event: '诺贝尔的亡灵从奖章里出来，借走了你的身体。',
postEvent: '从此你像一个十九世纪的瑞典人那样活着。',
```

52721 吃到（呼应成就 953「火药味」）：

改动前：
```ts
event: '你盯着金灿灿的奖章看了很久，最后一口咬了下去。牙齿崩了，但你确实吸收了诺贝尔先生的一部分——他的头脑、他的家境、他那不太行的体质，全都成了你的。唯一的副作用是，从此打嗝都带点火药味。',
postEvent: '奖章在胃里叮当作响。你隐约听见一个声音抱怨「现在的年轻人怎么什么都吃」，然后你的钱包莫名其妙鼓了一点，脑子也灵光了些——代价是体质那栏，他本人本来就没怎么点。',
```

改动后：
```ts
event: '你把诺贝尔奖章咬下来一块，吞了。',
postEvent: '从此打嗝都带着火药味。',
```

### 二、新增复活风味事件 52722（原文照抄）

改动前：无。改动后：

```ts
{
    id: 52722,
    event: '你死过一次。诺贝尔的亡灵把你推了回来。',
    grade: 2,
    include: 'EVT?[11504]',
    exclude: 'EVT?[52722]',
    postEvent: '他还需要这副身体，暂时不肯让你死。',
},
```

`include: 'EVT?[11504]'` 挂原版复活事件（因诺贝尔奖复活），不挂天赋 `TLT?[2024]`——只有真复活过才该见到亡灵。无 `effect`，纯风味。

新增对应成就（原文照抄）：

```ts
{ id: 954, name: '不肯让你死', description: '他还需要这副身体', grade: 3, condition: 'EVT?[52722]', hide: true, opportunity: AchievementOpportunity.Trajectory },
```

新增权重（原文照抄）：改动前权重表尾为 `[52721, 3],`，改动后追加 `[52722, 4],`。

验证：`pnpm typecheck` / `pnpm test`（69 pass）/ `pnpm lint` / `pnpm build:web` 通过。

---

## 2026-12-05 08:52 · 修正诺贝尔亡灵权重（附体多、吃到少）+ 两条事件补风味文本 postEvent

改动文件：`packages/data/src/extensions.ts`。这是对上一条 08:48 条目里两条事件权重与文本的修正，用户指出"权重搞反了，附体要更多、吃到要更少，且两条都要有风味文本"。

### 一、权重修正（原文照抄）

改动前（08:48 版）：
```ts
    // 诺贝尔亡灵只在得奖后生效（include 命中才进池），不稀释别人。
    // 得奖本身就是小概率，这里给低权重让"附体/吃到"成为偶发彩蛋。
    [52720, 3],
    [52721, 6],
```

改动后：
```ts
    // 诺贝尔亡灵只在得奖后生效（include 命中才进池），不稀释别人。
    // 附体是主线设定（亡灵找上门），给更高权重；吃到是偶发彩蛋，权重减半。
    [52720, 6],
    [52721, 3],
```

附体 52720 从 3 提到 6，吃到 52721 从 6 降到 3。实测得奖后触发比由 12.7% : 27.7% 翻转为约 25% : 12%。

### 二、新增风味文本 postEvent（原文照抄）

改动前：两事件均无 `postEvent` 字段。改动后追加：

52720 附体：
```ts
postEvent: '他翻了翻你的履历，皱眉：「就这？也配叫诺贝尔奖得主？」——然后把自己的分数填了进去。你从今天起活成了一座瑞典雕像，体面，且不太结实。',
```

52721 吃到：
```ts
postEvent: '奖章在胃里叮当作响。你隐约听见一个声音抱怨「现在的年轻人怎么什么都吃」，然后你的钱包莫名其妙鼓了一点，脑子也灵光了些——代价是体质那栏，他本人本来就没怎么点。',
```

`postEvent` 会在日志里主文本之后单独占一行显示（见 `apps/web/src/containers/Play.tsx`），两条事件都有风味文本，符合"都要有"的要求。

### 三、天赋 2024 说明（非改动，答疑）

用户问"2024 天赋是啥"。原文（原版 `talent.json`，未改动）：

```json
{ "id": 2024, "name": "诺贝尔奖", "description": "得过诺贝尔奖可复活一次", "grade": 2, "exclusive": true, "max": 1 }
```

它是原版"诺贝尔奖"天赋：`exclusive: true` 表示普通抽取抽不到，只能靠盲盒替换（如 1143 紫色转盘、2016 叠加态）开出来。`max: 1`。它的效果是死亡事件 10000 的 branch 条件之一：`TLT?[2024]&EVT?[10679,10680,10681]&EVT![11504]` → 11504「因为得过诺贝尔奖，你被复活了」。**原版词条，本次及上次均未改动。**

验证：`pnpm typecheck` / `pnpm test`（69 pass）/ `pnpm lint` / `pnpm build:web` 通过。

---

## 2026-12-05 08:48 · 新增诺贝尔亡灵支线（2 事件 / 2 成就），给原版"诺贝尔奖复活"补一段传说；引擎新增事件效果 set 赋值字段

改动文件：`packages/data/src/extensions.ts`（新增事件 / 成就 / 权重）、`packages/data/src/event.types.ts`（EventEffect 加 `set` 字段与转换器）、`packages/core/src/state.ts`、`packages/core/src/event.ts`（触发链路支持赋值）、`packages/core/src/event.spec.ts`（2 项测试）。

边界：原版词条零改动。原版天赋 2024「诺贝尔奖」的复活逻辑写在死亡事件 10000 的 branch 里（`TLT?[2024]&EVT?[10679,10680,10681]` → 11504），未动。只新增得奖之后的 flavor 事件解释"奖章里的亡灵"。

验证：`pnpm typecheck` / `pnpm test`（68 pass，含新增 2 项）/ `pnpm lint` / `pnpm build:web` 通过。

### 一、新增事件（2 条，原文照抄）

改动前：无此二事件。改动后：

```ts
{
    id: 52720,
    event: '奖杯里住着一位脾气不好的瑞典亡灵。他嫌你活得太复杂，没打招呼就接管了这具身体——从此你的才华、容貌、体质和钱包，全都变得和他生前一模一样。你试图抗议，但一个死了百年的人显然更有话语权。',
    grade: 3,
    include: 'EVT?[10679,10680,10681]',
    exclude: 'EVT?[52720,52721]',
    effect: { set: { CHR: 5, INT: 6, STR: 3, MNY: 6 } },
},
{
    id: 52721,
    event: '你盯着金灿灿的奖章看了很久，最后一口咬了下去。牙齿崩了，但你确实吸收了诺贝尔先生的一部分——他的头脑、他的家境、他那不太行的体质，全都成了你的。唯一的副作用是，从此打嗝都带点火药味。',
    grade: 2,
    include: 'EVT?[10679,10680,10681]',
    exclude: 'EVT?[52720,52721]',
    effect: { CHR: 5, INT: 6, STR: 3, MNY: 6 },
},
```

诺贝尔本人属性取 `snapshots/character.json` 的 77 号人物：`CHR5 / INT6 / STR3 / MNY6`。`52720` 用新 `set` 字段把属性**整体改写**成这组值（覆写旧值），`52721` 用原版 `effect` 在原属性上**叠加**这组值——两条分支对应"被附体"与"吃到"两种设定。

### 二、新增成就（2 条，原文照抄）

改动前：无。改动后：

```ts
{ id: 952, name: '借尸还魂', description: '奖杯里那位瑞典人没打招呼就住了进来', grade: 3, condition: 'EVT?[52720]', hide: true, opportunity: AchievementOpportunity.Trajectory },
{ id: 953, name: '火药味', description: '把诺贝尔奖章吃了，从此打嗝都带硝烟', grade: 2, condition: 'EVT?[52721]', hide: false, opportunity: AchievementOpportunity.Trajectory },
```

### 三、新增权重（原文照抄）

改动前：权重表末尾为 `[52714, 15000],`。改动后在后面追加：

```ts
    // 诺贝尔亡灵只在得奖后生效（include 命中才进池），不稀释别人。
    // 得奖本身就是小概率，这里给低权重让"附体/吃到"成为偶发彩蛋。
    [52720, 3],
    [52721, 6],
```

两条事件靠 `exclude: 'EVT?[52720,52721]'` 互斥，任一触发后另一条不再进池；权重 3:6 表示得奖后"吃到"约为"附体"的两倍常见。

### 四、引擎改动（非词条，但一并记录）

`EventEffect` 新增可选 `set` 字段（`CHR/INT/STR/MNY/SPR` 直接赋值），与原有增减字段语义不同。原版词条均无 `set`，行为零影响。`set` 先于增减应用，`set` 未列出的属性保持不变。

---

## 2026-12-05 04:57 · 落地 E1 天才少年线与 E5 航天线（19 事件 / 2 天赋 / 6 成就），并按实测修正 6 处方案设定

改动文件：`packages/data/src/extensions.ts`（新增词条）、`packages/data/src/index.ts`（新增成就合并通道）

验证：`pnpm typecheck` / `pnpm test`（66 pass）/ `pnpm lint` / `pnpm build:web` 全部通过；400 局 `pnpm sim` 与 800 局定向诊断的结果写在各小节末尾。

### 一、新增天赋（2 条，原文照抄）

```ts
{ id: 9329, name: '航天苗子', description: '体检医生说你适合上天，体质+8 智力+10', grade: 2, max: 1, effect: { INT: 10, STR: 8 } },
{ id: 9330, name: '神童', description: '五岁就能看懂说明书，智力+5', grade: 2, max: 1, effect: { INT: 5 } },
```

`9329` 本打算写 `grade: 3`，实测否决（见第六节）。

### 二、新增事件 E1 天才少年（11 条，原文照抄）

```ts
{
    id: 52301,
    event: '老师把你叫到办公室，让你做了一份不属于这个年级的卷子。',
    grade: 1,
    include: 'INT>=8&AGE>=11&AGE<16',
    exclude: 'EVT?[52301]',
    branch: [
        { condition: 'INT>=11', event: 52302 },
        { condition: 'INT>=9', event: 52303 },
        { condition: 'INT<9', event: 52304 },
    ],
},
{ id: 52302, event: '你拿了省一等奖。名字被贴在走廊最显眼的那面墙上。', grade: 2, NoRandom: true, effect: { INT: 2, SPR: 1 } },
{ id: 52303, event: '你在市里拿了名次，奖品是一套文具。', grade: 1, NoRandom: true, effect: { INT: 1 } },
{ id: 52304, event: '你只做出三道题。老师说没关系，让你回去了。', grade: 0, NoRandom: true, effect: { SPR: 1 } },
{ id: 52311, event: '你进了集训队。同龄人在谈恋爱，你在做题。', grade: 2, include: 'EVT?[52302]', exclude: 'EVT?[52311]', effect: { INT: 3, STR: -1, SPR: -2 } },
{
    id: 52312,
    event: '分数出来了。你的分够上任何一所。',
    grade: 2,
    include: '(EVT?[52302,52303])&(AGE>=17)',
    exclude: 'EVT?[52312]',
    effect: { MNY: 1, SPR: 2 },
    branch: [
        { condition: 'INT>=12', event: 52313 },
        { condition: 'INT<12', event: 52314 },
    ],
},
{ id: 52313, event: '你去了清华。报到那天，你在校门口站了很久。', grade: 3, NoRandom: true, effect: { INT: 2, MNY: 2, SPR: 2 } },
{ id: 52314, event: '你上了一所很好的大学，但不是那一所。', grade: 1, NoRandom: true, effect: { INT: 1, MNY: 1 } },
{ id: 52316, event: '毕业时你有三份 offer，选了离家最远的那份。', grade: 2, include: '(EVT?[52313])&(AGE>=22)', exclude: 'EVT?[52316]', effect: { MNY: 3, SPR: 1 } },
{ id: 52317, event: '三十岁那年你发现，除了做题，你什么都不会。', grade: 1, include: '(EVT?[52313])&(AGE>=28)', exclude: 'EVT?[52317]', effect: { SPR: -3 } },
```

实测（400 局）：52301 触发 8%、52312 出分 3%、52313 清华 1%、52316 / 52317 各 1%。

### 三、新增事件 E5 航天（8 条，原文照抄）

```ts
{
    id: 52701,
    event: '体检的医生看了你的片子很久，说：你适合上天。',
    grade: 1,
    include: '((TLT?[9329])|(STR>=8&INT>=8))&(AGE>=20)&(AGE<32)',
    exclude: 'EVT?[52701]',
    branch: [
        { condition: 'INT>=13&STR>=9', event: 52702 },
        { condition: 'STR>=9', event: 52703 },
        { condition: 'STR<9', event: 52704 },
    ],
},
{ id: 52702, event: '你被选为载荷专家。名单贴在食堂门口，你的名字在最后一行。', grade: 3, NoRandom: true, effect: { INT: 3, STR: 2, SPR: 2 } },
{ id: 52703, event: '你成了飞行员。第一次单飞，你在云上待了四十分钟。', grade: 2, NoRandom: true, effect: { STR: 2, SPR: 1 } },
{ id: 52704, event: '离心机转到 6G，你的视野先黑了。', grade: 0, NoRandom: true, effect: { STR: -1, SPR: -1 } },
{ id: 52711, event: '第一次进模拟舱，你在里面待了八个小时，出来时腿是软的。', grade: 2, include: 'EVT?[52702]', exclude: 'EVT?[52711]', effect: { INT: 2, SPR: 1 } },
{ id: 52712, event: '发射那天，家里人挤在电视机前，谁都没说话。', grade: 3, include: 'EVT?[52702]', exclude: 'EVT?[52712]', effect: { SPR: 3, MNY: 1 } },
{ id: 52713, event: '在轨的第七天，你一天里看了十六次日落。', grade: 3, include: 'EVT?[52712]', exclude: 'EVT?[52713]', effect: { SPR: 4 } },
{ id: 52714, event: '体检报告上写着脊柱的问题。你的飞行生涯到这儿。', grade: 1, include: 'EVT?[52703]', exclude: 'EVT?[52714]', effect: { STR: -2, MNY: 1 } },
```

实测：强制带 9329 跑 120 局，52701 89% → 52702 86% → 52712/52713 86%，成就 949 / 950 各 103 次；普通局里 52701 1%，走飞行员支线 52703 1%、52714 停飞 1%。

### 四、新增成就（6 条，原文照抄）

```ts
export const extendedAchievements: Achievement[] = [
    { id: 938, name: '天才少年', description: '被叫去办公室做一份不属于这个年级的卷子', grade: 1, condition: 'EVT?[52301]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 939, name: '保送', description: '省一等奖贴在走廊最显眼的那面墙上', grade: 2, condition: 'EVT?[52302]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 940, name: '清华', description: '报到那天，在校门口站了很久', grade: 3, condition: 'EVT?[52313]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 949, name: '上天', description: '发射那天，家里人挤在电视机前，谁都没说话', grade: 3, condition: 'EVT?[52712]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 950, name: '出舱', description: '一天里看了十六次日落', grade: 3, condition: 'EVT?[52713]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 951, name: '停飞', description: '体检报告上写着脊柱的问题', grade: 1, condition: 'EVT?[52714]', hide: false, opportunity: AchievementOpportunity.Trajectory },
]
```

### 五、成就合并通道（`index.ts`，改动前 / 改动后）

成就原先根本没有扩展通道，`extendedAchievements` 加进去也不会被 `core/achievement.ts` 的 `OpportunityMap` 收录（那个索引在模块 import 时就构建好了），必须在这里合并。

```ts
// 改动前
import { extendedTalents, extendedEvents, extendedEventWeights } from './extensions'

for (const talent of extendedTalents) {
    if (!talentMap.has(talent.id)) talentMap.set(talent.id, talent)
}

for (const event of extendedEvents) {
    if (!eventMap.has(event.id)) eventMap.set(event.id, event)
}

// 改动后（在上面两段之后新增）
for (const achievement of extendedAchievements) {
    if (!achievementMap.has(achievement.id)) achievementMap.set(achievement.id, achievement)
}
```

### 六、权重表（新增条目，原文照抄）

```ts
    /* 剧情线权重按主池真实总量校准，不是方案里的 250 / 500。
     * 主池每一年多打底 1.6 万~4 万权重（13 岁的 10157 一条就 20000），
     * 20 岁以后因为修仙线有 40 万权重的节点，单年总量能到 60 万。
     * 所以：普通年龄段的线要用几千，20 岁以后的线要上万。
     * 这些值全部只对 include 命中的人生效，不会稀释别人。
     */
    [52301, 2500],
    [52311, 4000],
    [52312, 5000],
    [52316, 5000],
    [52317, 3000],
    [52701, 15000],
    [52711, 20000],
    [52712, 20000],
    [52713, 20000],
    [52714, 15000],
```

### 七、落地时改掉的 6 处方案设定（方案原文 → 实际，及原因）

方案写的是"待定稿"，落地后跑出数据，这 6 处必须改，否则就是死数据：

**1. `52301` 的入口门槛：`INT>=10` → `INT>=8`**

```ts
// 方案原文
include: 'INT>=10&AGE>=11&AGE<16',
// 实际
include: 'INT>=8&AGE>=11&AGE<16',
```

原因：开局属性点上限 10，800 局实测开局 INT 分布是 `2:27 3:101 4:201 5:194 6:137 7:90 8:38 9:8 10:4`，INT>=10 只占 0.5%。按 INT>=10 写，这条线的入口命中率是 2.1%，且省一分支永远打不到。

**2. `52301` 的分支：`INT>=13 / INT>=11 / INT<11` → `INT>=11 / INT>=9 / INT<9`**

```ts
// 方案原文
branch: [
    { condition: 'INT>=13', event: 52302 },
    { condition: 'INT>=11', event: 52303 },
    { condition: 'INT<11', event: 52304 },
],
// 实际
branch: [
    { condition: 'INT>=11', event: 52302 },
    { condition: 'INT>=9', event: 52303 },
    { condition: 'INT<9', event: 52304 },
],
```

原因同上：开局 INT>=13 的局在 800 局里是 **0 次**，省一等奖挂在一条谁都到不了的分支上。

**3. `52312` 的分支：三档减成两档，删掉 `52315`**

```ts
// 方案原文（含 52315）
branch: [
    { condition: 'INT>=14', event: 52313 },
    { condition: 'INT>=11', event: 52314 },
    { condition: 'INT<11', event: 52315 },
],
// 实际
branch: [
    { condition: 'INT>=12', event: 52313 },
    { condition: 'INT<12', event: 52314 },
],
```

```ts
// 删除的事件（方案原文）
{ id: 52315, event: '你上了本地一所学校，离家两站公交。', grade: 0, NoRandom: true, effect: { SPR: 1 } },
```

原因：`52312` 的 include 是 `(EVT?[52302,52303])&(AGE>=17)`，能到这里的人一定走过省一或市名次，即 INT 一定 >=9，所以 `INT<11` 的兜底分支**永远不可能成立**。留着就是一条零命中的死分支，直接把兜底挪给 `52314`（"上了一所很好的大学，但不是那一所"），清华的门槛同步从 14 调到 12。

**4. `52316` 加年龄：无年龄限制 → `AGE>=22`**

```ts
// 方案原文
{ id: 52316, event: '毕业时你有三份 offer，选了离家最远的那份。', grade: 2, include: 'EVT?[52313]', exclude: 'EVT?[52316]', effect: { MNY: 3, SPR: 1 } },
// 实际
{ id: 52316, event: '毕业时你有三份 offer，选了离家最远的那份。', grade: 2, include: '(EVT?[52313])&(AGE>=22)', exclude: 'EVT?[52316]', effect: { MNY: 3, SPR: 1 } },
```

原因：`52313` 最早 17 岁触发，不加年龄会出现"十七岁毕业、三份 offer"。

**5. `52317` 的条件：`SPR<6` → `AGE>=28`**

```ts
// 方案原文
{ id: 52317, event: '三十岁那年你发现，除了做题，你什么都不会。', grade: 1, include: '(EVT?[52313])&(SPR<6)', exclude: 'EVT?[52317]', effect: { SPR: -3 } },
// 实际
{ id: 52317, event: '三十岁那年你发现，除了做题，你什么都不会。', grade: 1, include: '(EVT?[52313])&(AGE>=28)', exclude: 'EVT?[52317]', effect: { SPR: -3 } },
```

原因有两个：一是不加年龄会在二十岁出头就说"三十岁那年"；二是 `SPR<6` 在 800 局里触发 **0 次**——这条线自己就在加 SPR（52302 +1、52312 +2、52313 +2 共 +5，而开局快乐固定 5），写死在 6 以下等于永远不成立。

**6. `9329` 稀有度 `grade: 3` → `grade: 2`，`52701` 改双入口、权重 30000 → 15000**

```ts
// 方案原文（天赋）
{ id: 9329, name: '航天苗子', description: '体检医生说你适合上天，体质+8 智力+10', grade: 3, max: 1, effect: { INT: 10, STR: 8 } },
// 实际
{ id: 9329, name: '航天苗子', description: '体检医生说你适合上天，体质+8 智力+10', grade: 2, max: 1, effect: { INT: 10, STR: 8 } },
```

```ts
// 方案原文（入口）
include: 'TLT?[9329]&AGE>=20&AGE<32',
// 实际
include: '((TLT?[9329])|(STR>=8&INT>=8))&(AGE>=20)&(AGE<32)',
```

原因：传说级（g3）每次抽取的基准权重是 1/1000，10 次抽取里某一条具体传说天赋的出现率不到 0.1%。800 局实测 `9329` 被抽到 **0 次**——整条航天线是死的。降成 g2 后 800 局 1 次，仍然极稀有，所以给它补第二条由身体（`STR>=8&INT>=8`）开的路：航天员靠天赋，飞行员靠身体，两支共用一个入口，52703 → 52714 那条支线因此才活过来。

> 与"开门天赋必须 g3"的旧约定冲突，这里从实践推翻它：**g3 的钥匙等于不存在的钥匙**。真正需要守住的是"一扇门只配一把钥匙"，不是"钥匙必须最稀有"。稀有度只决定有多少人能抽到，不决定线是否存在。

---

## 2026-12-04 14:52 · 修复 9101 / 9108 / 9109 三条天赋的文案与实现对不上，并修正 5 条天赋的条件写错

改动文件：`packages/data/src/extensions.ts`、`packages/data/src/talent.types.ts`、`packages/core/src/talent.ts`、`packages/core/src/talent.spec.ts`（新增）

### 顺手查出的真 bug：`?` 不是区间，是「属于集合」

条件里 `?` 的语义是**成员判定**（`STR?[8,999]` = 体质等于 8 或 999），不是区间。我当初照着自己的误解写了 5 条，等于给天赋埋了半死状态：

```ts
// 改动前（全部写错，只有恰好等于第一个值时才触发）
{ id: 9001, name: '早起鸟儿', description: '每天精神饱满，快乐+1', grade: 0, max: 3, condition: '(AGE?[1,100])', effect: { SPR: 1 } },
{ id: 9002, name: '夜猫子', description: '夜里灵感迸发，智力+1', grade: 0, max: 3, condition: '(INT?[0,999])', effect: { INT: 1 } },
{ id: 9008, name: '书虫', description: '手不释卷，智力+2', grade: 0, max: 3, condition: '(INT?[5,999])', effect: { INT: 2 } },
{ id: 9101, name: '过目不忘', description: '智力属性翻倍时额外+3', grade: 1, max: 2, condition: '(INT?[10,999])', effect: { INT: 3 } },
{ id: 9109, name: '长命百岁', description: '体质高时寿命+1', grade: 1, max: 2, condition: '(STR?[8,999])', effect: { SPR: 1 } },

// 改动后（改成比较符；文案与效果见下面各小节）
{ id: 9001, name: '早起鸟儿', description: '每天精神饱满，快乐+1', grade: 0, max: 3, condition: '(AGE>=1)', effect: { SPR: 1 } },
{ id: 9002, name: '夜猫子', description: '夜里灵感迸发，智力+1', grade: 0, max: 3, condition: '(INT>=0)', effect: { INT: 1 } },
{ id: 9008, name: '书虫', description: '手不释卷，智力+2', grade: 0, max: 3, condition: '(INT>=5)', effect: { INT: 2 } },
{ id: 9101, name: '过目不忘', description: '智力够高时额外+3', grade: 1, max: 2, condition: '(INT>=10)', effect: { INT: 3 } },
{ id: 9109, name: '长命百岁', description: '体质高时寿命+1', grade: 1, max: 2, condition: '(STR>=8)', effect: { LIF: 1 } },
```

实测：改前 `9109` 只有体质**正好 8** 才触发（9、10、12 全不触发）；改后 8 及以上都触发。

### 9101 过目不忘 —— 只改文案

原因：文案写「智力属性翻倍时额外+3」，但引擎里根本没有「属性翻倍」这种机制，实现向文案靠等于新造一套结算规则，不做。文案改回描述真实行为（`INT>=10` 时触发，平加 3 点）。

```ts
// 改动前
{ id: 9101, name: '过目不忘', description: '智力属性翻倍时额外+3', grade: 1, max: 2, condition: '(INT?[10,999])', effect: { INT: 3 } },
// 改动后（条件改为 INT>=10，效果未动）
{ id: 9101, name: '过目不忘', description: '智力够高时额外+3', grade: 1, max: 2, condition: '(INT>=10)', effect: { INT: 3 } },
```

### 9108 学霸基因 —— 去掉条件，效果改为保底 +1

原因：文案写「智力高时额外+5，低时+1」，但条件是 `INT>=8`，低智力角色**抽都抽不到**，后半句是空话。按「去掉条件、改成 +1 保底」处理，让低智力角色也能拿到，文案同步改成描述真实效果。

```ts
// 改动前
{ id: 9108, name: '学霸基因', description: '智力高时额外+5，低时+1', grade: 1, max: 2, condition: '(INT?[8,999])', effect: { INT: 5 } },
// 改动后
{ id: 9108, name: '学霸基因', description: '智力+1，起步就比同龄人快一点', grade: 1, max: 2, effect: { INT: 1 } },
```

> 这一条会让 9108 明显变弱（g1 档只有 +1，最多触发 2 次合计 +2）。如果觉得亏，可以回头把 `max` 改大或效果改回 +3，但那是另一次改动，要单开一条记录。

### 9109 长命百岁 —— 效果由 SPR+1 换成 LIF+1

原因：文案写「寿命+1」，实际加的是快乐。天赋效果原本不支持寿命（`TalentEffect` 只有 MNY/STR/INT/CHR/SPR/RND），所以这次动了两处引擎代码，让「寿命」成为天赋可用的效果：

```ts
// packages/data/src/talent.types.ts —— TalentEffect 新增一个字段
    /** 额外寿命 */
    readonly LIF?: number

// packages/core/src/talent.ts —— trigger() 里，属性结算之后单独处理寿命
            draft.props = propsEffect(draft.props, pe)
            // 寿命不挂在属性上，单独加到 life（与事件 effect 的处理一致）
            if (effect.LIF) draft.life += effect.LIF
```

词条本体：

```ts
// 改动前
{ id: 9109, name: '长命百岁', description: '体质高时寿命+1', grade: 1, max: 2, condition: '(STR?[8,999])', effect: { SPR: 1 } },
// 改动后（文案未动，条件见上文修正，效果换成寿命）
{ id: 9109, name: '长命百岁', description: '体质高时寿命+1', grade: 1, max: 2, condition: '(STR>=8)', effect: { LIF: 1 } },
```

> 这是本项目**第一次让引擎支持新的词条字段**。写这条是为了留个记号：以后如果再出现「文案能写、引擎做不到」的情况，要么改文案（首选，不动引擎），要么像这次一样明确记录下来并补测试。`packages/core/src/talent.spec.ts` 里追加了 3 条用例锁住行为（体质 7 不加寿命、8 加；智力 9 不触发 9101、10 触发；9108 无条件下 +1）。

---

## 2026-12-03 20:51 · 复活 5 条永远触发不到的事件

改动文件：`packages/data/src/age.xlsx`（第 17~19 列，并补了表头 `event[]` 声明）

这 5 条在事件表里存在，但不在任何年龄池、也不是任何分支的目标，实际上永远不可能出现。按各自的邻居事件写回对应年龄组：

| id | 文案 | 写回年龄 | 权重 | 判断依据 |
|---|---|---|---|---|
| 10028 | 你很调皮，喜欢在家到处乱跑。 | 3 / 5 / 6 / 7 / 9 岁 | 100 | 与 10052 同 `include` 且互相 `exclude`，属同组替代 |
| 10378 | 准备渡劫。 | 400~499 岁 | 1000 | 紧跟 10377「突破到渡劫期」，条件要求 `EVT?[10377]` |
| 10427 | 清华北大合并为清北大学。 | 21~98 岁 | 100 | 与 10430 / 10431 同属时代新闻组 |
| 10428 | 南京大学和同济大学合并为南同大学。 | 21~98 岁 | 100 | 与 10429 互斥 |
| 10429 | 南京大学和东南大学合并为京东大学。 | 21~98 岁 | 100 | 与 10428 互斥 |

事件原文（未改动，仅位置变动）：

```ts
{ id: 10028, event: '你很调皮，喜欢在家到处乱跑。' }
{ id: 10378, event: '准备渡劫。' }
{ id: 10427, event: '清华北大合并为清北大学。' }
{ id: 10428, event: '南京大学和同济大学合并为南同大学。' }
{ id: 10429, event: '南京大学和东南大学合并为京东大学。' }
```

踩过的坑：`age.xlsx` 原本 15 个 `event[]` 列已写满，我先把新条目写进第 17 列但没补表头，`pnpm build:data` **静默无变化**。表头没声明的列 `v-transform` 直接忽略。

结果：可达事件 1580 → 1585，死数据归零。`snapshots/age.json` 的 diff 为纯新增 1356 行、零删除。

---

## 2026-12-03 15:48 · 14 条日常事件补年龄段与一次性语义，权重改可调

改动文件：`packages/data/src/extensions.ts`

原因：这 14 条在 09:37 那版里没有任何年龄限制，被塞进每一年的事件池后，「买房」「跑马拉松」「捐毕生积蓄」会在婴幼儿期出现，而且一生重复五六次。

处理：每条补 `include` 年龄段 + `exclude: 'EVT?[自己]'`（一生只出现一次）。另修 50010 台词里误留的英文单词。

```ts
// 50010 文案修正
// 改动前
{ id: 50010, event: '你在雨天 forgot 带伞，淋成了落汤鸡。', grade: 0, effect: { STR: -1, SPR: -1 } },
// 改动后
{ id: 50010, event: '你在雨天忘了带伞，淋成了落汤鸡。', grade: 0, include: 'AGE>=6&AGE<70', exclude: 'EVT?[50010]', effect: { STR: -1, SPR: -1 } },
```

14 条改后的完整原文（文案、稀有度、效果均未变，只加了 `include` / `exclude`）：

```ts
{ id: 50001, event: '你参加了社区的天赋设计大赛，居然拿了奖。', grade: 1, include: 'AGE>=6&AGE<19', exclude: 'EVT?[50001]', effect: { SPR: 2, MNY: 1 } },
{ id: 50002, event: '你在深夜刷到人生重开模拟器，陷入沉思。', grade: 0, include: 'AGE>=12&AGE<45', exclude: 'EVT?[50002]', effect: { SPR: -1, INT: 1 } },
{ id: 50003, event: '你决定不再内卷，选择躺平。', grade: 0, include: 'AGE>=18&AGE<45', exclude: 'EVT?[50003]', effect: { SPR: 3, MNY: -1 } },
{ id: 50004, event: '你坚持每天写日记，记录了这一生。', grade: 0, include: 'AGE>=10&AGE<75', exclude: 'EVT?[50004]', effect: { INT: 1, SPR: 1 } },
{ id: 50005, event: '你把攒下的钱投进了股市，血本无归。', grade: 0, include: 'AGE>=22&AGE<70', exclude: 'EVT?[50005]', effect: { MNY: -3, SPR: -2 } },
{ id: 50006, event: '你收养了一只流浪猫，生活多了几分温暖。', grade: 1, include: 'AGE>=18&AGE<75', exclude: 'EVT?[50006]', effect: { SPR: 3 } },
{ id: 50007, event: '你学会了做饭，从此告别外卖。', grade: 0, include: 'AGE>=14&AGE<65', exclude: 'EVT?[50007]', effect: { STR: 1, SPR: 1, MNY: 1 } },
{ id: 50008, event: '你参加马拉松并跑完了全程。', grade: 1, include: 'AGE>=16&AGE<60', exclude: 'EVT?[50008]', effect: { STR: 3, SPR: 2 } },
{ id: 50009, event: '你的代码被开源社区 star 了。', grade: 1, include: 'AGE>=16&AGE<50', exclude: 'EVT?[50009]', effect: { INT: 2, SPR: 2 } },
{ id: 50010, event: '你在雨天忘了带伞，淋成了落汤鸡。', grade: 0, include: 'AGE>=6&AGE<70', exclude: 'EVT?[50010]', effect: { STR: -1, SPR: -1 } },
{ id: 50011, event: '你遇到了一位改变你人生轨迹的导师。', grade: 2, include: 'AGE>=12&AGE<40', exclude: 'EVT?[50011]', effect: { INT: 4, SPR: 3 } },
{ id: 50012, event: '你终于买下了梦寐以求的房子。', grade: 2, include: 'AGE>=25&AGE<65', exclude: 'EVT?[50012]', effect: { MNY: -5, SPR: 5 } },
{ id: 50013, event: '你参加了一场说走就走的旅行。', grade: 1, include: 'AGE>=16&AGE<70', exclude: 'EVT?[50013]', effect: { SPR: 4, MNY: -2 } },
{ id: 50014, event: '你把毕生积蓄捐给了希望工程。', grade: 2, include: 'AGE>=45&AGE<95', exclude: 'EVT?[50014]', effect: { MNY: -8, SPR: 6 } },
```

抽取权重从写死 1 改成可调表（原版单条事件权重约 100，权重 1 时整组词条几乎看不见）：

```ts
export const extendedEventWeights: Map<number, number> = new Map([
    [50001, 4], [50002, 4], [50003, 4], [50004, 4], [50005, 4], [50006, 4], [50007, 4],
    [50008, 4], [50009, 4], [50010, 4], [50011, 4], [50012, 4], [50013, 4], [50014, 4],
    [50020, 25],
])
```

排除语义的坑（写在这里防止以后再踩）：`exclude` 是「命中就屏蔽该事件」，所以一次性必须写 `EVT?[id]`（已触发过）。写成 `EVT![id]`（从未触发）等于永远屏蔽，事件一条都出不来。

---

## 2026-12-03 13:18 · 新增属性判定分支组 50020–50024（高考）

改动文件：`packages/data/src/extensions.ts`、`packages/core/src/event.spec.ts`（9 条回归测试）

设计约束：分支**完全由属性自动判定**，玩家不做任何选择、不中断推进；子事件 `NoRandom: true`，不进随机池；子事件不再带 `branch`，保持单层；`branch` 按顺序命中即返回，等价于优先级。

```ts
{
    id: 50020,
    event: '高考结束，志愿表摊在桌上。',
    grade: 0,
    include: 'AGE>15&AGE<25',
    branch: [
        { condition: 'INT>=8', event: 50021 },
        { condition: 'MNY>=8', event: 50022 },
        { condition: 'STR>=8', event: 50023 },
        { condition: 'INT<8&MNY<8&STR<8', event: 50024 },
    ],
},
{ id: 50021, event: '你考进了心仪的大学，书桌前第一次觉得未来是自己的。', grade: 1, NoRandom: true, effect: { INT: 2, SPR: 2 } },
{ id: 50022, event: '家里凑钱送你出国读书，异国的课堂让你大开眼界。', grade: 1, NoRandom: true, effect: { MNY: -2, INT: 1, CHR: 1 } },
{ id: 50023, event: '你被体育特招录取，从此跑道成了你的青春。', grade: 1, NoRandom: true, effect: { STR: 2, SPR: 2 } },
{ id: 50024, event: '你进了一所普通学校，日子平淡，倒也安稳。', grade: 0, NoRandom: true, effect: { SPR: 1 } },
```

---

## 2026-12-03 09:37 · 初次注入：30 个天赋 + 14 条事件

改动文件：`packages/data/src/extensions.ts`（新建）、`packages/data/src/index.ts`（合并进 dist Map）

天赋用 ID 段 9001–9305，事件用 50000+，避开原版（天赋 1001–2036 / 事件 10000–40084）。

### 天赋 30 条

```ts
// ——— 普通 g0 ———
{ id: 9001, name: '早起鸟儿', description: '每天精神饱满，快乐+1', grade: 0, max: 3, condition: '(AGE?[1,100])', effect: { SPR: 1 } },
{ id: 9002, name: '夜猫子', description: '夜里灵感迸发，智力+1', grade: 0, max: 3, condition: '(INT?[0,999])', effect: { INT: 1 } },
{ id: 9003, name: '运动细胞', description: '身体倍儿棒，体质+2', grade: 0, max: 3, effect: { STR: 2 } },
{ id: 9004, name: '精打细算', description: '钱袋子捂得紧，家境+2', grade: 0, max: 3, effect: { MNY: 2 } },
{ id: 9005, name: '天生乐观', description: '笑对人生，快乐+2', grade: 0, max: 3, effect: { SPR: 2 } },
{ id: 9006, name: '好奇心重', description: '爱问为什么，智力+1 快乐+1', grade: 0, max: 3, effect: { INT: 1, SPR: 1 } },
{ id: 9007, name: '社交牛人', description: '朋友遍天下，颜值+1 快乐+1', grade: 0, max: 3, effect: { CHR: 1, SPR: 1 } },
{ id: 9008, name: '书虫', description: '手不释卷，智力+2', grade: 0, max: 3, condition: '(INT?[5,999])', effect: { INT: 2 } },

// ——— 稀有 g1 ———
{ id: 9101, name: '过目不忘', description: '智力属性翻倍时额外+3', grade: 1, max: 2, condition: '(INT?[10,999])', effect: { INT: 3 } },
{ id: 9102, name: '天生丽质', description: '颜值+4，走到哪都是焦点', grade: 1, max: 2, effect: { CHR: 4 } },
{ id: 9103, name: '钢铁意志', description: '体质+4，风雨不动安如山', grade: 1, max: 2, effect: { STR: 4 } },
{ id: 9104, name: '财运亨通', description: '家境+5，财神爷眷顾', grade: 1, max: 2, effect: { MNY: 5 } },
{ id: 9105, name: '乐天派', description: '快乐+5，烦恼自动远离', grade: 1, max: 2, effect: { SPR: 5 } },
{ id: 9106, name: '全能选手', description: '全属性+1，样样通样样松', grade: 1, max: 2, effect: { MNY: 1, STR: 1, INT: 1, CHR: 1, SPR: 1 } },
{ id: 9107, name: '招财猫', description: '随机属性+4', grade: 1, max: 2, effect: { RND: 4 } },
{ id: 9108, name: '学霸基因', description: '智力高时额外+5，低时+1', grade: 1, max: 2, condition: '(INT?[8,999])', effect: { INT: 5 } },
{ id: 9109, name: '长命百岁', description: '体质高时寿命+1', grade: 1, max: 2, condition: '(STR?[8,999])', effect: { SPR: 1 } },

// ——— 史诗 g2 ———
{ id: 9201, name: '天才少年', description: '智力+8，智商碾压众生', grade: 2, max: 1, effect: { INT: 8 }, exclude: [9202] },
{ id: 9202, name: '运动健将', description: '体质+8，身体素质拉满', grade: 2, max: 1, effect: { STR: 8 }, exclude: [9201] },
{ id: 9203, name: '绝世容颜', description: '颜值+8，回头率百分百', grade: 2, max: 1, effect: { CHR: 8 } },
{ id: 9204, name: '豪门嫡子', description: '家境+10，含着金汤匙出生', grade: 2, max: 1, effect: { MNY: 10 } },
{ id: 9205, name: '永远快乐', description: '快乐+10，这是个没有悲伤的世界', grade: 2, max: 1, effect: { SPR: 10 } },
{ id: 9206, name: '六边形战士', description: '全属性+4，没有短板', grade: 2, max: 1, effect: { MNY: 4, STR: 4, INT: 4, CHR: 4, SPR: 4 } },
{ id: 9207, name: '幸运女神', description: '随机属性+8，命运偏爱', grade: 2, max: 1, effect: { RND: 8 } },
{ id: 9208, name: '盲盒大师', description: '开局额外获得一个随机天赋', grade: 2, max: 1, replacement: { grade: 1 } },

// ——— 传说 g3 ———
{ id: 9301, name: '天选之人', description: '全属性+8，主角光环加身', grade: 3, max: 1, effect: { MNY: 8, STR: 8, INT: 8, CHR: 8, SPR: 8 }, exclude: [9302] },
{ id: 9302, name: '人间清醒', description: '智力+15 快乐+5，看透一切', grade: 3, max: 1, effect: { INT: 15, SPR: 5 }, exclude: [9301] },
{ id: 9303, name: '富可敌国', description: '家境+20，钱已经不是问题', grade: 3, max: 1, effect: { MNY: 20 } },
{ id: 9304, name: '不老传说', description: '体质+15 快乐+5，岁月不败', grade: 3, max: 1, effect: { STR: 15, SPR: 5 } },
{ id: 9305, name: '传奇盲盒', description: '开局额外获得两个随机天赋', grade: 3, max: 1, replacement: { grade: 2 } },
```

> 其中 9101 / 9108 / 9109 三条已于 2026-12-04 修订，差异见本文件顶部条目。

### 事件 14 条（50001–50014）

```ts
{ id: 50001, event: '你参加了社区的天赋设计大赛，居然拿了奖。', grade: 1, effect: { SPR: 2, MNY: 1 } },
{ id: 50002, event: '你在深夜刷到人生重开模拟器，陷入沉思。', grade: 0, effect: { SPR: -1, INT: 1 } },
{ id: 50003, event: '你决定不再内卷，选择躺平。', grade: 0, effect: { SPR: 3, MNY: -1 } },
{ id: 50004, event: '你坚持每天写日记，记录了这一生。', grade: 0, effect: { INT: 1, SPR: 1 } },
{ id: 50005, event: '你把攒下的钱投进了股市，血本无归。', grade: 0, effect: { MNY: -3, SPR: -2 } },
{ id: 50006, event: '你收养了一只流浪猫，生活多了几分温暖。', grade: 1, effect: { SPR: 3 } },
{ id: 50007, event: '你学会了做饭，从此告别外卖。', grade: 0, effect: { STR: 1, SPR: 1, MNY: 1 } },
{ id: 50008, event: '你参加马拉松并跑完了全程。', grade: 1, effect: { STR: 3, SPR: 2 } },
{ id: 50009, event: '你的代码被开源社区 star 了。', grade: 1, effect: { INT: 2, SPR: 2 } },
{ id: 50010, event: '你在雨天 forgot 带伞，淋成了落汤鸡。', grade: 0, effect: { STR: -1, SPR: -1 } },
{ id: 50011, event: '你遇到了一位改变你人生轨迹的导师。', grade: 2, effect: { INT: 4, SPR: 3 } },
{ id: 50012, event: '你终于买下了梦寐以求的房子。', grade: 2, effect: { MNY: -5, SPR: 5 } },
{ id: 50013, event: '你参加了一场说走就走的旅行。', grade: 1, effect: { SPR: 4, MNY: -2 } },
{ id: 50014, event: '你把毕生积蓄捐给了希望工程。', grade: 2, effect: { MNY: -8, SPR: 6 } },
```

> 50010 的台词错误、以及这 14 条缺年龄段的问题，均在 2026-12-03 15:48 修掉，见上一条。
