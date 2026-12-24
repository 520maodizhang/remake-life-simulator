import { expect, test, describe } from 'bun:test'
import { cultivationCompatibleEvents, inCultivation, isCultivationBlocked } from '@remake/data'
import { seedRandom } from '@remake/vitex'
import { createState } from './state'
import { trigger } from './event'
import { advanceRelations, createRelationLedger } from './relations'
import { next } from './game'
import { enableMapSet, produce } from 'immer'
enableMapSet()

const profile = {
    times: 0,
    talents: new Set<number>(),
    achievements: new Set<number>(),
    events: new Set<number>(),
}

/** 修仙局中不该再出现的世俗自创条目（357 岁主池与风味轨实测清单） */
const SECULAR = [52901, 54009, 53846, 53919]

const stateAt = (age: number, evts: number[]) => {
    let s = createState({ charm: 2, intelligence: 30, strength: 60, money: 3, spirit: 5 }, [])
    return produce(s, draft => {
        draft.props.current.age = age
        for (const id of evts) draft.events.add(id)
    })
}

describe('3.12 修仙隔离护栏', () => {
    test('风味轨：修仙状态下世俗条目不进池', () => {
        const ordinary = advanceRelations(
            stateAt(357, []), profile, createRelationLedger(), seedRandom('s:flavor'),
            (id, s, rng) => trigger(id, s, profile, rng),
            seedRandom('s:chance'), new Map(), seedRandom('s:timing'), new Map(),
        )
        expect(ordinary.events.some(e => SECULAR.includes(e))).toBe(true)

        const cultivated = advanceRelations(
            stateAt(357, [40028]), profile, createRelationLedger(), seedRandom('s:flavor'),
            (id, s, rng) => trigger(id, s, profile, rng),
            seedRandom('s:chance'), new Map(), seedRandom('s:timing'), new Map(),
        )
        expect(cultivated.events.some(e => SECULAR.includes(e))).toBe(false)
    })

    test('主线池：修仙后 40 年零世俗自创混入；原状态未命中锚点时照常出现', () => {
        const run = (evts: number[]) => {
            let state = stateAt(357, evts)
            const hit: number[] = []
            for (let i = 0; i < 40; i++) {
                const seed = `cult:${i}`
                const r = next(
                    state, profile, seedRandom(seed),
                    seedRandom(`${seed}:chance`), seedRandom(`${seed}:timing`), seedRandom(`${seed}:flavor`),
                )
                state = r.state
                hit.push(...r.events)
                if (r.end) break
            }
            return { state, hit }
        }
        const ordinary = run([])
        expect(ordinary.hit.some(e => SECULAR.includes(e))).toBe(true)
        expect(inCultivation(ordinary.state.events)).toBe(false)

        const cultivated = run([40028])
        expect(inCultivation(cultivated.state.events)).toBe(true)
        expect(cultivated.hit.some(e => SECULAR.includes(e))).toBe(false)
        for (const e of cultivated.hit) {
            if (e >= 50000) expect(cultivationCompatibleEvents).toContain(e)
        }
        // 白名单与屏蔽判定本身一致
        expect(isCultivationBlocked(52723, cultivated.state.events)).toBe(false)
        expect(isCultivationBlocked(52901, cultivated.state.events)).toBe(true)
    })
})
