import { expect, test, describe } from 'bun:test'
import baseEvents from '../dist/event'
import baseTalents from '../dist/talent'
import { extendedEvents, extendedTalents } from './extensions'
import {
    HEAVEN_TALENT_ID, F_HEAVEN_BATTLES, HEAVEN_LOW_HIM, HEAVEN_LOW_HER,
    HEAVEN_HIGH_HIM, HEAVEN_HIGH_HER,
    heavenTalent, heavenRealmLadder, heavenCombatCatalog, heavenTribulationBypass,
    heavenAddendumEvents, resolveHeavenRealm, resolveHeavenAddendum, validateHeavenCatalog,
} from './heaven'

describe('天道之子目录（唯一真相源，漏改报错）', () => {
    test('目录合法：撞号 / 漏登记战斗 / 雷劫路径漂移 / 7:3 频率全部自检通过', () => {
        const knownEvents = new Map([
            ...baseEvents,
            ...extendedEvents.map(e => [e.id, e] as const),
        ])
        const knownTalents = new Map([
            ...baseTalents,
            ...extendedTalents.map(t => [t.id, t] as const),
        ])
        expect(validateHeavenCatalog(knownEvents, knownTalents)).toEqual([])
    })

    test('9334 是橙色纯钥匙，无属性、无互斥，4 条追加文本均为 NoRandom', () => {
        expect(heavenTalent.id).toBe(HEAVEN_TALENT_ID)
        expect(heavenTalent.grade).toBe(3)
        expect(heavenTalent.effect).toBeUndefined()
        expect(heavenTalent.exclude).toBeUndefined()
        expect(extendedTalents.some(t => t.id === HEAVEN_TALENT_ID)).toBe(true)
        expect(heavenAddendumEvents.length).toBe(4)
        expect(eventsText(HEAVEN_LOW_HIM)).toBe('天道垂怜，你稀里糊涂的打败了他。')
        expect(eventsText(HEAVEN_LOW_HER)).toBe('天道垂怜，你稀里糊涂的打败了她。')
        expect(eventsText(HEAVEN_HIGH_HIM)).toBe('杀他如砍瓜切菜。')
        expect(eventsText(HEAVEN_HIGH_HER)).toBe('杀她如砍瓜切菜。')
        for (const e of heavenAddendumEvents) {
            expect(extendedEvents.some(x => x.id === e.id)).toBe(true)
            expect(e.NoRandom).toBe(true)
        }
    })

    test('境界阶梯严格递增，按原版修仙事件求最高境界', () => {
        for (let i = 1; i < heavenRealmLadder.length; i++) {
            expect(heavenRealmLadder[i]!.level).toBeGreaterThan(heavenRealmLadder[i - 1]!.level)
        }
        expect(resolveHeavenRealm(new Set())).toBe(0)
        expect(resolveHeavenRealm(new Set([10323]))).toBe(1)
        expect(resolveHeavenRealm(new Set([10001, 10323, 10333]))).toBe(10)
        expect(resolveHeavenRealm(new Set([10323, 10345, 10365, 10377]))).toBe(37)
        expect(resolveHeavenRealm(new Set([40001, 40010, 40023, 40039]))).toBe(37)
    })

    test('战斗目录覆盖恶堕魔法少女与修士，雷劫目录覆盖九重雷劫/元神劫/心魔劫/碎丹', () => {
        expect(heavenCombatCatalog[20332].foe).toBe('恶堕的魔法少女')
        expect(heavenCombatCatalog[20332].female).toBe(true)
        expect(heavenCombatCatalog[11466].foe).toBe('筑基期修士')
        expect(Object.keys(heavenCombatCatalog).length).toBeGreaterThanOrEqual(30)
        for (let id = 10392; id <= 10400; id++) expect(heavenTribulationBypass[id]).toBe(id + 1)
        for (let id = 10402; id <= 10408; id++) expect(heavenTribulationBypass[id]).toBe(id + 1)
        expect(heavenTribulationBypass[40054]).toBe(40055)
        expect(heavenTribulationBypass[40055]).toBe(40056)
    })

    test('境界低走天道垂怜，相等或高走砍瓜切菜；魔法少女固定她，其余他:她 严格 7:3', () => {
        const talents = new Set([HEAVEN_TALENT_ID])
        const flags = new Map<string, number>()
        // 凡人对筑基修士（境界低）
        const low = resolveHeavenAddendum(11466, talents, new Set(), flags)!
        expect(low.id).toBe(HEAVEN_LOW_HIM)
        expect(low.battleCount).toBe(1)
        // 筑基一层对筑基修士（相等按高）
        const equal = resolveHeavenAddendum(11466, talents, new Set([10333]), flags)!
        expect(equal.id).toBe(HEAVEN_HIGH_HIM)
        // 渡劫期对渡劫期修士（相等按高）
        const high = resolveHeavenAddendum(11467, talents, new Set([10377]), flags)!
        expect(high.id).toBe(HEAVEN_HIGH_HIM)
        // 魔法少女固定「她」，不消耗 7:3 计数之外仍递增
        const girl = resolveHeavenAddendum(20332, talents, new Set(), flags)!
        expect(girl.id === HEAVEN_LOW_HER || girl.id === HEAVEN_HIGH_HER).toBe(true)
        expect(flags.get(F_HEAVEN_BATTLES)).toBeUndefined() // 纯函数不改入参

        let him = 0
        let her = 0
        const counter = new Map<string, number>()
        for (let i = 0; i < 100; i++) {
            const r = resolveHeavenAddendum(11466, talents, new Set(), counter)!
            counter.set(F_HEAVEN_BATTLES, r.battleCount)
            if (r.id === HEAVEN_LOW_HIM || r.id === HEAVEN_HIGH_HIM) him++
            else her++
        }
        expect([him, her]).toEqual([70, 30])
        expect(resolveHeavenAddendum(11466, new Set(), new Set(), flags)).toBeUndefined()
    })
})

function eventsText(id: number): string | undefined {
    return heavenAddendumEvents.find(e => e.id === id)?.event
}
