import { expect, test, describe } from 'bun:test'
import { createState } from './state'
import { trigger, check } from './event'
import { enableMapSet, produce } from 'immer'
enableMapSet()

describe('Event', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const allocation = {
        charm: 10,
        intelligence: 10,
        strength: 0,
        money: 0,
        spirit: 5,
    }

    test('branch 10003:0 [玉佩]', () => {
        const result = trigger(
            10003,
            createState(allocation, [1001, 1002, 1003]),
            profile,
        )
        expect(result.state.life).toBe(1)
        expect(result.state.events).toEqual(new Set([10003, 10004]))
        expect(result.triggers).toEqual([10003, 10004])
    })

    test('branch 10003:1 [死了]', () => {
        const result = trigger(10003, createState(allocation, []), profile)
        expect(result.state.life).toBe(0)
        expect(result.state.events).toEqual(new Set([10003, 10000]))
        expect(result.triggers).toEqual([10003, 10000])
    })

    test('set 赋值：诺贝尔附体（52720）把属性整体改写而非叠加', () => {
        const result = trigger(
            52720,
            createState({ ...allocation, charm: 9, intelligence: 10, strength: 8, money: 2 }, []),
            profile,
        )
        const p = result.state.props.current
        expect(p.charm).toBe(5)
        expect(p.intelligence).toBe(6)
        expect(p.strength).toBe(3)
        expect(p.money).toBe(6)
        expect(p.spirit).toBe(5) // 未 set 的属性不变
    })

    test('effect 叠加：吃到诺贝尔（52721）在原有属性上相加', () => {
        const result = trigger(
            52721,
            createState({ ...allocation, charm: 1, intelligence: 2, strength: 1, money: 0 }, []),
            profile,
        )
        const p = result.state.props.current
        expect(p.charm).toBe(6)
        expect(p.intelligence).toBe(8)
        expect(p.strength).toBe(4)
        expect(p.money).toBe(6)
    })

    test('亡灵事件只在得奖后进池，且两条互斥', () => {
        const base = createState({ ...allocation, charm: 2, intelligence: 3, strength: 4, money: 1 }, [])
        expect(check(52720, base, profile)).toBe(false)
        expect(check(52721, base, profile)).toBe(false)

        const won = trigger(10679, base, profile).state
        expect(won.events.has(10679)).toBe(true)
        expect(check(52720, won, profile)).toBe(true)
        expect(check(52721, won, profile)).toBe(true)

        const possessed = trigger(52720, won, profile).state
        expect(check(52721, possessed, profile)).toBe(false)
    })
})

describe('属性判定分支（社区扩展 50020）', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const stateWith = (
        intelligence: number,
        money: number,
        strength: number,
    ) =>
        createState(
            {
                charm: 0,
                intelligence,
                strength,
                money,
                spirit: 5,
            },
            [],
        )

    test('高智力 -> 升学线 50021', () => {
        const result = trigger(50020, stateWith(10, 0, 0), profile)
        expect(result.triggers).toEqual([50020, 50021])
        expect(result.state.props.current.intelligence).toBe(12)
    })

    test('低智力 / 高家境 -> 留学线 50022', () => {
        const result = trigger(50020, stateWith(0, 10, 0), profile)
        expect(result.triggers).toEqual([50020, 50022])
        expect(result.state.props.current.money).toBe(8)
    })

    test('低智力 / 低家境 / 高体质 -> 体育线 50023', () => {
        const result = trigger(50020, stateWith(0, 0, 10), profile)
        expect(result.triggers).toEqual([50020, 50023])
        expect(result.state.props.current.strength).toBe(12)
    })

    test('三项都低 -> 普通线 50024', () => {
        const result = trigger(50020, stateWith(0, 0, 0), profile)
        expect(result.triggers).toEqual([50020, 50024])
    })

    test('branch 按声明顺序命中，多项达标时取第一条', () => {
        const result = trigger(50020, stateWith(10, 10, 10), profile)
        expect(result.triggers).toEqual([50020, 50021])
    })

    test('子事件 NoRandom，不会被随机池抽到', () => {
        const state = stateWith(10, 10, 10)
        expect(check(50021, state, profile)).toBe(false)
        expect(check(50022, state, profile)).toBe(false)
        expect(check(50023, state, profile)).toBe(false)
        expect(check(50024, state, profile)).toBe(false)
    })

    test('父事件 include 限定年龄：0 岁不可抽到，18 岁可抽到', () => {
        const state = stateWith(10, 10, 10)
        expect(check(50020, state, profile)).toBe(false)
        const aged = produce(state, draft => {
            draft.props.current.age = 18
        })
        expect(check(50020, aged, profile)).toBe(true)
    })
})
