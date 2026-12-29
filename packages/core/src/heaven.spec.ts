import { expect, test, describe } from 'bun:test'
import { enableMapSet, produce } from 'immer'
import {
    HEAVEN_TALENT_ID, F_HEAVEN_BATTLES,
    HEAVEN_LOW_HIM, HEAVEN_LOW_HER, HEAVEN_HIGH_HIM, HEAVEN_HIGH_HER,
} from '@remake/data'
import { createState } from './state'
import { trigger as etr } from './event'
import { next } from './game'
import { seedRandom } from '@remake/vitex'
enableMapSet()

const profile = {
    times: 0,
    talents: new Set<number>([]),
    achievements: new Set<number>([]),
    events: new Set<number>([]),
}
const allocation = { charm: 5, intelligence: 5, strength: 5, money: 5, spirit: 5 }

describe('天道之子端到端（战斗不死 / 雷劫全过 / 追加一句 / 普通局零感知）', () => {
    test('战斗中不会被杀死：恶堕魔法少女 / 筑基修士 / 渡劫修士 / 元婴截杀 / 金丹反杀 / 夺舍反杀', () => {
        for (const id of [20332, 11465, 11466, 11467, 10359, 20342, 20369, 40080, 40081, 40033]) {
            const r = etr(id, createState(allocation, [HEAVEN_TALENT_ID]), profile)
            expect(r.triggers, `事件 ${id} 不应走向 10000`).not.toContain(10000)
            expect(r.state.events.has(10000)).toBe(false)
            expect(r.state.life).toBeGreaterThan(0)
        }
    })

    test('无 9334 的同状态原版照旧死亡（不误伤普通局）', () => {
        expect(etr(20332, createState(allocation), profile).triggers).toContain(10000)
        expect(etr(11466, createState(allocation), profile).triggers).toContain(10000)
        expect(etr(10392, createState(allocation), profile).triggers).toContain(10000)
    })

    test('境界低于对手追加「天道垂怜，你稀里糊涂的打败了他/她」', () => {
        const r = etr(20332, createState(allocation, [HEAVEN_TALENT_ID]), profile)
        expect(r.triggers).toContain(HEAVEN_LOW_HER) // 恶堕魔法少女固定「她」
        expect(r.state.flags.get(F_HEAVEN_BATTLES)).toBe(1)

        const r2 = etr(11466, createState(allocation, [HEAVEN_TALENT_ID]), profile)
        expect(r2.triggers).toContain(HEAVEN_LOW_HIM) // 凡人对筑基修士，境界低
        expect(r2.state.flags.get(F_HEAVEN_BATTLES)).toBe(1)
    })

    test('境界相等或高于对手追加「杀他/她如砍瓜切菜」', () => {
        const base = createState(allocation, [HEAVEN_TALENT_ID])
        const equal = produce(base, draft => { draft.events.add(10333) }) // 筑基一层 ≈ 筑基期修士
        const r = etr(11466, equal, profile)
        expect(r.triggers).toContain(HEAVEN_HIGH_HIM)
        const higher = produce(base, draft => { draft.events.add(10377) }) // 渡劫期
        const r2 = etr(11467, higher, profile)
        expect(r2.triggers).toContain(HEAVEN_HIGH_HIM)
        expect(r2.triggers).not.toContain(10000)
    })

    test('雷劫全过：10391 一路走到原版 10409 飞升，STR 不足与无大道也挡不住', () => {
        const s = produce(createState(allocation, [HEAVEN_TALENT_ID]), draft => {
            draft.events.add(10377)
        })
        const r = etr(10391, s, profile)
        expect(r.triggers).toContain(10409)
        expect(r.triggers).not.toContain(10000)
        for (let id = 10391; id <= 10409; id++) expect(r.state.events.has(id)).toBe(true)
        // 碎丹也过
        const pill = produce(s, draft => { draft.events.add(40053) })
        expect(etr(40054, pill, profile).triggers).toContain(40055)
    })

    test('7:3 频率在引擎结算中成立：100 次非魔法少女战斗 70 他 / 30 她', () => {
        let state = createState(allocation, [HEAVEN_TALENT_ID])
        let him = 0
        let her = 0
        for (let i = 0; i < 100; i++) {
            const r = etr(11466, state, profile)
            if (r.triggers.includes(HEAVEN_LOW_HIM) || r.triggers.includes(HEAVEN_HIGH_HIM)) him++
            else if (r.triggers.includes(HEAVEN_LOW_HER) || r.triggers.includes(HEAVEN_HIGH_HER)) her++
            state = r.state
        }
        expect([him, her]).toEqual([70, 30])
        expect(state.flags.get(F_HEAVEN_BATTLES)).toBe(100)
    })

    test('普通局零感知：无 9334 时玩家日志不出现追加句与战斗计数', () => {
        let diff = 0
        for (let i = 0; i < 5; i++) {
            const rng = seedRandom(`heaven-plain-${i}`)
            const cr = seedRandom(`heaven-plain-${i}:chance`)
            const tr = seedRandom(`heaven-plain-${i}:timing`)
            const fr = seedRandom(`heaven-plain-${i}:flavor`)
            let s = createState(allocation)
            const p = { times: 0, talents: new Set<number>(), achievements: new Set<number>(), events: new Set<number>() }
            for (let g = 0; g < 600; g++) {
                const r = next(s, p, rng, cr, tr, fr)
                if (r.events.some(e => e >= 54201 && e <= 54204)) diff++
                if (s.flags.has(F_HEAVEN_BATTLES)) diff++
                s = r.state
                if (r.end) break
            }
        }
        expect(diff).toBe(0)
    })
})
