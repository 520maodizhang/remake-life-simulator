import { expect, test, describe } from 'bun:test'
import type { GameState, ProfileState } from './state'
import type { PullOptions } from './talent'
import { pull, exclude, additionalPoints, replacement, trigger } from './talent'
import { talents } from '@remake/data'
import { produce } from 'immer'
import { enableMapSet } from 'immer'
enableMapSet()

describe('Talent', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    } as ProfileState

    const options = {
        count: 10,
        rate: {
            base: new Map([
                [0, 1000 - 111],
                [1, 100],
                [2, 10],
                [3, 1],
            ]),
            additions: {},
        },
    } as PullOptions

    test('pull external', () => {
        const p = produce(profile, draft => {
            draft.locked = [1001]
        })
        const result = pull(options, p)
        expect(result.length).toBe(options.count)
        expect(result).toContain(p.locked![0]!)
    })

    test('pull rate', () => {
        const opts = produce(options, draft => {
            draft.rate.additions = {
                times: () =>
                    new Map([
                        [0, { mode: 'multiply', value: 0 }],
                        [1, { mode: 'multiply', value: 0 }],
                        [2, { mode: 'multiply', value: 0 }],
                        [3, { mode: 'multiply', value: 1 }],
                    ]),
            }
        })
        const result = pull(opts, profile)
        expect(result.some(id => talents.get(id)?.grade === 3)).toBe(true)
    })

    test('exclude', () => {
        expect(exclude(1003, [1004])).toBe(1004)
        expect(exclude(1004, [1003])).toBe(1003)
        expect(exclude(1001, [1002, 1003])).toBe(null)
    })

    test('additionalPoints', () => {
        const result = additionalPoints([1001, 1002, 1003, 1007, 1019])
        expect(result).toEqual({
            source: [
                { talent: 1007, points: 2 },
                { talent: 1019, points: 4 },
            ],
            points: 6,
        })
    })

    test('replacement talent [阴间福袋]', () => {
        const talent = 1145
        const result = replacement([talent])
        expect(result.talents.size).toBeGreaterThan(1)
        expect(result.chains.get(talent)).toBeDefined()
        const source = talents.get(talent)!.replacement!.talent!
        const replaced = result.chains.get(talent)!.at(0)!
        expect(source.map(t => t[0])).toContain(replaced)
    })

    test('replacement grade [橙色转盘]', () => {
        const talent = 1144
        const result = replacement([talent])
        expect(result.talents.size).toBeGreaterThan(1)
        expect(result.chains.get(talent)).toBeDefined()
        const source = talents.get(talent)!.replacement!.grade!
        const replaced = result.chains.get(talent)!.at(0)!
        expect(talents.get(replaced)?.grade).toBe(source)
    })
})

describe('天赋效果应用', () => {
    const mk = (
        ids: number[],
        props: Partial<Record<'strength' | 'intelligence' | 'charm' | 'money' | 'spirit', number>> = {},
    ) => {
        const p = { charm: 5, intelligence: 5, strength: 5, money: 5, spirit: 5, ...props }
        return {
            props: {
                current: { ...p, age: 20 },
                highest: { ...p, age: 20 },
                lowest: { ...p, age: 0 },
            },
            life: 70,
            talents: new Set(ids),
            events: new Set<number>(),
            achievements: new Set<number>(),
            talentTriggers: new Map(),
        } as unknown as GameState
    }
    const empty = {
        times: 0,
        talents: new Set(),
        events: new Set(),
        achievements: new Set(),
    } as unknown as ProfileState

    test('9109 长命百岁：体质达 8 才给寿命 +1', () => {
        expect(trigger(mk([9109], { strength: 7 }), empty).state.life).toBe(70)
        expect(trigger(mk([9109], { strength: 8 }), empty).state.life).toBe(71)
        expect(trigger(mk([9109], { strength: 12 }), empty).state.life).toBe(71)
    })

    test('9101 过目不忘：智力达 10 才触发', () => {
        expect(trigger(mk([9101], { intelligence: 9 }), empty).triggers).toEqual([])
        const high = trigger(mk([9101], { intelligence: 10 }), empty)
        expect(high.triggers).toEqual([9101])
        expect(high.state.props.current.intelligence).toBe(13)
    })

    test('9108 学霸基因：无条件下智力 +1', () => {
        const res = trigger(mk([9108], { intelligence: 2 }), empty)
        expect(res.triggers).toEqual([9108])
        expect(res.state.props.current.intelligence).toBe(3)
    })

    test('9331 超忆症：智力 +2 快乐 -4', () => {
        const res = trigger(mk([9331], { intelligence: 2, spirit: 5 }), empty)
        expect(res.triggers).toEqual([9331])
        expect(res.state.props.current.intelligence).toBe(4)
        expect(res.state.props.current.spirit).toBe(1)
    })
})
