import { expect, test, describe } from 'bun:test'
import baseEvents from '../dist/event'
import baseTalents from '../dist/talent'
import baseAchievements from '../dist/achievement'
import { extendedEvents, extendedEventWeights, extendedTalents, extendedAchievements } from './extensions'
import { cultivationCompatibleEvents } from './cultivation'
import {
    HONEY_TALENT_ID, HONEY_18_MALE, HONEY_18_FEMALE,
    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_TRIAL, HONEY_BYPASS_CONDITION,
    HONEY_DEATH_GUARD, HONEY_EXCLUSIVE_ANCHORS, HONEY_EXCLUSIVE_ALLOWED,
    honeymoonEvents, honeymoonEventWeights, honeymoonLedger, honeymoonCompatibleEvents,
    honeymoonTalent, honeymoonAchievements, honeymoonBypass,
    inHoneymoonExclusive, isHoneymoonExclusiveBlocked,
    validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
} from './honeymoon'

describe('合欢传承目录（唯一真相源，漏改报错）', () => {
    test('当前目录合法：撞号 / 挡劫映射 / 账本 / 天赋门全部自检通过', () => {
        expect(validateHoneymoonCatalog(
            new Map(baseEvents),
            new Set(baseTalents.keys()),
            new Set(baseAchievements.keys()),
        )).toEqual([])
    })

    test('48 条事件、权重、账本、修仙白名单全部从 specs 派生且并入事件库', () => {
        expect(honeymoonEvents.length).toBe(48)
        for (const e of honeymoonEvents) {
            expect(extendedEvents.some(x => x.id === e.id)).toBe(true)
            expect(extendedEventWeights.get(e.id)).toBe(honeymoonEventWeights.get(e.id))
            expect(honeymoonCompatibleEvents).toContain(e.id)
            expect(cultivationCompatibleEvents).toContain(e.id)
        }
        expect(extendedTalents.some(t => t.id === HONEY_TALENT_ID)).toBe(true)
        for (const a of honeymoonAchievements) {
            expect(extendedAchievements.some(x => x.id === a.id)).toBe(true)
        }
        expect(Object.keys(honeymoonLedger).length).toBeGreaterThan(20)
        expect(honeymoonAchievements.length).toBe(2)
    })

    test('18 岁两版固定 18 岁、按出生旗标互斥、大事强制触发', () => {
        const m = honeymoonEvents.find(e => e.id === HONEY_18_MALE)!
        const f = honeymoonEvents.find(e => e.id === HONEY_18_FEMALE)!
        expect(m.milestone).toBe(true)
        expect(f.milestone).toBe(true)
        expect(m.include).toContain('AGE>=18&AGE<19')
        expect(f.include).toContain('AGE>=18&AGE<19')
        expect(m.include).toContain('EVT?[10001,10111]')
        expect(f.include).toContain('EVT?[10002,10110,10111]')
        expect(m.include).toContain(`EVT![${HONEY_18_MALE},${HONEY_18_FEMALE}]`)
        expect(f.include).toContain(`EVT![${HONEY_18_MALE},${HONEY_18_FEMALE}]`)
        expect(honeymoonLedger[HONEY_18_MALE]).toBe(1)
        expect(honeymoonLedger[HONEY_18_FEMALE]).toBe(1)
        expect(m.effect?.flags).toBeUndefined()
    })

    test('量纲分层：人间照练气/锻体 STR+1~2，上界照排出杂质 STR+5；插入清单带 cooldown', () => {
        const earth = honeymoonEvents.filter(e => e.id >= 54057 && e.id <= 54070)
        const earthInsert = honeymoonEvents.filter(e => e.id >= 54071 && e.id <= 54079)
        const upper = honeymoonEvents.filter(e => e.id >= 54080 && e.id <= 54087)
        const upperInsert = honeymoonEvents.filter(e => e.id >= 54088 && e.id <= 54096)
        expect(earth.length).toBe(14)
        expect(earthInsert.length).toBe(9)
        expect(upper.length).toBe(8)
        expect(upperInsert.length).toBe(9)
        for (const e of earth) expect(e.effect?.STR).toBeLessThanOrEqual(2)
        for (const e of earthInsert) {
            expect(e.effect?.STR).toBeLessThanOrEqual(3)
            expect(e.cooldown).toBeGreaterThan(0)
            expect(e.event).not.toContain('EVT?[')
        }
        for (const e of upper) expect(e.effect?.STR).toBe(5)
        for (const e of upperInsert) {
            expect(e.effect?.STR).toBeGreaterThanOrEqual(5)
            expect(e.cooldown).toBeGreaterThan(0)
        }
        for (const e of [...earth, ...earthInsert, ...upper, ...upperInsert]) {
            expect(e.chance).toBeUndefined()
            expect(e.include).toContain('TLT?[9333]')
        }
    })

    test('两条大道 / 100 岁上界入口 / 500 岁原版雷劫：条件与挡劫门一致', () => {
        const charm = honeymoonEvents.find(e => e.id === HONEY_DAO_CHARM)!
        const union = honeymoonEvents.find(e => e.id === HONEY_DAO_UNION)!
        const enter = honeymoonEvents.find(e => e.id === HONEY_ENTER)!
        const trial = honeymoonEvents.find(e => e.id === HONEY_TRIAL)!
        expect(charm.include).toContain('F_HONEY>=60')
        expect(union.include).toContain('F_HONEY>=100')
        expect(union.include).toContain(`EVT?[${HONEY_DAO_CHARM}]`)
        expect(enter.milestone).toBe(true)
        expect(enter.branch).toBeUndefined()
        expect(enter.include).toContain('AGE>=100&AGE<101')
        expect(trial.milestone).toBe(true)
        expect(trial.include).toContain('AGE>=500&AGE<501')
        expect(trial.branch?.[0]?.event).toBe(10391)
        expect(HONEY_BYPASS_CONDITION).toBe('TLT?[9333]&EVT?[54097,54098]')
    })

    test('18 岁入门后独占白名单 + 死亡封死：只放行本线与两大道后的原版 10391', () => {
        for (const e of honeymoonEvents) expect(e.include).toContain(HONEY_DEATH_GUARD)
        expect(HONEY_EXCLUSIVE_ALLOWED.length).toBe(honeymoonEvents.length + 1)
        expect(HONEY_EXCLUSIVE_ALLOWED).toContain(10391)
        const entered = new Set([HONEY_18_MALE])
        expect(inHoneymoonExclusive(entered)).toBe(true)
        expect(inHoneymoonExclusive(new Set())).toBe(false)
        expect(isHoneymoonExclusiveBlocked(11123, entered)).toBe(true) // 原版打工
        expect(isHoneymoonExclusiveBlocked(53831, entered)).toBe(true) // 收支风味
        expect(isHoneymoonExclusiveBlocked(54057, entered)).toBe(false) // 本线
        expect(isHoneymoonExclusiveBlocked(10391, entered)).toBe(true) // 未悟两大道不放渡劫
        const bothDao = new Set([HONEY_18_MALE, HONEY_DAO_CHARM, HONEY_DAO_UNION])
        expect(isHoneymoonExclusiveBlocked(10391, bothDao)).toBe(false) // 悟得后放行
        expect(isHoneymoonExclusiveBlocked(11123, bothDao)).toBe(true)
    })

    test('挡劫目录覆盖 10391~10408 共 18 个原版劫节点，且与原版 branch 成功分支完全一致', () => {
        expect(Object.keys(honeymoonBypass).length).toBe(18)
        for (const [src, dst] of Object.entries(honeymoonBypass)) {
            const orig = baseEvents.get(Number(src))!
            expect(orig.branch?.[0]?.event).toBe(dst)
        }
        expect(honeymoonBypass[10408]).toBe(10409)
    })

    test('上界两条核心双修词条存在且权重最高', () => {
        const union = honeymoonEvents.find(e => e.event === '合体双修' && e.id === 54101)!
        const hunt = honeymoonEvents.find(e => e.event === '四处寻找上好的炉鼎和自己双修')!
        expect(union).toBeDefined()
        expect(hunt).toBeDefined()
        expect(honeymoonEventWeights.get(54101)).toBe(3000)
        expect(honeymoonEventWeights.get(54102)).toBe(2800)
        for (const e of honeymoonEvents) {
            if (e.id === 54101 || e.id === 54102 || e.id === HONEY_ENTER) continue
            if (e.include?.includes('AGE>=100&EVT?[54099]'))
                expect(honeymoonEventWeights.get(e.id)!).toBeLessThan(2800)
        }
    })

    test('{A/B/C} 变量按出生性别取异性对象，其余组确定性不掷骰', () => {
        expect(genderFromEvents(new Set([10001]))).toBe('male')
        expect(genderFromEvents(new Set([10002]))).toBe('female')
        expect(genderFromEvents(new Set())).toBe('other')
        expect(resolveHoneymoonText('{她/他}', 'female', 54061, 30)).toBe('他')
        expect(resolveHoneymoonText('{她/他}', 'male', 54061, 30)).toBe('她')
        expect(resolveHoneymoonText('{女人肚皮上/男人怀里}', 'male', 54065, 30)).toBe('女人肚皮上')
        expect(resolveHoneymoonText('{女人肚皮上/男人怀里}', 'female', 54065, 30)).toBe('男人怀里')
        expect(resolveHoneymoonText('{肏了很多女人/勾引了很多男人}', 'male', 54067, 30)).toBe('肏了很多女人')
        expect(resolveHoneymoonText('{肏了很多女人/勾引了很多男人}', 'female', 54067, 30)).toBe('勾引了很多男人')
        expect(resolveHoneymoonText('{集团老板/富家少爷}', 'female', 54075, 30)).toBe('富家少爷')
        expect(resolveHoneymoonText('{女老板/男老板}把一条{皮带/领带}丢在桌上', 'male', 54073, 30))
            .toContain('女老板')
        expect(resolveHoneymoonText('你第一次和自己的妻子双修,感觉自己并不是很喜欢妻子', 'female', 54070, 30))
            .toContain('丈夫')
        const a = resolveHoneymoonText('{尚可/非凡/国色天香}', 'female', 54071, 42)
        const b = resolveHoneymoonText('{尚可/非凡/国色天香}', 'female', 54071, 42)
        expect(a).toBe(b)
        expect(['尚可', '非凡', '国色天香']).toContain(a)
    })

    test('自检护栏拦下撞号、挡劫映射漂移、漏挂 9333', () => {
        const base = new Map(baseEvents)
        const original = base.get(10392)!
        base.set(10392, { ...original, branch: [{ condition: 'STR>1100', event: 99999 }] })
        expect(validateHoneymoonCatalog(base).some(s => s.includes('挡劫映射 10392'))).toBe(true)
        expect(honeymoonTalent.exclude).toContain(1048)
    })
})
