/**
 * 3.9 外部事件轨道目录 —— 时代与不可控环境的唯一登记处。
 *
 * 新增一条外部事件，只在本文件的 externalCatalog 加一项即可，下游全部派生：
 *   - externalEvents       ：flavor='era' 的事件（进 extendedEvents）
 *   - externalEventWeights ：抽取权重
 *   - externalAchievements ：对应成就（进 extendedAchievements）
 *   - 自检                 ：撞号 / 概率读属性 / 账本越界 / 文案照抄，一律报错
 *
 * 红线：
 *   - 原版词条一字不动，外部事件全部自创，不搬运、不改写原版。
 *   - 概率只认 AGE / EVT / F_ / TRIES，绝不读个人属性；玩家不做选择。
 *   - 横向接口：只写 F_CASH / F_HEALTH 两本已有账本，由 3.6 兑现速率
 *     （每 30 兑 ±1 MNY、每 6 兑 −1 STR）自动接入原版量纲，不新造账本。
 *   - 不直接改 F_CAREER / F_SENIORITY：时代不替个人决定身份；
 *     行业兴衰通过家底与健康影响职业线，这是横向接口的边界。
 *   - 轨道参数在 tracks.ts，抽取沿用 relations.ts 的既有风味轨引擎，不新造并行引擎。
 */
import { AchievementOpportunity, type Achievement, type AchievementGrade } from './achievement.types'
import type { Event, EventGrade } from './event.types'
import { hasPersonalAttribute } from '../../condition/index'
import { MAX_EXTENSION_CASH_LOSS } from './economy'

export type ExternalEventDef = {
    /** 事件 ID（53910+ 独立段） */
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
    /** 写进 F_CASH 的点数（每 30 兑 ±1 MNY） */
    readonly cash: number
    /** 写进 F_HEALTH 的点数（每 6 兑 −1 STR，负数为休养回血） */
    readonly health: number
    /** 配套成就（短名 + 简短结果描述，不照抄事件原文） */
    readonly achievement: {
        readonly id: number
        readonly name: string
        readonly description: string
        readonly grade: AchievementGrade
    }
}

/** 外部事件目录：唯一真相源 */
export const externalCatalog: readonly ExternalEventDef[] = [
    {
        id: 53910,
        text: '老家那边传来了拆迁的消息。',
        grade: 1,
        include: 'AGE>=6&AGE<=22',
        chance: 14,
        weight: 100,
        cash: 60,
        health: 0,
        achievement: { id: 1101, name: '老宅', description: '家里多了一笔说不清来由的钱', grade: 1 },
    },
    {
        id: 53911,
        text: '东西忽然贵了一截，工资却没动。',
        grade: 0,
        include: 'AGE>=18&AGE<=45',
        chance: 16,
        weight: 100,
        cash: -15,
        health: 0,
        achievement: { id: 1102, name: '涨价', description: '同样的钱，买到的少了一点', grade: 0 },
    },
    {
        id: 53912,
        text: '你所在的行业一下子热了起来。',
        grade: 1,
        include: 'AGE>=22&AGE<=38',
        chance: 15,
        weight: 100,
        cash: 45,
        health: 6,
        achievement: { id: 1103, name: '风口', description: '那几年，机会自己找上门', grade: 1 },
    },
    {
        id: 53913,
        text: '行业缩编，办公室空了一半。',
        grade: 1,
        include: 'AGE>=26&AGE<=48',
        chance: 14,
        weight: 100,
        cash: -20,
        health: 4,
        achievement: { id: 1104, name: '空了一半', description: '工位还在，人少了', grade: 0 },
    },
    {
        id: 53914,
        text: '老家通了高铁，回家只要半天。',
        grade: 0,
        include: 'AGE>=12&AGE<=35',
        chance: 12,
        weight: 100,
        cash: 20,
        health: 0,
        achievement: { id: 1105, name: '半天到家', description: '路变短了，人也常回去了', grade: 0 },
    },
    {
        id: 53915,
        text: '房价翻了一倍，看房的人却更多了。',
        grade: 1,
        include: 'AGE>=25&AGE<=45&EVT?[50012,53032,53711]',
        chance: 14,
        weight: 100,
        cash: -25,
        health: 0,
        achievement: { id: 1106, name: '看房', description: '标价一年一个样，攒钱总慢半拍', grade: 0 },
    },
    {
        id: 53916,
        text: '手续简化了，门槛低了不少。',
        grade: 0,
        include: 'AGE>=30&AGE<=55',
        chance: 12,
        weight: 100,
        cash: 30,
        health: 0,
        achievement: { id: 1107, name: '松绑', description: '原本办不成的事，这回办成了', grade: 0 },
    },
    {
        id: 53917,
        text: '医院添了新设备，排队短了些。',
        grade: 0,
        include: 'AGE>=40&AGE<=70',
        chance: 12,
        weight: 100,
        cash: 0,
        health: -8,
        achievement: { id: 1108, name: '新设备', description: '少跑了几次，身体缓过来一点', grade: 0 },
    },
    {
        id: 53918,
        text: '停工了小半个月，工资照旧扣。',
        grade: 0,
        include: 'AGE>=20&AGE<=55',
        chance: 13,
        weight: 100,
        cash: -18,
        health: 0,
        achievement: { id: 1109, name: '停工', description: '日子照过，进项断了一截', grade: 0 },
    },
    {
        id: 53919,
        text: '时代翻过一页，你也没再赶那趟车。',
        grade: 1,
        include: 'AGE>=60',
        chance: 14,
        weight: 100,
        cash: 15,
        health: -6,
        achievement: { id: 1110, name: '翻篇', description: '慢下来之后，反而睡得着了', grade: 1 },
    },
]

/** 从目录派生 era 轨事件（一生一次，自带固定概率闸门） */
export function buildExternalEvents(
    catalog: readonly ExternalEventDef[] = externalCatalog,
): readonly Event[] {
    return catalog.map(d => {
        const flags: Record<string, number> = {}
        if (d.cash !== 0) flags.F_CASH = d.cash
        if (d.health !== 0) flags.F_HEALTH = d.health
        return {
            id: d.id,
            event: d.text,
            grade: d.grade,
            flavor: 'era',
            include: d.include,
            exclude: `EVT?[${d.id}]`,
            chance: d.chance,
            ...(Object.keys(flags).length ? { effect: { flags } } : {}),
        }
    })
}

/** 从目录派生抽取权重 */
export function buildExternalEventWeights(
    catalog: readonly ExternalEventDef[] = externalCatalog,
): Map<number, number> {
    return new Map(catalog.map(d => [d.id, d.weight] as const))
}

/** 从目录派生成就 */
export function buildExternalAchievements(
    catalog: readonly ExternalEventDef[] = externalCatalog,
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

export const externalEvents = buildExternalEvents()
export const externalEventWeights = buildExternalEventWeights()
export const externalAchievements = buildExternalAchievements()

/** 目录自检：撞号、概率读属性、账本越界、文案照抄 */
export function validateExternalEvents(
    catalog: readonly ExternalEventDef[] = externalCatalog,
    knownEventIds: ReadonlySet<number> = new Set(),
    knownAchievementIds: ReadonlySet<number> = new Set(),
): string[] {
    const issues: string[] = []
    const ids = new Set<number>()
    const achIds = new Set<number>()
    for (const d of catalog) {
        if (ids.has(d.id)) issues.push(`外部事件 ${d.id} 撞号`)
        if (d.id < 53910) issues.push(`外部事件 ${d.id} 不在 53910+ 独立段`)
        if (knownEventIds.has(d.id)) issues.push(`外部事件 ${d.id} 与既有事件冲突`)
        ids.add(d.id)

        if (achIds.has(d.achievement.id)) issues.push(`外部成就 ${d.achievement.id} 撞号`)
        if (d.achievement.id < 1101 || d.achievement.id > 1199)
            issues.push(`外部成就 ${d.achievement.id} 不在 1101~1199 独立段`)
        if (knownAchievementIds.has(d.achievement.id))
            issues.push(`外部成就 ${d.achievement.id} 与既有成就冲突`)
        achIds.add(d.achievement.id)

        if (hasPersonalAttribute(d.include))
            issues.push(`外部事件 ${d.id} 条件读个人属性 [${d.include}]`)
        if (!Number.isInteger(d.chance) || d.chance < 0 || d.chance > 100)
            issues.push(`外部事件 ${d.id} 概率非法：${d.chance}`)
        if (!Number.isInteger(d.weight) || d.weight < 1)
            issues.push(`外部事件 ${d.id} 权重非法：${d.weight}`)
        for (const [key, value] of [['cash', d.cash], ['health', d.health]] as const) {
            if (!Number.isInteger(value) || Math.abs(value) > 100)
                issues.push(`外部事件 ${d.id} ${key} 越界：${value}`)
        }
        if (d.cash < MAX_EXTENSION_CASH_LOSS)
            issues.push(`外部事件 ${d.id} 单次支出过猛：${d.cash}`)
        if (!d.achievement.name.trim() || !d.achievement.description.trim())
            issues.push(`外部成就 ${d.achievement.id} 文案为空`)
        if (d.achievement.description.includes(d.text))
            issues.push(`外部成就 ${d.achievement.id} 照抄事件原文`)
    }
    return issues
}
