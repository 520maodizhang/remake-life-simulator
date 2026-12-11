import type { Event, EventFlavorTrack, RelationMemory } from '@remake/data'
import { events, extendedEventWeights } from '@remake/data'
import type { TriggerResult } from './game'
import { check as checkEvent } from './event'
import type { GameState, ProfileState } from './state'
import { createFlatState } from './state'
import { check as checkCondition } from '@remake/condition'
import { random, pickWeight, type RNG } from '@remake/vitex'
import { produce } from 'immer'

/**
 * 3.5 社会关系系统：风味轨道 + 关系演化 + 大事强制链。
 *
 * 三条风味轨（parent/child/sibling）每 3 年各抽一条事件；每条事件用
 * include 里的 AGE 区间与 EVT 旗标自己控制"什么时候能出现、对象死了就停"，
 * 引擎不硬编码死亡事件 ID——原版只增不改，靠词条声明。
 * 风味事件一辈子只出现一次：进池前先按 EVT 去掉已触发过的，
 * 像「孩子买了车」「家里省吃俭用」这种就不会隔几年又来一遍。
 *
 * 关系演化：距上次"联系类"风味事件超过 N 年，按累加概率衰减 F_REL_*。
 * 只看时间维度，不看个人属性，守住"属性不碰运气"的世界法则。
 */

const TRACKS: readonly EventFlavorTrack[] = ['parent', 'child', 'sibling']
/** 每条关系轨道对应的 flag 键与亲情初值 */
const TRACK_FLAG: Record<EventFlavorTrack, string> = {
    parent: 'F_REL_PARENT',
    child: 'F_REL_CHILD',
    sibling: 'F_REL_SIBLING',
}
const TRACK_INIT: Record<EventFlavorTrack, number> = {
    parent: 3,
    child: 3,
    sibling: 2,
}
const FLAVOR_INTERVAL = 3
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

/** 初始化关系值：首次见到某轨道时写入亲情初值，仅一次 */
function initFlags(state: GameState): GameState {
    let dirty = false
    for (const track of TRACKS) {
        const key = TRACK_FLAG[track]
        if (!state.flags.has(key)) {
            dirty = true
            break
        }
    }
    if (!dirty) return state
    return produce(state, draft => {
        for (const track of TRACKS) {
            const key = TRACK_FLAG[track]
            if (!draft.flags.has(key)) draft.flags.set(key, TRACK_INIT[track])
        }
    })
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
    notes: string[]
}

/**
 * 到期抽风味事件 + 关系衰减。只在满 FLAVOR_INTERVAL 年的那一年跑。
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
    ) => TriggerResult<Event['id']>,
): RelationResult {
    const { age } = state.props.current
    // 从 3 岁起每 3 年一次；出生年 age=-1，不会误触发
    if (age < 3 || age % FLAVOR_INTERVAL !== 0) {
        return { state, events: [], ledger, notes: [] }
    }

    let next = initFlags(state)
    const triggered: Event['id'][] = []
    const notes: string[] = []
    const nextContact = new Map(ledger.contact)
    const nextTries = new Map(ledger.decayTries)

    for (const track of TRACKS) {
        const candidates = flavorCandidates(track, next, profile)
        // 池子空 = 对象还没出生或已去世，既不出风味也不衰减这一轨
        if (candidates.length === 0) continue

        // ① 关系演化（独立于抽取）：距上次联系越久，衰减概率按 chanceStep 累加。
        // 只看时间维度，不碰个人属性。抽到联系类会在下面把关系值加回来。
        const lastAge = nextContact.get(track)?.lastContactAge ?? 0
        const silentYears = age - lastAge
        if (silentYears >= DECAY_AFTER) {
            const tries = nextTries.get(track) ?? 0
            const chance = Math.min(DECAY_CAP, DECAY_CHANCE + DECAY_STEP * tries)
            if (random(99, 0, rng) < chance) {
                next = produce(next, draft => {
                    const key = TRACK_FLAG[track]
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

        // ② 风味抽取：照常抽一条，走主干 trigger 结算完整 effect。
        const picked = pickWeight(candidates, rng)
        if (picked !== null) {
            const event = events.get(picked)!
            const result = trigger(picked, next, rng)
            next = result.state
            triggered.push(...result.triggers)
            notes.push(...(result.notes ?? []))
            // 联系类刷新时间戳；非联系类只写关系值，不刷新
            if (event.flavorContact) nextContact.set(track, { lastContactAge: age })
        }
    }

    return {
        state: next,
        events: triggered,
        ledger: { contact: nextContact, decayTries: nextTries },
        notes,
    }
}

function trackLabel(track: EventFlavorTrack): string {
    return { parent: '父母', child: '子女', sibling: '兄弟姐妹' }[track]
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
