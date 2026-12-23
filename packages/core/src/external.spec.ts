import { expect, test, describe } from 'bun:test'
import { events, externalCatalog, externalEvents, flavorTracks, AchievementOpportunity as Ao } from '@remake/data'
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

const runAt = (age: number, evts: number[], seed: string) =>
    advanceRelations(stateAt(age, evts), profile, createRelationLedger(), seedRandom(seed),
        (id, s, rng) => eventTrigger(id, s, profile, rng))

const eraIds = (ids: number[]) => ids.filter(id => events.get(id)?.flavor === 'era')

describe('3.9 外部事件轨道', () => {
    test('era 轨按目录间隔抽取，非到期年龄不抽', () => {
        const step = flavorTracks.era.interval
        const onAge = step * 3
        // 单条概率 12~14%，单次掷骰可能全不中；换种子找到一次命中即可验证间隔
        let hit = 0
        for (let i = 0; i < 30 && hit === 0; i++) {
            hit = eraIds(runAt(onAge, [], `era-on-${i}`).events).length
        }
        expect(hit).toBeGreaterThan(0)
        for (let i = 0; i < 10; i++) {
            expect(eraIds(runAt(onAge + 1, [], `era-off-${i}`).events)).toHaveLength(0)
        }
    })

    test('外部事件只写 F_CASH / F_HEALTH，不碰职业身份账本', () => {
        const r = eventTrigger(53910, stateAt(14, []), profile).state
        expect(r.flags.get('F_CASH')).toBe(60)
        expect(r.flags.get('F_HEALTH') ?? 0).toBe(0)
        expect(r.flags.get('F_CAREER')).toBeUndefined()
        expect(r.flags.get('F_SENIORITY')).toBeUndefined()
    })

    test('外部事件一生只出现一次', () => {
        const step = flavorTracks.era.interval
        const onAge = step * 3
        let first = runAt(onAge, [], 'era-once-0')
        let got = eraIds(first.events)
        for (let i = 1; i < 30 && got.length === 0; i++) {
            first = runAt(onAge, [], `era-once-${i}`)
            got = eraIds(first.events)
        }
        expect(got.length).toBeGreaterThan(0)
        const older = produce(first.state, draft => { draft.props.current.age = onAge + step })
        const second = advanceRelations(older, profile, first.ledger, seedRandom('era-once-next'),
            (id, s, rng) => eventTrigger(id, s, profile, rng))
        expect(eraIds(second.events).every(id => !got.includes(id))).toBe(true)
    })

    test('概率闸门只读固定概率，不随个人属性变化', () => {
        const low = stateAt(14, [], { charm: 1, intelligence: 1, strength: 1, money: 1, spirit: 1 })
        const high = stateAt(14, [], { charm: 10, intelligence: 10, strength: 10, money: 10, spirit: 10 })
        const a = gateEventChance([[53910, 100]], low, profile, seedRandom('era-chance'))
        const b = gateEventChance([[53910, 100]], high, profile, seedRandom('era-chance'))
        expect(a.rolls.get(53910)?.chance).toBe(14)
        expect(b.rolls.get(53910)?.chance).toBe(14)
        expect(a.rolls.get(53910)?.passed).toBe(b.rolls.get(53910)?.passed)
    })

    test('配置固定概率，无 chanceBy 或分支，玩家不做选择', () => {
        for (const e of externalEvents) {
            expect(e.chance).toBeGreaterThan(0)
            expect(e.chanceBy).toBeUndefined()
            expect(e.branch).toBeUndefined()
        }
    })

    test('对应成就随事件出现', () => {
        const after = eventTrigger(53910, stateAt(14, []), profile).state
        const ar = achievementTrigger(Ao.Trajectory, after, profile)
        expect(ar.triggers).toContain(1101)
        for (const d of externalCatalog) {
            expect(d.achievement.id).toBe(1100 + (d.id - 53909))
        }
    })

    test('老五轨间隔不受影响', () => {
        // 10 岁：parent(3)、sibling(4) 未到期；era(2) 到期但下面只查老轨
        const r = runAt(10, [10009], 'era-no-regression')
        const flavors = new Set(r.events.map(id => events.get(id)!.flavor))
        expect(flavors.has('parent')).toBe(false)
        expect(flavors.has('sibling')).toBe(false)
    })
})
