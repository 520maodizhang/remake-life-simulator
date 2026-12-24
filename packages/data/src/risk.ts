/**
 * 3.10 风险轨道目录 —— 突发下行事件（诈骗 / 官司 / 事故 / 投资暴雷等）的唯一登记处。
 *
 * 新增一条风险事件，只在本文件的 riskCatalog 加一项即可，下游全部派生：
 *   - riskEvents       ：flavor='risk' 的事件（进 extendedEvents；含 branch group 结果子事件）
 *   - riskEventWeights ：抽取权重
 *   - riskAchievements ：对应成就（进 extendedAchievements）
 *   - 自检             ：撞号 / 概率读属性 / 账本越界 / 结果份额 / 文案照抄，一律报错
 *
 * 红线：
 *   - 原版词条一字不动，风险事件全部自创，不搬运、不改写原版。
 *   - 概率只认 AGE / EVT / F_ / TRIES，绝不读个人属性；玩家不做选择。
 *   - 横向接口：只写 F_CASH / F_HEALTH 两本已有账本，由 3.6 兑现速率
 *     （每 30 兑 ±1 MNY、每 6 兑 −1 STR）自动接入原版量纲，不新造账本。
 *     风险只带来下行代价（cash<=0、health>=0），不直接改 F_CAREER / F_SENIORITY；
 *     职业跌落由职业目录的 setback 层负责，两套不越界。
 *   - 复用 3.4d 结果互斥分流 branch.group：同一风险事件可按份额走不同后果，
 *     分流掷骰走风味流的 chanceRng，不扰动主线 / 概率 / 时序三条随机流。
 *   - 轨道参数在 tracks.ts，抽取沿用 relations.ts 的既有风味轨引擎，不新造并行引擎。
 */
import { AchievementOpportunity, type Achievement, type AchievementGrade } from './achievement.types'
import type { Event, EventGrade } from './event.types'
import { hasPersonalAttribute } from '../../condition/index'
import { MAX_EXTENSION_CASH_LOSS } from './economy'

/** 互斥结果分支（branch.group）：份额合计 <= 100，不足 100 的部分是「虚惊一场」 */
export type RiskOutcomeDef = {
    /** 结果事件 ID（53930+ 独立段） */
    readonly id: number
    /** 结果事件文本 */
    readonly text: string
    readonly grade: EventGrade
    /** 组内份额（0~100） */
    readonly chance: number
    /** 写进 F_CASH 的点数（<=0，每 30 兑 −1 MNY） */
    readonly cash: number
    /** 写进 F_HEALTH 的点数（>=0，每 6 兑 −1 STR） */
    readonly health: number
}

export type RiskEventDef = {
    /** 事件 ID（53920~53929 独立段） */
    readonly id: number
    /** 事件文本（对齐原版语感：短句、留白、不写具体年代） */
    readonly text: string
    readonly grade: EventGrade
    /** 触发条件：只允许 AGE / EVT / F_ / TRIES，不读个人属性 */
    readonly include: string
    /** 固定百分比概率（0~100），不读个人属性 */
    readonly chance: number
    /** 抽取权重 */
    readonly weight: number
    /** 直接写进 F_CASH 的点数（<=0） */
    readonly cash: number
    /** 直接写进 F_HEALTH 的点数（>=0） */
    readonly health: number
    /** 可选：结果互斥分支；填了则宿主本身不直接写账本，由命中的结果子事件写 */
    readonly outcomes?: readonly RiskOutcomeDef[]
    /** 配套成就（短名 + 简短结果描述，不照抄事件原文） */
    readonly achievement: {
        readonly id: number
        readonly name: string
        readonly description: string
        readonly grade: AchievementGrade
    }
}

/** 风险事件目录：唯一真相源 */
export const riskCatalog: readonly RiskEventDef[] = [
    {
        id: 53920,
        text: '一通电话催着你立刻转账，号码从没见过。',
        grade: 1,
        include: 'AGE>=18&AGE<=75',
        chance: 13,
        weight: 100,
        cash: 0,
        health: 0,
        outcomes: [
            { id: 53930, text: '你照着对方给的账号转了钱，之后再没人接。', grade: 1, chance: 35, cash: -30, health: 0 },
            { id: 53931, text: '你去银行柜台问了一句，把电话挂了。', grade: 0, chance: 65, cash: 0, health: 0 },
        ],
        achievement: { id: 1111, name: '来电', description: '那之后，陌生号码你都要多听两句', grade: 0 },
    },
    {
        id: 53921,
        text: '一纸传票寄到了家里。',
        grade: 1,
        include: 'AGE>=25&AGE<=65',
        chance: 12,
        weight: 100,
        cash: -18,
        health: 2,
        achievement: { id: 1112, name: '传票', description: '翻完那几页纸，你第一次认真找了律师', grade: 1 },
    },
    {
        id: 53922,
        text: '朋友拉你进了一个稳赚的项目。',
        grade: 1,
        include: 'AGE>=28&AGE<=60',
        chance: 14,
        weight: 100,
        cash: 0,
        health: 0,
        outcomes: [
            { id: 53932, text: '平台关了，账户里的数字再也点不开。', grade: 2, chance: 45, cash: -30, health: 2 },
            { id: 53933, text: '你提早撤了出来，只当交了一笔学费。', grade: 0, chance: 55, cash: -10, health: 0 },
        ],
        achievement: { id: 1113, name: '项目', description: '后来再提起这事，你只说看过一眼', grade: 0 },
    },
    {
        id: 53923,
        text: '路口一声急刹，你被撞倒在斑马线上。',
        grade: 2,
        include: 'AGE>=16&AGE<=75',
        chance: 12,
        weight: 100,
        cash: -12,
        health: 5,
        achievement: { id: 1114, name: '斑马线', description: '躺了半个月，走路时总先看两边', grade: 1 },
    },
    {
        id: 53924,
        text: '替人签了担保，到了还款日才想起自己按过手印。',
        grade: 1,
        include: 'AGE>=24&AGE<=58',
        chance: 12,
        weight: 100,
        cash: -25,
        health: 0,
        achievement: { id: 1115, name: '手印', description: '从那以后，别人的事你不再轻易落笔', grade: 1 },
    },
    {
        id: 53925,
        text: '合同里夹了一行小字，签字时谁都没留意。',
        grade: 1,
        include: 'AGE>=22&AGE<=55',
        chance: 13,
        weight: 100,
        cash: -18,
        health: 2,
        achievement: { id: 1116, name: '小字', description: '吃过亏之后，你学会把每一页都翻完', grade: 0 },
    },
    {
        id: 53926,
        text: '买来的东西没用几天就坏了，店家翻脸不认。',
        grade: 0,
        include: 'AGE>=20&AGE<=65',
        chance: 12,
        weight: 100,
        cash: -12,
        health: 0,
        achievement: { id: 1117, name: '来回', description: '跑了几趟，最后还是自己认了', grade: 0 },
    },
    {
        id: 53927,
        text: '家门虚掩着，抽屉里的东西少了一样。',
        grade: 1,
        include: 'AGE>=18&AGE<=80',
        chance: 12,
        weight: 100,
        cash: -15,
        health: 1,
        achievement: { id: 1118, name: '换锁', description: '出门前，你总要再拉一把门', grade: 0 },
    },
    {
        id: 53928,
        text: '一段断章取义的截图在本地群里传开了。',
        grade: 0,
        include: 'AGE>=18&AGE<=55',
        chance: 11,
        weight: 100,
        cash: 0,
        health: 3,
        achievement: { id: 1119, name: '截图', description: '解释了几句，最后懒得再说', grade: 0 },
    },
    {
        id: 53929,
        text: '干了大半年，工钱到了年底还没结清。',
        grade: 1,
        include: 'AGE>=20&AGE<=60',
        chance: 13,
        weight: 100,
        cash: -20,
        health: 1,
        achievement: { id: 1120, name: '欠条', description: '那张纸折了又折，一直夹在证件里', grade: 0 },
    },
]

const flagEffect = (cash: number, health: number): Pick<Event, 'effect'> => {
    const flags: Record<string, number> = {}
    if (cash !== 0) flags.F_CASH = cash
    if (health !== 0) flags.F_HEALTH = health
    return Object.keys(flags).length ? { effect: { flags } } : {}
}

/** 从目录派生 risk 轨事件（一生一次；有 outcomes 的事件走结果互斥组） */
export function buildRiskEvents(
    catalog: readonly RiskEventDef[] = riskCatalog,
): readonly Event[] {
    const out: Event[] = []
    for (const d of catalog) {
        const parent: Event = {
            id: d.id,
            event: d.text,
            grade: d.grade,
            flavor: 'risk',
            include: d.include,
            exclude: `EVT?[${d.id}]`,
            chance: d.chance,
            ...(d.outcomes
                ? {
                      branch: d.outcomes.map(o => ({
                          condition: 'AGE>=0',
                          event: o.id,
                          chance: o.chance,
                          group: `riskOutcome${d.id}`,
                          chanceLabel: o.text,
                      })),
                  }
                : flagEffect(d.cash, d.health)),
        }
        out.push(parent)
        for (const o of d.outcomes ?? []) {
            out.push({
                id: o.id,
                event: o.text,
                grade: o.grade,
                flavor: 'risk',
                NoRandom: true,
                include: `EVT?[${d.id}]`,
                exclude: `EVT?[${o.id}]`,
                ...flagEffect(o.cash, o.health),
            })
        }
    }
    return out
}

/** 从目录派生抽取权重（结果子事件 NoRandom，不参与抽取） */
export function buildRiskEventWeights(
    catalog: readonly RiskEventDef[] = riskCatalog,
): Map<number, number> {
    return new Map(catalog.map(d => [d.id, d.weight] as const))
}

/** 从目录派生成就 */
export function buildRiskAchievements(
    catalog: readonly RiskEventDef[] = riskCatalog,
): readonly Achievement[] {
    return catalog.map(d => ({
        id: d.achievement.id,
        name: d.achievement.name,
        description: d.achievement.description,
        grade: d.achievement.grade,
        condition: `EVT?[${d.id}]`,
        hide: false,
        opportunity: AchievementOpportunity.Trajectory,
    }))
}

export const riskEvents = buildRiskEvents()
export const riskEventWeights = buildRiskEventWeights()
export const riskAchievements = buildRiskAchievements()

/** 目录自检：撞号、概率读属性、账本越界、结果份额、文案照抄 */
export function validateRiskEvents(
    catalog: readonly RiskEventDef[] = riskCatalog,
    knownEventIds: ReadonlySet<number> = new Set(),
    knownAchievementIds: ReadonlySet<number> = new Set(),
): string[] {
    const issues: string[] = []
    const ids = new Set<number>()
    const achIds = new Set<number>()
    const achNames = new Set<string>()
    for (const d of catalog) {
        if (ids.has(d.id)) issues.push(`风险事件 ${d.id} 撞号`)
        if (d.id < 53920 || d.id > 53929) issues.push(`风险事件 ${d.id} 不在 53920~53929 独立段`)
        if (knownEventIds.has(d.id)) issues.push(`风险事件 ${d.id} 与既有事件冲突`)
        ids.add(d.id)

        if (d.achievement.id < 1111 || d.achievement.id > 1199)
            issues.push(`风险成就 ${d.achievement.id} 不在 1111~1199 独立段`)
        if (achIds.has(d.achievement.id)) issues.push(`风险成就 ${d.achievement.id} 撞号`)
        if (knownAchievementIds.has(d.achievement.id))
            issues.push(`风险成就 ${d.achievement.id} 与既有成就冲突`)
        if (achNames.has(d.achievement.name)) issues.push(`风险成就 ${d.achievement.id} 重名：${d.achievement.name}`)
        achIds.add(d.achievement.id)
        achNames.add(d.achievement.name)

        if (hasPersonalAttribute(d.include))
            issues.push(`风险事件 ${d.id} 条件读个人属性 [${d.include}]`)
        if (!Number.isInteger(d.chance) || d.chance < 0 || d.chance > 100)
            issues.push(`风险事件 ${d.id} 概率非法：${d.chance}`)
        if (!Number.isInteger(d.weight) || d.weight < 1)
            issues.push(`风险事件 ${d.id} 权重非法：${d.weight}`)
        if (d.cash > 0 || d.health < 0)
            issues.push(`风险事件 ${d.id} 只能带来下行代价（cash<=0、health>=0）`)
        for (const [key, value] of [['cash', d.cash], ['health', d.health]] as const) {
            if (!Number.isInteger(value) || Math.abs(value) > 100)
                issues.push(`风险事件 ${d.id} ${key} 越界：${value}`)
        }
        if (d.cash < MAX_EXTENSION_CASH_LOSS)
            issues.push(`风险事件 ${d.id} 单次支出过猛：${d.cash}`)
        if (!d.achievement.name.trim() || !d.achievement.description.trim())
            issues.push(`风险成就 ${d.achievement.id} 文案为空`)
        if (d.achievement.description.includes(d.text))
            issues.push(`风险成就 ${d.achievement.id} 照抄事件原文`)

        let share = 0
        for (const o of d.outcomes ?? []) {
            if (ids.has(o.id)) issues.push(`风险结果 ${o.id} 撞号`)
            if (o.id < 53930 || o.id > 53999) issues.push(`风险结果 ${o.id} 不在 53930+ 独立段`)
            if (knownEventIds.has(o.id)) issues.push(`风险结果 ${o.id} 与既有事件冲突`)
            ids.add(o.id)
            if (!Number.isInteger(o.chance) || o.chance < 0 || o.chance > 100)
                issues.push(`风险结果 ${o.id} 份额非法：${o.chance}`)
            share += o.chance
            if (o.cash > 0 || o.health < 0)
                issues.push(`风险结果 ${o.id} 只能带来下行代价（cash<=0、health>=0）`)
            for (const [key, value] of [['cash', o.cash], ['health', o.health]] as const) {
                if (!Number.isInteger(value) || Math.abs(value) > 100)
                    issues.push(`风险结果 ${o.id} ${key} 越界：${value}`)
            }
            if (o.cash < MAX_EXTENSION_CASH_LOSS)
                issues.push(`风险结果 ${o.id} 单次支出过猛：${o.cash}`)
            if (!o.text.trim()) issues.push(`风险结果 ${o.id} 文案为空`)
        }
        if (d.outcomes && share > 100)
            issues.push(`风险事件 ${d.id} 结果份额合计超过 100：${share}`)
    }
    return issues
}
