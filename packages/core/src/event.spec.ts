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

describe('亲子互动与复活分叉（社区扩展 52801~52804 / 52730~52737）', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const stateWith = (events: number[], age = 30, intelligence = 0, money = 0) =>
        produce(
            createState(
                { charm: 0, intelligence, strength: 0, money, spirit: 5 },
                [],
            ),
            draft => {
                draft.props.current.age = age
                draft.events = new Set(events)
            },
        )

    test('教作业沿用 INT>6 门槛，且孩子去世后不再触发', () => {
        expect(check(52801, stateWith([11240], 30, 7), profile)).toBe(true)
        expect(check(52801, stateWith([11240], 30, 6), profile)).toBe(false)
        expect(check(52801, stateWith([11240, 11311], 30, 7), profile)).toBe(false)
    })

    test('管教不了需要 INT<4 且吵过架', () => {
        expect(check(52802, stateWith([11240, 10283], 30, 3), profile)).toBe(true)
        expect(check(52802, stateWith([11240, 10283], 30, 4), profile)).toBe(false)
        expect(check(52802, stateWith([11240], 30, 3), profile)).toBe(false)
    })

    test('家贫听话要求 MNY<4 且没吵过架', () => {
        expect(check(52803, stateWith([11240], 30, 0, 3), profile)).toBe(true)
        expect(check(52803, stateWith([11240], 30, 0, 4), profile)).toBe(false)
        expect(check(52803, stateWith([11240, 10283], 30, 0, 3), profile)).toBe(false)
    })

    test('白发人送黑发人挂原版 11311，快乐再减一层', () => {
        const state = stateWith([11240, 11311], 30)
        expect(check(52804, state, profile)).toBe(true)
        expect(trigger(52804, state, profile).state.props.current.spirit).toBe(4)
    })

    test('复活风味：孩子去世独占分叉，不再落回高兴抱住你', () => {
        const dead = stateWith([20000, 11240, 11311], 30)
        expect(check(52734, dead, profile)).toBe(true)
        expect(check(52730, dead, profile)).toBe(false)
        expect(check(52735, dead, profile)).toBe(false)
    })

    test('复活风味：无性别孩子来源与护士兜底都各自命中', () => {
        const child = stateWith([20000, 11240], 30)
        expect(check(52735, child, profile)).toBe(true)
        expect(check(52737, child, profile)).toBe(false)
        const nobody = stateWith([20000], 30)
        expect(check(52737, nobody, profile)).toBe(true)
    })
})
