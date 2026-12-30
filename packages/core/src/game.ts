import type { Achievement, Event, Talent } from '@remake/data'
import {
    ages, events as eventMap, AchievementOpportunity as Ao,
    isCultivationBlocked, isHoneymoonExclusiveBlocked,
} from '@remake/data'
import type { GameState, ProfileState } from './state'
import { createState, nextProfile, propsEffect } from './state'
import { summary as stateSummary } from './state'
import type { ReplacementResult, AdditionalPoints } from './talent'
import { pull, exclude, replacement, additionalPoints } from './talent'
import { trigger as ttr } from './talent'
import { trigger as atr } from './achievement'
import { trigger as etr, check as ec } from './event'
import { gateEventChance, chanceNote } from './chance'
import { gateEventTiming, isTimeJumpEvent, type TimingLedger } from './timing'
import {
    advanceRelations,
    scanMilestone,
    type RelationLedger,
} from './relations'
import type { RNG } from '@remake/vitex'
import { pickWeight } from '@remake/vitex'
import { produce, enableMapSet } from 'immer'
enableMapSet()

export interface TriggerResult<T> {
    state: GameState
    triggers: T[]
    /** 概率化 v1 的日志原因；没有 chance 的事件不产生 */
    notes?: string[]
}
export interface PickResult {
    talents: ReplacementResult
    additionalPoints: AdditionalPoints
}
export function pick(talents: Iterable<Talent['id']>, rng?: RNG): PickResult {
    const r = replacement(talents, rng)
    const ap = additionalPoints(r.talents)
    return { talents: r, additionalPoints: ap }
}

export interface StartResult {
    state: GameState
    achievements: Achievement['id'][]
}
export function start(
    profile: ProfileState,
    ...args: Parameters<typeof createState>
): StartResult {
    const state = createState(...args)
    const ar = atr(Ao.Start, state, profile)
    return { state: ar.state, achievements: ar.triggers }
}
export interface NextResult {
    state: GameState
    age: number
    achievements: Achievement['id'][]
    events: Event['id'][]
    talents: Talent['id'][]
    end: boolean
    /** 概率化 v1 的触发/未通过说明 */
    notes?: string[]
}

/** 无事件可选时的兜底事件：寿元终。见 packages/data/BUGS.md 复活 Bug */
const EXHAUSTED_EVENT: Event['id'] = 10346

export function next(
    state: GameState,
    profile: ProfileState,
    rng?: RNG,
    chanceRng?: RNG,
    timingRng?: RNG,
    flavorRng?: RNG,
): NextResult {
    let s = produce(state, draft => {
        draft.props = propsEffect(state.props, { age: 1 })
    })
    const age = s.props.current.age
    const tr = ttr(s, profile, rng)
    const ageEvents = ages.get(age)
    const events = ageEvents?.event ?? []
    let event: Event['id'] | null = null
    const notes: string[] = []
    let gatedLedger = tr.state.chanceMemory
    let timingLedger: TimingLedger = new Map(tr.state.timeMemory)
    // 3.5：风味事件与大事不进普通主线池，只在各自轨道触发
    const inMainPool = (id: Event['id']) => {
        const e = eventMap.get(id)
        return !e?.flavor && !e?.milestone
    }
    for (const level of events) {
        const filtered = level.filter(([e]) =>
            inMainPool(e) && !isCultivationBlocked(e, tr.state.events)
            && !isHoneymoonExclusiveBlocked(e, tr.state.events) && ec(e, tr.state, profile))
        if (filtered.length < 1) continue
        // 时序闸门：delay 首年登记并挡下，cooldown 冷却中挡下。
        // 放在概率闸门之前——等待期的事件不掷概率骰、不记概率账。
        const timed = gateEventTiming(filtered, tr.state, timingLedger, timingRng)
        timingLedger = timed.ledger
        // 本层被时序全部挡下（如都在等延迟到期）时，继续看下一层，
        // 不在这里判寿终——"正在等待"不等于"无事可做"。
        if (timed.candidates.length < 1) continue
        const gated = gateEventChance(
            timed.candidates,
            tr.state,
            profile,
            chanceRng,
            gatedLedger,
        )
        gatedLedger = gated.ledger
        const picked = pickWeight(gated.candidates, rng)
        if (picked !== null) {
            // v2：真正抽中才算发生，账本清零；只是进池没抽中仍继续累计。
            gated.ledger.delete(picked)
            const roll = gated.rolls.get(picked)
            if (roll) notes.push(chanceNote(roll, true))
            event = picked
        } else {
            const failed = [...gated.rolls.values()].find(r => !r.passed)
            if (failed) notes.push(chanceNote(failed, false))
        }
        break
    }
    // 3.5 大事优先：条件满足且未命中过的大事占主线位，强制发生一次，
    // 优先级高于普通主线；同类靠自身 EVT 去重，一辈子一次。
    const milestone = scanMilestone(tr.state, profile)
    if (milestone !== null) event = milestone
    // 年龄越界（如复活后超过 500 岁）或该年龄所有事件都被条件过滤掉时，
    // 不再抛错中断整局，而是生成寿终事件并让生命归零，走正常结算流程。
    if (event === null) event = EXHAUSTED_EVENT
    // v2：把更新后的概率账本带进结算，trigger 里会清掉真正触发的事件。
    // 时序账本同样带进去：delay 首年登记、cooldown 触发年龄都在这里落盘。
    const withLedger = produce(tr.state, draft => {
        draft.chanceMemory = gatedLedger
        draft.timeMemory = timingLedger
    })
    const er = etr(event, withLedger, profile, chanceRng)
    notes.push(...(er.notes ?? []))
    const finalNotes = notes.length ? notes : undefined
    if (event === EXHAUSTED_EVENT) {
        const dead = produce(er.state, draft => {
            draft.life = 0
        })
        const ar = atr(Ao.Trajectory, dead, profile)
        return {
            state: ar.state,
            age,
            achievements: ar.triggers,
            events: er.triggers,
            talents: tr.triggers,
            end: true,
            notes: finalNotes,
        }
    }
    // 3.5 风味轨道：每满 3 年，三条关系轨各抽一条事件 + 关系衰减。
    // 用独立 :flavor 随机流（由 hooks 传入），不消耗主线/概率/时序的骰子。
    const relationLedger: RelationLedger = {
        contact: new Map(er.state.relationContact),
        decayTries: new Map(er.state.relationDecayTries),
    }
    const rel = advanceRelations(
        er.state,
        profile,
        relationLedger,
        flavorRng,
        (id, s, rng) => etr(id, s, profile, rng),
        chanceRng,
        er.state.chanceMemory,
        timingRng,
        timingLedger,
        er.triggers.some(isTimeJumpEvent),
    )
    notes.push(...rel.notes)
    const withRelations = produce(rel.state, draft => {
        draft.relationContact = rel.ledger.contact
        draft.relationDecayTries = rel.ledger.decayTries
        draft.chanceMemory = rel.chanceLedger
        draft.timeMemory = rel.timingLedger
    })
    const ar = atr(Ao.Trajectory, withRelations, profile)
    const end = ar.state.life < 1
    return {
        state: ar.state,
        age,
        achievements: ar.triggers,
        events: [...er.triggers, ...rel.events],
        talents: tr.triggers,
        end,
        notes: notes.length ? notes : undefined,
    }
}

export interface SummaryResult {
    state: GameState
    summary: number
    achievements: Achievement['id'][]
}
export function summary(
    state: GameState,
    profile: ProfileState,
): SummaryResult {
    const ar = atr(Ao.Summary, state, profile)
    const s = stateSummary(ar.state)
    return { state: ar.state, summary: s, achievements: ar.triggers }
}

export interface EndResult {
    profile: ProfileState
    achievements: Achievement['id'][]
}

export function end(
    state: GameState,
    profile: ProfileState,
    locked?: Talent['id'][],
) {
    const ar = atr(Ao.End, state, profile)
    const p = nextProfile(profile, ar.state, locked)
    return { profile: p, achievements: ar.triggers }
}

export { pull, exclude }
