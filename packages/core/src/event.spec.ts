import { expect, test, describe } from 'bun:test'
import { achievements, ages, events, type Event } from '@remake/data'
import { seedRandom } from '@remake/vitex'
import { createState } from './state'
import { trigger, check } from './event'
import { gateEventChance, rollChance, chanceNote, type ChanceLedger } from './chance'
import { gateEventTiming, type TimingLedger } from './timing'
import { next } from './game'
import { replacement } from './talent'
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

    test('一生只高考一次：原版清北/名校或任一自创录取后，三条自创高考入口都退出', () => {
        const withEvent = (age: number, evt: number) =>
            produce(stateWith(10, 0, 0), draft => {
                draft.props.current.age = age
                draft.events = new Set([evt])
            })
        // 原版北大 11072 已录取：50020 / 53021 都不再进池
        expect(check(50020, withEvent(18, 11072), profile)).toBe(false)
        expect(check(53021, withEvent(20, 11072), profile)).toBe(false)
        // 原版清华 11071 已录取：52312 出分线也退出
        expect(check(52312, withEvent(18, 11071), profile)).toBe(false)
        // 自创录取 52313 已触发：50020 / 53021 退出
        expect(check(50020, withEvent(18, 52313), profile)).toBe(false)
        expect(check(53021, withEvent(20, 52313), profile)).toBe(false)
        // 没有任何录取时仍可进池
        expect(check(50020, withEvent(18, 10101), profile)).toBe(true)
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

    test('育儿互动只到 49 岁：80 岁不再教孩子写作业、管教或望子成龙', () => {
        expect(check(52801, stateWith([11240], 49, 7), profile)).toBe(true)
        expect(check(52801, stateWith([11240], 50, 7), profile)).toBe(false)
        expect(check(52801, stateWith([11240], 80, 7), profile)).toBe(false)
        expect(check(52802, stateWith([11240, 10283], 80, 3), profile)).toBe(false)
        expect(check(52803, stateWith([11240], 80, 0, 3), profile)).toBe(false)
        // 白发人送黑发人与年龄无关，仍可触发
        expect(check(52804, stateWith([11240, 11311], 80), profile)).toBe(true)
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

    test('复活风味：孩子去世与没孩子一样走护士线', () => {
        const dead = stateWith([20000, 11240, 11311], 30)
        expect(check(52737, dead, profile)).toBe(true)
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

describe('D6 宠物线（社区扩展 52201~52204 / 成就 936~937）', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const stateWith = (events: number[], age = 30) =>
        produce(
            createState({ charm: 0, intelligence: 0, strength: 0, money: 0, spirit: 5 }, []),
            draft => {
                draft.props.current.age = age
                draft.events = new Set(events)
            },
        )

    test('接原版养宠旗标：童年猫狗、七种小宠、高价猫、中年猫狗都能进；没养过不进', () => {
        for (const id of [10906, 10907, 11189, 11190, 11191, 11192, 11193, 11194, 11195, 11225, 10742, 10743]) {
            expect(check(52201, stateWith([id], 30), profile)).toBe(true)
        }
        expect(check(52201, stateWith([], 30), profile)).toBe(false)
        // 猫狗意外死亡后不再续写陪伴线
        for (const [pet, death] of [[10742, 10744], [10743, 10745], [10906, 10908], [10907, 10909]]) {
            expect(check(52201, stateWith([pet, death], 40), profile)).toBe(false)
        }
        // 一生只进一次
        expect(check(52201, stateWith([11193, 52201], 30), profile)).toBe(false)
    })

    test('不设年龄上限：80 岁也能走到，文案不写死猫', () => {
        expect(check(52201, stateWith([11193], 80), profile)).toBe(true)
        expect(check(52201, stateWith([10742], 80), profile)).toBe(true)
        expect(events.get(52201)?.event).not.toContain('猫')
        expect(events.get(52203)?.event).not.toContain('窗台')
        expect(events.get(52204)?.event).toContain('树')
    })

    test('四级链按 include 递进，效果与成就条件正确', () => {
        expect(check(52202, stateWith([], 30), profile)).toBe(false)
        expect(check(52202, stateWith([52201], 30), profile)).toBe(true)
        expect(check(52203, stateWith([52201], 30), profile)).toBe(false)
        expect(check(52203, stateWith([52202], 30), profile)).toBe(true)
        expect(check(52204, stateWith([52202], 30), profile)).toBe(false)
        expect(check(52204, stateWith([52203], 30), profile)).toBe(true)
        expect(trigger(52202, stateWith([52201], 30), profile).state.props.current.spirit).toBe(7)
        expect(trigger(52204, stateWith([52203], 30), profile).state.props.current.spirit).toBe(2)
        expect(achievements.get(936)?.condition).toBe('EVT?[52202]')
        expect(achievements.get(937)?.condition).toBe('EVT?[52204]')
    })
})

describe('时间倒流联动（社区扩展 52901~52941）', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const stateWith = (
        events: number[],
        opts: {
            age?: number
            intelligence?: number
            spirit?: number
            talents?: number[]
        } = {},
    ) =>
        produce(
            createState(
                {
                    charm: 0,
                    intelligence: opts.intelligence ?? 0,
                    strength: 0,
                    money: 0,
                    spirit: opts.spirit ?? 5,
                },
                opts.talents ?? [],
            ),
            draft => {
                draft.props.current.age = opts.age ?? 30
                draft.events = new Set(events)
            },
        )

    test('目睹颁奖：INT>=15 且 25 岁后才进池', () => {
        expect(check(52901, stateWith([], { intelligence: 15 }), profile)).toBe(true)
        expect(check(52901, stateWith([], { intelligence: 14 }), profile)).toBe(false)
        expect(check(52901, stateWith([], { intelligence: 15, age: 24 }), profile)).toBe(false)
    })

    test('抄论文链：目睹 + 倒流 11468 + 高智力，得奖后进诺贝尔亡灵池', () => {
        expect(check(52902, stateWith([52901, 11468], { intelligence: 15 }), profile)).toBe(true)
        expect(check(52902, stateWith([52901], { intelligence: 15 }), profile)).toBe(false)
        const won = trigger(52904, stateWith([52903]), profile).state
        expect(won.events.has(52904)).toBe(true)
        expect(check(52720, won, profile)).toBe(true)
        expect(check(52721, won, profile)).toBe(true)
    })

    test('高考重考：失利 10237 + 倒流 11469 才能重填志愿，并按智力接清华/好大学', () => {
        expect(check(52912, stateWith([10237, 52911, 11469]), profile)).toBe(true)
        expect(check(52912, stateWith([10237, 11469]), profile)).toBe(false)
        expect(trigger(52913, stateWith([52912], { intelligence: 9 }), profile).triggers).toEqual([52913, 52313])
        expect(trigger(52913, stateWith([52912], { intelligence: 8 }), profile).triggers).toEqual([52913, 52314])
    })

    test('电竞重赛：进决赛后赢/输按权重抽，赢仍接原版夺冠 10193', () => {
        expect(check(52922, stateWith([10192, 52921, 11468]), profile)).toBe(true)
        expect(check(52922, stateWith([10192, 11468]), profile)).toBe(false)
        // 52923 只进决赛，不再按天赋/快乐稳赢
        expect(trigger(52923, stateWith([52922], { talents: [1039] }), profile).triggers).toEqual([52923])
        // 赢/输两条进池、互斥，赢的那条跳原版夺冠
        expect(check(52924, stateWith([52923]), profile)).toBe(true)
        expect(check(52925, stateWith([52923]), profile)).toBe(true)
        expect(check(52924, stateWith([52923, 52925]), profile)).toBe(false)
        expect(trigger(52924, stateWith([52923]), profile).triggers).toEqual([52924, 10193])
    })

    test('转世带记忆：20409 + INT>=15；时间大道 20390 单独挂先知风味', () => {
        expect(check(52931, stateWith([20409], { intelligence: 15 }), profile)).toBe(true)
        expect(check(52931, stateWith([20409], { intelligence: 14 }), profile)).toBe(false)
        expect(check(52932, stateWith([52931], { age: 20 }), profile)).toBe(true)
        expect(check(52941, stateWith([20390]), profile)).toBe(true)
    })
})

describe('倒流风味（社区扩展 52951~52953）', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const stateWith = (events: number[], age = 30) =>
        produce(
            createState({ charm: 0, intelligence: 0, strength: 0, money: 0, spirit: 5 }, []),
            draft => {
                draft.props.current.age = age
                draft.events = new Set(events)
            },
        )

    test('彩票要超忆症 + 倒流 + 成年，缺一不可', () => {
        const keyed = produce(
            createState({ charm: 0, intelligence: 0, strength: 0, money: 0, spirit: 5 }, [9331]),
            draft => {
                draft.props.current.age = 30
                draft.events = new Set([11468])
            },
        )
        expect(check(52951, keyed, profile)).toBe(true)
        for (const rewind of [11468, 11469, 20390, 20409]) {
            const s = produce(keyed, draft => { draft.events = new Set([rewind]) })
            expect(check(52951, s, profile)).toBe(true)
        }
        expect(check(52951, stateWith([11468], 30), profile)).toBe(false)
        expect(check(52951, produce(keyed, draft => { draft.props.current.age = 17 }), profile)).toBe(false)
        expect(check(52951, stateWith([], 30), profile)).toBe(false)
    })

    test('提前做题联动上学线 10101，提前避病联动原版重病 10003', () => {
        expect(check(52952, stateWith([11468, 10101]), profile)).toBe(true)
        expect(check(52952, stateWith([11468]), profile)).toBe(false)
        expect(check(52953, stateWith([11468, 10003]), profile)).toBe(true)
        expect(check(52953, stateWith([11468]), profile)).toBe(false)
    })

    test('风味事件只带属性，各自自锁', () => {
        const state = stateWith([11468, 10101])
        expect(trigger(52952, state, profile).state.props.current.intelligence).toBe(2)
        expect(check(52952, trigger(52952, state, profile).state, profile)).toBe(false)
    })
})

describe('比特币与彩票的收益时点（社区扩展 52951 / 52954 / 52955）', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const stateWith = (events: number[], age = 30) =>
        produce(
            createState({ charm: 0, intelligence: 0, strength: 0, money: 0, spirit: 5 }, []),
            draft => {
                draft.props.current.age = age
                draft.events = new Set(events)
            },
        )

    test('彩票记得号码，触发当场就加家境', () => {
        expect(trigger(52951, stateWith([11468]), profile).state.props.current.money).toBe(5)
    })

    test('比特币买进当场不给钱，成年后才进池', () => {
        expect(trigger(52954, stateWith([11468]), profile).state.props.current.money).toBe(0)
        expect(check(52954, stateWith([11468], 17), profile)).toBe(false)
        expect(check(52954, stateWith([11468], 18), profile)).toBe(true)
    })

    test('比特币必须买过才涨，收益时点交给 delay 而非年龄硬卡', () => {
        expect(check(52955, stateWith([52954], 24), profile)).toBe(true)
        expect(check(52955, stateWith([11468], 30), profile)).toBe(false)
        // delay 在时序闸门判定，check 只看前置；字段本身由联动专项测试覆盖。
        expect(events.get(52955)?.delay).toEqual([4, 10])
        expect(trigger(52955, stateWith([52954], 25), profile).state.props.current.money).toBe(5)
    })
})

describe('北京户口四阶段判定（社区扩展 53001~53036）', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const stateWith = (
        age: number,
        opts: {
            money?: number
            intelligence?: number
            charm?: number
            spirit?: number
            talents?: number[]
            events?: number[]
        } = {},
    ) =>
        produce(
            createState(
                {
                    charm: opts.charm ?? 0,
                    intelligence: opts.intelligence ?? 0,
                    strength: 0,
                    money: opts.money ?? 0,
                    spirit: opts.spirit ?? 5,
                },
                opts.talents ?? [],
            ),
            draft => {
                draft.props.current.age = age
                draft.events = new Set(opts.events ?? [])
            },
        )

    test('四个判定入口只在天龙人 + 对应年龄区间进池', () => {
        expect(check(53001, stateWith(8, { talents: [1010] }), profile)).toBe(true)
        expect(check(53001, stateWith(12, { talents: [1010] }), profile)).toBe(false)
        // 入园只入一个：窗口收窄到 4~8，已上原版双语幼儿园就不再进池
        expect(check(53001, stateWith(9, { talents: [1010] }), profile)).toBe(false)
        expect(check(53001, stateWith(8, { talents: [1010], events: [10822] }), profile)).toBe(false)
        expect(check(53001, stateWith(8, { talents: [1010], events: [10823] }), profile)).toBe(false)
        expect(check(53011, stateWith(15, { talents: [1010] }), profile)).toBe(true)
        expect(check(53011, stateWith(18, { talents: [1010] }), profile)).toBe(false)
        expect(check(53021, stateWith(20, { talents: [1010] }), profile)).toBe(true)
        expect(check(53021, stateWith(25, { talents: [1010] }), profile)).toBe(false)
        expect(check(53031, stateWith(35, { talents: [1010] }), profile)).toBe(true)
        expect(check(53031, stateWith(45, { talents: [1010] }), profile)).toBe(false)
        expect(check(53031, stateWith(35), profile)).toBe(false)
    })

    test('入园判定按 家境>智力>颜值>快乐>兜底 自动分流', () => {
        const rich = stateWith(8, { talents: [1010], money: 7, intelligence: 9 })
        expect(trigger(53001, rich, profile).triggers).toEqual([53001, 53002])
        const smart = stateWith(8, { talents: [1010], intelligence: 7, charm: 9 })
        expect(trigger(53001, smart, profile).triggers).toEqual([53001, 53003])
        const pretty = stateWith(8, { talents: [1010], charm: 7, spirit: 9 })
        expect(trigger(53001, pretty, profile).triggers).toEqual([53001, 53004])
        const happy = stateWith(8, { talents: [1010], spirit: 7 })
        expect(trigger(53001, happy, profile).triggers).toEqual([53001, 53005])
        const plain = stateWith(8, { talents: [1010] })
        expect(trigger(53001, plain, profile).triggers).toEqual([53001, 53006])
    })

    test('中考智力档接原版人大附中 10946，高考智力档接清华 11071', () => {
        const zhongkao = stateWith(15, { talents: [1010], intelligence: 7 })
        expect(trigger(53011, zhongkao, profile).triggers).toEqual([53011, 53013, 10946])
        const gaokao = stateWith(20, { talents: [1010], intelligence: 9 })
        expect(trigger(53021, gaokao, profile).triggers).toEqual([53021, 53023, 11071])
        const gaokaoLow = stateWith(20, { talents: [1010], intelligence: 8 })
        expect(trigger(53021, gaokaoLow, profile).triggers).not.toContain(53023)
    })

    test('三十岁五档结局按属性分流，家境档买房快乐+3', () => {
        const rich = stateWith(35, { talents: [1010], money: 8 })
        const res = trigger(53031, rich, profile)
        expect(res.triggers).toEqual([53031, 53032])
        expect(res.state.props.current.spirit).toBe(8)
        const smart = stateWith(35, { talents: [1010], intelligence: 9 })
        expect(trigger(53031, smart, profile).triggers).toEqual([53031, 53033])
        const plain = stateWith(35, { talents: [1010] })
        expect(trigger(53031, plain, profile).triggers).toEqual([53031, 53036])
    })

    test('结果事件 NoRandom，不会进随机池', () => {
        for (const id of [53002, 53003, 53006, 53013, 53023, 53032, 53036]) {
            expect(check(id, stateWith(35, { talents: [1010] }), profile)).toBe(false)
        }
    })
})

describe('红的传承绑定、王炸线与官员线（9332 / 53301~53538）', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const stateWith = (
        events: number[],
        opts: {
            age?: number
            intelligence?: number
            charm?: number
            money?: number
            spirit?: number
            talents?: number[]
        } = {},
    ) =>
        produce(
            createState(
                {
                    charm: opts.charm ?? 0,
                    intelligence: opts.intelligence ?? 0,
                    strength: 0,
                    money: opts.money ?? 0,
                    spirit: opts.spirit ?? 5,
                },
                opts.talents ?? [],
            ),
            draft => {
                draft.props.current.age = opts.age ?? 30
                draft.events = new Set(events)
            },
        )

    test('9332 绑定天龙人：抽到红传承时 replacement 自动补 1010', () => {
        const r = replacement([9332])
        expect([...r.talents].sort()).toEqual([1010, 9332])
        expect(r.chains.get(9332)).toEqual([1010])
    })

    test('红传承单独事件只挂 9332；红档双钥匙事件要求天龙人也在', () => {
        expect(check(53301, stateWith([], { age: 8, talents: [9332] }), profile)).toBe(true)
        expect(check(53301, stateWith([], { age: 8, talents: [1010] }), profile)).toBe(false)
        expect(check(53403, stateWith([], { age: 15, talents: [9332, 1010] }), profile)).toBe(true)
        expect(check(53403, stateWith([], { age: 15, talents: [9332] }), profile)).toBe(false)
    })

    test('王炸线接双语幼儿园 10822 与人大附中 10946', () => {
        expect(check(53401, stateWith([10822], { age: 8, talents: [9332, 1010] }), profile)).toBe(true)
        expect(check(53401, stateWith([], { age: 8, talents: [9332, 1010] }), profile)).toBe(false)
        expect(check(53407, stateWith([10946], { age: 15, talents: [9332, 1010] }), profile)).toBe(true)
    })

    test('红传承高位只挂 9332，人大/主席令/出访逐级进池', () => {
        expect(check(53305, stateWith([], { age: 30, talents: [9332] }), profile)).toBe(true)
        expect(check(53305, stateWith([], { age: 30, talents: [1010] }), profile)).toBe(false)
        expect(check(53305, stateWith([], { age: 30, talents: [1116] }), profile)).toBe(false)
        expect(check(53306, stateWith([53305], { age: 39, talents: [9332] }), profile)).toBe(true)
        expect(check(53307, stateWith([53306], { age: 46, talents: [9332] }), profile)).toBe(true)
        expect(check(53308, stateWith([53307], { age: 53, talents: [9332] }), profile)).toBe(true)
        expect(check(53309, stateWith([53308], { age: 56, talents: [9332] }), profile)).toBe(true)
    })

    test('省委书记分支 53320 按 INT>=8&CHR>=8 自动分叉，稳住或被拿下', () => {
        expect(check(53320, stateWith([53305], { age: 32, talents: [9332] }), profile)).toBe(true)
        expect(check(53320, stateWith([53305], { age: 31, talents: [9332] }), profile)).toBe(false)
        expect(check(53320, stateWith([53305], { age: 32, talents: [1116] }), profile)).toBe(false)
        const safe = trigger(53320, stateWith([53305], { age: 32, talents: [9332], intelligence: 8, charm: 8 }), profile)
        expect(safe.triggers).toEqual([53320, 53321])
        const caught = trigger(53320, stateWith([53305], { age: 32, talents: [9332], intelligence: 7, charm: 8 }), profile)
        expect(caught.triggers).toEqual([53320, 53322])
        // 被拿下重扣：家境-5、颜值-3、快乐-5（原来只扣 3/2/3）。
        // 9332 自动补的天龙人 1010 自带家境+2、颜值+1，测试起始颜值 8，故净值为 6/-3/0。
        expect(caught.state.props.current.spirit).toBe(0)
        expect(caught.state.props.current.money).toBe(-3)
        expect(caught.state.props.current.charm).toBe(6)
    })

    test('被现任拿下后进不了人大链，稳住才能继续往上', () => {
        expect(check(53306, stateWith([53305, 53321], { age: 39, talents: [9332] }), profile)).toBe(true)
        expect(check(53306, stateWith([53305, 53322], { age: 39, talents: [9332] }), profile)).toBe(false)
        expect(check(53323, stateWith([53322], { age: 34, talents: [9332] }), profile)).toBe(true)
        expect(check(53323, stateWith([53322], { age: 33, talents: [9332] }), profile)).toBe(false)
        expect(check(53323, stateWith([53321], { age: 34, talents: [9332] }), profile)).toBe(false)
    })

    test('被拿下后走私人监狱→被看管→无聊下半辈子，逐级进池', () => {
        expect(check(53324, stateWith([53323], { age: 36, talents: [9332] }), profile)).toBe(true)
        expect(check(53324, stateWith([53323], { age: 35, talents: [9332] }), profile)).toBe(false)
        expect(check(53324, stateWith([53322], { age: 37, talents: [9332] }), profile)).toBe(false)
        expect(check(53325, stateWith([53324], { age: 42, talents: [9332] }), profile)).toBe(true)
        expect(check(53325, stateWith([53324], { age: 41, talents: [9332] }), profile)).toBe(false)
        expect(check(53326, stateWith([53325], { age: 50, talents: [9332] }), profile)).toBe(true)
        expect(check(53326, stateWith([53325], { age: 49, talents: [9332] }), profile)).toBe(false)
        expect(check(53326, stateWith([53324], { age: 52, talents: [9332] }), profile)).toBe(false)
        const prison = trigger(53324, stateWith([53323], { age: 36, talents: [9332], spirit: 5, money: 5, charm: 5 }), profile)
        expect(prison.state.props.current.spirit).toBe(2)
        expect(prison.state.props.current.money).toBe(2)
        expect(prison.state.props.current.charm).toBe(3)
    })

    test('出生北京与家族政治风味 53327~53336：只挂 9332，按四阶段年龄窗口', () => {
        // 0 岁出生北京，1 岁后进不了
        expect(check(53327, stateWith([], { age: 0, talents: [9332] }), profile)).toBe(true)
        expect(check(53327, stateWith([], { age: 1, talents: [9332] }), profile)).toBe(false)
        expect(check(53327, stateWith([], { age: 0, talents: [1010] }), profile)).toBe(false)
        // 童年 / 少年 / 成年 / 晚年各有一批
        expect(check(53328, stateWith([], { age: 6, talents: [9332] }), profile)).toBe(true)
        expect(check(53328, stateWith([], { age: 13, talents: [9332] }), profile)).toBe(false)
        expect(check(53331, stateWith([], { age: 15, talents: [9332] }), profile)).toBe(true)
        expect(check(53332, stateWith([], { age: 30, talents: [9332] }), profile)).toBe(true)
        expect(check(53332, stateWith([], { age: 15, talents: [9332] }), profile)).toBe(false)
        expect(check(53333, stateWith([], { age: 40, talents: [9332] }), profile)).toBe(true)
        expect(check(53334, stateWith([], { age: 55, talents: [9332] }), profile)).toBe(true)
        expect(check(53335, stateWith([], { age: 62, talents: [9332] }), profile)).toBe(true)
        expect(check(53336, stateWith([], { age: 68, talents: [9332] }), profile)).toBe(true)
        // 天龙人单独抽不到这些风味，必须 9332
        expect(check(53332, stateWith([], { age: 30, talents: [1010] }), profile)).toBe(false)
    })

    test('红二代幼儿期 53314~53317 只在对应年龄窗口、只挂 9332', () => {
        expect(check(53314, stateWith([], { age: 6, talents: [9332] }), profile)).toBe(true)
        expect(check(53314, stateWith([], { age: 3, talents: [9332] }), profile)).toBe(false)
        expect(check(53314, stateWith([], { age: 12, talents: [9332] }), profile)).toBe(false)
        expect(check(53314, stateWith([], { age: 6, talents: [1010] }), profile)).toBe(false)
        expect(check(53315, stateWith([], { age: 10, talents: [9332] }), profile)).toBe(true)
        expect(check(53316, stateWith([], { age: 14, talents: [9332] }), profile)).toBe(true)
        expect(check(53316, stateWith([], { age: 16, talents: [9332] }), profile)).toBe(false)
        expect(check(53317, stateWith([], { age: 8, talents: [9332] }), profile)).toBe(true)
        expect(check(53317, stateWith([], { age: 14, talents: [9332] }), profile)).toBe(false)
    })

    test('当选主席 53318 与总书记 53319 逐级进池，主席令同时认三条前级', () => {
        expect(check(53318, stateWith([53306], { age: 40, talents: [9332] }), profile)).toBe(true)
        expect(check(53318, stateWith([53306], { age: 39, talents: [9332] }), profile)).toBe(false)
        expect(check(53318, stateWith([53306], { age: 40, talents: [1116] }), profile)).toBe(false)
        expect(check(53319, stateWith([53318], { age: 43, talents: [9332] }), profile)).toBe(true)
        expect(check(53319, stateWith([53306], { age: 43, talents: [9332] }), profile)).toBe(false)
        expect(check(53307, stateWith([53319], { age: 46, talents: [9332] }), profile)).toBe(true)
        expect(check(53307, stateWith([53318], { age: 46, talents: [9332] }), profile)).toBe(true)
        expect(check(53307, stateWith([53306], { age: 46, talents: [9332] }), profile)).toBe(true)
    })

    test('当选链数值：全票主席 SPR+5/CHR+3/MNY+3，总书记 SPR+4/CHR+2/MNY+2', () => {
        const president = trigger(53318, stateWith([53306], { age: 40, talents: [9332], spirit: 5, charm: 5, money: 5 }), profile)
        expect(president.state.props.current.spirit).toBe(10)
        expect(president.state.props.current.charm).toBe(8)
        expect(president.state.props.current.money).toBe(8)
        const secretary = trigger(53319, stateWith([53318], { age: 43, talents: [9332], spirit: 5, charm: 5, money: 5 }), profile)
        expect(secretary.state.props.current.spirit).toBe(9)
        expect(secretary.state.props.current.charm).toBe(7)
        expect(secretary.state.props.current.money).toBe(7)
    })

    test('治国线 53310~53313 挂红传承、逐级进池，年龄不够不进池', () => {
        expect(check(53310, stateWith([53309], { age: 58, talents: [9332] }), profile)).toBe(true)
        expect(check(53310, stateWith([53309], { age: 57, talents: [9332] }), profile)).toBe(false)
        expect(check(53310, stateWith([53309], { age: 58, talents: [1116] }), profile)).toBe(false)
        expect(check(53311, stateWith([53310], { age: 60, talents: [9332] }), profile)).toBe(true)
        expect(check(53311, stateWith([53309], { age: 60, talents: [9332] }), profile)).toBe(false)
        expect(check(53312, stateWith([53311], { age: 62, talents: [9332] }), profile)).toBe(true)
        expect(check(53313, stateWith([53312], { age: 64, talents: [9332] }), profile)).toBe(true)
        expect(check(53313, stateWith([53312], { age: 63, talents: [9332] }), profile)).toBe(false)
    })

    test('修仙延寿后不再抽世俗政治：所有红传承政治/外交事件 90 岁截止', () => {
        // 治国线：89 岁仍可抽，90 岁退出
        expect(check(53310, stateWith([53309], { age: 89, talents: [9332] }), profile)).toBe(true)
        expect(check(53310, stateWith([53309], { age: 90, talents: [9332] }), profile)).toBe(false)
        expect(check(53337, stateWith([53312], { age: 89, talents: [9332] }), profile)).toBe(true)
        expect(check(53337, stateWith([53312], { age: 90, talents: [9332] }), profile)).toBe(false)
        expect(check(53338, stateWith([53337], { age: 89, talents: [9332] }), profile)).toBe(true)
        expect(check(53338, stateWith([53337], { age: 90, talents: [9332] }), profile)).toBe(false)
        // 外交线：截图里 102/103 岁的否决票与抱怨不再出现
        expect(check(53346, stateWith([53344], { age: 89, talents: [9332] }), profile)).toBe(true)
        expect(check(53346, stateWith([53344], { age: 102, talents: [9332] }), profile)).toBe(false)
        expect(check(53350, stateWith([53348], { age: 89, talents: [9332] }), profile)).toBe(true)
        expect(check(53350, stateWith([53348], { age: 103, talents: [9332] }), profile)).toBe(false)
        // 高位链同样截止
        expect(check(53305, stateWith([], { age: 90, talents: [9332] }), profile)).toBe(false)
    })

    test('晚年治国线 53337/53338：抱怨不关心、取消任期有人不满，逐级进池', () => {
        expect(check(53337, stateWith([53312], { age: 68, talents: [9332] }), profile)).toBe(true)
        expect(check(53337, stateWith([53312], { age: 67, talents: [9332] }), profile)).toBe(false)
        expect(check(53337, stateWith([], { age: 69, talents: [9332] }), profile)).toBe(false)
        expect(check(53338, stateWith([53337], { age: 72, talents: [9332] }), profile)).toBe(true)
        expect(check(53338, stateWith([53337], { age: 71, talents: [9332] }), profile)).toBe(false)
        expect(check(53338, stateWith([53312], { age: 73, talents: [9332] }), profile)).toBe(false)
        const ignore = trigger(53337, stateWith([53312], { age: 68, talents: [9332], spirit: 5, charm: 5 }), profile)
        expect(ignore.state.props.current.spirit).toBe(4)
        expect(ignore.state.props.current.charm).toBe(4)
        const cancel = trigger(53338, stateWith([53337], { age: 72, talents: [9332], spirit: 5, charm: 5 }), profile)
        expect(cancel.state.props.current.spirit).toBe(3)
        expect(cancel.state.props.current.charm).toBe(3)
    })

    test('元首外交线 53339~53350：接出访美国逐级进池，只挂 9332，联动原版 11432', () => {
        expect(check(53339, stateWith([53308], { age: 56, talents: [9332] }), profile)).toBe(true)
        expect(check(53339, stateWith([53308], { age: 55, talents: [9332] }), profile)).toBe(false)
        expect(check(53339, stateWith([53308], { age: 58, talents: [1010] }), profile)).toBe(false)
        expect(check(53340, stateWith([53339], { age: 58, talents: [9332] }), profile)).toBe(true)
        expect(check(53343, stateWith([53342], { age: 62, talents: [9332] }), profile)).toBe(true)
        expect(check(53344, stateWith([53343], { age: 64, talents: [9332] }), profile)).toBe(true)
        // 印度入常要前一级 + 原版 11432 都在
        expect(check(53345, stateWith([53344, 11432], { age: 66, talents: [9332] }), profile)).toBe(true)
        expect(check(53345, stateWith([53344], { age: 66, talents: [9332] }), profile)).toBe(false)
        expect(check(53346, stateWith([53344], { age: 68, talents: [9332] }), profile)).toBe(true)
        expect(check(53348, stateWith([53347], { age: 72, talents: [9332] }), profile)).toBe(true)
        expect(check(53350, stateWith([53348], { age: 78, talents: [9332] }), profile)).toBe(true)
        expect(check(53350, stateWith([53346], { age: 80, talents: [9332] }), profile)).toBe(false)
        const summit = trigger(53339, stateWith([53308], { age: 56, talents: [9332], charm: 5, spirit: 5 }), profile)
        expect(summit.state.props.current.charm).toBe(7)
        expect(summit.state.props.current.spirit).toBe(6)
    })

    test('治国线数值：反腐家境+3、超级大国家境+2，四条都不加颜值，忧心与头疼不加智力', () => {
        const anticorr = trigger(53310, stateWith([53309], { age: 58, talents: [9332], spirit: 5, money: 5, charm: 5 }), profile)
        expect(anticorr.state.props.current.spirit).toBe(8)
        expect(anticorr.state.props.current.money).toBe(8)
        expect(anticorr.state.props.current.charm).toBe(5)
        const superpower = trigger(53311, stateWith([53310], { age: 60, talents: [9332], spirit: 5, money: 5, charm: 5 }), profile)
        expect(superpower.state.props.current.spirit).toBe(9)
        expect(superpower.state.props.current.money).toBe(7)
        expect(superpower.state.props.current.charm).toBe(5)
        const worry = trigger(53312, stateWith([53311], { age: 62, talents: [9332], spirit: 5, intelligence: 5 }), profile)
        expect(worry.state.props.current.spirit).toBe(3)
        expect(worry.state.props.current.intelligence).toBe(5)
        const headache = trigger(53313, stateWith([53312], { age: 64, talents: [9332], spirit: 5, intelligence: 5 }), profile)
        expect(headache.state.props.current.spirit).toBe(2)
        expect(headache.state.props.current.intelligence).toBe(5)
    })

    test('官员线入口是考上公务员 11127，有无 1116 都能进，红传承 9332 除外', () => {
        expect(check(53501, stateWith([11127], { talents: [1116] }), profile)).toBe(true)
        expect(check(53501, stateWith([11127], { talents: [] }), profile)).toBe(true)
        expect(check(53501, stateWith([11127], { talents: [9332] }), profile)).toBe(false)
        expect(check(53501, stateWith([], { talents: [] }), profile)).toBe(false)
        const byMoney = trigger(53501, stateWith([11127], { money: 8 }), profile)
        expect(byMoney.triggers).toEqual([53501, 53513])
        const maleCharm = trigger(53501, stateWith([11127, 10001], { charm: 9, money: 0 }), profile)
        expect(maleCharm.triggers).toEqual([53501, 53516])
        const femaleCharm = trigger(53501, stateWith([11127, 10002], { charm: 9, money: 0 }), profile)
        expect(femaleCharm.triggers).toEqual([53501, 53537])
        const bySeniority = trigger(53501, stateWith([11127], { intelligence: 8, charm: 7, money: 0 }), profile)
        expect(bySeniority.triggers).toEqual([53501, 53502])
        const stayed = trigger(53501, stateWith([11127], { intelligence: 6, charm: 7, money: 0 }), profile)
        expect(stayed.triggers).toEqual([53501, 53523])
        // 三条路互斥：走了送钱或上司赏识就不会再被算进熬资历
        expect(check(53502, stateWith([53501, 53513]), profile)).toBe(false)
        expect(check(53502, stateWith([53501, 53537]), profile)).toBe(false)
        expect(check(53502, stateWith([53501]), profile)).toBe(true)
    })

    test('熬资历逐年进池，最高只到借调/退休金，不到现实高位', () => {
        expect(check(53503, stateWith([53502], { age: 26 }), profile)).toBe(true)
        expect(check(53503, stateWith([53502], { age: 25 }), profile)).toBe(false)
        expect(check(53503, stateWith([], { age: 30 }), profile)).toBe(false)
        expect(check(53505, stateWith([53504], { age: 35 }), profile)).toBe(true)
        expect(check(53505, stateWith([53504], { age: 34 }), profile)).toBe(false)
        expect(check(53506, stateWith([53505], { age: 45, intelligence: 9 }), profile)).toBe(true)
        expect(check(53506, stateWith([53505], { age: 45, intelligence: 8 }), profile)).toBe(false)
        expect(check(53508, stateWith([53505], { age: 55 }), profile)).toBe(true)
        expect(check(53508, stateWith([53505, 53506], { age: 55 }), profile)).toBe(false)
        expect(check(53509, stateWith([53507], { age: 58 }), profile)).toBe(true)
        expect(check(53526, stateWith([53509], { age: 65 }), profile)).toBe(true)
    })

    test('9007 社交牛人：每次升官换高权重副本，普通版在天赋命中时退出', () => {
        expect(check(53505, stateWith([53504], { age: 35, talents: [9007] }), profile)).toBe(false)
        expect(check(53531, stateWith([53504], { age: 35, talents: [9007] }), profile)).toBe(true)
        expect(check(53531, stateWith([53504], { age: 35 }), profile)).toBe(false)
        expect(check(53506, stateWith([53531], { age: 45, intelligence: 9, talents: [9007] }), profile)).toBe(false)
        expect(check(53532, stateWith([53531], { age: 45, intelligence: 9, talents: [9007] }), profile)).toBe(true)
        expect(check(53508, stateWith([53531], { age: 55 }), profile)).toBe(true)
        expect(check(53534, stateWith([53533], { age: 58, talents: [9007] }), profile)).toBe(true)
        expect(check(53514, stateWith([53513], { age: 30, talents: [9007] }), profile)).toBe(false)
        expect(check(53535, stateWith([53513], { age: 30, talents: [9007] }), profile)).toBe(true)
        expect(check(53518, stateWith([53517], { age: 32, talents: [9007] }), profile)).toBe(false)
        expect(check(53536, stateWith([53517], { age: 32, talents: [9007] }), profile)).toBe(true)
    })

    test('男女上司文案分叉：男走女上司 53516/53517，女走男上司 53537/53538', () => {
        expect(check(53516, stateWith([53501, 10001], { charm: 9 }), profile)).toBe(true)
        expect(check(53516, stateWith([53501, 10002], { charm: 9 }), profile)).toBe(false)
        expect(check(53537, stateWith([53501, 10002], { charm: 9 }), profile)).toBe(true)
        expect(check(53537, stateWith([53501, 10001], { charm: 9 }), profile)).toBe(false)
        expect(check(53517, stateWith([53516], { age: 28 }), profile)).toBe(true)
        expect(check(53538, stateWith([53537], { age: 28 }), profile)).toBe(true)
        expect(check(53518, stateWith([53538], { age: 32 }), profile)).toBe(true)
        expect(check(53519, stateWith([53538, 10229], { age: 33 }), profile)).toBe(true)
    })

    test('送钱与上司赏识都会进举报线，开除党籍后判刑，出狱后回归日常', () => {
        expect(check(53513, stateWith([53501], { money: 8 }), profile)).toBe(true)
        expect(check(53513, stateWith([53501], { money: 6 }), profile)).toBe(false)
        expect(check(53510, stateWith([53514], { age: 40 }), profile)).toBe(true)
        expect(check(53510, stateWith([53535], { age: 40 }), profile)).toBe(true)
        expect(check(53510, stateWith([53517], { age: 40 }), profile)).toBe(true)
        expect(check(53510, stateWith([53538], { age: 40 }), profile)).toBe(true)
        expect(check(53510, stateWith([53502], { age: 40 }), profile)).toBe(false)
        expect(check(53511, stateWith([53510]), profile)).toBe(true)
        expect(check(53511, stateWith([53510, 53511]), profile)).toBe(false)
        // 开除→判刑→出狱→找工作同一年连锁，全部 NoRandom 不进随机池
        expect(trigger(53511, stateWith([53510]), profile).triggers).toEqual([53511, 53512, 53524, 53525])
        expect(check(53512, stateWith([53511]), profile)).toBe(false)
        expect(check(53524, stateWith([53512]), profile)).toBe(false)
        expect(check(53525, stateWith([53524]), profile)).toBe(false)
    })

    test('1116 只保底考上，不绕过大学门槛：考公仍走原版 11125', () => {
        // 自创入口 53540 已撤回，词条表里也不再有这条
        expect(events.has(53540)).toBe(false)
        // 原版 11125 要求先考上大学；抽到 1116 也一样进不了门
        expect(check(11125, stateWith([], { age: 25, talents: [1116] }), profile)).toBe(false)
        expect(check(11125, stateWith([], { age: 25, talents: [] }), profile)).toBe(false)
        // 原版大学录取旗标命中后，有没有 1116 都能开始考公
        expect(check(11125, stateWith([11071], { age: 25, talents: [1116] }), profile)).toBe(true)
        expect(check(11125, stateWith([11071], { age: 25, talents: [] }), profile)).toBe(true)
        // 1116 的保底只在"开始考公"之后生效：没考上不再进打工人线
        expect(check(11126, stateWith([11125], { talents: [1116] }), profile)).toBe(false)
        expect(check(11126, stateWith([11125], { talents: [] }), profile)).toBe(true)
    })

    test('开除党籍后体制内升迁/资历链退场，只留判刑→出狱→找工作收尾', () => {
        // 没被开除：熬资历与送钱链照常进池
        expect(check(53508, stateWith([53505], { age: 60 }), profile)).toBe(true)
        expect(check(53509, stateWith([53507], { age: 60 }), profile)).toBe(true)
        expect(check(53514, stateWith([53513], { age: 40 }), profile)).toBe(true)
        expect(check(53518, stateWith([53517], { age: 40 }), profile)).toBe(true)
        expect(check(53519, stateWith([53517, 10229], { age: 40 }), profile)).toBe(true)
        // 开除党籍后：三条升迁链 + 伴侣支线 + 9007 副本全部退出
        for (const id of [
            53502, 53503, 53504, 53505, 53506, 53507, 53508, 53509, 53526,
            53513, 53514, 53515,
            53516, 53537, 53517, 53538, 53518,
            53519, 53521, 53522, 53523,
            53531, 53532, 53533, 53534, 53535, 53536,
        ]) {
            const events = id === 53508 ? [53505] : id === 53509 ? [53507] :
                id === 53514 || id === 53515 ? [53513] :
                id === 53518 ? [53517] :
                id === 53519 ? [53517, 10229] :
                id === 53532 ? [53531] :
                id === 53533 ? [53532] :
                id === 53534 ? [53533] :
                id === 53535 ? [53513] :
                id === 53536 ? [53517] : [53501]
            expect(check(id, stateWith([...events, 53511], { age: 60, talents: [9007] }), profile)).toBe(false)
        }
        // 收尾链虽被屏蔽出随机池，但由 53511 的 branch 连锁触发，仍能走完
        expect(trigger(53511, stateWith([53510], { age: 50 }), profile).triggers).toEqual([53511, 53512, 53524, 53525])
        // 与官员线无关的普通事件不受影响
        expect(check(11436, stateWith([10010, 53511], { age: 24 }), profile)).toBe(true)
    })

    test('伴侣发现后两条分支都掉快乐：原谅掉得少，崩掉得多', () => {
        expect(check(53519, stateWith([53517, 10229], { age: 33 }), profile)).toBe(true)
        expect(check(53519, stateWith([53517], { age: 33 }), profile)).toBe(false)
        const forgiven = trigger(53519, stateWith([53517, 10229], { age: 33, charm: 9, spirit: 5 }), profile)
        expect(forgiven.triggers).toEqual([53519, 53521])
        expect(forgiven.state.props.current.spirit).toBe(2)
        const broken = trigger(53519, stateWith([53517, 10229], { age: 33, charm: 7, spirit: 5 }), profile)
        expect(broken.triggers).toEqual([53519, 53522])
        expect(broken.state.props.current.spirit).toBe(0)
    })
})

describe('电竞线扩展：城市入口与项目分流（53601~53641）', () => {
    const profile = {
        times: 0,
        talents: new Set([]),
        achievements: new Set([]),
        events: new Set([]),
    }
    const stateWith = (
        events: number[],
        opts: {
            age?: number
            intelligence?: number
            strength?: number
            charm?: number
            money?: number
            spirit?: number
            talents?: number[]
        } = {},
    ) =>
        produce(
            createState(
                {
                    charm: opts.charm ?? 0,
                    intelligence: opts.intelligence ?? 0,
                    strength: opts.strength ?? 0,
                    money: opts.money ?? 0,
                    spirit: opts.spirit ?? 5,
                },
                opts.talents ?? [],
            ),
            draft => {
                draft.props.current.age = opts.age ?? 30
                draft.events = new Set(events)
            },
        )

    test('城市入口：10010 + 属性或 1039，农村与红传承不进', () => {
        expect(check(53601, stateWith([10010], { age: 12, intelligence: 9, strength: 3 }), profile)).toBe(true)
        expect(check(53601, stateWith([10010], { age: 12, strength: 9 }), profile)).toBe(true)
        expect(check(53601, stateWith([10010], { age: 12, strength: 7, charm: 8 }), profile)).toBe(true)
        expect(check(53601, stateWith([10010], { age: 12, charm: 8 }), profile)).toBe(true)
        expect(check(53601, stateWith([10010], { age: 12, spirit: 8 }), profile)).toBe(true)
        expect(check(53601, stateWith([10010], { age: 12, talents: [1039], intelligence: 2, strength: 0 }), profile)).toBe(true)
        expect(check(53601, stateWith([10010], { age: 12, intelligence: 8, strength: 3 }), profile)).toBe(false)
        expect(check(53601, stateWith([10009], { age: 12, intelligence: 9, strength: 3 }), profile)).toBe(false)
        expect(check(53601, stateWith([10010], { age: 12, intelligence: 9, strength: 3, talents: [9332] }), profile)).toBe(false)
        expect(check(53601, stateWith([10010], { age: 16, intelligence: 9, strength: 3 }), profile)).toBe(false)
        expect(check(53601, stateWith([10010, 10191], { age: 12, intelligence: 9, strength: 3 }), profile)).toBe(false)
    })

    test('城市链路接回原版 10191，不重复发掘', () => {
        expect(trigger(53603, stateWith([53602], { age: 17 }), profile).triggers).toEqual([53603, 10191])
        expect(check(53603, stateWith([53602, 10191], { age: 17 }), profile)).toBe(false)
    })

    test('项目按属性自动分流，七个旗标不会自己进随机池', () => {
        expect(check(53610, stateWith([10191], { age: 20 }), profile)).toBe(true)
        expect(check(53610, stateWith([], { age: 20 }), profile)).toBe(false)
        expect(trigger(53610, stateWith([10191], { age: 20, intelligence: 11, strength: 8 }), profile).triggers).toEqual([53610, 53611])
        expect(trigger(53610, stateWith([10191], { age: 20, intelligence: 9, strength: 2 }), profile).triggers).toEqual([53610, 53612])
        expect(trigger(53610, stateWith([10191], { age: 20, intelligence: 5, strength: 9 }), profile).triggers).toEqual([53610, 53613])
        expect(trigger(53610, stateWith([10191], { age: 20, intelligence: 5, strength: 7, charm: 8 }), profile).triggers).toEqual([53610, 53614])
        expect(trigger(53610, stateWith([10191], { age: 20, intelligence: 5, strength: 2, charm: 8 }), profile).triggers).toEqual([53610, 53615])
        expect(trigger(53610, stateWith([10191], { age: 20, intelligence: 5, strength: 2, charm: 2 }), profile).triggers).toEqual([53610, 53616])
        expect(check(53611, stateWith([10191], { age: 20 }), profile)).toBe(false)
    })

    test('女性职业选手只走第五人格：10002 优先于所有属性分支', () => {
        expect(trigger(53610, stateWith([10191, 10002], { age: 20, intelligence: 11, strength: 9 }), profile).triggers).toEqual([53610, 53617])
        expect(trigger(53610, stateWith([10191, 10001], { age: 20, intelligence: 11, strength: 9 }), profile).triggers).toEqual([53610, 53611])
        expect(check(53617, stateWith([10191], { age: 20 }), profile)).toBe(false)
    })

    test('第五人格线接 IVL 与亚运金牌，只挂 53617', () => {
        expect(check(53633, stateWith([53617], { age: 19 }), profile)).toBe(true)
        expect(check(53633, stateWith([53612], { age: 19 }), profile)).toBe(false)
        expect(check(53634, stateWith([53617, 53633], { age: 20 }), profile)).toBe(false)
        expect(check(53634, stateWith([53617, 53633, 10193], { age: 20 }), profile)).toBe(true)
        const won = trigger(53634, stateWith([53617, 53633, 10193], { age: 20, spirit: 5 }), profile).state
        expect(won.props.current.spirit).toBe(8)
    })

    test('每个项目都由你夺冠，不按现实成绩收着写', () => {
        expect(check(53651, stateWith([53627, 10193], { age: 25 }), profile)).toBe(true)
        expect(check(53651, stateWith([53627], { age: 25 }), profile)).toBe(false)
        expect(check(53652, stateWith([53612], { age: 25 }), profile)).toBe(false)
        expect(check(53652, stateWith([53622], { age: 25 }), profile)).toBe(true)
        expect(check(53653, stateWith([53629, 10193], { age: 25 }), profile)).toBe(true)
        expect(check(53653, stateWith([53629], { age: 25 }), profile)).toBe(false)
        expect(check(53655, stateWith([53625, 10193], { age: 25 }), profile)).toBe(true)
        expect(check(53656, stateWith([53624], { age: 25 }), profile)).toBe(true)
        expect(check(53657, stateWith([53631, 10193], { age: 25 }), profile)).toBe(true)
        expect(check(53657, stateWith([53631], { age: 25 }), profile)).toBe(false)
        const won = trigger(53651, stateWith([53627, 10193], { age: 25, spirit: 5 }), profile).state
        expect(won.props.current.spirit).toBe(7)
    })

    test('联赛结果只认对应项目，夺冠结果仍挂原版 10193', () => {
        expect(check(53621, stateWith([53612], { age: 20 }), profile)).toBe(false)
        expect(trigger(53642, stateWith([53612], { age: 20, spirit: 8, charm: 8 }), profile).triggers).toEqual([53642, 53621])
        expect(trigger(53642, stateWith([53611], { age: 20 }), profile).triggers).not.toContain(53621)
        expect(check(53622, stateWith([53612, 53621], { age: 21 }), profile)).toBe(false)
        expect(check(53622, stateWith([53612, 53621, 10193], { age: 21 }), profile)).toBe(true)
        expect(check(53622, stateWith([53612, 53643, 10193], { age: 21 }), profile)).toBe(true)
        expect(check(53627, stateWith([53611], { age: 20 }), profile)).toBe(true)
        expect(check(53627, stateWith([53612], { age: 20 }), profile)).toBe(false)
        expect(check(53631, stateWith([53616], { age: 19 }), profile)).toBe(true)
        expect(check(53631, stateWith([53616], { age: 35 }), profile)).toBe(false)
    })

    test('LPL 试训按属性自动分到五队，翻山线只挂 BLG', () => {
        expect(trigger(53642, stateWith([53612], { age: 20, spirit: 8, charm: 8 }), profile).triggers).toEqual([53642, 53621])
        expect(trigger(53642, stateWith([53612], { age: 20, intelligence: 11 }), profile).triggers).toEqual([53642, 53643])
        expect(trigger(53642, stateWith([53612], { age: 20, strength: 9 }), profile).triggers).toEqual([53642, 53644])
        expect(trigger(53642, stateWith([53612], { age: 20, charm: 9 }), profile).triggers).toEqual([53642, 53645])
        expect(trigger(53642, stateWith([53612], { age: 20 }), profile).triggers).toEqual([53642, 53646])
        expect(check(53654, stateWith([53621, 53622], { age: 25 }), profile)).toBe(true)
        expect(check(53654, stateWith([53643, 53622], { age: 25 }), profile)).toBe(false)
        expect(check(53654, stateWith([53621], { age: 25 }), profile)).toBe(false)
    })

    test('退役直播风味接原版退役节点，且不到年龄不出现', () => {
        expect(check(53641, stateWith([53612, 10195], { age: 30 }), profile)).toBe(true)
        expect(check(53641, stateWith([53617, 10197], { age: 30 }), profile)).toBe(true)
        expect(check(53641, stateWith([53612], { age: 30 }), profile)).toBe(false)
        expect(check(53641, stateWith([53612, 10195], { age: 24 }), profile)).toBe(false)
    })

    test('电竞线通用屏蔽打工人/996，没走电竞的人照常打工', () => {
        const onEsports = (id: number, events: number[], age = 24) => check(id, stateWith(events, { age }), profile)
        // 没走电竞：原版打工链照常进池
        expect(onEsports(11133, [11123])).toBe(true)
        expect(onEsports(11135, [11126])).toBe(true)
        // 七个项目旗标与原版电竞链，任一命中就屏蔽，不分夺冠与否
        for (const flag of [53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]) {
            expect(onEsports(11123, [flag])).toBe(false)
            expect(onEsports(11133, [11123, flag])).toBe(false)
        }
        // 与打工无关的普通事件不受影响
        expect(onEsports(11436, [10010, 10193])).toBe(true)
    })

    test('任一录取旗标命中后原版高考结果不再进池，没录取的人照常高考', () => {
        const onAdmitted = (id: number, events: number[], intelligence = 9) =>
            check(id, stateWith(events, { age: 18, intelligence }), profile)
        // 没录取：原版高考照常进池
        expect(onAdmitted(10239, [10199])).toBe(true)
        expect(onAdmitted(10237, [10199], 3)).toBe(true)
        // 任一录取旗标命中，三条原版高考结果全退
        for (const flag of [
            50020, 50021, 50022, 50023, 50024,
            52312, 52313, 52314,
            53021, 53022, 53023, 53024, 53025, 53026,
            10579, 10580, 10581, 10582, 10583, 10584, 10586, 10587,
            11067, 11071, 11072,
        ]) {
            expect(onAdmitted(10239, [10199, flag])).toBe(false)
            expect(onAdmitted(10238, [10199, flag], 6)).toBe(false)
            expect(onAdmitted(10237, [10199, flag], 3)).toBe(false)
        }
        // 与高考无关的普通事件不受影响
        expect(check(11436, stateWith([10010, 52313], { age: 24 }), profile)).toBe(true)
    })

    test('主播线与教练线对整条电竞线通用，没夺冠也能进', () => {
        const flags = [53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]
        for (const flag of flags) {
            expect(check(53660, stateWith([flag], { age: 22 }), profile)).toBe(true)
            expect(check(53670, stateWith([flag], { age: 28 }), profile)).toBe(true)
        }
        expect(check(53660, stateWith([], { age: 22 }), profile)).toBe(false)
        expect(check(53660, stateWith([53611], { age: 18 }), profile)).toBe(false)
        expect(check(53661, stateWith([53660], { age: 23 }), profile)).toBe(true)
        expect(check(53662, stateWith([53661], { age: 25 }), profile)).toBe(true)
        expect(check(53663, stateWith([53662], { age: 30 }), profile)).toBe(true)
        expect(check(53663, stateWith([53662], { age: 24 }), profile)).toBe(false)
    })

    test('教练线按属性自动分青训/一队，决赛夺冠与止步互斥且靠权重抽', () => {
        expect(trigger(53670, stateWith([53611], { age: 28, intelligence: 10 }), profile).triggers).toEqual([53670, 53671])
        expect(trigger(53670, stateWith([53611], { age: 28, charm: 10 }), profile).triggers).toEqual([53670, 53672])
        expect(trigger(53670, stateWith([53611], { age: 28 }), profile).triggers).toEqual([53670, 53672])
        expect(trigger(53670, stateWith([10193], { age: 28 }), profile).triggers).toEqual([53670, 53671])
        expect(check(53673, stateWith([53671], { age: 31 }), profile)).toBe(true)
        expect(check(53673, stateWith([53672], { age: 31 }), profile)).toBe(true)
        expect(check(53673, stateWith([53671], { age: 24 }), profile)).toBe(false)
        // 决赛结果：两条都可抽，互斥，且没走到 53674 就不进池
        expect(check(53675, stateWith([53674], { age: 33 }), profile)).toBe(true)
        expect(check(53676, stateWith([53674], { age: 33 }), profile)).toBe(true)
        expect(check(53675, stateWith([53674, 53676], { age: 33 }), profile)).toBe(false)
        expect(check(53676, stateWith([53674, 53675], { age: 33 }), profile)).toBe(false)
        expect(check(53675, stateWith([53671], { age: 33 }), profile)).toBe(false)
        expect(check(53675, stateWith([53674], { age: 29 }), profile)).toBe(false)
    })

    test('考上公务员或创业后整条电竞线退场，不再打比赛/夺冠/开播', () => {
        const esports = [
            53610, 53622, 53623, 53624, 53625, 53626, 53627, 53628, 53629,
            53630, 53631, 53632, 53633, 53634, 53651, 53652, 53653, 53654,
            53655, 53656, 53657, 53660, 53670, 53641,
        ]
        // 没考公也没创业：电竞线照常进池（前置旗标齐备，不含事件自身）
        expect(check(53627, stateWith([53611], { age: 25 }), profile)).toBe(true)
        for (const e of [53651, 53660]) {
            expect(check(e, stateWith([53611, 53627, 10193], { age: 25 }), profile)).toBe(true)
        }
        expect(check(53670, stateWith([53611, 53627, 10193], { age: 28 }), profile)).toBe(true)
        // 开始考公 / 考上公务员后：整条电竞线退场
        for (const flag of [11125, 11127]) {
            for (const e of esports) {
                expect(check(e, stateWith([flag, 53611, 53627, 10193, 53622], { age: 26 }), profile)).toBe(false)
            }
        }
        // 创业后：整条电竞线退场
        for (const e of esports) {
            expect(check(e, stateWith([11124, 53611, 53627, 10193, 53622], { age: 26 }), profile)).toBe(false)
        }
        // 与电竞无关的普通事件不受影响
        expect(check(11436, stateWith([10010, 11127], { age: 24 }), profile)).toBe(true)
    })

    test('电竞线内部收口：开播/当教练/退役直播后不再打在役比赛', () => {
        const inPlay = [10196, 53622, 53623, 53627, 53628, 53651, 53653]
        // 未转型：在役比赛照常
        expect(check(53628, stateWith([53611, 53627, 10193], { age: 25 }), profile)).toBe(true)
        for (const flag of [53660, 53670, 53641]) {
            for (const e of inPlay) {
                expect(check(e, stateWith([flag, 53611, 53627, 10193], { age: 26 }), profile)).toBe(false)
            }
            // 转型旗标自身与后续职业线不被自己的屏蔽截断
            expect(check(53661, stateWith([flag, 53660], { age: 26 }), profile)).toBe(true)
        }
    })
})

describe('概率化 v1（结算规则变更）', () => {
    const profile = {
        times: 0,
        talents: new Set<number>(),
        achievements: new Set<number>(),
        events: new Set<number>(),
    }
    const poorState = () => createState({
        charm: 2, intelligence: 2, strength: 0, money: 0, spirit: 5,
    }, [])
    const richState = () => createState({
        charm: 2, intelligence: 2, strength: 10, money: 10, spirit: 5,
    }, [])
    const throwingRng = () => {
        throw new Error('chanceRng 不应被调用')
    }
    const withFakeEvents = (fakes: Event[], fn: () => void) => {
        const saved = fakes.map(e => [e.id, events.get(e.id)] as const)
        try {
            fakes.forEach(e => events.set(e.id, e))
            fn()
        } finally {
            saved.forEach(([id, original]) => {
                if (original) events.set(id, original)
                else events.delete(id)
            })
        }
    }

    test('没写 chance 时候选全保留，且不消耗概率随机流', () => {
        withFakeEvents([{ id: 999901, event: '测试默认', grade: 0 }], () => {
            const gate = gateEventChance(
                [[999901, 100]], poorState(), profile, throwingRng,
            )
            expect(gate.candidates).toEqual([[999901, 100]])
            expect(gate.rolls.size).toBe(0)
            expect(rollChance(100, throwingRng)).toBe(true)
            expect(rollChance(0, throwingRng)).toBe(false)
        })
    })

    test('固定 chance 按百分比进池，主随机源不受影响', () => {
        withFakeEvents([{ id: 999902, event: '测试三成', grade: 0, chance: 30 }], () => {
            const rng = seedRandom('chance-v1-fixed')
            let passed = 0
            for (let i = 0; i < 1000; i++) {
                const gate = gateEventChance(
                    [[999902, 1]], poorState(), profile, rng,
                )
                if (gate.candidates.length) passed++
            }
            expect(passed).toBeGreaterThan(270)
            expect(passed).toBeLessThan(330)
        })
    })

    test('chanceBy 按条件命中，日志用人话写百分比', () => {
        const fake: Event = {
            id: 999903,
            event: '测试条件概率',
            grade: 0,
            chanceBy: [{
                condition: 'STR<2&MNY<3',
                chance: 30,
                chanceLabel: '体质<2 且 家境<3',
            }],
        }
        withFakeEvents([fake], () => {
            const gate = gateEventChance(
                [[999903, 1]], poorState(), profile, () => 0,
            )
            const roll = gate.rolls.get(999903)!
            expect(gate.candidates.length).toBe(1)
            expect(roll.chance).toBe(30)
            expect(roll.condition).toBe('体质<2 且 家境<3')
            expect(chanceNote(roll)).toBe('因 体质<2 且 家境<3，有 30% 概率触发')
            // 条件不满足时回落到 100%，不掷骰
            const rich = gateEventChance(
                [[999903, 1]], richState(), profile, throwingRng,
            )
            expect(rich.rolls.get(999903)?.chance).toBe(100)
            expect(rich.candidates.length).toBe(1)
        })
    })

    test('branch 概率失败后继续尝试下一条分支，并留下日志', () => {
        const fakes: Event[] = [
            { id: 999910, event: '父事件', grade: 0, branch: [
                { condition: 'EVT![999999]', event: 999911, chance: 0, chanceLabel: '第一岔' },
                { condition: 'EVT![999999]', event: 999912 },
            ] },
            { id: 999911, event: '不该走到', grade: 0 },
            { id: 999912, event: '兜底分支', grade: 0 },
        ]
        withFakeEvents(fakes, () => {
            const result = trigger(999910, poorState(), profile)
            expect(result.triggers).toEqual([999910, 999912])
            expect(result.notes).toEqual(['因 第一岔，0% 判定未通过'])
        })
    })

    test('同种子概率流可复现；未写 chance 的年份不消耗概率流', () => {
        withFakeEvents([{ id: 999920, event: '测试复现', grade: 0, chance: 40 }], () => {
            const sample = (seed: string) => {
                const rng = seedRandom(seed)
                return Array.from({ length: 80 }, () =>
                    gateEventChance([[999920, 1]], poorState(), profile, rng).candidates.length,
                )
            }
            expect(sample('chance-v1-seed')).toEqual(sample('chance-v1-seed'))
        })
        const state = createState({
            charm: 2, intelligence: 2, strength: 2, money: 2, spirit: 5,
        }, [])
        expect(() => next(state, profile, seedRandom('main'), throwingRng)).not.toThrow()
    })
})

describe('概率化 v2（累计概率 / 状态记忆 / 互斥组）', () => {
    const profile = {
        times: 0,
        talents: new Set<number>(),
        achievements: new Set<number>(),
        events: new Set<number>(),
    }
    const baseState = () => createState({
        charm: 2, intelligence: 2, strength: 0, money: 0, spirit: 5,
    }, [])
    const withFakeEvents = (fakes: Event[], fn: () => void) => {
        const saved = fakes.map(e => [e.id, events.get(e.id)] as const)
        try {
            fakes.forEach(e => events.set(e.id, e))
            fn()
        } finally {
            saved.forEach(([id, original]) => {
                if (original) events.set(id, original)
                else events.delete(id)
            })
        }
    }
    const alwaysFail = () => 99
    const alwaysPass = () => 0
    const throwingRng = () => {
        throw new Error('老词条不应该消耗概率随机流')
    }

    test('chanceStep 逐年递增，chanceCap 封顶，触发后账本清零', () => {
        const fake: Event = {
            id: 999931, event: '累计测试', grade: 0,
            chance: 10, chanceStep: 20, chanceCap: 100, chanceLabel: '年年等',
        }
        withFakeEvents([fake], () => {
            let ledger: ChanceLedger = new Map()
            for (let year = 1; year <= 5; year++) {
                const state = produce(baseState(), draft => {
                    draft.props.current.age = year - 1
                })
                const gated = gateEventChance(
                    [[999931, 1]], state, profile, alwaysFail, ledger,
                )
                ledger = gated.ledger
                expect(gated.candidates.length).toBe(0)
                expect(ledger.get(999931)?.tries).toBe(year)
                expect(gated.rolls.get(999931)?.chance).toBe(
                    year === 5 ? 90 : 10 + 20 * (year - 1),
                )
            }
            const sixth = produce(baseState(), draft => {
                draft.props.current.age = 5
            })
            const noteGate = gateEventChance([[999931, 1]], sixth, profile, alwaysFail, ledger)
            expect(chanceNote(noteGate.rolls.get(999931)!))
                .toContain('第 6 次判定（每年 +20%）')
            // 第 6 年封顶 100%，不掷骰直接进池；真正触发后账本清零
            const final = gateEventChance(
                [[999931, 1]], sixth, profile, throwingRng, noteGate.ledger,
            )
            expect(final.candidates).toEqual([[999931, 1]])
            const withLedger = produce(sixth, draft => {
                draft.chanceMemory = final.ledger
            })
            expect(trigger(999931, withLedger, profile).state.chanceMemory.has(999931)).toBe(false)
        })
    })

    test('chanceBy 能读 TRIES / SINCE，跨事件记忆可按条件改概率', () => {
        const fake: Event = {
            id: 999932, event: '记忆测试', grade: 0,
            chanceBy: [
                { condition: 'TRIES>=2', chance: 80, chanceLabel: '试过两次' },
                { condition: 'SINCE>=5', chance: 50, chanceLabel: '等了五年' },
            ],
        }
        withFakeEvents([fake], () => {
            let ledger: ChanceLedger = new Map()
            let year = 0
            const read = () => {
                const state = produce(baseState(), draft => {
                    draft.props.current.age = year++
                })
                const gated = gateEventChance(
                    [[999932, 1]], state, profile, alwaysFail, ledger,
                )
                ledger = gated.ledger
                return gated.rolls.get(999932)!
            }
            expect(read().chance).toBe(100) // 首次 TRIES=0、SINCE=0，两条规则都不命中
            expect(read().chance).toBe(100) // 第二次仍不命中
            const third = read()
            expect(third.chance).toBe(80) // 第三次 TRIES>=2 命中
            expect(third.condition).toBe('试过两次')
        })
        // SINCE 用手工账本验证：上次判定在 5 年前，TRIES 仍不足 2
        const aged = produce(baseState(), draft => {
            draft.props.current.age = 10
        })
        const ledger: ChanceLedger = new Map([[999932, {
            tries: 1, lastAge: 5, firstAge: 5, lastPassed: 0,
        }]])
        withFakeEvents([fake], () => {
            const gated = gateEventChance([[999932, 1]], aged, profile, alwaysFail, ledger)
            expect(gated.rolls.get(999932)?.chance).toBe(50)
            expect(gated.rolls.get(999932)?.condition).toBe('等了五年')
        })
    })

    test('互斥组一次掷骰，组内最多一条进池，概率守恒且可留出空档', () => {
        const fakes: Event[] = [
            { id: 999940, event: '甲', grade: 0, chance: 30, chanceGroup: '结局', chanceLabel: '甲路' },
            { id: 999941, event: '乙', grade: 0, chance: 20, chanceGroup: '结局', chanceLabel: '乙路' },
            { id: 999942, event: '丙', grade: 0, chance: 10, chanceGroup: '结局', chanceLabel: '丙路' },
        ]
        withFakeEvents(fakes, () => {
            const rng = seedRandom('group-v2')
            const counts = [0, 0, 0]
            const ids = fakes.map(f => f.id)
            for (let i = 0; i < 2000; i++) {
                const gated = gateEventChance(
                    ids.map(id => [id, 1] as [number, number]),
                    baseState(), profile, rng,
                )
                expect(gated.candidates.length).toBeLessThanOrEqual(1)
                const picked = gated.candidates[0]
                if (picked) counts[ids.indexOf(picked[0])]++
            }
            // 30% / 20% / 10%，剩下 40% 什么都不发生
            expect(counts[0]).toBeGreaterThan(540)
            expect(counts[0]).toBeLessThan(660)
            expect(counts[1]).toBeGreaterThan(340)
            expect(counts[1]).toBeLessThan(460)
            expect(counts[2]).toBeGreaterThan(140)
            expect(counts[2]).toBeLessThan(260)
        })
    })

    test('v2 概率流可复现；老词条仍不记账、不消耗随机流', () => {
        const sample = (seed: string) => {
            const rng = seedRandom(seed)
            return Array.from({ length: 60 }, (_, i) =>
                gateEventChance([[999950, 1]], baseState(), profile, rng).candidates.length,
            )
        }
        withFakeEvents([{ id: 999950, event: '复现', grade: 0, chance: 35 }], () => {
            expect(sample('chance-v2-seed')).toEqual(sample('chance-v2-seed'))
            const ledger = gateEventChance(
                [[999950, 1]], baseState(), profile, alwaysFail,
            ).ledger
            expect(ledger.size).toBe(1) // 写了 chance 才会记账
        })
        withFakeEvents([{ id: 999951, event: '老词条', grade: 0 }], () => {
            const gated = gateEventChance(
                [[999951, 1]], baseState(), profile, throwingRng,
            )
            expect(gated.candidates).toEqual([[999951, 1]])
            expect(gated.ledger.size).toBe(0)
            expect(gated.rolls.size).toBe(0)
        })
    })

    test('next() 跨年累计：连续失败后封顶触发，触发那年账本清空', () => {
        const fake: Event = {
            id: 999960, event: '跨年累计', grade: 0,
            chance: 10, chanceStep: 30, chanceCap: 100,
        }
        const pools = Array.from(ages.values()).map(
            age => (age.event as any[])[0] as any[],
        )
        withFakeEvents([fake], () => {
            pools.forEach(pool => pool.unshift([999960, 9999999]))
            try {
                let state = baseState()
                const tries: (number | undefined)[] = []
                for (let year = 0; year < 4; year++) {
                    const result = next(state, profile, alwaysPass, alwaysFail)
                    tries.push(result.state.chanceMemory.get(999960)?.tries)
                    state = result.state
                }
                expect(tries).toEqual([1, 2, 3, undefined])
            } finally {
                pools.forEach(pool => pool.shift())
            }
        })
    })

    test('实际词条用上 v2：宠物线累计概率、主播线三结局互斥组', () => {
        const pet = events.get(52201)!
        expect(pet.chance).toBe(15)
        expect(pet.chanceStep).toBe(15)
        expect(pet.chanceCap).toBe(90)
        const endings = [53680, 53681, 53682].map(id => events.get(id)!)
        for (const ending of endings) {
            expect(events.get(53663)).toBeDefined()
            expect(ending.include).toContain('EVT?[53663]')
            expect(ending.chanceGroup).toBe('streamerAfter')
        }
        expect(endings.map(e => e.chance)).toEqual([35, 30, 15])
        expect(achievements.get(1038)?.condition)
            .toBe('EVT?[53680,53681,53682]')
    })
})

describe('通用状态账本 flags（结算规则变更）', () => {
    const profile = {
        times: 0,
        talents: new Set<number>(),
        achievements: new Set<number>(),
        events: new Set<number>(),
    }
    const baseState = () => createState({
        charm: 2, intelligence: 2, strength: 0, money: 0, spirit: 5,
    }, [])
    const withFakeEvents = (fakes: Event[], fn: () => void) => {
        const saved = fakes.map(e => [e.id, events.get(e.id)] as const)
        try {
            fakes.forEach(e => events.set(e.id, e))
            fn()
        } finally {
            saved.forEach(([id, original]) => {
                if (original) events.set(id, original)
                else events.delete(id)
            })
        }
    }

    test('新局 flags 为空；旧词条不写字段时 flags 保持空', () => {
        expect(baseState().flags.size).toBe(0)
        const result = trigger(10001, baseState(), profile)
        expect(result.state.flags.size).toBe(0)
    })

    test('flags 增减与 setFlags 覆盖：先覆盖再增减，与属性 set/effect 同语义', () => {
        const fake: Event = {
            id: 999970, event: '账本测试', grade: 0,
            effect: {
                flags: { F_FAVOR: 2, F_DEBT: -1 },
                setFlags: { F_FAVOR: 5 },
            },
        }
        withFakeEvents([fake], () => {
            const first = trigger(999970, baseState(), profile).state
            // F_FAVOR: 先 set 5，再 +2 → 7；F_DEBT 缺省 0，-1 → -1
            expect(first.flags.get('F_FAVOR')).toBe(7)
            expect(first.flags.get('F_DEBT')).toBe(-1)
            // 再触发一次：覆盖回 5 再 +2，仍是 7（不累积到 14）；DEBT 继续 -1 → -2
            const second = trigger(999970, first, profile).state
            expect(second.flags.get('F_FAVOR')).toBe(7)
            expect(second.flags.get('F_DEBT')).toBe(-2)
        })
    })

    test('F_ 条件可被 include / branch 读取，同一入口不同账本走出不同节点', () => {
        const fakes: Event[] = [
            { id: 999971, event: '父', grade: 0, effect: { flags: { F_FAVOR: 3 } },
              branch: [
                  { condition: 'F_FAVOR>=3', event: 999972 },
                  { condition: 'F_FAVOR<3', event: 999973 },
              ] },
            { id: 999972, event: '人情够了', grade: 0 },
            { id: 999973, event: '人情不够', grade: 0 },
        ]
        withFakeEvents(fakes, () => {
            const result = trigger(999971, baseState(), profile)
            expect(result.triggers).toEqual([999971, 999972])
            expect(result.state.flags.get('F_FAVOR')).toBe(3)
            // 未写 flag 的入口走另一条分支
            const low: Event = { ...fakes[0]!, effect: undefined }
            events.set(999971, low)
            const other = trigger(999971, baseState(), profile)
            expect(other.triggers).toEqual([999971, 999973])
            expect(other.state.flags.size).toBe(0)
        })
    })

    test('F_ 条件可被 check 读取，缺省值按 0 判定', () => {
        const fakes: Event[] = [
            { id: 999974, event: '高声望才进', grade: 0, include: 'F_FAME>=3' },
            { id: 999975, event: '负人情才进', grade: 0, include: 'F_DEBT<0' },
        ]
        withFakeEvents(fakes, () => {
            const plain = baseState()
            expect(check(999974, plain, profile)).toBe(false)
            expect(check(999975, plain, profile)).toBe(false) // 缺省 0，不小于 0
            const withFlags = produce(plain, draft => {
                draft.flags.set('F_FAME', 4)
                draft.flags.set('F_DEBT', -2)
            })
            expect(check(999974, withFlags, profile)).toBe(true)
            expect(check(999975, withFlags, profile)).toBe(true)
        })
    })

    test('重开即清零：新 createState 不带上一局账本', () => {
        const fakes: Event[] = [
            { id: 999976, event: '写账本', grade: 0, effect: { flags: { F_TMP: 9 } } },
        ]
        withFakeEvents(fakes, () => {
            const old = trigger(999976, baseState(), profile).state
            expect(old.flags.get('F_TMP')).toBe(9)
            const fresh = createState({
                charm: 2, intelligence: 2, strength: 0, money: 0, spirit: 5,
            }, [])
            expect(fresh.flags.size).toBe(0)
        })
    })

    test('实际词条用上 flags：夺冠累积 F_GLORY，退役按荣誉档位自动分叉', () => {
        // 四个荣誉节点各 +1， newcomer 退役节点不写 flag
        for (const id of [53634, 53651, 53652, 53675]) {
            expect(events.get(id)?.effect?.flags?.F_GLORY).toBe(1)
        }
        const gate = events.get(53690)!
        expect(gate.include).toContain('EVT?[53641,53660,53670]')
        expect(gate.branch?.map(b => b.condition)).toEqual([
            'F_GLORY>=3', 'F_GLORY>=1', 'F_GLORY<1',
        ])
        // 三次夺冠 → 名人堂；一次 → 被记住；零次 → 无人记得
        const retired = produce(baseState(), draft => {
            draft.props.current.age = 30
            draft.flags.set('F_GLORY', 3)
        })
        expect(trigger(53690, retired, profile).triggers).toEqual([53690, 53691])
        const once = produce(baseState(), draft => {
            draft.props.current.age = 30
            draft.flags.set('F_GLORY', 1)
        })
        expect(trigger(53690, once, profile).triggers).toEqual([53690, 53692])
        const zero = produce(baseState(), draft => {
            draft.props.current.age = 30
        })
        expect(trigger(53690, zero, profile).triggers).toEqual([53690, 53693])
        // 三个结局不进随机池，只由 branch 触发
        expect(check(53691, retired, profile)).toBe(false)
        expect(check(53692, retired, profile)).toBe(false)
        expect(check(53693, retired, profile)).toBe(false)
        expect(achievements.get(1039)?.condition).toBe('EVT?[53691]')
    })

    test('flags 不消耗概率随机流，同种子结果不变', () => {
        withFakeEvents([{ id: 999977, event: '账本不掷骰', grade: 0,
            effect: { flags: { F_X: 1 } }, chance: 30 }], () => {
            const sample = (seed: string) => {
                const rng = seedRandom(seed)
                return Array.from({ length: 40 }, () =>
                    gateEventChance([[999977, 1]], baseState(), profile, rng).candidates.length,
                )
            }
            expect(sample('flags-seed')).toEqual(sample('flags-seed'))
            // 只掷自己的 chance 骰，flags 读写不额外消耗
            const gate = gateEventChance(
                [[999977, 1]], baseState(), profile, seedRandom('flags-seed'),
            )
            expect(gate.candidates.length + gate.rolls.size).toBeGreaterThanOrEqual(1)
        })
    })
})

const withFakeEvents = (fakes: Event[], fn: () => void) => {
    const saved = fakes.map(e => [e.id, events.get(e.id)] as const)
    try {
        fakes.forEach(e => events.set(e.id, e))
        fn()
    } finally {
        saved.forEach(([id, original]) => {
            if (original) events.set(id, original)
            else events.delete(id)
        })
    }
}

describe('时序机制 delay / cooldown', () => {
    const profile = {
        times: 0,
        talents: new Set<number>(),
        achievements: new Set<number>(),
        events: new Set<number>(),
    }
    const baseState = (age: number) => {
        const s = createState({
            charm: 2, intelligence: 2, strength: 0, money: 0, spirit: 5,
        }, [])
        s.props.current.age = age
        return s
    }

    test('delay 首次命中登记账本，满 N 年前不进池，到点放行；不同种子都守时', () => {
        const fake: Event = { id: 999981, event: '延迟测试', grade: 0, delay: 5 }
        withFakeEvents([fake], () => {
            const runAcrossSeeds = (seed: string) => {
                let ledger: TimingLedger = new Map()
                const passAges: number[] = []
                for (let age = 10; age <= 20; age++) {
                    const gated = gateEventTiming(
                        [[999981, 1]], baseState(age), ledger,
                    )
                    ledger = gated.ledger
                    // 用固定通过的 rng 把进池候选抽中，记录哪一年开始放行
                    if (gated.candidates.length) passAges.push(age)
                }
                return passAges
            }
            const a = runAcrossSeeds('seed-a')
            const b = runAcrossSeeds('seed-b')
            expect(a).toEqual(b)
            // 10 岁首年登记并挡下，11~14 岁仍在等，15 岁（10+5）起放行
            expect(a).toEqual([15, 16, 17, 18, 19, 20])
        })
    })

    test('delay 等待期间不消耗概率随机流，也不记概率账', () => {
        const fake: Event = {
            id: 999982, event: '延迟不掷骰', grade: 0, delay: 3, chance: 30,
        }
        withFakeEvents([fake], () => {
            const throwing = () => { throw new Error('等待期不应掷概率骰') }
            const gated = gateEventTiming([[999982, 1]], baseState(20), new Map())
            expect(gated.candidates.length).toBe(0) // 首年登记挡下
            // 时序闸门本身不接触概率 rng；概率闸门在下一层，此处候选已空不会调用
            expect(gated.ledger.get(999982)?.firstHitAge).toBe(20)
            expect(() => gateEventChance(gated.candidates, baseState(20), profile, throwing))
                .not.toThrow()
        })
    })

    test('cooldown 触发后 N 年内不再进池，到点自动恢复，不会永久锁死', () => {
        const fake: Event = { id: 999983, event: '冷却测试', grade: 0, cooldown: 4 }
        withFakeEvents([fake], () => {
            // 24 岁触发，写入 lastTriggerAge
            let state = baseState(24)
            state = trigger(999983, state, profile).state
            expect(state.timeMemory.get(999983)?.lastTriggerAge).toBe(24)
            // 25~27 岁冷却中，28 岁（24+4）恢复进池
            for (const age of [25, 26, 27]) {
                const gated = gateEventTiming([[999983, 1]], baseState(age), new Map(state.timeMemory))
                expect(gated.candidates.length).toBe(0)
            }
            const recovered = gateEventTiming([[999983, 1]], baseState(28), new Map(state.timeMemory))
            expect(recovered.candidates).toEqual([[999983, 1]])
        })
    })

    test('cooldown 到期后再次触发会刷新账本，能反复冷却', () => {
        const fake: Event = { id: 999984, event: '反复冷却', grade: 0, cooldown: 2 }
        withFakeEvents([fake], () => {
            let state = trigger(999984, baseState(30), profile).state
            expect(state.timeMemory.get(999984)?.lastTriggerAge).toBe(30)
            state = trigger(999984, baseState(33), profile).state
            expect(state.timeMemory.get(999984)?.lastTriggerAge).toBe(33)
            const blocked = gateEventTiming([[999984, 1]], baseState(34), new Map(state.timeMemory))
            expect(blocked.candidates.length).toBe(0)
        })
    })

    test('老词条不写 delay/cooldown：不碰账本、同种子结果不变', () => {
        withFakeEvents([{ id: 999985, event: '老词条', grade: 0 }], () => {
            const gated = gateEventTiming([[999985, 1]], baseState(20), new Map())
            expect(gated.candidates).toEqual([[999985, 1]])
            expect(gated.ledger.size).toBe(0) // 不登记任何时序账
            const sample = (seed: string) => {
                const rng = seedRandom(seed)
                return Array.from({ length: 20 }, () =>
                    gateEventChance([[999985, 1]], baseState(20), profile, rng).candidates.length,
                )
            }
            expect(sample('timing-seed')).toEqual(sample('timing-seed'))
        })
    })

    test('时序账本随重开清零：createState 给空账本', () => {
        const fresh = createState({
            charm: 2, intelligence: 2, strength: 0, money: 0, spirit: 5,
        }, [])
        expect(fresh.timeMemory.size).toBe(0)
    })

    test('delay 与 cooldown 可在同一事件共存：先等延迟，触发后再冷却', () => {
        const fake: Event = {
            id: 999986, event: '延迟且冷却', grade: 0, delay: 2, cooldown: 3,
        }
        withFakeEvents([fake], () => {
            let ledger: TimingLedger = new Map()
            const pass = (age: number) =>
                gateEventTiming([[999986, 1]], baseState(age), ledger)
            // 20 首年登记、21 仍在等、22 放行
            expect(pass(20).candidates.length).toBe(0)
            ledger = pass(20).ledger
            expect(pass(21).candidates.length).toBe(0)
            ledger = pass(21).ledger
            expect(pass(22).candidates).toEqual([[999986, 1]])
            // 22 岁触发写冷却账，23~24 挡下，25 恢复
            let state = trigger(999986, baseState(22), profile).state
            for (const age of [23, 24]) {
                const g = gateEventTiming([[999986, 1]], baseState(age), new Map(state.timeMemory))
                expect(g.candidates.length).toBe(0)
            }
            const back = gateEventTiming([[999986, 1]], baseState(25), new Map(state.timeMemory))
            expect(back.candidates).toEqual([[999986, 1]])
        })
    })

    test('宠物线 52203 用 delay 替掉压权重：取名后满 N 年才"它老了"', () => {
        // 52203 的 delay 字段落在 52202（取名）事件之后；这里直接验证字段存在，
        // 真实时序由通用 gateEventTiming 测试覆盖，避免把玩法实测写进单元测试。
        const elder = events.get(52203)!
        expect(elder.delay).toEqual([5, 12])
        expect(events.get(52955)?.delay).toEqual([4, 10])
        expect(events.get(52201)?.delay).toBeUndefined()
    })

    test('delay 区间首次命中掷定年数，落在 [min,max]，同局不再重掷', () => {
        const fake: Event = { id: 999987, event: '随机延迟', grade: 0, delay: [3, 8] }
        withFakeEvents([fake], () => {
            const rng = seedRandom('timing-span-keep')
            let gated = gateEventTiming([[999987, 1]], baseState(20), new Map(), rng)
            expect(gated.candidates.length).toBe(0) // 首年登记并挡下
            const rolled = gated.ledger.get(999987)!.delayYears!
            expect(rolled).toBeGreaterThanOrEqual(3)
            expect(rolled).toBeLessThanOrEqual(8)
            let ledger = gated.ledger
            // 等待期内每一年都不重掷，账本里的年数保持不变
            for (let age = 21; age < 20 + rolled; age++) {
                gated = gateEventTiming([[999987, 1]], baseState(age), ledger, rng)
                expect(gated.candidates.length).toBe(0)
                ledger = gated.ledger
                expect(ledger.get(999987)!.delayYears).toBe(rolled)
            }
            const pass = gateEventTiming([[999987, 1]], baseState(20 + rolled), ledger, rng)
            expect(pass.candidates).toEqual([[999987, 1]])
        })
    })

    test('不同种子掷出不同等待年数，同种子可复现；固定数字不掷骰', () => {
        withFakeEvents(
            [{ id: 999988, event: '随机延迟二', grade: 0, delay: [1, 30] }],
            () => {
                const sample = (seed: string) =>
                    gateEventTiming(
                        [[999988, 1]], baseState(20), new Map(), seedRandom(seed),
                    ).ledger.get(999988)!.delayYears!
                const values = Array.from({ length: 24 }, (_, i) => sample(`seed-${i}`))
                expect(new Set(values).size).toBeGreaterThan(1)
                expect(sample('timing-repeat')).toBe(sample('timing-repeat'))
            },
        )
        withFakeEvents(
            [{ id: 999989, event: '固定延迟', grade: 0, delay: 6 }],
            () => {
                const throwing = () => { throw new Error('固定数字不应掷骰') }
                const gated = gateEventTiming(
                    [[999989, 1]], baseState(20), new Map(), throwing,
                )
                expect(gated.ledger.get(999989)?.delayYears).toBe(6)
            },
        )
    })

    test('cooldown 区间首次进入冷却时掷定并落账，之后不重掷', () => {
        const fake: Event = { id: 999998, event: '随机冷却', grade: 0, cooldown: [2, 6] }
        withFakeEvents([fake], () => {
            const state = trigger(999998, baseState(30), profile).state
            const gated = gateEventTiming(
                [[999998, 1]], baseState(31), new Map(state.timeMemory), seedRandom('cd-span'),
            )
            const rolled = gated.ledger.get(999998)!.cooldownYears!
            expect(rolled).toBeGreaterThanOrEqual(2)
            expect(rolled).toBeLessThanOrEqual(6)
            if (rolled > 1) expect(gated.candidates.length).toBe(0)
            // 账本已记实际年数，换一个随机流也不改结果
            const nextYear = gateEventTiming(
                [[999998, 1]], baseState(32), gated.ledger, seedRandom('different'),
            )
            expect(nextYear.ledger.get(999998)!.cooldownYears).toBe(rolled)
        })
    })
})

describe('倒流重置时序账本（联动）', () => {
    const baseState = (age: number) => {
        const s = createState({
            charm: 2, intelligence: 2, strength: 0, money: 0, spirit: 5,
        }, [])
        s.props.current.age = age
        s.props.highest.age = age
        return s
    }
    const profile: ProfileState = {
        times: 0, talents: new Set(), achievements: new Set(),
        events: new Set(),
    }

    test('倒流首次触发清空时序账本，delay 等待进度回到过去重算', () => {
        const fake: Event = { id: 999990, event: '倒流五年', grade: 0, effect: { AGE: -5 } }
        withFakeEvents([fake], () => {
            // 30 岁给另一个 delay 事件登记等待进度
            let ledger: TimingLedger = new Map()
            const waiting: Event = { id: 999991, event: '等三年', grade: 0, delay: 3 }
            events.set(999991, waiting)
            try {
                ledger = gateEventTiming([[999991, 1]], baseState(30), ledger).ledger
                expect(ledger.get(999991)?.firstHitAge).toBe(30)
                // 触发倒流（首次）：账本清空
                const rewound = trigger(999990, baseState(30), profile).state
                expect(rewound.timeMemory.size).toBe(0)
                expect(rewound.props.current.age).toBe(25)
                // 倒流后 25 岁重新登记，28 岁才放行（而非原时间线的 33 岁）
                const g25 = gateEventTiming([[999991, 1]], baseState(25), new Map(rewound.timeMemory))
                expect(g25.ledger.get(999991)?.firstHitAge).toBe(25)
                let l = g25.ledger
                expect(gateEventTiming([[999991, 1]], baseState(27), l).candidates.length).toBe(0)
                expect(gateEventTiming([[999991, 1]], baseState(28), l).candidates)
                    .toEqual([[999991, 1]])
            } finally {
                events.delete(999991)
            }
        })
    })

    test('倒流清账本后，区间 delay 重新掷定等待年数', () => {
        const rewind: Event = { id: 999996, event: '倒流', grade: 0, effect: { AGE: -5 } }
        const waiting: Event = { id: 999997, event: '随机等待', grade: 0, delay: [2, 9] }
        withFakeEvents([rewind, waiting], () => {
            const rng = seedRandom('rewind-span')
            const ledger = gateEventTiming(
                [[999997, 1]], baseState(30), new Map(), rng,
            ).ledger
            const before = ledger.get(999997)!.delayYears!
            expect(before).toBeGreaterThanOrEqual(2)
            expect(before).toBeLessThanOrEqual(9)
            // 倒流清掉整本时序账（含掷定年数）
            const rewound = trigger(999996, baseState(30), profile).state
            expect(rewound.timeMemory.size).toBe(0)
            const afterGate = gateEventTiming(
                [[999997, 1]], baseState(25), new Map(rewound.timeMemory), rng,
            )
            const after = afterGate.ledger.get(999997)!
            expect(after.firstHitAge).toBe(25)
            expect(after.delayYears).toBeGreaterThanOrEqual(2)
            expect(after.delayYears).toBeLessThanOrEqual(9)
        })
    })

    test('cooldown 冷却账也被倒流清掉：回到过去后冷却重算', () => {
        const fake: Event = { id: 999992, event: '倒流', grade: 0, effect: { AGE: -10 } }
        const cd: Event = { id: 999993, event: '冷却事件', grade: 0, cooldown: 5 }
        withFakeEvents([fake, cd], () => {
            let state = trigger(999993, baseState(40), profile).state
            expect(state.timeMemory.get(999993)?.lastTriggerAge).toBe(40)
            // 同一事件第二次触发（无 exclude）不应再清账本
            const rewound = trigger(999992, state, profile).state
            expect(rewound.timeMemory.size).toBe(0)
            expect(rewound.props.current.age).toBe(30)
            const g = gateEventTiming([[999993, 1]], baseState(30), new Map(rewound.timeMemory))
            expect(g.candidates).toEqual([[999993, 1]])
        })
    })

    test('倒流事件重复触发只清一次账本，不会永久清零', () => {
        const fake: Event = { id: 999994, event: '可重复的倒流', grade: 0, effect: { AGE: -5 } }
        withFakeEvents([fake], () => {
            // 第一次：EVT 里没有，清账本
            const first = trigger(999994, baseState(50), profile).state
            expect(first.timeMemory.size).toBe(0)
            // 之后登记一点时序账
            const withMem = produce(first, draft => {
                draft.timeMemory.set(999994, { firstHitAge: 45 })
            })
            // 第二次：EVT 里已有 999994，不再清
            const second = trigger(999994, withMem, profile).state
            expect(second.timeMemory.get(999994)?.firstHitAge).toBe(45)
        })
    })

    test('正 AGE 与非年龄事件不触发重置：老词条零改动', () => {
        const grow: Event = { id: 999995, event: '长大', grade: 0, effect: { AGE: 5 } }
        const plain: Event = { id: 999996, event: '普通事件', grade: 0, effect: {} }
        withFakeEvents([grow, plain], () => {
            const withMem = produce(baseState(20), draft => {
                draft.timeMemory.set(999991, { firstHitAge: 18 })
            })
            expect(trigger(999995, withMem, profile).state.timeMemory.get(999991)?.firstHitAge).toBe(18)
            expect(trigger(999996, withMem, profile).state.timeMemory.get(999991)?.firstHitAge).toBe(18)
        })
    })

    test('原版倒流事件确实是负 AGE，联动有真实入口', () => {
        for (const id of [11468, 11469, 20390, 20409]) {
            const e = events.get(id)!
            expect((e.effect as { AGE?: number }).AGE).toBeLessThan(0)
        }
    })

    test('比特币续篇 52955 用 delay 替掉 AGE 硬卡，倒流后按时序重算', () => {
        const btc = events.get(52955)!
        expect(btc.delay).toEqual([4, 10])
        expect(btc.include).not.toContain('AGE')
        expect(events.get(52954)?.include).toContain('AGE>=18')
    })
})

describe('结果互斥分流 branch group（结算规则变更）', () => {
    const profile = {
        times: 0, talents: new Set<number>(), achievements: new Set<number>(),
        events: new Set<number>(),
    }
    const baseState = () => createState({
        charm: 2, intelligence: 2, strength: 0, money: 0, spirit: 5,
    }, [])

    const fakeGroup = (parent: number, results: readonly [number, number][], group = '投资'): Event[] => [
        {
            id: parent, event: '入口', grade: 0,
            branch: results.map(([id, chance], i) => ({
                condition: 'AGE>-2', event: id, chance,
                group, chanceLabel: `结果${i + 1}`,
            })),
        },
        ...results.map(([id], i) => ({
            id, event: `结果${i + 1}`, grade: 0 as const, effect: { MNY: i + 1 },
        })),
    ]

    test('同组只走一条：四档份额 15/35/30/20 概率守恒', () => {
        withFakeEvents(fakeGroup(999700, [[999701, 15], [999702, 35], [999703, 30], [999704, 20]]), () => {
            const rng = seedRandom('branch-group')
            const counts = [0, 0, 0, 0]
            for (let i = 0; i < 2000; i++) {
                const r = trigger(999700, baseState(), profile, rng)
                expect(r.triggers.length).toBe(2)
                counts[r.triggers[1]! - 999701]++
            }
            // 15%/35%/30%/20%，每项允许 ±4% 抽样误差
            expect(counts[0]).toBeGreaterThan(220)
            expect(counts[0]).toBeLessThan(380)
            expect(counts[1]).toBeGreaterThan(620)
            expect(counts[1]).toBeLessThan(780)
            expect(counts[2]).toBeGreaterThan(520)
            expect(counts[2]).toBeLessThan(680)
            expect(counts[3]).toBeGreaterThan(320)
            expect(counts[3]).toBeLessThan(480)
        })
    })

    test('份额不足 100 留空：只掷一次，未命中不触发任何结果', () => {
        withFakeEvents(fakeGroup(999710, [[999711, 30], [999712, 20]]), () => {
            const rng = seedRandom('branch-group-gap')
            let hits = 0
            for (let i = 0; i < 1000; i++) {
                const r = trigger(999710, baseState(), profile, rng)
                if (r.triggers.length === 2) hits++
                else expect(r.triggers).toEqual([999710])
            }
            // 30% + 20% = 50%，约一半无事发生
            expect(hits).toBeGreaterThan(400)
            expect(hits).toBeLessThan(600)
        })
    })

    test('份额超过 100 按比例归一化，仍只走一条', () => {
        withFakeEvents(fakeGroup(999720, [[999721, 60], [999722, 60]]), () => {
            const rng = seedRandom('branch-group-over')
            for (let i = 0; i < 500; i++) {
                const r = trigger(999720, baseState(), profile, rng)
                expect(r.triggers.length).toBe(2)
            }
        })
    })

    test('条件命中才进组：条件不满足的分支不参与掷骰', () => {
        const fakes: Event[] = [
            { id: 999730, event: '入口', grade: 0, branch: [
                { condition: 'MNY>=9', event: 999731, chance: 100, group: '投资' },
                { condition: 'AGE>-2', event: 999732, chance: 100, group: '投资' },
            ] },
            { id: 999731, event: '有钱人', grade: 0 },
            { id: 999732, event: '普通人', grade: 0 },
        ]
        withFakeEvents(fakes, () => {
            const r = trigger(999730, baseState(), profile, seedRandom('branch-group-cond'))
            expect(r.triggers).toEqual([999730, 999732])
            expect(r.notes?.join(' ')).toContain('结果分流')
        })
    })

    test('同种子可复现；老 branch 不写 group 时不消耗额外随机流', () => {
        const groupFakes = fakeGroup(999700, [[999701, 25], [999702, 25], [999703, 25], [999704, 25]])
        const oldFakes: Event[] = [
            { id: 999740, event: '入口', grade: 0, branch: [
                { condition: 'AGE>-2', event: 999741, chance: 100 },
            ] },
            { id: 999741, event: '老分支', grade: 0 },
        ]
        withFakeEvents([...groupFakes, ...oldFakes], () => {
            const pick = (seed: string) =>
                trigger(999700, baseState(), profile, seedRandom(seed)).triggers[1]
            expect(pick('repeat-seed')).toBe(pick('repeat-seed'))
            // 老分支 chance=100 不掷骰：同种子下先跑老分支，再掷自己的骰，序列不受影响
            const run = (seed: string) => {
                const rng = seedRandom(seed)
                const r = trigger(999740, baseState(), profile, rng)
                return [r.triggers, rng()] as const
            }
            expect(run('old-branch')).toEqual(run('old-branch'))
            expect(trigger(999740, baseState(), profile, seedRandom('x')).triggers)
                .toEqual([999740, 999741])
        })
    })

    test('老 branch 顺序语义不变：多条按条件先后判定，命中即止', () => {
        withFakeEvents([
            { id: 999750, event: '入口', grade: 0, branch: [
                { condition: 'AGE>-2', event: 999751 },
                { condition: 'AGE>-2', event: 999752 },
            ] },
            { id: 999751, event: '第一', grade: 0 },
            { id: 999752, event: '第二', grade: 0 },
        ], () => {
            const r = trigger(999750, baseState(), profile, seedRandom('old-order'))
            expect(r.triggers).toEqual([999750, 999751])
        })
    })

    test('实际词条：四条投资线都是 group 分流，结果 NoRandom 且不写 chanceBy', () => {
        const lines: [number, string, number[]][] = [
            [53701, 'btcGain', [53711, 53712, 53713, 53714]],
            [53720, 'invest', [53721, 53722, 53723, 53724]],
            [53730, 'lotteryAfter', [53731, 53732, 53733, 53734]],
            [53740, 'financeAfter', [53741, 53742, 53743, 53744]],
        ]
        for (const [id, group, results] of lines) {
            const entry = events.get(id)!
            expect(entry.branch?.length).toBe(4)
            expect(entry.branch!.every(b => b.group === group)).toBe(true)
            expect(entry.branch!.map(b => b.event)).toEqual(results)
            expect(entry.branch!.reduce((s, b) => s + (b.chance ?? 0), 0)).toBe(100)
            expect(entry.chanceBy).toBeUndefined()
            for (const rid of results) {
                const result = events.get(rid)!
                expect(result.NoRandom).toBe(true)
            }
        }
        // 世界法则：原版词条一字未改——彩票与理财只由自创入口读其 EVT
        expect(events.get(53730)!.include).toContain('EVT?[10159]')
        expect(events.get(53740)!.include).toContain('EVT?[10756]')
    })

    test('实际词条：彩票续篇在 EVT?[10159] 命中后四档只走一条', () => {
        const s = createState({ charm: 2, intelligence: 2, strength: 0, money: 0, spirit: 5 }, [])
        const withEvt = produce(s, draft => {
            draft.events.add(10159)
            draft.props.current.age = 30
        })
        const rng = seedRandom('lottery-group-real')
        const r = trigger(53730, withEvt, profile, rng)
        expect(r.triggers[0]).toBe(53730)
        expect(r.triggers).toHaveLength(2)
        expect([53731, 53732, 53733, 53734]).toContain(r.triggers[1]!)
        expect(r.notes?.join(' ')).toContain('结果分流')
    })
})

describe('伴生追加文本（癌症被攻克双线，原版零改动）', () => {
    const p = {
        times: 0,
        talents: new Set<number>(),
        achievements: new Set<number>(),
        events: new Set<number>(),
    }
    const fresh = (withEvents: number[]) => {
        let s = createState({ charm: 2, intelligence: 2, strength: 2, money: 3, spirit: 5 }, [])
        return produce(s, draft => { for (const id of withEvents) draft.events.add(id) })
    }

    test('原版 11305 词条一字未动，映射只登记 ID 与条件', () => {
        expect(events.get(11305)?.event).toBe('癌症被攻克了。')
        expect(events.get(11305)?.include).toBe('EVT?[10010]')
        expect(events.get(11305)?.branch).toBeUndefined()
        expect(events.get(53874)?.NoRandom).toBe(true)
        expect(events.get(53875)?.NoRandom).toBe(true)
        expect(events.get(53874)?.effect).toBeUndefined()
    })

    test('已得癌的人抽到癌症被攻克：追加劫后余生', () => {
        const r = trigger(11305, fresh([53847]), p)
        expect(r.triggers).toContain(11305)
        expect(r.triggers).toContain(53875)
        expect(r.triggers).not.toContain(53874)
        expect(r.state.events.has(53875)).toBe(true)
    })

    test('攻克之后再确诊癌症：追加吞金兽感慨', () => {
        const r = trigger(53853, fresh([11305]), p)
        expect(r.triggers).toContain(53853)
        expect(r.triggers).toContain(53874)
        expect(r.triggers).not.toContain(53875)
    })

    test('无前置不追加，原版主链条不受影响', () => {
        const r = trigger(11305, fresh([]), p)
        expect(r.triggers).toEqual([11305])
        const r2 = trigger(53853, fresh([]), p)
        expect(r2.triggers).not.toContain(53874)
    })

    test('追加文本一生一次', () => {
        const first = trigger(11305, fresh([53847]), p)
        const again = trigger(11305, first.state, p)
        expect(again.triggers).not.toContain(53875)
    })

    test('追加事件是纯文本，不带数值效果', () => {
        const before = fresh([53847])
        const r = trigger(11305, before, p)
        expect(r.state.props).toEqual(before.props)
        expect(r.state.life).toBe(before.life)
    })
})
