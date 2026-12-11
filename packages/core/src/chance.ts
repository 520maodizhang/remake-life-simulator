import { type Event, events } from '@remake/data'
import { check as checkCondition } from '@remake/condition'
import { random, type RNG } from '@remake/vitex'
import type { GameState, ProfileState } from './state'
import { createFlatState } from './state'

/** 一次百分比判定的结果，供日志与测试使用 */
export interface ChanceRoll {
    /** 本次生效的百分比 */
    chance: number
    /** 人话条件；优先取 chanceLabel，否则取条件串 */
    condition?: string
    /** 是否通过 */
    passed: boolean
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
    const why = roll.condition ? `因 ${roll.condition}` : '因条件命中'
    return passed
        ? `${why}，有 ${roll.chance}% 概率触发`
        : `${why}，${roll.chance}% 判定未通过`
}

/**
 * 条件过滤之后、权重抽取之前的一层闸门。
 * 没有 chance / chanceBy 的事件原样保留，不消耗任何随机数。
 */
export function gateEventChance<T extends Event['id']>(
    candidates: readonly (readonly [T, number])[],
    state: GameState,
    profile: ProfileState,
    rng?: RNG,
): { candidates: [T, number][]; rolls: Map<T, ChanceRoll> } {
    const flat = createFlatState(state, profile)
    const kept: [T, number][] = []
    const rolls = new Map<T, ChanceRoll>()
    for (const [id, weight] of candidates) {
        const event = events.get(id)
        if (!event) {
            kept.push([id, weight])
            continue
        }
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
        if (chance === 100 && !event.chanceBy) {
            kept.push([id, weight])
            continue
        }
        const passed = rollChance(chance, rng)
        rolls.set(id, { chance, condition, passed })
        if (passed) kept.push([id, weight])
    }
    return { candidates: kept, rolls }
}
