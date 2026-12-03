import { expect, test, describe } from 'bun:test'
import { validate as validateCondition } from '../../condition/index'
import achievements from '../dist/achievement'
import ages from '../dist/age'
import characters from '../dist/character'
import events from '../dist/event'
import talents from '../dist/talent'

// 与 packages/core/src/state.ts 的 FlatState 键保持一致
const SUPPORTED_KEYS = new Set([
    'AGE', 'CHR', 'INT', 'STR', 'MNY', 'SPR',
    'HAGE', 'HCHR', 'HINT', 'HSTR', 'HMNY', 'HSPR',
    'LAGE', 'LCHR', 'LINT', 'LSTR', 'LMNY', 'LSPR',
    'LIF', 'TLT', 'EVT', 'TMS', 'AEVT', 'ATLT', 'AACH', 'SUM',
])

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
            e.branch?.forEach(b => check(b.condition, `event ${id} branch`))
        }
        for (const [id, a] of achievements) {
            check(a.condition, `achievement ${id}`)
        }
        if (issues.length) console.warn(issues.slice(0, 20).join('\n'))
        expect(issues.length).toBe(0)
    })
})
