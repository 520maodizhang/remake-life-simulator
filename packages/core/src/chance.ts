import { type Event, events } from '@remake/data'
import type { EventChanceMemory } from '@remake/data'
import { check as checkCondition } from '@remake/condition'
import { random, type RNG } from '@remake/vitex'
import type { GameState, ProfileState } from './state'
import { createFlatState } from './state'

/** 一次百分比判定的结果，供日志与测试使用 */
export interface ChanceRoll {
    /** 本次生效的百分比（互斥组内为组内份额） */
    chance: number
    /** 人话条件；优先取 chanceLabel，否则取条件串 */
    condition?: string
    /** 是否通过（互斥组内表示是否被抽中） */
    passed: boolean
    /** 概率化 v2：本次是第几次判定，从 1 开始 */
    tries?: number
    /** 概率化 v2：每年递增的百分点 */
    step?: number
    /** 概率化 v2：互斥组日志补充 */
    groupLabel?: string
    /** 概率化 v2：整条日志替换（组内未抽中等特殊文案） */
    noteOverride?: string
}

/** 概率化 v2：一局内的事件尝试账本 */
export type ChanceLedger = Map<Event['id'], EventChanceMemory>

interface GroupCandidate<T extends Event['id']> {
    id: T
    weight: number
    chance: number
    condition?: string
    memory?: EventChanceMemory
    tries: number
}

/**
 * 掷一次 0~100 的百分比骰子。
 * 100 / 0 不消耗 RNG：没有写概率的事件因此不会打乱原有随机序列。
 */
export function rollChance(chance: number, rng?: RNG): boolean {
    if (chance >= 100) return true
    if (chance <= 0) return false
    return random(99, 0, rng) < chance
}

/** 触发日志：因 XXX，有 30% 概率触发 */
export function chanceNote(roll: ChanceRoll, passed = roll.passed): string {
    if (roll.noteOverride) return roll.noteOverride
    const why = roll.condition ? `因 ${roll.condition}` : '因条件命中'
    const attempt =
        roll.tries && roll.tries > 1
            ? `，第 ${roll.tries} 次判定${roll.step ? `（每年 +${roll.step}%）` : ''}`
            : ''
    const group = roll.groupLabel ? `，${roll.groupLabel}` : ''
    const tail = passed
        ? `，有 ${roll.chance}% 概率触发`
        : `，${roll.chance}% 判定未通过`
    return `${why}${attempt}${group}${tail}`
}

/** 记账：同一年重复判定只算一次，但通过状态要并进去 */
function recordTry<T extends Event['id']>(
    ledger: ChanceLedger,
    id: T,
    memory: EventChanceMemory | undefined,
    age: number,
    tries: number,
    passed: boolean,
): void {
    if (memory && memory.lastAge === age) {
        if (passed || !memory.lastPassed) {
            ledger.set(id, {
                tries,
                lastAge: age,
                firstAge: memory.firstAge,
                lastPassed: passed ? 1 : memory.lastPassed,
            })
        }
        return
    }
    ledger.set(id, {
        tries: tries + 1,
        lastAge: age,
        firstAge: memory?.firstAge ?? age,
        lastPassed: passed ? 1 : 0,
    })
}

/**
 * 条件过滤之后、权重抽取之前的一层闸门。
 * v1：没有 chance / chanceBy 的事件原样保留，不消耗任何随机数。
 * v2：chanceStep 累计、chanceGroup 互斥、账本记账同样只对写了字段的事件生效。
 */
export function gateEventChance<T extends Event['id']>(
    candidates: readonly (readonly [T, number])[],
    state: GameState,
    profile: ProfileState,
    rng?: RNG,
    ledger: ChanceLedger = new Map(),
): {
    candidates: [T, number][]
    rolls: Map<T, ChanceRoll>
    ledger: ChanceLedger
} {
    const age = state.props.current.age
    const nextLedger: ChanceLedger = new Map(ledger)
    const kept: [T, number][] = []
    const rolls = new Map<T, ChanceRoll>()
    const groups = new Map<string, GroupCandidate<T>[]>()

    for (const [id, weight] of candidates) {
        const event = events.get(id)
        if (!event) {
            kept.push([id, weight])
            continue
        }

        const memory = nextLedger.get(id)
        const tries = memory?.tries ?? 0
        const flat = createFlatState(state, profile, {
            TRIES: tries,
            SINCE: memory ? age - memory.lastAge : 0,
            LAST: memory?.lastPassed ?? 0,
        })

        let chance = event.chance ?? 100
        let condition = event.chanceLabel ?? event.include
        if (event.chanceBy) {
            for (const rule of event.chanceBy) {
                if (checkCondition(flat, rule.condition)) {
                    chance = rule.chance
                    condition = rule.chanceLabel ?? rule.condition
                    break
                }
            }
        }
        // v2：每失败一次，下一次判定提高 chanceStep 个百分点，封顶 chanceCap。
        if (event.chanceStep) {
            chance = Math.min(
                event.chanceCap ?? 100,
                chance + event.chanceStep * tries,
            )
        }

        if (event.chanceGroup) {
            const group = groups.get(event.chanceGroup) ?? []
            group.push({ id, weight, chance, condition, memory, tries })
            groups.set(event.chanceGroup, group)
            continue
        }

        if (chance === 100 && !event.chanceBy && !event.chanceStep) {
            kept.push([id, weight])
            continue
        }
        const passed = rollChance(chance, rng)
        rolls.set(id, {
            chance,
            condition,
            passed,
            tries: tries + 1,
            step: event.chanceStep,
        })
        recordTry(nextLedger, id, memory, age, tries, passed)
        if (passed) kept.push([id, weight])
    }

    // 互斥组：全组只掷一次骰，份额总和即总概率，剩下的份额是"什么都没发生"。
    // 份额超过 100 时按比例归一化，等价于以份额为权重的组内抽取。
    for (const [name, members] of groups) {
        const active = members.filter(m => m.chance > 0)
        if (!active.length) continue
        // 从 0~99 掷一次：只有落进累计份额区间才有人中，其余就是"什么都没发生"。
        // 份额总和超过 100 时所有点数都落区，等价于按比例归一化。
        const mark = random(99, 0, rng)
        let cursor = 0
        let chosen: GroupCandidate<T> | null = null
        for (const member of active) {
            cursor += member.chance
            if (mark < cursor) {
                chosen = member
                break
            }
        }
        active.forEach(member => {
            const passed = member === chosen
            rolls.set(member.id, {
                chance: member.chance,
                condition: member.condition,
                passed,
                tries: member.tries + 1,
                groupLabel: `互斥组 ${name}，组内 1/${active.length}`,
                noteOverride: passed
                    ? undefined
                    : `因 ${member.condition ?? '条件命中'}，互斥组 ${name} 本次未抽中`,
            })
            recordTry(nextLedger, member.id, member.memory, age, member.tries, passed)
        })
        if (chosen) kept.push([chosen.id, chosen.weight])
    }

    return { candidates: kept, rolls, ledger: nextLedger }
}
