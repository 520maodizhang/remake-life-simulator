import { expect, test, describe } from 'bun:test'
import { events, riskCatalog, riskEvents, flavorTracks, AchievementOpportunity as Ao } from '@remake/data'
import { seedRandom } from '@remake/vitex'
import { enableMapSet, produce } from 'immer'
import { createState } from './state'
import { trigger as eventTrigger } from './event'
import { trigger as achievementTrigger } from './achievement'
import { advanceRelations, createRelationLedger } from './relations'
import { gateEventChance } from './chance'
enableMapSet()

const profile = {
    times: 0,
    talents: new Set<number>(),
    achievements: new Set<number>(),
    events: new Set<number>(),
}

const stateAt = (age: number, evts: number[], props = { charm: 2, intelligence: 2, strength: 2, money: 3, spirit: 5 }) => {
    const s = createState(props, [])
    return produce(s, draft => {
        draft.props.current.age = age
        for (const id of evts) draft.events.add(id)
    })
}

const runAt = (age: number, evts: number[], seed: string) => {
    const s = stateAt(age, evts)
    return advanceRelations(s, profile, createRelationLedger(), seedRandom(seed + ':flavor'),
        (id, st, rng) => eventTrigger(id, st, profile, rng),
        seedRandom(seed + ':chance'), new Map(s.chanceMemory),
        seedRandom(seed + ':timing'), new Map(s.timeMemory))
}

const riskIds = (ids: number[]) => ids.filter(id => events.get(id)?.flavor === 'risk')

describe('3.10 风险轨道', () => {
    test('risk 轨按目录间隔抽取，非到期年龄不抽', () => {
        const step = flavorTracks.risk.interval
        const onAge = step * 3
        let hit = 0
        for (let i = 0; i < 40 && hit === 0; i++) {
            hit = riskIds(runAt(onAge, [], `risk-on-${i}`).events).length
        }
        expect(hit).toBeGreaterThan(0)
        for (let i = 0; i < 10; i++) {
            expect(riskIds(runAt(onAge + 1, [], `risk-off-${i}`).events)).toHaveLength(0)
        }
    })

    test('风险事件只写 F_CASH / F_HEALTH，且只带来下行代价', () => {
        for (const d of riskCatalog) {
            const r = eventTrigger(d.id, stateAt(40, []), profile).state
            expect(r.flags.get('F_CAREER')).toBeUndefined()
            expect(r.flags.get('F_SENIORITY')).toBeUndefined()
            expect(r.flags.get('F_CASH') ?? 0).toBeLessThanOrEqual(0)
            expect(r.flags.get('F_HEALTH') ?? 0).toBeGreaterThanOrEqual(0)
            for (const o of d.outcomes ?? []) {
                const child = eventTrigger(o.id, stateAt(40, [d.id]), profile).state
                expect(child.flags.get('F_CAREER')).toBeUndefined()
                expect(child.flags.get('F_SENIORITY')).toBeUndefined()
                expect(child.flags.get('F_CASH') ?? 0).toBeLessThanOrEqual(0)
                expect(child.flags.get('F_HEALTH') ?? 0).toBeGreaterThanOrEqual(0)
            }
        }
    })

    test('风险事件一生只出现一次', () => {
        const step = flavorTracks.risk.interval
        const onAge = step * 3
        let first = runAt(onAge, [], 'risk-once-0')
        let got = riskIds(first.events)
        for (let i = 1; i < 40 && got.length === 0; i++) {
            first = runAt(onAge, [], `risk-once-${i}`)
            got = riskIds(first.events)
        }
        expect(got.length).toBeGreaterThan(0)
        const older = produce(first.state, draft => { draft.props.current.age = onAge + step })
        const second = advanceRelations(older, profile, first.ledger, seedRandom('risk-once-next'),
            (id, s, rng) => eventTrigger(id, s, profile, rng))
        expect(riskIds(second.events).every(id => !got.includes(id))).toBe(true)
    })

    test('概率闸门只读固定概率，不随个人属性变化', () => {
        const low = stateAt(40, [], { charm: 1, intelligence: 1, strength: 1, money: 1, spirit: 1 })
        const high = stateAt(40, [], { charm: 10, intelligence: 10, strength: 10, money: 10, spirit: 10 })
        for (const d of riskCatalog) {
            const a = gateEventChance([[d.id, 100]], low, profile, seedRandom('risk-chance'))
            const b = gateEventChance([[d.id, 100]], high, profile, seedRandom('risk-chance'))
            expect(a.rolls.get(d.id)?.chance).toBe(d.chance)
            expect(b.rolls.get(d.id)?.chance).toBe(d.chance)
            expect(a.rolls.get(d.id)?.passed).toBe(b.rolls.get(d.id)?.passed)
        }
    })

    test('配置固定概率，无 chanceBy，玩家不做选择', () => {
        for (const e of riskEvents) {
            expect(e.chanceBy).toBeUndefined()
        }
        for (const d of riskCatalog) {
            expect(d.chance).toBeGreaterThan(0)
        }
    })

    test('结果互斥分支：一次最多走一条结果，且只走本事件的结果子事件', () => {
        const grouped = riskCatalog.filter(d => d.outcomes)
        expect(grouped.length).toBeGreaterThan(0)
        for (const d of grouped) {
            const children = new Set(d.outcomes!.map(o => o.id))
            const seen = new Map<number, number>()
            for (let i = 0; i < 60; i++) {
                const r = eventTrigger(d.id, stateAt(40, []), profile, seedRandom(`risk-branch-${d.id}-${i}`))
                const picked = r.triggers.filter(id => children.has(id))
                expect(picked.length).toBeLessThanOrEqual(1)
                for (const id of picked) seen.set(id, (seen.get(id) ?? 0) + 1)
            }
            // 份额 > 0 的每个结果在多轮里都该有机会出现（含 35% / 45% / 55% / 65%）
            for (const o of d.outcomes!) {
                if (o.chance > 0) expect(seen.get(o.id) ?? 0).toBeGreaterThan(0)
            }
        }
    })

    test('对应成就随事件出现', () => {
        for (const d of riskCatalog) {
            const after = eventTrigger(d.id, stateAt(40, []), profile).state
            const ar = achievementTrigger(Ao.Trajectory, after, profile)
            expect(ar.triggers).toContain(d.achievement.id)
        }
    })

    test('老五轨与外部轨间隔不受影响', () => {
        // 10 岁：parent(3)、sibling(4)、era(5)、risk(7) 全未到期
        const r = runAt(10, [10009], 'risk-no-regression')
        const flavors = new Set(r.events.map(id => events.get(id)!.flavor))
        expect(flavors.has('parent')).toBe(false)
        expect(flavors.has('sibling')).toBe(false)
        expect(flavors.has('era')).toBe(false)
        expect(flavors.has('risk')).toBe(false)
    })
})
