import { expect, test, describe } from 'bun:test'
import { annualIncome, incomeTiers } from '@remake/data'
import { seedRandom } from '@remake/vitex'
import { createState } from './state'
import { trigger } from './event'
import { advanceRelations, createRelationLedger, settleLedgers } from './relations'
import { produce, enableMapSet } from 'immer'
enableMapSet()

const profile = {
    times: 0,
    talents: new Set<number>(),
    achievements: new Set<number>(),
    events: new Set<number>(),
}

const runYear = (age: number, evts: number[], seed: string) => {
    let s = produce(
        createState({ charm: 2, intelligence: 2, strength: 2, money: 3, spirit: 5 }, []),
        draft => {
            draft.props.current.age = age
            draft.props.current.money = 3
            for (const id of evts) draft.events.add(id)
        },
    )
    // 先兑现一次旧账，确保起点 F_CASH 一致
    s = settleLedgers(s).state
    return advanceRelations(
        s, profile, createRelationLedger(), seedRandom(seed + ':flavor'),
        (id, st, rng) => trigger(id, st, profile, rng),
        seedRandom(seed + ':chance'), new Map(s.chanceMemory),
        seedRandom(seed + ':timing'), new Map(s.timeMemory),
    )
}

describe('3.14 身份薪俸：年度流水与既有账本融合', () => {
    test('命中身份锚点当年按档位写入 F_CASH，无业者零收入', () => {
        const base = runYear(35, [], 'income-base')
        const research = runYear(35, [10609], 'income-base')
        const professor = runYear(35, [10609, 10669], 'income-base')
        const astronaut = runYear(35, [52702], 'income-base')
        const baseCash = base.state.flags.get('F_CASH') ?? 0
        expect(research.state.flags.get('F_CASH')! - baseCash).toBeGreaterThanOrEqual(5)
        expect(professor.state.flags.get('F_CASH')! - baseCash).toBeGreaterThanOrEqual(7)
        expect(astronaut.state.flags.get('F_CASH')! - baseCash).toBeGreaterThanOrEqual(7)
        expect(professor.state.flags.get('F_CASH')!).toBeGreaterThan(research.state.flags.get('F_CASH')!)
    })

    test('退休年龄外、修仙后不发世俗薪俸', () => {
        const base = runYear(65, [], 'income-retire')
        const retired = runYear(65, [52702], 'income-retire')
        expect(retired.state.flags.get('F_CASH')).toBe(base.state.flags.get('F_CASH'))

        const plain = runYear(35, [40028], 'income-cultivate')
        const cultivated = runYear(35, [40028, 10609], 'income-cultivate')
        expect(annualIncome(new Set([40028, 10609]), 35, true)).toBe(0)
        expect(cultivated.state.flags.get('F_CASH')).toBe(plain.state.flags.get('F_CASH'))
    })

    test('年薪按 30 点兑 1 MNY 走既有兑现链，不改变兑现定标', () => {
        expect(incomeTiers.length).toBeGreaterThan(0)
        let s = produce(
            createState({ charm: 2, intelligence: 2, strength: 2, money: 3, spirit: 5 }, []),
            draft => {
                draft.props.current.age = 35
                draft.events.add(10609)
                draft.flags.set('F_CASH', 27)
            },
        )
        s = produce(s, draft => {
            draft.flags.set('F_CASH', (draft.flags.get('F_CASH') ?? 0) + annualIncome(s.events, 35))
        })
        const settled = settleLedgers(s)
        expect(settled.state.props.current.money).toBe(4)
        expect(settled.state.flags.get('F_CASH')).toBe(2)
    })
})
