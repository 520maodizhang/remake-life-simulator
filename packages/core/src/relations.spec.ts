import { expect, test, describe } from 'bun:test'
import { events, extendedEventWeights, FLAVOR_TRACK_IDS, externalCatalog, riskCatalog, incomeBonusEvents, type Event } from '@remake/data'
import { seedRandom } from '@remake/vitex'
import { createState } from './state'
import { trigger } from './event'
import {
    advanceRelations,
    scanMilestone,
    createRelationLedger,
    settleLedgers,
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

/** 造一个指定年龄、带若干 EVT 旗标的状态；money 可覆盖默认家境 */
const stateAt = (age: number, evts: number[], money = 3) => {
    let s = baseState()
    s = produce(s, draft => {
        draft.props.current.age = age
        draft.props.current.money = money
        for (const id of evts) draft.events.add(id)
    })
    return s
}

/** 用 fake 事件包装，测量风味逻辑（真实词条已注册在 events 里） */
const runAt = (age: number, evts: number[], seed: string, money = 3) => {
    const state = stateAt(age, evts, money)
    const ledger = createRelationLedger()
    // 四流齐备：概率闸门与时序闸门都吃独立种子，同种子才能完全复现
    //（era / risk 轨带固定 chance，缺 chanceRng 会退化到 Math.random）
    return advanceRelations(
        state, profile, ledger, seedRandom(seed + ':flavor'),
        (id, s, rng) => trigger(id, s, profile, rng),
        seedRandom(seed + ':chance'), new Map(state.chanceMemory),
        seedRandom(seed + ':timing'), new Map(state.timeMemory),
    )
}

describe('3.5 社会关系：三代风味轨道', () => {
    test('风味事件都带 flavor 标记，分属轨道目录里的全部轨道', () => {
        const flavored = [...events.values()].filter(e => e.flavor)
        // 老五轨 54 条（三代 14 + cash 8 + health 25 + 其余）不变，era / risk / 身份津贴由目录派生
        const riskEventCount = riskCatalog.reduce((n, d) => n + 1 + (d.outcomes?.length ?? 0), 0)
        expect(flavored.length).toBe(54 + incomeBonusEvents.length + externalCatalog.length + riskEventCount)
        const tracks = new Set(flavored.map(e => e.flavor))
        expect([...tracks].sort()).toEqual([...FLAVOR_TRACK_IDS].sort())
        expect(flavored.filter(e => e.flavor === 'era').length).toBe(externalCatalog.length)
        expect(flavored.filter(e => e.flavor === 'risk').length).toBe(riskEventCount)
        // 新红线：原版吸毒 / 癌症全部不跨轨，文本、数值、年龄权重、即死分支一字不动
        for (const id of [10217, 10220, 10221, 10222, 10803, 11305, 10290, 11306]) {
            expect(events.get(id)?.flavor).toBeUndefined()
        }
        expect(events.get(10217)?.event).toBe('被同学骗沾染毒品。')
    })

    test('各轨按自己的间隔到期，10 岁不抽 parent / sibling 轨', () => {
        const r = runAt(10, [10009], 'flavor-interval')
        const flavors = new Set(r.events.map(id => events.get(id)!.flavor))
        expect(flavors.has('parent')).toBe(false)
        expect(flavors.has('sibling')).toBe(false)
    })

    test('风味一生只出现一次：怀抱哄睡触发后不再来第二遍', () => {
        const first = runAt(3, [10009], 'flavor-once-first')
        expect(first.events).toContain(53801)
        // 3 岁触发后把年龄推到 6 岁再抽：53801 的年龄区间仍满足，但 EVT 里已经有了。
        const older = produce(first.state, draft => {
            draft.props.current.age = 6
        })
        const second = advanceRelations(older, profile, first.ledger, seedRandom('flavor-once-second'),
            (id, s, rng) => trigger(id, s, profile, rng))
        expect(second.events).not.toContain(53801)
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
        // 子女轨 2 年一次，用 22 岁（偶数），避开其他轨同年的候选竞争
        const r = runAt(22, [10009, 10268], 'flavor-child')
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
        // 家境给足，专门验 53806 的死亡停轨不是靠 MNY 门槛挡掉的
        const r = runAt(48, [10009, 10125, 10126], 'flavor-parent-dead', 10)
        // 父母死亡旗标命中，53801~53807 的 EVT! 全挡；53808 遗产另算
        const parentDaily = [53801, 53802, 53803, 53804, 53805, 53806, 53807]
        expect(r.events.some(id => parentDaily.includes(id))).toBe(false)
    })

    test('家境门槛：富人不再省吃俭用，穷人不包大红包', () => {
        const rich = runAt(18, [10009], 'flavor-rich', 8)
        expect(rich.events).not.toContain(53803)
        const poor = runAt(30, [10012], 'flavor-poor', -2)
        expect(poor.events).not.toContain(53825)
    })

    test('风味事件保留完整 effect：遗产走 F_CASH 账本、悲伤减快乐', () => {
        const r = runAt(48, [10009, 10125, 10126], 'flavor-inherit')
        // 53808 父母遗产 F_CASH+30 SPR-3；母亲 10126 父亲 10125 都在死亡全集
        expect(r.events).toContain(53808)
        // 遗产给 30 点 F_CASH，不直接写 MNY；同一轮其他轨可能另抽到账本词条，
        // 所以遗产本身的 effect 单独 trigger 验证，不受同轮抽取干扰。
        const solo = trigger(53808, stateAt(48, [10009, 10125, 10126]), profile, seedRandom('solo-inherit'))
        expect(solo.state.flags.get('F_CASH')).toBe(30)
        expect(solo.state.props.current.money).toBe(3)
        expect(solo.state.props.current.spirit).toBe(5 - 3)
        // 兑现验证：30 点账本 → 1 点家境，账本清零。
        let s = stateAt(48, [10009, 10125, 10126])
        s = produce(s, draft => { draft.flags.set('F_CASH', 30) })
        const settled = settleLedgers(s)
        expect(settled.state.props.current.money).toBe(3 + 1)
        expect(settled.state.flags.get('F_CASH')).toBe(0)
        expect(settled.notes.join('')).toContain('收支账本')
    })

    test('健康债每满 6 兑 −1 体质，不足 6 留在账本滚存', () => {
        let s = baseState()
        s = produce(s, draft => {
            draft.flags.set('F_HEALTH', 13)
        })
        const settled = settleLedgers(s)
        // 13 点 → 兑 2 次共 −2 STR，余 1 点滚存
        expect(settled.state.props.current.strength).toBe(2 - 2)
        expect(settled.state.flags.get('F_HEALTH')).toBe(1)
        expect(settled.notes.join('')).toContain('健康账本')
    })

    test('账本兑现留一手：本轮新写入的部分不参与本轮兑现', () => {
        let s = baseState()
        s = produce(s, draft => {
            draft.flags.set('F_HEALTH', 7) // 上一轮 3 点 + 本轮新写 4 点
        })
        // cap=3：只按上一轮的 3 点结算（不足 6 → 不兑），7 点全留下等下一轮
        const settled = settleLedgers(s, 0, 3)
        expect(settled.state.props.current.strength).toBe(2)
        expect(settled.state.flags.get('F_HEALTH')).toBe(7)
    })

    test('收支账本可正可负：负债满 30 扣 1 家境', () => {
        let s = baseState()
        s = produce(s, draft => {
            draft.flags.set('F_CASH', -35)
        })
        const settled = settleLedgers(s)
        expect(settled.state.props.current.money).toBe(3 - 1)
        expect(settled.state.flags.get('F_CASH')).toBe(-5)
    })

    test('老局零账本：兑现不移动任何属性', () => {
        const settled = settleLedgers(baseState())
        expect(settled.state.props).toEqual(baseState().props)
        expect(settled.notes).toHaveLength(0)
    })

    test('原版吸毒/癌症全部留主线：不跨轨、不进 health 风味池', () => {
        // 2026-12-12 新红线：原版事件不许跨轨，健康轨的吸毒/癌症内容全改成自创词条。
        const originals = [10217, 10220, 10221, 10222, 10803, 11305, 10290, 11306]
        for (const id of originals) {
            expect(events.get(id)?.flavor).toBeUndefined()
            expect(events.get(id)?.delay).toBeUndefined()
            expect(events.get(id)?.chance).toBeUndefined()
        }
        const picks = new Set<number>()
        for (let i = 0; i < 40; i++) {
            runAt(45 + (i % 3), [10009], `no-relocate-${i}`).events.forEach(id => picks.add(id))
        }
        expect(originals.some(id => picks.has(id))).toBe(false)
    })

    test('独立随机流：同一年龄多条候选时，不同种子抽到不同风味', () => {
        // 18 岁上轨有两条候选：53803 砸锅供读(要求 MNY<3) / 53804 吵架摔门(非联系)
        const picks = new Set<number>()
        for (let i = 0; i < 40; i++) {
            const r = runAt(18, [10009], `seed-flavor-${i}`, 1)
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

describe('早发现线：体检钥匙 → 跨年化疗链 → 康复/晚期', () => {
    test('治疗步骤一年一步走 health 轨，不占主线位也不再同年级联', () => {
        // 入口与结果事件仍是一生一次的 NoRandom；中间治疗步骤改为逐年进池
        for (const id of [53847, 53851, 53852]) {
            expect(events.get(id)?.NoRandom).toBe(true)
        }
        for (const id of [53848, 53849, 53850]) {
            expect(events.get(id)?.NoRandom).not.toBe(true)
            expect(events.get(id)?.flavor).toBe('health')
            expect(extendedEventWeights.get(id)!).toBeGreaterThan(10)
        }
        for (const id of [53853, 53857, 53861, 53865, 53869]) {
            expect(events.get(id)?.flavor).toBe('health')
            expect(events.get(id)?.NoRandom).not.toBe(true)
        }
        // 确诊只由 53846 的 15% branch 触发，不再同年级联化疗
        expect(events.get(53847)?.branch).toBeUndefined()
    })

    test('体检埋 F_CHECKUP 旗标并扣 F_CASH 支出', () => {
        // 传固定 chanceRng 使 15% 分支判定可复现；这里取不触发后续种子的值。
        const s = stateAt(30, [])
        const r = trigger(53846, s, profile, seedRandom('checkup-only'))
        expect(r.triggers[0]).toBe(53846)
        expect(r.state.flags.get('F_CHECKUP')).toBe(1)
        expect(r.state.flags.get('F_CASH')!).toBeLessThanOrEqual(-12)
        // 确诊当年不再连出化疗
        expect(r.triggers).not.toContain(53848)
    })

    test('化疗链走到底：逐年推进，康复与晚期互斥，晚期接原版死亡事件', () => {
        // 每年只推进一格，最后在 53850 的互斥组里分康复 / 晚期。
        const outcomes = new Set<string>()
        for (let i = 0; i < 200; i++) {
            let s = produce(stateAt(30 + i * 10, [53846]), draft => {
                draft.flags.set('F_CHECKUP', 1)
            })
            const step = (id: number) => {
                const r = trigger(id, s, profile, seedRandom(`cancer-${i}-${id}`))
                s = r.state
                return r.triggers
            }
            expect(step(53847)).toEqual([53847])
            expect(step(53848)).toEqual([53848])
            expect(step(53849)).toEqual([53849])
            const last = step(53850)
            const late = last.includes(53852)
            const cured = last.includes(53851)
            expect(late && cured).toBe(false)
            if (late) {
                outcomes.add('late')
                expect(last).toContain(10000)
            }
            if (cured) outcomes.add('cured')
        }
        expect([...outcomes].sort()).toEqual(['cured', 'late'])
    })

    test('概率不读个人属性：体质高/低的人康复率一致', () => {
        const curedRate = (strength: number) => {
            let cured = 0
            for (let i = 0; i < 300; i++) {
                let s = baseState()
                s = produce(s, draft => {
                    draft.props.current.strength = strength
                    draft.props.current.money = 5
                    draft.events.add(53846)
                    draft.flags.set('F_CHECKUP', 1)
                })
                const r = trigger(53850, s, profile, seedRandom(`attr-${strength}-${i}`))
                if (r.triggers.includes(53851)) cured++
            }
            return cured / 300
        }
        expect(curedRate(2)).toBe(curedRate(15))
    })
})

describe('3.6 癌种线 / 独立节奏 / 复查年费', () => {
    test('男女癌种按原版出生旗标分流，不另造性别状态', () => {
        // 原版 10001 男孩 / 10002 女孩 / 10110 无性 / 10111 双性，
        // 恋爱线把 10110/10111 并入双方，癌种照抄这个写法。
        for (const id of [53853, 53857]) {
            const inc = events.get(id)!.include!
            expect(inc).toContain('10002')
            expect(inc).not.toContain('10001')
        }
        for (const id of [53861, 53865]) {
            const inc = events.get(id)!.include!
            expect(inc).toContain('10001')
            expect(inc).not.toContain('10002')
        }
        for (const id of [53853, 53857, 53861, 53865]) {
            expect(events.get(id)!.include).toContain('10110')
            expect(events.get(id)!.include).toContain('10111')
        }
    })

    test('体检者康复率明显更高：95% vs 60%，概率只读行为旗标', () => {
        const cured = (checkup: number) => {
            let n = 0
            for (let i = 0; i < 400; i++) {
                let s = stateAt(50, [53869])
                s = produce(s, draft => { draft.flags.set('F_CHECKUP', checkup) })
                const r = trigger(53869, s, profile, seedRandom(`outcome-${checkup}-${i}`))
                if (r.triggers.includes(53870)) n++
            }
            return n / 400
        }
        const withCheckup = cured(1)
        const withoutCheckup = cured(0)
        expect(withCheckup).toBeGreaterThan(0.88)
        expect(withoutCheckup).toBeGreaterThan(0.5)
        expect(withoutCheckup).toBeLessThan(0.7)
        expect(withCheckup - withoutCheckup).toBeGreaterThan(0.2)
    })

    test('治疗有真实支出，治愈后复查费按年扣且远小于治疗费', () => {
        const treated = trigger(53854, stateAt(35, [53853]), profile)
        expect(treated.state.flags.get('F_CASH')).toBe(-22)
        const cured = trigger(53870, stateAt(35, [53869]), profile)
        expect(cured.state.flags.get('F_FOLLOWUP')).toBe(1)

        // 1 岁：cash/health 轨每年到期；带复查旗标的人账本每年少 1 点
        const withFlag = stateAt(1, [])
        const flagged = produce(withFlag, draft => { draft.flags.set('F_FOLLOWUP', 1) })
        const r = advanceRelations(flagged, profile, createRelationLedger(), seedRandom('fee-1'),
            (id, s, rng) => trigger(id, s, profile, rng))
        expect(r.state.flags.get('F_CASH')!).toBeLessThanOrEqual(-1)
        // 无旗标的人不扣复查费
        const plain = advanceRelations(withFlag, profile, createRelationLedger(), seedRandom('fee-2'),
            (id, s, rng) => trigger(id, s, profile, rng))
        expect(plain.state.flags.get('F_CASH') ?? 0).toBeGreaterThan(-1)
    })

    test('每轨独立节奏：收支/健康每年，父母 3 年、子女 2 年、兄弟 4 年', () => {
        // 10 岁：父母轨不到期（10%3≠0），子女轨到期（10%2=0）
        const at10 = runAt(10, [10009], 'interval-parent')
        expect(at10.events.some(id => [53801, 53802, 53803, 53804].includes(id))).toBe(false)
        // 12 岁：父母轨到期（12%3=0）
        const at12 = runAt(12, [10009], 'interval-parent-12')
        expect(at12.events.some(id => [53801, 53802, 53803, 53804].includes(id))).toBe(true)
    })
})
