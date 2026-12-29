/**
 * 天道之子目录 —— 天赋 9334、境界阶梯、战斗目录、雷劫全过、追加文本的唯一真相源。
 *
 * 设计红线：
 * - 原版词条一字不改（法则一）：战斗节点不动文本 / include / exclude / branch / effect，
 *   只在引擎结算层按本目录封死「战斗中走向 10000」的分支，并按目录追加一句纯文本。
 * - 雷劫全过按目录化「额外通过路径」挂在原版 10392~10400 / 10402~10408 / 40054~40055，
 *   相当于悟出全部大道；原版 STR 阈值与 1134 轮回分支照旧生效。
 * - 玩家不做选择：境界比较读原版修仙事件旗标，他/她 7:3 读局内计数，不掷骰、不受属性影响。
 * - 新增战斗 / 境界 / 雷劫节点只改本文件一处，下游事件、自检全部派生。
 */
import type { Event } from './event.types'
import type { Talent } from './talent.types'

export const HEAVEN_TALENT_ID = 9334
export const F_HEAVEN_BATTLES = 'F_HEAVEN_BATTLES'
export const HEAVEN_TALENT_CONDITION = 'TLT?[9334]'
export const HEAVEN_LOW_HIM = 54201
export const HEAVEN_LOW_HER = 54202
export const HEAVEN_HIGH_HIM = 54203
export const HEAVEN_HIGH_HER = 54204

/** 纯钥匙、无属性、不与其他橙天赋互斥 */
export const heavenTalent: Talent = {
    id: HEAVEN_TALENT_ID,
    name: '天道之子',
    description: '你生来便被天道记在册上。刀兵加身不损分毫，九重天劫也只当是风过耳。',
    grade: 3,
    max: 1,
}

/** 境界阶梯：全部取自原版修仙事件，level 0 为凡人；同级按高处理 */
export interface HeavenRealmTier {
    readonly level: number
    readonly name: string
    readonly events: readonly number[]
}

export const heavenRealmLadder: readonly HeavenRealmTier[] = [
    { level: 1, name: '凝气一层', events: [10323] },
    { level: 2, name: '凝气二层', events: [10325, 40003] },
    { level: 3, name: '凝气三层', events: [10326] },
    { level: 4, name: '凝气四层', events: [10327, 40004] },
    { level: 5, name: '凝气五层', events: [10328] },
    { level: 6, name: '凝气六层', events: [10329, 40005, 40084] },
    { level: 7, name: '凝气七层', events: [10330] },
    { level: 8, name: '凝气八层', events: [10331] },
    { level: 9, name: '凝气九层', events: [10332] },
    { level: 10, name: '筑基一层', events: [10333, 40010] },
    { level: 11, name: '筑基二层', events: [10337] },
    { level: 12, name: '筑基三层', events: [10338] },
    { level: 13, name: '筑基四层', events: [10339] },
    { level: 14, name: '筑基五层', events: [10340] },
    { level: 15, name: '筑基六层', events: [10341, 40012] },
    { level: 16, name: '筑基七层', events: [10342, 40013] },
    { level: 17, name: '筑基八层', events: [10343] },
    { level: 18, name: '筑基九层', events: [10344, 40014] },
    { level: 19, name: '金丹一层', events: [10345, 10361, 40023] },
    { level: 20, name: '金丹二层', events: [10348] },
    { level: 21, name: '金丹三层', events: [10352] },
    { level: 22, name: '金丹四层', events: [10353] },
    { level: 23, name: '金丹五层', events: [10354, 40026] },
    { level: 24, name: '金丹六层', events: [10355] },
    { level: 25, name: '金丹七层', events: [10356, 40027] },
    { level: 26, name: '金丹八层', events: [10357] },
    { level: 27, name: '金丹九层 / 灵脉巅峰', events: [10358, 40028, 40083] },
    { level: 28, name: '元婴一层', events: [10365, 54099] },
    { level: 29, name: '元婴二层', events: [10369] },
    { level: 30, name: '元婴三层', events: [10370] },
    { level: 31, name: '元婴四层', events: [10371] },
    { level: 32, name: '元婴五层', events: [10372] },
    { level: 33, name: '元婴六层', events: [10373] },
    { level: 34, name: '元婴七层', events: [10374] },
    { level: 35, name: '元婴八层', events: [10375] },
    { level: 36, name: '元婴九层', events: [10376, 40032] },
    { level: 37, name: '渡劫期 / 化神', events: [10377, 40039, 54100] },
    { level: 38, name: '飞升 / 羽化', events: [10409, 40040, 40050, 40056] },
    { level: 39, name: '星尘境', events: [40058] },
]

/** 由已触发的原版修仙事件求主角境界，未入道为 0 */
export function resolveHeavenRealm(triggered: ReadonlySet<number>): number {
    let level = 0
    for (const tier of heavenRealmLadder) {
        if (level >= tier.level) continue
        if (tier.events.some(id => triggered.has(id))) level = tier.level
    }
    return level
}

/** 战斗目录：对手境界取自原版文本中的境界称谓；female 标记魔法少女固定「她」 */
export interface HeavenCombatSpec {
    readonly foe: string
    readonly realm: number
    readonly female?: boolean
}

export const heavenCombatCatalog: Readonly<Record<number, HeavenCombatSpec>> = {
    // 原版带 10000 死亡分支的战斗节点（天道之子封死死亡）
    10041: { foe: '村里小孩', realm: 0 },
    10359: { foe: '元婴大能', realm: 28 },
    11323: { foe: '狱中打手', realm: 0 },
    11455: { foe: '银河帝王', realm: 37 },
    11465: { foe: '强大的魔法少女', realm: 14, female: true },
    11466: { foe: '筑基期修士', realm: 10 },
    11467: { foe: '渡劫期修士', realm: 37 },
    20332: { foe: '恶堕的魔法少女', realm: 12, female: true },
    20336: { foe: '宗门任务', realm: 10 },
    20342: { foe: '杀害小师妹的筑基修士', realm: 10 },
    20363: { foe: '拍卖行外截杀', realm: 19 },
    20369: { foe: '金丹修士', realm: 19 },
    20577: { foe: '持械围殴', realm: 0 },
    21276: { foe: '持刀学生', realm: 0 },
    40033: { foe: '神游境魂修大能', realm: 37 },
    40070: { foe: '魔修', realm: 28 },
    40071: { foe: '脱胎境魂修', realm: 28 },
    40080: { foe: '无垢筑基修士', realm: 10 },
    40081: { foe: '太古灵脉修士', realm: 23 },
    // 原版已「斩杀 / 战胜 / 反杀」的战斗节点（只追加一句，不改胜利）
    10360: { foe: '元婴大能', realm: 28 },
    10364: { foe: '筑基修士', realm: 10 },
    11452: { foe: '看不见的怪物', realm: 28 },
    11456: { foe: '外星人', realm: 37 },
    20343: { foe: '筑基修士', realm: 10 },
    40008: { foe: '凝气修士', realm: 1 },
    40009: { foe: '筑基修士', realm: 10 },
    40029: { foe: '渡劫期修士', realm: 37 },
    40030: { foe: '元婴修士', realm: 28 },
    40031: { foe: '灾劫境魔修', realm: 37 },
    40032: { foe: '伪仙境魂修', realm: 36 },
    40083: { foe: '金丹九层修士', realm: 27 },
    40084: { foe: '净息修士', realm: 6 },
    52724: { foe: '筑基修士', realm: 10 },
}

/** 雷劫 / 元神劫 / 心魔劫 / 碎丹全过：原版劫节点 → 成功后的下一节点 */
export const heavenTribulationBypass: Readonly<Record<number, number>> = {
    10392: 10393, 10393: 10394, 10394: 10395, 10395: 10396,
    10396: 10397, 10397: 10398, 10398: 10399, 10399: 10400, 10400: 10401,
    10402: 10403, 10403: 10404, 10404: 10405, 10405: 10406,
    10406: 10407, 10407: 10408, 10408: 10409,
    40054: 40055, 40055: 40056,
}

/** 追加文本（NoRandom 纯文本，不进抽取池、不掷骰） */
export const heavenAddendumEvents: Event[] = [
    { id: HEAVEN_LOW_HIM, grade: 3, event: '天道垂怜，你稀里糊涂的打败了他。', NoRandom: true },
    { id: HEAVEN_LOW_HER, grade: 3, event: '天道垂怜，你稀里糊涂的打败了她。', NoRandom: true },
    { id: HEAVEN_HIGH_HIM, grade: 3, event: '杀他如砍瓜切菜。', NoRandom: true },
    { id: HEAVEN_HIGH_HER, grade: 3, event: '杀她如砍瓜切菜。', NoRandom: true },
]

/**
 * 追加句解析：境界低 → 「天道垂怜，你稀里糊涂的打败了他/她」；
 * 境界相等或高 → 「杀他/她如砍瓜切菜」。魔法少女固定「她」，其余按局内计数严格 7:3（他:她）。
 * 计数只在追加句实际发出时 +1，不消耗任何 RNG 流，属性无法影响频率。
 */
export function resolveHeavenAddendum(
    eventId: number,
    talents: ReadonlySet<number>,
    triggered: ReadonlySet<number>,
    flags: ReadonlyMap<string, number>,
): { id: number; battleCount: number } | undefined {
    const spec = heavenCombatCatalog[eventId]
    if (!spec || !talents.has(HEAVEN_TALENT_ID)) return undefined
    const lower = resolveHeavenRealm(triggered) < spec.realm
    const battleCount = (flags.get(F_HEAVEN_BATTLES) ?? 0) + 1
    const useHer = spec.female === true || (battleCount - 1) % 10 >= 7
    const id = lower
        ? (useHer ? HEAVEN_LOW_HER : HEAVEN_LOW_HIM)
        : (useHer ? HEAVEN_HIGH_HER : HEAVEN_HIGH_HIM)
    return { id, battleCount }
}

/** 原版战斗死亡分支的识别正则（自检用它兜底拦下漏登记的战斗节点） */
const COMBAT_DEATH_PATTERN = /战斗|打架|截杀|反杀|出手|围殴|夺舍|捅了|被人打死|魔法少女|魂幡|魂修/

/** 唯一目录自检：撞号 / 锚点漂移 / 漏登记战斗 / 雷劫路径错 / 7:3 频率失效一律报错 */
export function validateHeavenCatalog(
    knownEvents: ReadonlyMap<number, Event>,
    knownTalents: ReadonlyMap<number, Talent>,
): string[] {
    const issues: string[] = []
    const talent = knownTalents.get(HEAVEN_TALENT_ID)
    if (!talent) issues.push(`天赋 ${HEAVEN_TALENT_ID} 天道之子未并入天赋表`)
    else {
        if (talent.name !== '天道之子') issues.push('9334 名称必须为「天道之子」')
        if (talent.grade !== 3) issues.push('9334 必须是橙色（grade 3）天赋')
        if (talent.effect && Object.keys(talent.effect).length > 0)
            issues.push('9334 是纯钥匙天赋，不得带属性效果')
        if (talent.exclude?.length) issues.push('9334 不得与其他天赋互斥')
    }
    for (const e of heavenAddendumEvents) {
        const known = knownEvents.get(e.id)
        if (!known) issues.push(`追加文本事件 ${e.id} 未并入事件表`)
        else if (!known.NoRandom) issues.push(`追加文本事件 ${e.id} 必须 NoRandom`)
    }
    for (const tier of heavenRealmLadder) {
        for (const id of tier.events) {
            if (!knownEvents.has(id)) issues.push(`境界阶梯 ${tier.name} 引用不存在的事件 ${id}`)
        }
    }
    for (const [rawId, spec] of Object.entries(heavenCombatCatalog)) {
        const id = Number(rawId)
        const known = knownEvents.get(id)
        if (!known) issues.push(`战斗目录 ${id}（${spec.foe}）事件不存在`)
        if (spec.female && !JSON.stringify(known?.event ?? '').includes('魔法少女'))
            issues.push(`战斗目录 ${id} 标记 female 但原文不是魔法少女`)
        if (spec.realm < 0 || spec.realm > 39) issues.push(`战斗目录 ${id} 境界越界`)
    }
    // 反向兜底：任何带 10000 死亡分支的原版战斗词条都必须登记
    for (const e of knownEvents.values()) {
        if (e.id >= 50000) continue
        if (!e.branch?.some(b => b.event === 10000)) continue
        if (COMBAT_DEATH_PATTERN.test(JSON.stringify(e.event ?? '')) && !heavenCombatCatalog[e.id])
            issues.push(`漏登记战斗死亡节点 ${e.id}：${JSON.stringify(e.event)}`)
    }
    // 雷劫额外通过路径必须与各原版节点的第一条成功分支一致
    for (const [rawId, target] of Object.entries(heavenTribulationBypass)) {
        const id = Number(rawId)
        const known = knownEvents.get(id)
        if (!known) issues.push(`雷劫目录节点 ${id} 不存在`)
        else if (known.branch?.[0]?.event !== target)
            issues.push(`雷劫目录 ${id} 目标 ${target} 与原版成功分支 ${known.branch?.[0]?.event} 漂移`)
    }
    // 7:3 频率自检（无性别锁定的战斗循环 100 次）
    const talents = new Set([HEAVEN_TALENT_ID])
    const triggered = new Set<number>()
    const flags = new Map<string, number>()
    let him = 0
    let her = 0
    for (let i = 0; i < 100; i++) {
        const r = resolveHeavenAddendum(11466, talents, triggered, flags)
        if (!r) { issues.push('7:3 自检无法解析追加句'); break }
        flags.set(F_HEAVEN_BATTLES, r.battleCount)
        if (r.id === HEAVEN_LOW_HIM || r.id === HEAVEN_HIGH_HIM) him++
        else if (r.id === HEAVEN_LOW_HER || r.id === HEAVEN_HIGH_HER) her++
    }
    if (him !== 70 || her !== 30) issues.push(`他/她 频率漂移：${him}:${her}，应为 70:30`)
    const female = resolveHeavenAddendum(20332, talents, triggered, flags)
    if (female?.id !== HEAVEN_LOW_HER && female?.id !== HEAVEN_HIGH_HER)
        issues.push('魔法少女固定「她」失效')
    return issues
}
