import type { Event, EventFlavorTrack, RelationMemory } from '@remake/data'
import {
    events, extendedEventWeights, FLAVOR_TRACK_LIST,
    isCultivationBlocked, inCultivation, annualIncome,
    inHoneymoonExclusive, isHoneymoonExclusiveBlocked,
} from '@remake/data'
import type { TriggerResult } from './game'
import { check as checkEvent } from './event'
import type { GameState, ProfileState } from './state'
import { createFlatState } from './state'
import { check as checkCondition } from '@remake/condition'
import { random, pickWeight, type RNG } from '@remake/vitex'
import { gateEventChance, type ChanceLedger } from './chance'
import { gateEventTiming, type TimingLedger } from './timing'
import { produce } from 'immer'

/**
 * 3.5 社会关系系统：风味轨道 + 关系演化 + 大事强制链。
 *
 * 五条风味轨（parent/child/sibling/cash/health）每 3 年各抽一条事件；
 * 每条事件用 include 里的 AGE 区间与 EVT 旗标自己控制"什么时候能出现、
 * 对象死了就停"，引擎不硬编码死亡事件 ID——原版只增不改，靠词条声明。
 * 风味事件一辈子只出现一次：进池前先按 EVT 去掉已触发过的，
 * 像「孩子买了车」「家里省吃俭用」这种就不会隔几年又来一遍。
 *
 * 前三条是关系轨（有 F_REL_* 亲情值、久未联系会衰减）；后两条是生活轨：
 * - cash  收支：挣钱 / 负债风味写 F_CASH，每满 30 兑 1 点 MNY；
 * - health 健康：熬夜 / 996 / 吸毒 / 癌症风味写 F_HEALTH，每满 6 兑 −1 STR。
 * 生活轨没有"联系"概念，不参与关系衰减。
 *
 * 关系演化：距上次"联系类"风味事件超过 N 年，按累加概率衰减 F_REL_*。
 * 只看时间维度，不看个人属性，守住"属性不碰运气"的世界法则。
 */

/** 全部轨道与抽取间隔：一律从 FLAVOR_TRACK_LIST 目录派生，新增轨道只改目录一处 */
const TRACKS: readonly EventFlavorTrack[] = FLAVOR_TRACK_LIST.map(t => t.id)
const TRACK_INTERVAL: Readonly<Record<string, number>> = Object.fromEntries(
    FLAVOR_TRACK_LIST.map(t => [t.id, t.interval]),
)
/** 治愈后每年复查费：相对治疗期（12~25 点）大减，但不是零；47 年约兑 −1.6 MNY */
const FOLLOWUP_FEE_PER_YEAR = 1
/** 关系轨 = 目录里声明了 relation 的轨道；生活轨 / 外部轨不参与联系衰减 */
const RELATION_TRACKS: readonly EventFlavorTrack[] = FLAVOR_TRACK_LIST
    .filter(t => t.relation !== undefined)
    .map(t => t.id)
const isRelationTrack = (t: EventFlavorTrack) => RELATION_TRACKS.includes(t)
/** 关系轨道对应的 flag 键与亲情初值（由目录派生，不手写第二份） */
const TRACK_FLAG: Partial<Record<EventFlavorTrack, string>> = Object.fromEntries(
    FLAVOR_TRACK_LIST.filter(t => t.relation).map(t => [t.id, t.relation!.flag]),
)
const TRACK_INIT: Partial<Record<EventFlavorTrack, number>> = Object.fromEntries(
    FLAVOR_TRACK_LIST.filter(t => t.relation).map(t => [t.id, t.relation!.init]),
)
/** 账本兑现速率：F_CASH 每满 30 兑 1 MNY，F_HEALTH 每满 6 兑 −1 STR */
const CASH_PER_MNY = 30
// 原版 STR 中位只有 2~3，且 11220「心脏病」STR<2 即致死；
// 每 4 点扣 1 会让熬夜人群大量跌破 2，早夭率翻倍。放宽到 6 点，
// 一生透支约掉 1~2 点 STR，仍有代价但不压垮原版分布。
const HEALTH_PER_STR = 6
/** 上次联系后满几年开始衰减 */
const DECAY_AFTER = 6
const DECAY_CHANCE = 20
const DECAY_STEP = 10
const DECAY_CAP = 80

export interface RelationLedger {
    /** 每条关系轨道的上次联系年龄 */
    readonly contact: Map<EventFlavorTrack, RelationMemory>
    /** 衰减尝试账本：轨道 -> 连续衰减判定失败次数 */
    readonly decayTries: Map<EventFlavorTrack, number>
}

export function createRelationLedger(): RelationLedger {
    return { contact: new Map(), decayTries: new Map() }
}

/** 初始化关系值：首次见到某关系轨时写入亲情初值，仅一次（生活轨无亲情值） */
function initFlags(state: GameState): GameState {
    let dirty = false
    for (const track of RELATION_TRACKS) {
        const key = TRACK_FLAG[track]!
        if (!state.flags.has(key)) {
            dirty = true
            break
        }
    }
    if (!dirty) return state
    return produce(state, draft => {
        for (const track of RELATION_TRACKS) {
            const key = TRACK_FLAG[track]!
            if (!draft.flags.has(key)) draft.flags.set(key, TRACK_INIT[track]!)
        }
    })
}

/**
 * 账本兑现：把健康债与收支流水按定标换成原版量纲的属性变动。
 * - F_CASH   每满 30 兑 1 MNY（正兑收入、负兑负债；不足 30 留在账本滚存）
 * - F_HEALTH 每满 6 兑 −1 STR（体质的中间层；重病判死交给 health 轨词条用概率层决定）
 * 兑现只动 MNY/STR，不碰 LIF——LIF−1 等于判死，绝不直接由账本触发。
 * 只在吃过风味的局里跑，老局账本为空则零移动，同种子结果不变。
 */
export function settleLedgers(
    state: GameState,
    /** 兑现上限：只结算到这个数额，超出部分（本轮新写的）留到下一轮。缺省=全部 */
    cashCap?: number,
    healthCap?: number,
): { state: GameState; notes: string[] } {
    const cashNow = state.flags.get('F_CASH') ?? 0
    const healthNow = state.flags.get('F_HEALTH') ?? 0
    const cash = cashCap === undefined ? cashNow : Math.min(cashNow, cashCap)
    const health = healthCap === undefined ? healthNow : Math.min(healthNow, healthCap)
    const cashUnits = Math.trunc(cash / CASH_PER_MNY)
    const healthUnits = Math.trunc(health / HEALTH_PER_STR)
    if (cashUnits === 0 && healthUnits === 0) return { state, notes: [] }
    const next = produce(state, draft => {
        if (cashUnits !== 0) {
            // 只扣本轮兑现掉的部分，本轮新写进来的留在账本滚存。
            draft.flags.set('F_CASH', cashNow - cashUnits * CASH_PER_MNY)
            draft.props = {
                ...draft.props,
                current: { ...draft.props.current, money: draft.props.current.money + cashUnits },
                highest: { ...draft.props.highest, money: draft.props.highest.money + cashUnits },
                lowest: { ...draft.props.lowest, money: draft.props.lowest.money + cashUnits },
            }
        }
        if (healthUnits !== 0) {
            draft.flags.set('F_HEALTH', healthNow - healthUnits * HEALTH_PER_STR)
            draft.props = {
                ...draft.props,
                current: { ...draft.props.current, strength: draft.props.current.strength - healthUnits },
                highest: { ...draft.props.highest, strength: draft.props.highest.strength - healthUnits },
                lowest: { ...draft.props.lowest, strength: draft.props.lowest.strength - healthUnits },
            }
        }
    })
    const notes: string[] = []
    if (cashUnits !== 0) notes.push(`收支账本：${cashUnits > 0 ? '攒下' : '欠下'} ${Math.abs(cashUnits)} 点家境`)
    if (healthUnits !== 0) notes.push(`健康账本：透支折损 ${healthUnits} 点体质`)
    return { state: next, notes }
}

/** 从事件池里取某条轨道当前可用的风味事件 */
function flavorCandidates(
    track: EventFlavorTrack,
    state: GameState,
    profile: ProfileState,
): [Event['id'], number][] {
    const out: [Event['id'], number][] = []
    for (const [id, event] of events) {
        if (event.flavor !== track || event.NoRandom) continue
        // 3.12 修仙隔离：命中原版修仙锚点后，世俗自创风味不再进池
        if (isCultivationBlocked(id, state.events)) continue
        // 合欢 18 岁入门后独占：所有风味/外部/风险轨一并退场
        if (isHoneymoonExclusiveBlocked(id, state.events)) continue
        // 风味是一生的片段，不是年年重复的日常：触发过就永久退出本轨。
        if (state.events.has(id)) continue
        if (!checkEvent(id, state, profile)) continue
        out.push([id, extendedEventWeights.get(id) ?? 1])
    }
    return out
}

export interface RelationResult {
    state: GameState
    /** 本轮触发的风味事件 ID（含 branch 子事件） */
    events: Event['id'][]
    ledger: RelationLedger
    /** 风味轨的概率账本（重病判死用 chanceStep 累加），写回 GameState.chanceMemory */
    chanceLedger: ChanceLedger
    /** 风味轨的时序账本（搬池癌症 delayed 进池），写回 GameState.timeMemory */
    timingLedger: TimingLedger
    notes: string[]
}

/**
 * 到期抽风味事件 + 关系衰减。每年都会进到这里，但每条轨按自己的间隔到期；
 * 收支/健康每年一次，所以账本也按年兑现（治愈后的复查费即按年扣）。
 * trigger 由 game.ts 注入（用 etr），避免循环依赖，同时让风味事件
 * 走与主线完全一致的结算路径（effect / flags / branch / 成就由外层统一触发）。
 */
export function advanceRelations(
    state: GameState,
    profile: ProfileState,
    ledger: RelationLedger,
    rng: RNG | undefined,
    trigger: (
        id: Event['id'],
        s: GameState,
        r: RNG | undefined,
        chanceRng?: RNG,
        suspendAddenda?: boolean,
    ) => TriggerResult<Event['id']>,
    chanceRng?: RNG,
    chanceLedger: ChanceLedger = new Map(state.chanceMemory),
    timingRng?: RNG,
    timingLedger: TimingLedger = new Map(state.timeMemory),
    /** 本年主线发生时间跳跃时挂起全部追加文本，由 game.ts 传入 */
    suspendAddenda = false,
): RelationResult {
    const { age } = state.props.current
    // 从 1 岁起每年判定（条目按自己的间隔过滤）；出生年 age=-1、0 岁不会误触发。
    if (age < 1) {
        return {
            state, events: [], ledger,
            chanceLedger: new Map(state.chanceMemory),
            timingLedger: new Map(state.timeMemory),
            notes: [],
        }
    }

    let next = initFlags(state)
    // 3.14 身份薪俸：命中原版/既有身份锚点的人，在职年龄内每年往 F_CASH 计入年薪。
    // 复用 3.6 的 30 点兑 1 MNY 定标与同一本账，修仙后不发世俗薪俸；
    // 无锚点老局零移动，不掷骰、不读个人属性、不新增玩家决策点。
    const secular = inCultivation(next.events) || inHoneymoonExclusive(next.events)
    const salary = annualIncome(next.events, age, secular)
    if (salary > 0) {
        next = produce(next, draft => {
            draft.flags.set('F_CASH', (draft.flags.get('F_CASH') ?? 0) + salary)
        })
    }
    // 治愈后的年度复查费：治疗期一次十几到二十几点，治好了每年只扣 1 点——
    // 支出大减但不是零。F_FOLLOWUP 由康复结局写下，重开即清零。
    const followup = next.flags.get('F_FOLLOWUP') ?? 0
    if (followup > 0) {
        next = produce(next, draft => {
            draft.flags.set('F_CASH', (draft.flags.get('F_CASH') ?? 0) - FOLLOWUP_FEE_PER_YEAR * followup)
        })
    }
    let nextChance = new Map(chanceLedger)
    let nextTiming = new Map(timingLedger)
    const triggered: Event['id'][] = []
    // 兑现放在本轮抽卡之后：风味写进来的账本要先被"重病/小病"判定看到
    // （它们读 F_HEALTH>=4/6），若上来就兑现会把账本扣光，高位判定永远够不到。
    // 兑现周期仍是 3 年一次，与风味同频。
    const notes: string[] = []
    // 抽卡前的账本快照：本轮只兑现"上一轮攒下的"，新写的留到下一轮，
    // 否则刚进账的 F_HEALTH 会立刻被扣光，重病/小病永远看不到高位。
    const cashBefore = next.flags.get('F_CASH') ?? 0
    const healthBefore = next.flags.get('F_HEALTH') ?? 0
    const nextContact = new Map(ledger.contact)
    const nextTries = new Map(ledger.decayTries)

    for (const track of TRACKS) {
        // 每轨独立节奏：没到期的轨这年不抽，也不消耗任何随机流。
        if (age % TRACK_INTERVAL[track]! !== 0) continue
        const candidates = flavorCandidates(track, next, profile)
        // 池子空 = 对象还没出生或已去世（生活轨则是当前没有可读的收支/健康风味）
        if (candidates.length === 0) continue

        // ① 关系演化（仅关系轨）：距上次联系越久，衰减概率按 chanceStep 累加。
        // 只看时间维度，不碰个人属性。抽到联系类会在下面把关系值加回来。
        if (isRelationTrack(track)) {
            const lastAge = nextContact.get(track)?.lastContactAge ?? 0
            const silentYears = age - lastAge
            if (silentYears >= DECAY_AFTER) {
                const tries = nextTries.get(track) ?? 0
                const chance = Math.min(DECAY_CAP, DECAY_CHANCE + DECAY_STEP * tries)
                if (random(99, 0, rng) < chance) {
                    next = produce(next, draft => {
                        const key = TRACK_FLAG[track]!
                        draft.flags.set(key, (draft.flags.get(key) ?? 0) - 1)
                    })
                    nextTries.set(track, 0)
                    notes.push(
                        `关系·${trackLabel(track)}：久未联系 ${silentYears} 年，${chance}% 判定淡了一层`,
                    )
                } else {
                    nextTries.set(track, tries + 1)
                }
            }
        }

        // ② 时序闸门：搬池的致死癌症给副本加了 delay，避免婴幼儿期抽到必死词条。
        // 不写 delay 的老风味不碰账本、不消耗随机流。
        const timed = gateEventTiming(candidates, next, nextTiming, timingRng)
        nextTiming = timed.ledger
        if (timed.candidates.length < 1) continue
        // ③ 概率闸门：只对写了 chance/chanceStep 的风味掷骰（如重病判死）。
        // 老风味不写概率字段 → 不消耗随机流、不记账，同种子老局结果不变。
        // 概率文案只留内部 notes 给测试/开发者，玩家日志不显示。
        const gated = gateEventChance(timed.candidates, next, profile, chanceRng, nextChance)
        nextChance = gated.ledger
        // ④ 风味抽取：照常抽一条，走主干 trigger 结算完整 effect。
        const picked = pickWeight(gated.candidates, rng)
        if (picked !== null) {
            const event = events.get(picked)!
            const result = trigger(picked, next, rng, undefined, suspendAddenda)
            next = result.state
            triggered.push(...result.triggers)
            notes.push(...(result.notes ?? []))
            // 联系类刷新时间戳（只关系轨）；非联系类只写关系值，不刷新
            if (isRelationTrack(track) && event.flavorContact)
                nextContact.set(track, { lastContactAge: age })
        }
    }

    // 本轮抽卡写账完毕，再兑现上一轮攒下的部分。
    const settled = settleLedgers(next, cashBefore, healthBefore)
    next = settled.state
    notes.push(...settled.notes)

    return {
        state: next,
        events: triggered,
        ledger: { contact: nextContact, decayTries: nextTries },
        chanceLedger: nextChance,
        timingLedger: nextTiming,
        notes,
    }
}

function trackLabel(track: EventFlavorTrack): string {
    return FLAVOR_TRACK_LIST.find(t => t.id === track)?.label ?? track
}

/**
 * 大事扫描：返回本年级别最高、条件满足且未触发过的大事事件（只取一条，
 * 同类靠自身 EVT 去重，一辈子一次）。由 game.ts 占主线位强制触发。
 */
export function scanMilestone(
    state: GameState,
    profile: ProfileState,
): Event['id'] | null {
    let best: Event['id'] | null = null
    let bestGrade = -1
    const flat = createFlatState(state, profile)
    for (const [id, event] of events) {
        if (!event.milestone || state.events.has(id)) continue
        if (isHoneymoonExclusiveBlocked(id, state.events)) continue
        if (!checkEvent(id, state, profile)) continue
        if (event.include && !checkCondition(flat, event.include)) continue
        // grade 越大优先级越高；同级取先遇到的（插入顺序稳定）
        if ((event.grade ?? 0) > bestGrade) {
            best = id
            bestGrade = event.grade ?? 0
        }
    }
    return best
}
