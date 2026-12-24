/**
 * 3.14 身份薪俸目录 —— 职业 / 身份与收入匹配的唯一真相源。
 *
 * 问题：收支轨里唯一工资词条 53831/53832 只挂打工/名企，科研、教授、
 * 院士、航天、公务员都没有收入来源，而拆迁/遗产是普惠的，导致
 * 「无业者均 4.3 > 科研 2.3 > 公务员 0.9」的身份收入倒挂。
 *
 * 设计：不新造账本、不改原版词条、不新增玩家决策点。
 *   - 每条身份档只登记原版 / 既有锚点事件（只读 EVT）与在职每年写入
 *     F_CASH 的点数；引擎沿用 3.6 的 30 点兑 1 MNY 定标兑现。
 *   - 命中多条时取最高档（不累加），退休年龄外不发，无业 / 修仙不发。
 *   - 可选一次性津贴由本档 anchors 自动派生 include，改锚点即同步生效。
 *
 * 红线：
 *   - 年薪与津贴条件只看 AGE / EVT，绝不读个人属性，也不碰概率层；
 *   - 单次津贴不超过 3.13 家境量纲护栏（MAX_EXTENSION_CASH_LOSS）；
 *   - 新增身份只改 incomeTiers 一处，下游账本、事件、权重、自检全部派生。
 */
import type { Event, EventGrade } from './event.types'
import { hasPersonalAttribute, validate as validateCondition } from '../../condition/index'
import { MAX_EXTENSION_CASH_LOSS, EXTENSION_FLOOR } from './economy'

/** 一次性津贴（可选）：include 由所属档的 anchors 自动派生 */
export type IncomeBonus = {
    readonly id: number
    readonly text: string
    readonly grade: EventGrade
    readonly postEvent?: string
    /** 写进 F_CASH 的点数（每 30 兑 1 MNY） */
    readonly cash: number
    readonly weight: number
    readonly ageFrom: number
    readonly ageTo: number
}

/** 一档身份薪俸 */
export type IncomeTier = {
    /** 档号，全表唯一 */
    readonly id: number
    readonly name: string
    /** 原版 / 既有身份锚点事件（只读 EVT，一字不改） */
    readonly anchors: readonly number[]
    /** 在职每年写入 F_CASH 的点数（1~10） */
    readonly perYear: number
    /** 在职年龄区间 [ageFrom, ageTo) */
    readonly ageFrom: number
    readonly ageTo: number
    /** 可选：一次性津贴，include 自动挂本档 anchors */
    readonly bonus?: IncomeBonus
}

/**
 * 身份薪俸目录。新增身份 = 在这里加一条。
 * 数值按 30 点兑 1 MNY 校准：在职 38 年，每 3 点/年 ≈ +3.8 MNY。
 * 与既有支出（房贷/育儿/体检/通胀/风险）对冲后，高身份终局家境落在 5~9，
 * 普通在职 3~5，负债剧情仍存在但不再与身份倒挂。
 */
export const incomeTiers: readonly IncomeTier[] = [
    {
        id: 1,
        name: '基础工种',
        anchors: [10468, 53893],
        perYear: 2,
        ageFrom: 22,
        ageTo: 60,
    },
    {
        id: 2,
        name: '打工人',
        anchors: [11123, 11126, 53894, 53895],
        perYear: 3,
        ageFrom: 22,
        ageTo: 60,
    },
    {
        id: 3,
        name: '公务员',
        anchors: [11127, 53898, 53899],
        perYear: 4,
        ageFrom: 22,
        ageTo: 60,
        bonus: {
            id: 54053,
            text: '工资条上的数字又挪了一格。',
            grade: 1,
            cash: 15,
            weight: 25,
            ageFrom: 25,
            ageTo: 60,
            postEvent: '你把旧的那张夹进了抽屉最底下。',
        },
    },
    {
        id: 4,
        name: '科研/学术',
        anchors: [10609, 11154, 11155, 53891, 53900, 53901],
        perYear: 5,
        ageFrom: 22,
        ageTo: 65,
        bonus: {
            id: 54051,
            text: '课题经费批了下来，实验室的灯亮到很晚。',
            grade: 2,
            cash: 18,
            weight: 25,
            ageFrom: 24,
            ageTo: 65,
            postEvent: '你第一次不用替谁算每一支笔的价钱。',
        },
    },
    {
        id: 5,
        name: '创业者',
        anchors: [11124, 53892, 53896, 53897],
        perYear: 5,
        ageFrom: 22,
        ageTo: 60,
    },
    {
        id: 6,
        name: '名企/行业头部',
        anchors: [10737, 53902, 53903, 10193, 53691],
        perYear: 6,
        ageFrom: 22,
        ageTo: 60,
        bonus: {
            id: 54054,
            text: '年终的数字打在屏幕上，你看了两遍。',
            grade: 2,
            cash: 24,
            weight: 25,
            ageFrom: 23,
            ageTo: 55,
            postEvent: '那顿饭，你终于没看菜单右下角。',
        },
    },
    {
        id: 7,
        name: '教授/院士',
        anchors: [10669, 10671, 10672, 10677, 10678, 11259, 11260],
        perYear: 7,
        ageFrom: 28,
        ageTo: 70,
        bonus: {
            id: 54052,
            text: '名片换了一行字，来敲门的人也换了。',
            grade: 3,
            cash: 28,
            weight: 25,
            ageFrom: 30,
            ageTo: 70,
            postEvent: '信箱里堆满了邀请函，你只挑了两封回。',
        },
    },
    {
        id: 8,
        name: '航天/载荷专家',
        anchors: [52702, 52712, 52713],
        perYear: 7,
        ageFrom: 22,
        ageTo: 55,
        bonus: {
            id: 54050,
            text: '名单上那一行，终于有了分量。',
            grade: 3,
            cash: 24,
            weight: 25,
            ageFrom: 22,
            ageTo: 55,
            postEvent: '家里人把那天的报纸压在了相框底下。',
        },
    },
]

/** 引擎消费的年度薪俸表（仅数据，不掷骰、不读个人属性） */
export const incomeBrackets: readonly (Omit<IncomeTier, 'bonus'>)[] =
    incomeTiers.map(({ id, name, anchors, perYear, ageFrom, ageTo }) => ({
        id, name, anchors, perYear, ageFrom, ageTo,
    }))

/**
 * 按已触发事件与当前年龄求年度 F_CASH 收入。
 * 命中多条取最高档（不累加）；修仙者不发世俗薪俸；无锚点 = 0，老局零移动。
 */
export function annualIncome(
    eventHistory: ReadonlySet<number>,
    age: number,
    cultivated = false,
): number {
    if (cultivated) return 0
    let best = 0
    for (const tier of incomeBrackets) {
        if (age < tier.ageFrom || age >= tier.ageTo) continue
        if (!tier.anchors.some(id => eventHistory.has(id))) continue
        if (tier.perYear > best) best = tier.perYear
    }
    return best
}

/** 从目录派生一次性津贴事件（进 extendedEvents，走 cash 风味轨） */
export function buildIncomeBonusEvents(tiers: readonly IncomeTier[]): readonly Event[] {
    const out: Event[] = []
    for (const tier of tiers) {
        const b = tier.bonus
        if (!b) continue
        out.push({
            id: b.id,
            event: b.text,
            grade: b.grade,
            include: `AGE>=${b.ageFrom}&AGE<${b.ageTo}&EVT?[${tier.anchors.join(',')}]`,
            exclude: `EVT?[${b.id}]`,
            flavor: 'cash',
            effect: { flags: { F_CASH: b.cash } },
            postEvent: b.postEvent,
        })
    }
    return out
}

/** 引擎实际消费的津贴事件 */
export const incomeBonusEvents = buildIncomeBonusEvents(incomeTiers)

/** 从目录派生津贴权重（进 extendedEventWeights） */
export function buildIncomeBonusWeights(tiers: readonly IncomeTier[]): Map<number, number> {
    return new Map(
        tiers.filter(t => t.bonus).map(t => [t.bonus!.id, t.bonus!.weight] as const),
    )
}

/** 引擎实际消费的津贴权重 */
export const incomeBonusWeights = buildIncomeBonusWeights(incomeTiers)

/** 目录自检：撞号 / 锚点缺失或重复 / 量纲越界 / 读属性 / 照抄锚点原句一律报错 */
export function validateIncomeTiers(
    tiers: readonly IncomeTier[],
    eventById: ReadonlyMap<number, { event: string }>,
): string[] {
    const issues: string[] = []
    const tierIds = new Set<number>()
    const bonusIds = new Set<number>()
    const anchorOwner = new Map<number, number>()

    for (const tier of tiers) {
        if (tierIds.has(tier.id)) issues.push(`身份薪俸档 ${tier.id} 撞号`)
        tierIds.add(tier.id)
        if (!tier.name.trim()) issues.push(`身份薪俸档 ${tier.id} 缺少名称`)
        if (!Number.isInteger(tier.perYear) || tier.perYear < 1 || tier.perYear > 10)
            issues.push(`身份薪俸档 ${tier.id} perYear 越界：${tier.perYear}`)
        if (!Number.isInteger(tier.ageFrom) || !Number.isInteger(tier.ageTo)
            || tier.ageFrom < 0 || tier.ageFrom >= tier.ageTo)
            issues.push(`身份薪俸档 ${tier.id} 年龄区间非法：${tier.ageFrom}~${tier.ageTo}`)
        if (!tier.anchors.length) issues.push(`身份薪俸档 ${tier.id} 缺少锚点`)

        const localAnchors = new Set<number>()
        for (const anchor of tier.anchors) {
            if (localAnchors.has(anchor))
                issues.push(`身份薪俸档 ${tier.id} 锚点 ${anchor} 重复登记`)
            localAnchors.add(anchor)
            if (!eventById.has(anchor))
                issues.push(`身份薪俸档 ${tier.id} 锚点 ${anchor} 不存在`)
            if (anchorOwner.has(anchor))
                issues.push(`身份锚点 ${anchor} 同时归属档 ${anchorOwner.get(anchor)} 与档 ${tier.id}`)
            else anchorOwner.set(anchor, tier.id)
        }

        const b = tier.bonus
        if (!b) continue
        if (b.id < EXTENSION_FLOOR || bonusIds.has(b.id))
            issues.push(`身份津贴 ${b.id} 撞号或不在扩展 ID 段`)
        bonusIds.add(b.id)
        if (!Number.isInteger(b.cash) || b.cash <= 0 || b.cash > -MAX_EXTENSION_CASH_LOSS)
            issues.push(`身份津贴 ${b.id} 收益越界：${b.cash}`)
        if (!Number.isInteger(b.weight) || b.weight <= 0)
            issues.push(`身份津贴 ${b.id} 权重非法：${b.weight}`)
        if (b.ageFrom < tier.ageFrom || b.ageTo > tier.ageTo)
            issues.push(`身份津贴 ${b.id} 年龄区间超出本档`)
        const include = `AGE>=${b.ageFrom}&AGE<${b.ageTo}&EVT?[${tier.anchors.join(',')}]`
        if (validateCondition(include).length || hasPersonalAttribute(include))
            issues.push(`身份津贴 ${b.id} 条件非法或读属性：${include}`)
        for (const anchor of tier.anchors) {
            const ev = eventById.get(anchor)
            if (ev && b.text === ev.event)
                issues.push(`身份津贴 ${b.id} 照抄了锚点 ${anchor} 原句`)
        }
    }
    return issues
}
