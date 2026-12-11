import { expect, test, describe } from 'bun:test'
import { validate as validateCondition, isFlagKey } from '../../condition/index'
import achievements from '../dist/achievement'
import ages from '../dist/age'
import characters from '../dist/character'
import events from '../dist/event'
import talents from '../dist/talent'
import { extendedTalents, extendedEvents } from './extensions'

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
            })
            e.branch?.forEach(b => {
                check(b.condition, `event ${id} branch`)
                checkChance(b.chance, `event ${id} branch chance`, issues)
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
            if (eventIds.has(e.id))
                issues.push(`扩展事件 ${e.id} 重复`)
            eventIds.add(e.id)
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
            }
            for (const b of e.branch ?? []) {
                for (const issue of validateCondition(b.condition, SUPPORTED_KEYS))
                    issues.push(`扩展事件 ${e.id} 分支: ${issue.reason} [${b.condition}]`)
                checkChance(b.chance, `扩展事件 ${e.id} 分支 chance`, issues)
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
})
