import { expect, test, describe } from 'bun:test'
import {
    careerKinds, careerSetbackLedger, careerSetbackEvents,
    careerSetbackWeights, careerSetbackSuppression,
    buildCareerSetbackLedger, buildCareerSetbackEvents,
    buildCareerSetbackWeights, buildCareerSetbackSuppression,
    careerPromotionLedger, events,
} from '@remake/data'
import { enableMapSet, produce } from 'immer'
import { createState } from './state'
import { trigger, check } from './event'
import { gateEventChance } from './chance'
enableMapSet()

const allocation = { charm: 8, intelligence: 8, strength: 5, money: 5, spirit: 5 }
const freshProfile = () => ({
    times: 0,
    talents: new Set<number>([]),
    achievements: new Set<number>([]),
    events: new Set<number>([]),
})

/** 造一个已进某职业档、资历为指定值的 state */
function withCareer(career: number, seniority: number, alloc = allocation) {
    const s = createState(alloc)
    return produce(s, draft => {
        draft.flags.set('F_CAREER', career)
        draft.flags.set('F_SENIORITY', seniority)
    })
}

/** 带年龄与旗标的 state */
function aged(career: number, seniority: number, age: number, alloc = allocation) {
    return produce(withCareer(career, seniority, alloc), draft => {
        draft.props.current.age = age
    })
}

describe('3.7 第 4 层 转型与跌落', () => {
    test('目录派生：7 个节点 / 4 个自创概率入口，账本覆盖全部', () => {
        const all = careerKinds.flatMap(k => k.setbacks ?? [])
        expect(all.length).toBe(7)
        expect(Object.keys(careerSetbackLedger).length).toBe(7)
        expect(careerSetbackEvents.length).toBe(4)
        expect(careerSetbackWeights.size).toBe(4)
        for (const e of careerSetbackEvents) {
            expect(careerSetbackWeights.get(e.id)).toBeGreaterThan(0)
            expect(events.get(e.id)?.chance).toBeDefined()
        }
        // 原版挂账节点不生成事件，词条一个字不动
        for (const id of [11172, 10473, 53511]) {
            expect(careerSetbackEvents.some(e => e.id === id)).toBe(false)
            expect(careerSetbackLedger[id]).toBeDefined()
        }
    })

    test('原版挂账：11172 创业失败 → 家底清空、资历归零、档位保留（原版写明继续创业）', () => {
        const before = events.get(11172)!.event
        const r = trigger(11172, withCareer(2, 5), freshProfile())
        expect(before).toBe('你创业失败。')
        expect(r.state.flags.get('F_CAREER')).toBe(2)
        expect(r.state.flags.get('F_SENIORITY')).toBe(1)
        expect(r.state.flags.get('F_CASH')).toBe(-40)
        expect(r.state.flags.get('F_HEALTH')).toBe(6)
    })

    test('原版挂账：10473 工厂倒闭 → 失业归零档，付出现金与健康债', () => {
        const r = trigger(10473, withCareer(6, 4), freshProfile())
        expect(r.state.flags.get('F_CAREER')).toBe(0)
        expect(r.state.flags.get('F_SENIORITY')).toBe(0)
        expect(r.state.flags.get('F_CASH')).toBe(-15)
        expect(r.state.flags.get('F_HEALTH')).toBe(3)
    })

    test('原版挂账：53511 开除党籍 → 身份与资历清零（已有判刑→出狱收尾，不重造）', () => {
        const r = trigger(53511, withCareer(3, 6), freshProfile())
        expect(r.state.flags.get('F_CAREER')).toBe(0)
        expect(r.state.flags.get('F_SENIORITY')).toBe(0)
        expect(r.state.flags.get('F_CASH')).toBe(-50)
    })

    test('自创入口命中后写四本账：被裁 53906 跨档生效（打工人 / 名企）', () => {
        for (const from of [1, 5]) {
            const r = trigger(53906, withCareer(from, 3), freshProfile())
            expect(r.state.flags.get('F_CAREER')).toBe(0)
            expect(r.state.flags.get('F_SENIORITY')).toBe(0)
            expect(r.state.flags.get('F_CASH')).toBe(-30)
            expect(r.state.flags.get('F_HEALTH')).toBe(8)
        }
    })

    test('中年危机 53907 不换档，只掉资历（career=-1 哨兵）', () => {
        const r = trigger(53907, withCareer(4, 5), freshProfile())
        expect(r.state.flags.get('F_CAREER')).toBe(4)
        expect(r.state.flags.get('F_SENIORITY')).toBe(4)
        expect(r.state.flags.get('F_HEALTH')).toBe(10)
    })

    test('概率固定不读属性：智力 1 与 15 的命中结果一致（守世界法则二）', () => {
        const gate = (alloc: typeof allocation) => gateEventChance(
            [[53906, 1]],
            aged(1, 3, 40, alloc),
            freshProfile(),
            () => 99, // 99 大于 8%，判不通过——不掷出属性差
        )
        const poor = gate({ ...allocation, intelligence: 1, money: 1 })
        const rich = gate({ ...allocation, intelligence: 15, money: 15 })
        expect(poor.candidates.length).toBe(0)
        expect(rich.candidates.length).toBe(0)

        // 掷出 0 则两人都通过，概率与属性无关
        const pass = (alloc: typeof allocation) => gateEventChance(
            [[53906, 1]], aged(1, 3, 40, alloc), freshProfile(), () => 0,
        ).candidates.length
        expect(pass({ ...allocation, intelligence: 1 })).toBe(1)
        expect(pass({ ...allocation, intelligence: 15 })).toBe(1)
    })

    test('概率入口一生一次：exclude 自动写自身 EVT', () => {
        // 每个入口的门槛不同，按目录里的 include 造各自能进池的状态
        const eligible = (id: number) => {
            const career = id === 53908 ? 2 : id === 53909 ? 4 : 1
            const base = aged(career, 3, 40)
            return produce(base, draft => {
                if (id === 53908) draft.events.add(11172)
            })
        }
        for (const e of careerSetbackEvents) {
            expect(e.exclude).toBe(`EVT?[${e.id}]`)
            expect(check(e.id, eligible(e.id), freshProfile())).toBe(true)
            const s = produce(eligible(e.id), draft => { draft.events.add(e.id) })
            expect(check(e.id, s, freshProfile())).toBe(false)
        }
    })

    test('叙事互斥：被裁后原岗位日常 / 升迁退场，已有映射不变', () => {
        expect(careerSetbackSuppression[53906]).toEqual([11147, 10746, 10747])
        const s = produce(aged(1, 3, 40), draft => { draft.events.add(53906) })
        expect(check(11147, s, freshProfile())).toBe(false)
        // 既有映射仍在：开除党籍继续屏蔽体制内升迁链
        expect(careerSetbackSuppression[53511]).toBeUndefined()
        const expelled = produce(aged(3, 3, 40), draft => { draft.events.add(53511) })
        expect(check(53502, expelled, freshProfile())).toBe(false)
    })

    test('转行后旧档不能按旧资历晋升（F_CAREER 档位守卫）', () => {
        const first = careerPromotionLedger[11147]![0]!
        expect(first.condition).toContain('F_CAREER=1')
        // 资历够、能力够，但已转公务员档 → 打工人晋升条件不成立
        const s = withCareer(3, 5, { ...allocation, intelligence: 10 })
        const r = trigger(11147, s, freshProfile())
        expect(r.triggers).not.toContain(53894)
    })

    test('横向接口：每个跌落节点都写 F_CASH 与 F_HEALTH', () => {
        for (const [id, entry] of Object.entries(careerSetbackLedger)) {
            expect(typeof entry.cash, `${id} 必须写 F_CASH`).toBe('number')
            expect(typeof entry.health, `${id} 必须写 F_HEALTH`).toBe('number')
        }
    })

    test('0.0b 可扩展性：往目录加一条跌落节点，四样下游全部自动派生', () => {
        const extra = {
            id: 9, name: '测试职业', entryEvents: [99990],
            setbacks: [{
                id: 59990, fromCareers: [9] as const,
                text: '测试跌落。', grade: 1 as const,
                include: 'AGE>=30&F_CAREER=9', chance: 5, weight: 99,
                career: 0, cash: -1, health: 2, seniority: 'reset' as const,
                suppress: [99991],
            }],
        }
        const kinds = [...careerKinds, extra]
        const ledger = buildCareerSetbackLedger(kinds)
        const evts = buildCareerSetbackEvents(kinds)
        const weights = buildCareerSetbackWeights(kinds)
        const suppression = buildCareerSetbackSuppression(kinds)
        expect(ledger[59990]).toEqual({ career: 0, cash: -1, health: 2, seniority: 'reset' })
        expect(evts.find(e => e.id === 59990)?.chance).toBe(5)
        expect(weights.get(59990)).toBe(99)
        expect(suppression[59990]).toEqual([99991])
    })
})
