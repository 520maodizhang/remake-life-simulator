import { expect, test, describe } from 'bun:test'
import events from '../dist/event'
import achievementMap from '../dist/achievement'
import { extendedEvents, extendedAchievements } from './extensions'
import {
    attributeForkCatalog, attributeForkEvents, attributeForkEventWeights, attributeForkAchievements,
    buildAttributeForkEvents, buildAttributeForkEventWeights, buildAttributeForkAchievements,
    validateAttributeForks,
} from './branch'

describe('属性分叉目录（唯一真相源）', () => {
    test('目录与全部派生物逐条一致', () => {
        expect(validateAttributeForks()).toEqual([])
        expect(attributeForkEvents).toEqual(buildAttributeForkEvents())
        expect(attributeForkEventWeights).toEqual(buildAttributeForkEventWeights())
        expect(attributeForkAchievements).toEqual(buildAttributeForkAchievements())
        const expected = attributeForkCatalog.reduce((n, d) => n + 1 + d.branches.length, 0)
        expect(attributeForkEvents.length).toBe(expected)
        expect(attributeForkEventWeights.size).toBe(attributeForkCatalog.length)
    })

    test('入口进池不读属性、不填概率，分支末条必为兜底', () => {
        for (const d of attributeForkCatalog) {
            const e = attributeForkEvents.find(x => x.id === d.id)!
            expect(e.event).toBe(d.text)
            expect(e.include).toBe(d.include)
            expect(e.exclude).toBe(`EVT?[${d.id}]`)
            expect(e.chance).toBeUndefined()
            expect(e.chanceBy).toBeUndefined()
            expect(e.branch?.length).toBe(d.branches.length)
            expect(e.branch?.at(-1)?.condition).toBe('AGE>=0')
            expect(e.branch!.slice(0, -1).every(b => b.chance === undefined && b.group === undefined)).toBe(true)
            expect(attributeForkEventWeights.get(d.id)).toBe(d.weight)
            expect(extendedEvents.find(x => x.id === d.id)).toEqual(e)
            d.branches.forEach((b, i) => {
                expect(e.branch![i]!.event).toBe(b.id)
                expect(e.branch![i]!.condition).toBe(b.condition)
                const child = attributeForkEvents.find(x => x.id === b.id)!
                expect(child.NoRandom).toBe(true)
                expect(child.event).toBe(b.text)
                expect(child.include).toBe(`EVT?[${d.id}]`)
                expect(child.exclude).toBe(`EVT?[${b.id}]`)
                expect(child.effect?.flags?.F_CAREER).toBeUndefined()
                expect(extendedEvents.find(x => x.id === b.id)).toEqual(child)
            })
        }
    })

    test('派生成就条件只认分支 EVT，文案不照抄事件原文', () => {
        for (const d of attributeForkCatalog) {
            for (const b of d.branches) {
                if (!b.achievement) continue
                const a = attributeForkAchievements.find(x => x.id === b.achievement!.id)!
                expect(a.condition).toBe(`EVT?[${b.id}]`)
                expect(a.name).toBe(b.achievement.name)
                expect(a.description).toBe(b.achievement.description)
                expect(a.description.includes(b.text)).toBe(false)
                expect(a.description.includes(d.text)).toBe(false)
            }
        }
    })

    test('自检拦撞号、与既有冲突、入口读属性、缺兜底、分支不读属性、账本越界、照抄原文', () => {
        const base = attributeForkCatalog[0]!
        expect(validateAttributeForks([base, { ...base }]).join(' ')).toContain('撞号')
        const conflict = validateAttributeForks([base], new Set([base.id]), new Set([1121]))
        expect(conflict.join(' ')).toContain('与既有事件冲突')
        expect(conflict.join(' ')).toContain('与既有成就冲突')
        expect(validateAttributeForks([{ ...base, include: 'AGE>=18&INT>=7' }]).join(' '))
            .toContain('进池条件读个人属性')
        const noFallback = [{ ...base, branches: base.branches.slice(0, -1) }]
        expect(validateAttributeForks(noFallback).join(' ')).toContain('末条必须是兜底')
        const noAttr = [{
            ...base,
            branches: [
                { ...base.branches[0]!, condition: 'AGE>=18' },
                base.branches.at(-1)!,
            ],
        }]
        expect(validateAttributeForks(noAttr).join(' ')).toContain('条件必须读个人属性')
        const badFlag = [{
            ...base,
            branches: [
                { ...base.branches[0]!, effect: { flags: { F_CAREER: 1 } } },
                base.branches.at(-1)!,
            ],
        }]
        expect(validateAttributeForks(badFlag as any).join(' ')).toContain('越界写账')
        const copy = [{
            ...base,
            branches: [
                { ...base.branches[0]!, achievement: { id: 1121, name: '抄', description: base.branches[0]!.text, grade: 0 } },
                base.branches.at(-1)!,
            ],
        }]
        expect(validateAttributeForks(copy).join(' ')).toContain('照抄事件原文')
    })

    test('全部入口、结果、成就未与原版冲突，且已并入事件库', () => {
        // 显式合并原版 + 扩展，避免 CI 下的模块加载顺序依赖
        const eventIds = new Set<number>([...events.keys(), ...extendedEvents.map(e => e.id)])
        const achievementIds = new Set<number>([
            ...achievementMap.keys(),
            ...extendedAchievements.map(a => a.id),
        ])
        for (const e of attributeForkEvents) expect(eventIds.has(e.id)).toBe(true)
        for (const a of attributeForkAchievements) expect(achievementIds.has(a.id)).toBe(true)
    })
})
