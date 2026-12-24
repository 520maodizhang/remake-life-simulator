import { expect, test, describe } from 'bun:test'
import { validate as validateCondition, isFlagKey, hasPersonalAttribute } from '../../condition/index'
import achievements from '../dist/achievement'
import ages from '../dist/age'
import characters from '../dist/character'
import events from '../dist/event'
import talents from '../dist/talent'
import { extendedTalents, extendedEvents, extendedEventWeights, extendedAchievements } from './extensions'
import {
    cultivationAnchors, cultivationCompatibleEvents, inCultivation, isCultivationBlocked,
    validateCultivationGuard,
} from './cultivation'
import {
    MAX_EXTENSION_MNY_LOSS, MAX_EXTENSION_MNY_UNGATED, MAX_EXTENSION_CASH_LOSS,
    validateEconomyScale,
} from './economy'
import {
    incomeTiers, incomeBrackets, annualIncome,
    incomeBonusEvents, incomeBonusWeights,
    buildIncomeBonusEvents, buildIncomeBonusWeights, validateIncomeTiers,
} from './income'

// 与 packages/core/src/state.ts 的 FlatState 键保持一致
const SUPPORTED_KEYS = new Set([
    'AGE', 'CHR', 'INT', 'STR', 'MNY', 'SPR',
    'HAGE', 'HCHR', 'HINT', 'HSTR', 'HMNY', 'HSPR',
    'LAGE', 'LCHR', 'LINT', 'LSTR', 'LMNY', 'LSPR',
    'LIF', 'TLT', 'EVT', 'TRIES', 'SINCE', 'LAST',
    'TMS', 'AEVT', 'ATLT', 'AACH', 'SUM',
])

const checkChance = (value: number | undefined, source: string, issues: string[]) => {
    if (value === undefined) return
    if (!Number.isInteger(value) || value < 0 || value > 100)
        issues.push(`${source}: chance 必须是 0~100 的整数 [${value}]`)
}

const checkV2 = (e: {
    chanceStep?: number; chanceCap?: number; chanceGroup?: string
    delay?: number | readonly [number, number]
    cooldown?: number | readonly [number, number]
}, source: string, issues: string[]) => {
    checkChance(e.chanceStep, `${source} chanceStep`, issues)
    checkChance(e.chanceCap, `${source} chanceCap`, issues)
    if (e.chanceGroup !== undefined && (typeof e.chanceGroup !== 'string' || !e.chanceGroup.trim()))
        issues.push(`${source}: chanceGroup 必须是非空字符串 [${e.chanceGroup}]`)
    // 时序字段：非负整数年数，或 [min,max] 闭区间
    for (const key of ['delay', 'cooldown'] as const) {
        const value = e[key]
        if (value === undefined) continue
        const span = typeof value === 'number' ? [value, value] : value
        const ok = Array.isArray(span) && span.length === 2
            && span.every(v => Number.isInteger(Number(v)) && Number(v) >= 0)
            && Number(span[0]) <= Number(span[1])
        if (!ok) issues.push(`${source}: ${key} 必须是非负整数或 [min,max] 区间 [${value}]`)
    }
}

/** 状态账本字段名必须是 F_ 前缀 + ASCII 标识符，值必须是有限数值 */
const checkFlags = (
    flags: Record<string, number> | undefined,
    source: string,
    issues: string[],
) => {
    if (!flags) return
    for (const [key, value] of Object.entries(flags)) {
        if (!isFlagKey(key))
            issues.push(`${source}: 非法状态账本键名 [${key}]，须为 F_ 开头的 ASCII 标识符`)
        if (typeof value !== 'number' || !Number.isFinite(value))
            issues.push(`${source}: 状态账本 ${key} 的值必须是有限数值 [${value}]`)
    }
}

describe('data 完整性', () => {
    test('世界法则：概率条件的属性键判定', () => {
        expect(hasPersonalAttribute('INT>=10')).toBe(true)
        expect(hasPersonalAttribute('MNY<3&SPR>5')).toBe(true)
        expect(hasPersonalAttribute('HCHR>=8')).toBe(true)
        // 时间、经历、天赋、状态账本不算个人属性
        expect(hasPersonalAttribute('AGE>=30')).toBe(false)
        expect(hasPersonalAttribute('EVT?[52954]')).toBe(false)
        expect(hasPersonalAttribute('TLT?[1039]')).toBe(false)
        expect(hasPersonalAttribute('F_GLORY>=3')).toBe(false)
        expect(hasPersonalAttribute('TRIES>=2')).toBe(false)
    })

    test('各数据表非空且 Map 结构正确', () => {
        expect(achievements.size).toBeGreaterThan(0)
        expect(ages.size).toBeGreaterThan(0)
        expect(characters.size).toBeGreaterThan(0)
        expect(events.size).toBeGreaterThan(0)
        expect(talents.size).toBeGreaterThan(0)
    })

    test('事件分支引用的事件 id 都存在', () => {
        let checked = 0
        for (const event of events.values()) {
            for (const branch of event.branch ?? []) {
                expect(events.has(branch.event)).toBe(true)
                checked++
            }
        }
        expect(checked).toBeGreaterThan(0)
    })

    test('所有条件串语法合法、属性名已知', () => {
        const issues: string[] = []
        const check = (condition: string | undefined, source: string) => {
            if (!condition) return
            for (const issue of validateCondition(condition, SUPPORTED_KEYS)) {
                issues.push(`${source}: ${issue.reason} [${condition}]`)
            }
        }
        for (const [id, t] of talents) {
            check(t.condition, `talent ${id}`)
            const r = t.replacement
            if (r && 'talent' in r && r.talent) {
                r.talent.forEach(([tid]) => {
                    if (!talents.has(tid))
                        issues.push(`talent ${id} 盲盒引用了不存在的 ${tid}`)
                })
            }
        }
        for (const [id, e] of events) {
            check(e.include, `event ${id} include`)
            check(e.exclude, `event ${id} exclude`)
            checkChance(e.chance, `event ${id} chance`, issues)
            checkV2(e, `event ${id}`, issues)
            checkFlags(e.effect?.flags, `event ${id} effect.flags`, issues)
            checkFlags(e.effect?.setFlags, `event ${id} effect.setFlags`, issues)
            e.chanceBy?.forEach(r => {
                check(r.condition, `event ${id} chanceBy`)
                checkChance(r.chance, `event ${id} chanceBy chance`, issues)
                // 世界法则：个人属性不得影响运气概率层（chanceBy 是按条件改百分比）
                if (hasPersonalAttribute(r.condition))
                    issues.push(`event ${id} chanceBy: 概率条件不得含个人属性 [${r.condition}]`)
            })
            e.branch?.forEach(b => {
                check(b.condition, `event ${id} branch`)
                checkChance(b.chance, `event ${id} branch chance`, issues)
                if (b.group !== undefined && (typeof b.group !== 'string' || !b.group.trim()))
                    issues.push(`event ${id} branch group 必须是非空字符串 [${b.group}]`)
            })
        }
        for (const [id, a] of achievements) {
            check(a.condition, `achievement ${id}`)
        }
        if (issues.length) console.warn(issues.slice(0, 20).join('\n'))
        expect(issues.length).toBe(0)
    })

    test('扩展词条：条件合法、ID 独立且唯一、分支目标存在', () => {
        // 注意：全量测试时 core 会先 import @remake/data，触发 index.ts 顶层
        // 合并，events/talents 可能已是合并后的 Map。因此此处不依赖 dist Map
        // 的纯原版状态，只校验扩展包自身的约束与 ID 段。
        const issues: string[] = []
        const talentIds = new Set<number>()
        const eventIds = new Set<number>()
        const seenEventIds = new Set<number>()

        // 先收集全部扩展事件 ID：分支允许前向引用（如 52701 → 52702），
        // 必须在校验前就有完整集合，不能依赖遍历顺序或 events Map 是否已被合并。
        for (const e of extendedEvents) eventIds.add(e.id)

        for (const t of extendedTalents) {
            if (t.id < 9001)
                issues.push(`扩展天赋 ${t.id} 不在 9001+ 独立 ID 段`)
            if (talentIds.has(t.id))
                issues.push(`扩展天赋 ${t.id} 重复`)
            talentIds.add(t.id)
            if (!t.condition) continue
            for (const issue of validateCondition(t.condition, SUPPORTED_KEYS))
                issues.push(`扩展天赋 ${t.id}: ${issue.reason}`)
        }
        for (const e of extendedEvents) {
            if (e.id < 50000)
                issues.push(`扩展事件 ${e.id} 不在 50000+ 独立 ID 段`)
            if (seenEventIds.has(e.id))
                issues.push(`扩展事件 ${e.id} 重复`)
            seenEventIds.add(e.id)
            for (const c of [e.include, e.exclude]) {
                if (!c) continue
                for (const issue of validateCondition(c, SUPPORTED_KEYS))
                    issues.push(`扩展事件 ${e.id}: ${issue.reason} [${c}]`)
            }
            checkChance(e.chance, `扩展事件 ${e.id} chance`, issues)
            checkV2(e, `扩展事件 ${e.id}`, issues)
            checkFlags(e.effect?.flags, `扩展事件 ${e.id} effect.flags`, issues)
            checkFlags(e.effect?.setFlags, `扩展事件 ${e.id} effect.setFlags`, issues)
            for (const r of e.chanceBy ?? []) {
                for (const issue of validateCondition(r.condition, SUPPORTED_KEYS))
                    issues.push(`扩展事件 ${e.id} chanceBy: ${issue.reason} [${r.condition}]`)
                checkChance(r.chance, `扩展事件 ${e.id} chanceBy chance`, issues)
                if (hasPersonalAttribute(r.condition))
                    issues.push(`扩展事件 ${e.id} chanceBy: 概率条件不得含个人属性 [${r.condition}]`)
            }
            for (const b of e.branch ?? []) {
                for (const issue of validateCondition(b.condition, SUPPORTED_KEYS))
                    issues.push(`扩展事件 ${e.id} 分支: ${issue.reason} [${b.condition}]`)
                checkChance(b.chance, `扩展事件 ${e.id} 分支 chance`, issues)
                if (b.group !== undefined && (typeof b.group !== 'string' || !b.group.trim()))
                    issues.push(`扩展事件 ${e.id} 分支 group 必须是非空字符串 [${b.group}]`)
                if (!eventIds.has(b.event) && !events.has(b.event))
                    issues.push(`扩展事件 ${e.id} 分支指向不存在的 ${b.event}`)
            }
        }
        expect(extendedTalents.length).toBeGreaterThan(0)
        expect(extendedEvents.length).toBeGreaterThan(0)
        expect(talentIds.size).toBe(extendedTalents.length)
        expect(eventIds.size).toBe(extendedEvents.length)
        if (issues.length) console.warn(issues.slice(0, 20).join('\n'))
        expect(issues.length).toBe(0)
    })

    test('3.11 自创成就稀有度对齐原版：g3 只归原版，原版成就一字不动', () => {
        // CI 下 dist Map 与本模块加载顺序不稳定，显式合并原版 + 扩展，
        // 按 index.ts 顶层合并规则校准后再断言，不依赖模块顺序。
        const merged = new Map(achievements)
        for (const a of extendedAchievements) {
            if (merged.has(a.id)) continue
            merged.set(a.id, a.id >= 1000 && a.grade > 0 ? { ...a, grade: a.grade - 1 } : a)
        }
        expect([...merged].filter(([id, a]) => id >= 1000 && a.grade >= 3).length).toBe(0)
        expect([...merged].filter(([id, a]) => id < 1000 && a.grade === 3).length).toBeGreaterThan(0)
        // 确有自创 g3 被降档，校准不是空操作
        expect(extendedAchievements.some(a => a.id >= 1000 && a.grade === 3)).toBe(true)
    })

    test('3.12 修仙隔离护栏：锚点全在原版、世俗自创全屏蔽、白名单放行', () => {
        const merged = new Map(events)
        for (const e of extendedEvents) if (!merged.has(e.id)) merged.set(e.id, e)
        expect(validateCultivationGuard(new Set(merged.keys()))).toEqual([])
        expect(cultivationAnchors.length).toBeGreaterThan(0)
        expect(cultivationCompatibleEvents.length).toBeGreaterThan(0)

        const ordinary = new Set<number>()
        expect(inCultivation(ordinary)).toBe(false)
        expect(isCultivationBlocked(52901, ordinary)).toBe(false)
        expect(isCultivationBlocked(54009, ordinary)).toBe(false)

        const cultivated = new Set<number>([40028])
        expect(inCultivation(cultivated)).toBe(true)
        expect(isCultivationBlocked(52901, cultivated)).toBe(true)
        expect(isCultivationBlocked(54009, cultivated)).toBe(true)
        expect(isCultivationBlocked(53846, cultivated)).toBe(true)
        expect(isCultivationBlocked(53919, cultivated)).toBe(true)
        // 原版词条永不被屏蔽；诺贝尔修仙彩蛋白名单放行
        expect(isCultivationBlocked(40028, cultivated)).toBe(false)
        expect(isCultivationBlocked(52723, cultivated)).toBe(false)
        expect(isCultivationBlocked(52724, cultivated)).toBe(false)
    })

    test('3.13 家境量纲护栏：自创单次跌幅不超原版赌博链基线，重扣必有门槛', () => {
        const merged = new Map(events)
        for (const e of extendedEvents) if (!merged.has(e.id)) merged.set(e.id, e)
        expect(validateEconomyScale(merged)).toEqual([])
        expect(MAX_EXTENSION_MNY_LOSS).toBe(-4)
        expect(MAX_EXTENSION_MNY_UNGATED).toBe(-2)
        expect(MAX_EXTENSION_CASH_LOSS).toBe(-30)
        // 捐款挂财产门槛，且跌幅不超过原版赌博链 -4
        const donation = merged.get(50014)!
        expect(donation.effect?.MNY).toBeGreaterThanOrEqual(MAX_EXTENSION_MNY_LOSS)
        expect(donation.include).toContain('MNY>=6')
        // 护栏不是空操作：越界样本必须被拦下
        expect(validateEconomyScale(new Map([[50099, {
            id: 50099, event: '测试', grade: 0,
            effect: { MNY: -8, flags: { F_CASH: -50 } },
        } as never]]))).toHaveLength(3)
    })

    test('3.14 身份薪俸目录：锚点唯一、量纲守恒、派生同步、无业与修仙零收入', () => {
        const merged = new Map(events)
        for (const e of extendedEvents) if (!merged.has(e.id)) merged.set(e.id, e)
        expect(validateIncomeTiers(incomeTiers, merged)).toEqual([])
        expect(incomeBrackets.length).toBe(incomeTiers.length)
        expect(incomeBonusEvents).toEqual(buildIncomeBonusEvents(incomeTiers))
        expect(incomeBonusWeights).toEqual(buildIncomeBonusWeights(incomeTiers))

        // 派生事件全部进扩展池，且只写 F_CASH、不读个人属性
        for (const e of incomeBonusEvents) {
            expect(extendedEvents.some(x => x.id === e.id)).toBe(true)
            expect(extendedEventWeights.get(e.id)).toBe(incomeBonusWeights.get(e.id))
            expect(e.flavor).toBe('cash')
            expect(e.include).not.toMatch(/INT|CHR|STR|MNY|SPR|H[A-Z]{3}/)
            expect(e.effect?.flags?.F_CASH).toBeGreaterThan(0)
        }

        // 命中多条取最高档，不累加；退休年龄外、无业、修仙均为 0
        expect(annualIncome(new Set(), 35)).toBe(0)
        expect(annualIncome(new Set([11123]), 35)).toBe(3)
        expect(annualIncome(new Set([10609, 10669, 10677]), 35)).toBe(7)
        expect(annualIncome(new Set([52702, 11127]), 35)).toBe(7)
        expect(annualIncome(new Set([52702]), 60)).toBe(0)
        expect(annualIncome(new Set([52702]), 35, true)).toBe(0)

        // 自检不是空操作：撞号 / 锚点重复 / 越界 / 照抄原句都要拦下
        const bad = validateIncomeTiers([{
            id: 1, name: '测试', anchors: [11123, 11123], perYear: 99,
            ageFrom: 60, ageTo: 20,
            bonus: {
                id: 11123, text: merged.get(11123)!.event, grade: 0,
                cash: 999, weight: 1, ageFrom: 20, ageTo: 60,
            },
        }], merged)
        expect(bad.length).toBeGreaterThanOrEqual(6)
    })
})
