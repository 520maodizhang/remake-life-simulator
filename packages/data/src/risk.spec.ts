import { expect, test, describe } from 'bun:test'
import events from '../dist/event'
import achievementMap from '../dist/achievement'
import { extendedEvents, extendedAchievements } from './extensions'
import {
    riskCatalog, riskEvents, riskEventWeights, riskAchievements,
    buildRiskEvents, buildRiskEventWeights, buildRiskAchievements,
    validateRiskEvents,
} from './risk'
import { flavorTracks, FLAVOR_TRACK_IDS, validateFlavorTracks } from './tracks'

describe('风险轨道目录（唯一真相源）', () => {
    test('目录覆盖全部轨道类型，risk 间隔 7 且非关系轨', () => {
        expect(Object.keys(flavorTracks).sort()).toEqual([...FLAVOR_TRACK_IDS].sort())
        expect(validateFlavorTracks()).toEqual([])
        expect(flavorTracks.risk.interval).toBe(7)
        expect(flavorTracks.risk.relation).toBeUndefined()
        // 7 与 2/3/4/5 互质，不与任何稀有轨同年叠加
        for (const step of [2, 3, 4, 5]) {
            expect(7 % step).not.toBe(0)
        }
    })

    test('目录自检拦下非法间隔与重复亲情账本键', () => {
        const bad = {
            ...flavorTracks,
            risk: { label: '风险', interval: 0 },
            cash: { label: '收支', interval: 1, relation: { flag: 'F_REL_PARENT', init: 3 } },
        }
        const issues = validateFlavorTracks(bad)
        expect(issues.join(' ')).toContain('轨道 risk 间隔非法')
        expect(issues.join(' ')).toContain('亲情账本键撞车')
    })
})

describe('风险事件目录', () => {
    test('目录与全部派生物逐条一致', () => {
        expect(validateRiskEvents()).toEqual([])
        expect(riskEvents).toEqual(buildRiskEvents())
        expect(riskEventWeights).toEqual(buildRiskEventWeights())
        expect(riskAchievements).toEqual(buildRiskAchievements())
        const expectedEvents = riskCatalog.reduce((n, d) => n + 1 + (d.outcomes?.length ?? 0), 0)
        expect(riskEvents.length).toBe(expectedEvents)
        expect(riskAchievements.length).toBe(riskCatalog.length)
    })

    test('派生的事件全在 risk 轨，固定概率、一生一次、只写既有账本', () => {
        for (const d of riskCatalog) {
            const e = riskEvents.find(x => x.id === d.id)!
            expect(e.flavor).toBe('risk')
            expect(e.event).toBe(d.text)
            expect(e.include).toBe(d.include)
            expect(e.chance).toBe(d.chance)
            expect(e.exclude).toBe(`EVT?[${d.id}]`)
            expect(e.effect?.flags?.F_CASH ?? 0).toBe(d.cash)
            expect(e.effect?.flags?.F_HEALTH ?? 0).toBe(d.health)
            expect(e.effect?.flags?.F_CAREER).toBeUndefined()
            expect(e.effect?.flags?.F_SENIORITY).toBeUndefined()
            expect(riskEventWeights.get(d.id)).toBe(d.weight)
            expect(extendedEvents.find(x => x.id === d.id)).toEqual(e)
            // 结果互斥分支：只指向本目录声明的结果子事件，份额之和 <= 100
            if (d.outcomes) {
                expect(e.branch?.length).toBe(d.outcomes.length)
                expect(e.branch?.every(b => b.group === `riskOutcome${d.id}`)).toBe(true)
                expect(e.branch!.reduce((n, b) => n + (b.chance ?? 0), 0)).toBeLessThanOrEqual(100)
                for (const o of d.outcomes) {
                    const child = riskEvents.find(x => x.id === o.id)!
                    expect(child.flavor).toBe('risk')
                    expect(child.NoRandom).toBe(true)
                    expect(child.include).toBe(`EVT?[${d.id}]`)
                    expect(child.effect?.flags?.F_CASH ?? 0).toBe(o.cash)
                    expect(child.effect?.flags?.F_HEALTH ?? 0).toBe(o.health)
                    expect(extendedEvents.find(x => x.id === o.id)).toEqual(child)
                }
            } else {
                expect(e.branch).toBeUndefined()
            }
        }
    })

    test('派生的成就条件只认 EVT，文案不照抄事件原文', () => {
        for (const d of riskCatalog) {
            const a = riskAchievements.find(x => x.id === d.achievement.id)!
            expect(a.condition).toBe(`EVT?[${d.id}]`)
            expect(a.name).toBe(d.achievement.name)
            expect(a.description).toBe(d.achievement.description)
            expect(a.description.includes(d.text)).toBe(false)
        }
    })

    test('自检拦撞号、与既有 ID 冲突、概率读属性、账本越界、上行收益、份额超额、照抄原文', () => {
        const base = riskCatalog[0]!
        const dup = [base, { ...base }]
        expect(validateRiskEvents(dup).join(' ')).toContain('撞号')

        const conflict = validateRiskEvents([base], new Set([base.id]), new Set([base.achievement.id]))
        expect(conflict.join(' ')).toContain('与既有事件冲突')
        expect(conflict.join(' ')).toContain('与既有成就冲突')

        const badAttr = validateRiskEvents([{ ...base, include: 'AGE>=18&INT>=7' }])
        expect(badAttr.join(' ')).toContain('条件读个人属性')

        const badChance = validateRiskEvents([{ ...base, chance: 101 }])
        expect(badChance.join(' ')).toContain('概率非法')

        const badCash = validateRiskEvents([{ ...base, cash: -200 }])
        expect(badCash.join(' ')).toContain('cash 越界')

        const gain = validateRiskEvents([{ ...base, cash: 10 }])
        expect(gain.join(' ')).toContain('只能带来下行代价')

        const badShare = validateRiskEvents([{
            ...base,
            outcomes: [
                { id: 53930, text: '结果一', grade: 1, chance: 70, cash: -30, health: 0 },
                { id: 53931, text: '结果二', grade: 0, chance: 50, cash: 0, health: 0 },
            ],
        }])
        expect(badShare.join(' ')).toContain('结果份额合计超过 100')

        const copy = validateRiskEvents([{
            ...base,
            achievement: { ...base.achievement, description: base.text },
        }])
        expect(copy.join(' ')).toContain('照抄事件原文')
    })

    test('全部风险事件与成就未与原版 ID 冲突，且已并入事件库',
        () => {
            // 不依赖 data/index.ts 的顶层合并副作用，显式合并原版与扩展两份数据源
            const eventIds = new Set<number>([
                ...events.keys(),
                ...extendedEvents.map(e => e.id),
            ])
            const achievementIds = new Set<number>([
                ...achievementMap.keys(),
                ...extendedAchievements.map(a => a.id),
            ])
            for (const d of riskCatalog) {
                expect(eventIds.has(d.id)).toBe(true)
                expect(extendedEvents.find(e => e.id === d.id)?.event).toBe(d.text)
                expect(achievementIds.has(d.achievement.id)).toBe(true)
                for (const o of d.outcomes ?? []) {
                    expect(eventIds.has(o.id)).toBe(true)
                }
            }
        })
})
