import { expect, test, describe } from 'bun:test'
import events from '../dist/event'
import achievementMap from '../dist/achievement'
import { extendedEvents, extendedAchievements } from './extensions'
import {
    externalCatalog, externalEvents, externalEventWeights, externalAchievements,
    buildExternalEvents, buildExternalEventWeights, buildExternalAchievements,
    validateExternalEvents,
} from './external'
import { flavorTracks, FLAVOR_TRACK_IDS, validateFlavorTracks } from './tracks'

describe('轨道目录（唯一真相源）', () => {
    test('目录覆盖全部轨道类型，间隔与亲情账本合法', () => {
        expect(Object.keys(flavorTracks).sort()).toEqual([...FLAVOR_TRACK_IDS].sort())
        expect(validateFlavorTracks()).toEqual([])
        expect(flavorTracks.era.interval).toBe(5)
        expect(flavorTracks.era.relation).toBeUndefined()
    })

    test('目录自检拦下非法间隔与重复亲情账本键', () => {
        const bad = {
            ...flavorTracks,
            era: { label: '时代', interval: 0 },
            cash: { label: '收支', interval: 1, relation: { flag: 'F_REL_PARENT', init: 3 } },
        }
        const issues = validateFlavorTracks(bad)
        expect(issues.join(' ')).toContain('轨道 era 间隔非法')
        expect(issues.join(' ')).toContain('亲情账本键撞车')
    })
})

describe('外部事件目录', () => {
    test('目录与全部派生物逐条一致', () => {
        expect(validateExternalEvents()).toEqual([])
        expect(externalEvents).toEqual(buildExternalEvents())
        expect(externalEventWeights).toEqual(buildExternalEventWeights())
        expect(externalAchievements).toEqual(buildExternalAchievements())
        expect(externalEvents.length).toBe(externalCatalog.length)
        expect(externalAchievements.length).toBe(externalCatalog.length)
    })

    test('派生的事件全在 era 轨，固定概率、一生一次、只写既有账本', () => {
        for (const d of externalCatalog) {
            const e = externalEvents.find(x => x.id === d.id)!
            expect(e.flavor).toBe('era')
            expect(e.event).toBe(d.text)
            expect(e.include).toBe(d.include)
            expect(e.chance).toBe(d.chance)
            expect(e.exclude).toBe(`EVT?[${d.id}]`)
            expect(e.effect?.flags?.F_CASH ?? 0).toBe(d.cash)
            expect(e.effect?.flags?.F_HEALTH ?? 0).toBe(d.health)
            expect(e.effect?.flags?.F_CAREER).toBeUndefined()
            expect(e.effect?.flags?.F_SENIORITY).toBeUndefined()
            expect(externalEventWeights.get(d.id)).toBe(d.weight)
            expect(extendedEvents.find(x => x.id === d.id)).toEqual(e)
        }
    })

    test('派生的成就条件只认 EVT，文案不照抄事件原文', () => {
        for (const d of externalCatalog) {
            const a = externalAchievements.find(x => x.id === d.achievement.id)!
            expect(a.condition).toBe(`EVT?[${d.id}]`)
            expect(a.name).toBe(d.achievement.name)
            expect(a.description).toBe(d.achievement.description)
            expect(a.description.includes(d.text)).toBe(false)
        }
    })

    test('自检拦撞号、与既有 ID 冲突、概率读个人属性、账本越界、照抄原文', () => {
        const base = externalCatalog[0]!
        const dup = [base, { ...base }]
        expect(validateExternalEvents(dup).join(' ')).toContain('撞号')

        const conflict = validateExternalEvents([base], new Set([base.id]), new Set([base.achievement.id]))
        expect(conflict.join(' ')).toContain('与既有事件冲突')
        expect(conflict.join(' ')).toContain('与既有成就冲突')

        const badAttr = validateExternalEvents([{ ...base, include: 'AGE>=18&INT>=7' }])
        expect(badAttr.join(' ')).toContain('条件读个人属性')

        const badChance = validateExternalEvents([{ ...base, chance: 101 }])
        expect(badChance.join(' ')).toContain('概率非法')

        const badCash = validateExternalEvents([{ ...base, cash: 200 }])
        expect(badCash.join(' ')).toContain('cash 越界')

        const copy = validateExternalEvents([{
            ...base,
            achievement: { ...base.achievement, description: base.text },
        }])
        expect(copy.join(' ')).toContain('照抄事件原文')
    })

    test('全部外部事件与成就未与原版 ID 冲突，且已并入事件库', () => {
        // 不依赖 data/index.ts 的顶层合并副作用：显式合并原版与扩展两份数据源，
        // 否则 CI 下测试文件单独加载时 dist Map 还未被扩展填充（第 4/5 层同类坑）。
        const eventIds = new Set<number>([
            ...events.keys(),
            ...extendedEvents.map(e => e.id),
        ])
        const achievementIds = new Set<number>([
            ...achievementMap.keys(),
            ...extendedAchievements.map(a => a.id),
        ])
        for (const d of externalCatalog) {
            expect(eventIds.has(d.id)).toBe(true)
            expect(extendedEvents.find(e => e.id === d.id)?.event).toBe(d.text)
            expect(achievementIds.has(d.achievement.id)).toBe(true)
        }
    })
})
