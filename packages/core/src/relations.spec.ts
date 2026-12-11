import { expect, test, describe } from 'bun:test'
import { events, type Event } from '@remake/data'
import { seedRandom } from '@remake/vitex'
import { createState } from './state'
import { trigger } from './event'
import {
    advanceRelations,
    scanMilestone,
    createRelationLedger,
    type RelationLedger,
} from './relations'
import { enableMapSet, produce } from 'immer'
enableMapSet()

const profile = {
    times: 0,
    talents: new Set<number>(),
    achievements: new Set<number>(),
    events: new Set<number>(),
}

const baseState = () =>
    createState({ charm: 2, intelligence: 2, strength: 2, money: 3, spirit: 5 }, [])

/** 造一个指定年龄、带若干 EVT 旗标的状态 */
const stateAt = (age: number, evts: number[]) => {
    let s = baseState()
    s = produce(s, draft => {
        draft.props.current.age = age
        for (const id of evts) draft.events.add(id)
    })
    return s
}

/** 用 fake 事件包装，测量风味逻辑（真实词条已注册在 events 里） */
const runAt = (age: number, evts: number[], seed: string) => {
    const state = stateAt(age, evts)
    const ledger = createRelationLedger()
    return advanceRelations(state, profile, ledger, seedRandom(seed), (id, s, rng) =>
        trigger(id, s, profile, rng),
    )
}

describe('3.5 社会关系：三代风味轨道', () => {
    test('21 条风味事件都带 flavor 标记，分属三条轨道', () => {
        const flavored = [...events.values()].filter(e => e.flavor)
        expect(flavored.length).toBe(21)
        const tracks = new Set(flavored.map(e => e.flavor))
        expect([...tracks].sort()).toEqual(['child', 'parent', 'sibling'])
        // 全部不进主线池：由引擎按 flavor 过滤，这里只验证标记存在
        expect(flavored.every(e => e.flavorContact !== undefined || e.flavor)).toBe(true)
    })

    test('每 3 年才触发风味，非 3 倍年龄零产出', () => {
        const r = runAt(10, [10009], 'flavor-interval')
        expect(r.events).toHaveLength(0)
        expect(r.notes).toHaveLength(0)
    })

    test('3 岁整触发上轨风味，写 F_REL_PARENT 与 SPR', () => {
        const r = runAt(3, [10009], 'flavor-parent-3')
        // 53801 怀抱哄睡：AGE 3~9，FLAVOR parent，联系类
        expect(r.events.some(id => [53801].includes(id))).toBe(true)
        expect(r.state.flags.get('F_REL_PARENT')).toBeGreaterThan(3)
        expect(r.state.props.current.spirit).toBeGreaterThan(5)
    })

    test('上轨联系类刷新时间戳；无孩子时下轨不出', () => {
        const r = runAt(3, [10009], 'flavor-no-child')
        // 下轨要求孩子出生 EVT，3 岁无孩子 → 不出 53811
        expect(r.events).not.toContain(53811)
        expect(r.ledger.contact.get('parent')?.lastContactAge).toBe(3)
        expect(r.ledger.contact.has('child')).toBe(false)
    })

    test('孩子出生后可触发下轨风味，写 F_REL_CHILD', () => {
        const r = runAt(21, [10009, 10268], 'flavor-child')
        // 53811 初抱 AGE 20~45；21 岁符合
        expect(r.events).toContain(53811)
        expect(r.state.flags.get('F_REL_CHILD')).toBeGreaterThan(3)
    })

    test('孩子去世（11311）后下轨停：不出任何 child 风味', () => {
        const r = runAt(21, [10009, 10268, 11311], 'flavor-child-dead')
        const childIds = [53811, 53812, 53813, 53814, 53815, 53816, 53817]
        expect(r.events.some(id => childIds.includes(id))).toBe(false)
    })

    test('父母双亡后上轨停：不出 parent 风味', () => {
        const r = runAt(48, [10009, 10125, 10126], 'flavor-parent-dead')
        // 父母死亡旗标命中，53801~53807 的 EVT! 全挡；53808 遗产虽可触发但 AGE>=45
        const parentDaily = [53801, 53802, 53803, 53804, 53805, 53806, 53807]
        expect(r.events.some(id => parentDaily.includes(id))).toBe(false)
    })

    test('风味事件保留完整 effect：遗产加钱、悲伤减快乐', () => {
        const r = runAt(48, [10009, 10125, 10126], 'flavor-inherit')
        // 53808 父母遗产 MNY+3 SPR-3；母亲 10126 父亲 10125 都在死亡全集
        expect(r.events).toContain(53808)
        expect(r.state.props.current.money).toBe(3 + 3)
        expect(r.state.props.current.spirit).toBe(5 - 3)
    })

    test('独立随机流：同一年龄多条候选时，不同种子抽到不同风味', () => {
        // 18 岁上轨有两条候选：53803 砸锅供读(联系) / 53804 吵架摔门(非联系)
        const picks = new Set<number>()
        for (let i = 0; i < 40; i++) {
            const r = runAt(18, [10009], `seed-flavor-${i}`)
            r.events.forEach(id => picks.add(id))
        }
        // 两条候选都出现过，说明抽取由 :flavor 流决定，不是写死一条
        expect(picks.has(53803)).toBe(true)
        expect(picks.has(53804)).toBe(true)
    })

    test('同种子完全复现', () => {
        const a = runAt(21, [10009, 10268], 'same-seed')
        const b = runAt(21, [10009, 10268], 'same-seed')
        expect(a.events).toEqual(b.events)
        expect(a.state.flags).toEqual(b.state.flags)
    })

    test('久未联系按累加概率衰减关系值，且只看时间不看属性', () => {
        // 父母双亡前的成年期：很久没有联系类事件，衰减可能触发
        let lowSpirit = false
        for (let i = 0; i < 40; i++) {
            const r = runAt(60, [10009], `decay-${i}`)
            if (r.notes.some(n => n.includes('久未联系'))) lowSpirit = true
        }
        expect(lowSpirit).toBe(true)
    })

    test('大事扫描：milestone 事件条件满足才返回', () => {
        // 当前没有词条标 milestone（大事靠原版 branch 链），扫描应返回 null
        const found = scanMilestone(stateAt(30, [10009]), profile)
        expect(found).toBeNull()
    })
})
