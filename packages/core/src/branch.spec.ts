import { expect, test, describe } from 'bun:test'
import { events, attributeForkCatalog, attributeForkEvents, AchievementOpportunity as Ao } from '@remake/data'
import { seedRandom } from '@remake/vitex'
import { enableMapSet, produce } from 'immer'
import { createState } from './state'
import { trigger as eventTrigger } from './event'
import { trigger as achievementTrigger } from './achievement'
import { gateEventChance } from './chance'
enableMapSet()

const profile = {
    times: 0,
    talents: new Set<number>(),
    achievements: new Set<number>(),
    events: new Set<number>(),
}

const stateWith = (
    props: { charm: number; intelligence: number; strength: number; money: number; spirit: number },
    flags: Record<string, number> = {},
) => {
    const s = createState(props, [])
    return produce(s, draft => {
        draft.props.current.age = 30
        for (const [k, v] of Object.entries(flags)) draft.flags.set(k, v)
    })
}

describe('2.2 属性分叉（系统自动判定，玩家不做选择）', () => {
    test('同一入口在不同属性下自动走出不同分支', () => {
        const d = attributeForkCatalog[0]!
        const low = stateWith({ charm: 1, intelligence: 1, strength: 1, money: 1, spirit: 1 })
        const highInt = stateWith({ charm: 1, intelligence: 12, strength: 1, money: 1, spirit: 1 })
        const highChr = stateWith({ charm: 12, intelligence: 1, strength: 1, money: 1, spirit: 1 })
        const highStr = stateWith({ charm: 1, intelligence: 1, strength: 12, money: 1, spirit: 1 })
        expect(eventTrigger(d.id, low, profile).triggers).toEqual([d.id, d.branches.at(-1)!.id])
        expect(eventTrigger(d.id, highInt, profile).triggers).toEqual([d.id, 54010])
        expect(eventTrigger(d.id, highChr, profile).triggers).toEqual([d.id, 54011])
        expect(eventTrigger(d.id, highStr, profile).triggers).toEqual([d.id, 54012])
    })

    test('每组入口都有兜底，任意属性组合必命中且只命中一条', () => {
        const combos = [
            { charm: 1, intelligence: 1, strength: 1, money: 1, spirit: 1 },
            { charm: 15, intelligence: 15, strength: 15, money: 15, spirit: 15 },
            { charm: 1, intelligence: 15, strength: 1, money: 15, spirit: 1 },
        ]
        for (const d of attributeForkCatalog) {
            const target = new Set(d.branches.map(b => b.id))
            for (const props of combos) {
                const r = eventTrigger(d.id, stateWith(props), profile)
                expect(r.triggers[0]).toBe(d.id)
                expect(r.triggers.length).toBe(2)
                expect(target.has(r.triggers[1]!)).toBe(true)
            }
        }
    })

    test('入口概率层不读个人属性，属性只决定剧情分支', () => {
        const low = stateWith({ charm: 1, intelligence: 1, strength: 1, money: 1, spirit: 1 })
        const high = stateWith({ charm: 15, intelligence: 15, strength: 15, money: 15, spirit: 15 })
        for (const d of attributeForkCatalog) {
            const e = events.get(d.id)!
            expect(e.chance).toBeUndefined()
            expect(e.chanceBy).toBeUndefined()
            // 不填 chance = 100%，概率闸门不掷骰、不记账，两套属性完全一致
            const a = gateEventChance([[d.id, 100]], low, profile, seedRandom('fork-chance'))
            const b = gateEventChance([[d.id, 100]], high, profile, seedRandom('fork-chance'))
            expect(a.rolls.size).toBe(0)
            expect(b.rolls.size).toBe(0)
            expect(a.passed).toEqual(b.passed)
        }
    })

    test('入口不跨轨、子事件 NoRandom 不进随机池，且只写既有账本', () => {
        for (const e of attributeForkEvents) {
            expect(e.flavor).toBeUndefined()
        }
        for (const d of attributeForkCatalog) {
            for (const b of d.branches) {
                const child = events.get(b.id)!
                expect(child.NoRandom).toBe(true)
                expect(child.branch).toBeUndefined()
                const r = eventTrigger(b.id, stateWith({ charm: 2, intelligence: 2, strength: 2, money: 4, spirit: 3 }), profile).state
                expect(r.flags.get('F_CAREER')).toBeUndefined()
            }
        }
    })

    test('分叉结果写进 F_SENIORITY / F_CASH / F_HEALTH，与既有账本兼容', () => {
        const r1 = eventTrigger(54014, stateWith({ charm: 2, intelligence: 12, strength: 2, money: 2, spirit: 2 }), profile).state
        expect(r1.flags.get('F_SENIORITY')).toBe(2)
        const r2 = eventTrigger(54019, stateWith({ charm: 2, intelligence: 2, strength: 2, money: 12, spirit: 2 }), profile).state
        expect(r2.flags.get('F_CASH')).toBe(-20)
        const r3 = eventTrigger(54033, stateWith({ charm: 2, intelligence: 2, strength: 2, money: 2, spirit: 2 }), profile).state
        expect(r3.flags.get('F_HEALTH')).toBe(3)
    })

    test('配套成就随命中分支发放，未命中分支不发放', () => {
        const d = attributeForkCatalog[0]!
        const highInt = eventTrigger(d.id, stateWith({ charm: 1, intelligence: 12, strength: 1, money: 1, spirit: 1 }), profile).state
        expect(achievementTrigger(Ao.Trajectory, highInt, profile).triggers).toContain(1121)
        const low = eventTrigger(d.id, stateWith({ charm: 1, intelligence: 1, strength: 1, money: 1, spirit: 1 }), profile).state
        expect(achievementTrigger(Ao.Trajectory, low, profile).triggers).not.toContain(1121)
    })
})
