import { expect, test, describe } from 'bun:test'
import { enableMapSet, produce } from 'immer'
import {
    F_HONEY, HONEY_18_MALE, HONEY_18_FEMALE, HONEY_DAO_CHARM, HONEY_DAO_UNION,
    HONEY_ENTER, AchievementOpportunity as Ao,
} from '@remake/data'
import { exclude } from './game'
import { createState } from './state'
import { trigger as etr } from './event'
import { trigger as atr } from './achievement'
enableMapSet()

const profile = {
    times: 0,
    talents: new Set<number>([]),
    achievements: new Set<number>([]),
    events: new Set<number>([]),
}
const allocation = { charm: 5, intelligence: 5, strength: 5, money: 5, spirit: 5 }

describe('合欢传承端到端（天赋门 / 采补账本 / 挡劫目录）', () => {
    test('9333 与 1048 双向互斥，原版 1048 一字未改', () => {
        expect(exclude(9333, [1048])).toBe(1048)
        expect(exclude(1048, [9333])).toBe(9333)
    })

    test('18 岁两版按出生性别分流，各自写采补计数与入门属性', () => {
        const m = etr(HONEY_18_MALE, createState(allocation, [9333]), profile)
        expect(m.state.flags.get(F_HONEY)).toBe(1)
        expect(m.state.props.current.strength).toBe(8)
        expect(m.state.props.current.intelligence).toBe(8)
        const f = etr(HONEY_18_FEMALE, createState(allocation, [9333]), profile)
        expect(f.state.flags.get(F_HONEY)).toBe(1)
        expect(f.state.props.current.charm).toBe(9)
    })

    test('采补计数随人间骨架累加，百人斩成就按 F_HONEY>=100 自动发放', () => {
        let s = createState(allocation, [9333])
        for (let i = 0; i < 50; i++) s = etr(54057, s, profile).state
        expect(s.flags.get(F_HONEY)).toBe(100)
        const ar = atr(Ao.Trajectory, s, profile)
        expect(ar.triggers).toContain(1129)
    })

    test('悟得魅惑大道+合欢大道后，挡劫目录让 10391 一路走到 10409 原版飞升', () => {
        const s = createState(allocation, [9333])
        const prepared = produce(s, draft => {
            draft.events.add(HONEY_DAO_CHARM)
            draft.events.add(HONEY_DAO_UNION)
            draft.events.add(HONEY_ENTER)
        })
        const r = etr(10391, prepared, profile)
        expect(r.triggers).toContain(10409)
        for (let id = 10391; id <= 10409; id++) {
            expect(r.state.events.has(id)).toBe(true)
        }
        const ar = atr(Ao.Trajectory, r.state, profile)
        expect(ar.triggers).toContain(1130)
    })

    test('未悟两大道时原版劫节点照旧：10391 进不去 10392，STR 不足照旧死亡', () => {
        const s = createState(allocation, [9333])
        expect(etr(10391, s, profile).triggers).toEqual([10391])
        const low = createState(allocation, [9333])
        expect(etr(10392, low, profile).triggers).toContain(10000)
    })

    test('普通局（无 9333）零感知：同状态触发 10392 与原版完全一致', () => {
        const s = createState(allocation)
        const r = etr(10392, s, profile)
        expect(r.triggers).toContain(10000)
        expect(r.state.flags.size).toBe(0)
    })
})
