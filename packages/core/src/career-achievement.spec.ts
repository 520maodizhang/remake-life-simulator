import { expect, test, describe } from 'bun:test'
import {
    achievements, careerAchievements, careerGlobalAchievements,
    buildCareerAchievementReuses, careerKinds,
    AchievementOpportunity as Ao,
} from '@remake/data'
import { enableMapSet, produce } from 'immer'
import { createState } from './state'
import { trigger as eventTrigger } from './event'
import { trigger as achievementTrigger } from './achievement'
enableMapSet()

const lowAbility = { charm: 1, intelligence: 1, strength: 1, money: 1, spirit: 5 }
const freshProfile = () => ({
    times: 0,
    talents: new Set<number>([]),
    achievements: new Set<number>([]),
    events: new Set<number>([]),
})

/** 触发一个事件后，再跑一次「人生经历中」的成就判定 */
function runEvent(eventId: number, state = createState(lowAbility)) {
    const profile = freshProfile()
    const after = eventTrigger(eventId, state, profile).state
    return achievementTrigger(Ao.Trajectory, after, profile)
}

describe('3.7 第 5 层 成就 / 图鉴收口', () => {
    test('图鉴已合并全部职业成就与复用成就', () => {
        // 3.11 合并层统一把自创成就稀有度降一档（g0 不变），让原版 g2/g3 独占最高两档
        for (const a of careerAchievements) {
            expect(achievements.get(a.id)).toEqual(a.grade > 0 ? { ...a, grade: a.grade - 1 } : a)
        }
        for (const r of buildCareerAchievementReuses(careerKinds)) {
            expect(achievements.has(r.reuse)).toBe(true)
        }
        expect(careerGlobalAchievements.length).toBe(5)
    })

    test('入口节点：自创与复用原版成就都能被触发', () => {
        expect(runEvent(11123).triggers).toContain(1077) // 打卡
        expect(runEvent(11124).triggers).toContain(1078) // 自己干
        expect(runEvent(11127).triggers).toContain(204)  // 为公（原版复用）
        expect(runEvent(11155).triggers).toContain(1079) // 进组
        expect(runEvent(10737).triggers).toContain(1080) // 大厂
        expect(runEvent(10468).triggers).toContain(1081) // 进厂
        expect(runEvent(53890).triggers).toContain(1082) // 将就
    })

    test('晋升 12 级：每级都有对应证据成就', () => {
        const map: Record<number, number> = {
            53894: 1083, 53895: 1084,
            53896: 1085, 53897: 1086,
            53898: 1087, 53899: 1088,
            53900: 1089, 53901: 1090,
            53902: 1091, 53903: 1092,
            53904: 1093, 53905: 1094,
        }
        for (const [eventId, achId] of Object.entries(map)) {
            expect(runEvent(Number(eventId)).triggers, `事件 ${eventId} 应解锁成就 ${achId}`).toContain(achId)
        }
    })

    test('跌落节点：自创证据与复用原版成就都到位', () => {
        expect(runEvent(53906).triggers).toContain(1095) // 名单
        expect(runEvent(53907).triggers).toContain(1096) // 忽然
        expect(runEvent(53908).triggers).toContain(1097) // 没人劝了
        expect(runEvent(53909).triggers).toContain(1098) // 撤组
        expect(runEvent(11172).triggers).toContain(206)  // 从头再来（原版复用）
        expect(runEvent(10473).triggers).toContain(169)  // 江南皮革厂（原版复用）
        expect(runEvent(53511).triggers).toContain(982)  // 除名（既有扩展复用）
    })

    test('生涯成就：资历里程碑与跌后重起', () => {
        const senior = produce(createState(lowAbility), draft => {
            draft.flags.set('F_SENIORITY', 4)
        })
        expect(achievementTrigger(Ao.Trajectory, senior, freshProfile()).triggers).toContain(1099)

        // 先被裁，再在新档重新落脚 → 「又坐稳了」
        const afterSetback = eventTrigger(53906, createState(lowAbility), freshProfile()).state
        const recovered = produce(afterSetback, draft => {
            draft.flags.set('F_SENIORITY', 1)
        })
        expect(achievementTrigger(Ao.Trajectory, recovered, freshProfile()).triggers).toContain(1100)
    })

    test('成就层零副作用：不写 flags、不改变人生事件流', () => {
        const s = createState(lowAbility)
        const profile = freshProfile()
        const after = eventTrigger(11123, s, profile).state
        const ar = achievementTrigger(Ao.Trajectory, after, profile)
        expect(ar.state.flags).toEqual(after.flags)
        expect(ar.state.events).toEqual(after.events)
        expect(ar.triggers).toContain(1077)
    })
})
