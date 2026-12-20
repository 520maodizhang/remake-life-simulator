import { expect, test, describe } from 'bun:test'
import {
    careerPromotionLedger, careerKinds, careerPromotionEvents,
    buildCareerPromotionLedger, buildCareerPromotionEvents,
    events,
} from '@remake/data'
import { enableMapSet } from 'immer'
import { createState } from './state'
import { trigger } from './event'
enableMapSet()

const alloc = (int: number, chr: number, str = 5, mny = 5) => ({
    charm: chr, intelligence: int, strength: str, money: mny, spirit: 5,
})
const freshProfile = () => ({
    times: 0,
    talents: new Set<number>([]),
    achievements: new Set<number>([]),
    events: new Set<number>([]),
})

/** 造一个已进某职业档、资历为指定值的 state */
function withCareer(career: number, seniority: number, allocObj = alloc(8, 8)) {
    const s = createState(allocObj)
    return {
        ...s,
        flags: new Map([...s.flags, ['F_CAREER', career], ['F_SENIORITY', seniority]] as const) as typeof s.flags,
    }
}

describe('3.7 第 3 层 阶段晋升', () => {
    test('目录派生：12 条晋升结果事件 + 21 个宿主，结果事件本身不是宿主', () => {
        expect(careerPromotionEvents.length).toBe(12)
        expect(Object.keys(careerPromotionLedger).length).toBe(21)
        const resultIds = new Set(careerPromotionEvents.map(e => e.id))
        for (const id of resultIds) {
            expect(careerPromotionLedger[id]).toBeUndefined()
        }
    })

    test('资历达标 + 能力达标 → 自动晋升，写 F_CASH / F_HEALTH（打工人 53894）', () => {
        const s = withCareer(1, 2, alloc(8, 8)) // INT>=6 命中
        const r = trigger(11147, s, freshProfile()) // 打工人日常=宿主，结算 +1 资历
        expect(r.triggers).toContain(53894)
        expect(r.state.flags.get('F_CASH')).toBe(15)
        expect(r.state.flags.get('F_HEALTH')).toBe(6)
    })

    test('资历不够 → 不晋升（宿主仍结算资历，但不触发结果事件）', () => {
        const s = withCareer(1, 0, alloc(8, 8)) // 宿主 +1 后资历=1，门槛 2 不够
        const r = trigger(11147, s, freshProfile())
        expect(r.triggers).not.toContain(53894)
        expect(r.state.flags.get('F_CASH')).toBeUndefined()
    })

    test('能力不够 → 不晋升（资历够但 INT<6，且不能越级升第二级）', () => {
        const s = withCareer(1, 5, alloc(3, 8)) // 资历远超两级门槛，但 INT=3 < 6
        const r = trigger(11147, s, freshProfile())
        expect(r.triggers).not.toContain(53894)
        expect(r.triggers).not.toContain(53895) // 第一级没升，第二级也不能越级
        expect(r.state.flags.get('F_CASH')).toBeUndefined()
    })

    test('不掷骰：同状态连跑两次结果完全一致', () => {
        const s = withCareer(1, 2, alloc(8, 8))
        const a = trigger(11147, s, freshProfile())
        const b = trigger(11147, s, freshProfile())
        expect(a.triggers).toEqual(b.triggers)
        expect([...a.state.flags].sort()).toEqual([...b.state.flags].sort())
    })

    test('一生一次：结果事件触发过就不再升（EVT 去重）', () => {
        const profile = freshProfile()
        let s = withCareer(1, 2, alloc(8, 8))
        const first = trigger(11147, s, profile)
        expect(first.triggers).toContain(53894)
        // 把第一次的结果带回 profile 的 events（模拟引擎把触发事件写进档案）
        for (const id of first.triggers) profile.events.add(id)
        s = { ...first.state, events: new Set([...first.state.events, 53894]) as typeof s.events }
        const second = trigger(11147, s, profile)
        expect(second.triggers).not.toContain(53894)
    })

    test('逐级晋升：一次宿主结算最多升一级（不会连升两级）', () => {
        const s = withCareer(1, 5, alloc(9, 9)) // 资历远超两级门槛
        const r = trigger(11147, s, freshProfile())
        expect(r.triggers).toContain(53894)
        expect(r.triggers).not.toContain(53895) // 第二级留到下次宿主触发
    })

    test('跨职业：公务员走自己的阶梯（53898），不串到打工人的 53894', () => {
        const s = withCareer(3, 2, alloc(8, 8)) // INT>=6 命中公务员第一级
        const r = trigger(11164, s, freshProfile()) // 铁饭碗=公务员宿主
        expect(r.triggers).toContain(53898)
        expect(r.triggers).not.toContain(53894)
    })

    test('无职业的局零感知：普通事件不写晋升账本', () => {
        const r = trigger(10000, createState(alloc(5, 5)), freshProfile()) // 你死了
        expect(r.state.flags.has('F_CASH')).toBe(false)
        expect(r.state.flags.has('F_HEALTH')).toBe(false)
    })

    test('结果事件 NoRandom，不进随机池', () => {
        for (const e of careerPromotionEvents) {
            expect(e.NoRandom).toBe(true)
            expect(events.get(e.id)?.NoRandom).toBe(true)
        }
    })

    test('0.0b 可扩展性：往目录加一条职业 → 宿主表与结果事件自动派生', () => {
        const extra = {
            id: 99, name: '测试职业', entryEvents: [99990],
            promotion: [{
                seniority: 2, ability: 'INT>=7', resultEvent: 59990,
                resultText: '测试。', resultGrade: 1 as const, cash: 10, health: 5,
            }],
        }
        const kinds = [...careerKinds, extra]
        const ledger = buildCareerPromotionLedger(kinds)
        const evts = buildCareerPromotionEvents(kinds)
        expect(ledger[99990]).toEqual([{ condition: 'F_CAREER=99&F_SENIORITY>=2&INT>=7', resultEvent: 59990 }])
        // 第二级条件串自动带上前一级 EVT 要求（逐级晋升）
        const twoLevel = buildCareerPromotionLedger([{
            id: 99, name: '测试', entryEvents: [99990],
            promotion: [
                { seniority: 2, ability: 'INT>=7', resultEvent: 59990, resultText: 'a', resultGrade: 1 as const, cash: 10, health: 5 },
                { seniority: 3, ability: 'CHR>=7', resultEvent: 59991, resultText: 'b', resultGrade: 1 as const, cash: 10, health: 5 },
            ],
        }])
        expect(twoLevel[99990]![1]!.condition).toBe('F_CAREER=99&F_SENIORITY>=3&CHR>=7&EVT?[59990]')
        expect(evts.find(e => e.id === 59990)?.effect?.flags).toEqual({ F_CASH: 10, F_HEALTH: 5, F_SENIORITY: 1 })
    })
})
