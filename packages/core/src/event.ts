import { type Event, events, suppressedEvents } from '@remake/data'
import type { Properties, GameState, ProfileState } from './state'
import { propsEffect, createFlatState } from './state'
import { check as checkCondition } from '@remake/condition'
import type { RNG } from '@remake/vitex'
import type { TriggerResult } from './game'
import { chanceNote, rollChance } from './chance'
import { produce } from 'immer'

export function check(
    event: Event['id'],
    state: GameState,
    profile: ProfileState,
) {
    const { include, exclude, NoRandom } = events.get(event)!
    if (NoRandom) return false
    // 叙事屏蔽：拿到旗标事件后，对应事件不再进池（如电竞夺冠后屏蔽打工人/996）。
    for (const [flag, blocked] of Object.entries(suppressedEvents)) {
        if (state.events.has(Number(flag)) && blocked.includes(event)) return false
    }
    const flatState = createFlatState(state, profile)
    if (exclude && checkCondition(flatState, exclude)) return false
    if (include) return checkCondition(flatState, include)
    return true
}

export function trigger(
    eventId: number,
    state: GameState,
    profile: ProfileState,
    chanceRng?: RNG,
): TriggerResult<Event['id']> {
    const event = events.get(eventId)!
    const { effect, branch } = event
    // 倒流联动：负 AGE 的事件第一次触发时，清空时序账本——
    // 年龄被拨回过去，delay 的等待进度与 cooldown 的冷却也该回到过去重算。
    // 用 EVT 判"首次"：倒流事件若重复触发（如 11468 无 exclude），第二次起不再清，
    // 避免账本被反复清零导致等待中的 delay 永远等不到。不改任何原版词条。
    const isFirstRewind =
        effect?.AGE !== undefined &&
        effect.AGE < 0 &&
        !state.events.has(eventId)
    const newState = produce(state, draft => {
        draft.events.add(eventId)
        // 概率化 v2：真正触发才算发生，累计账本清零（只影响写了概率字段的事件）
        draft.chanceMemory?.delete(eventId)
        if (isFirstRewind) draft.timeMemory?.clear()
        // 时序：真正触发时登记年龄，供 cooldown 在之后 N 年内挡下同类事件。
        // 只影响写了 cooldown 的事件；不写则不碰账本。
        if (event.cooldown !== undefined) {
            const mem = draft.timeMemory?.get(eventId)
            draft.timeMemory?.set(eventId, {
                ...mem,
                lastTriggerAge: draft.props.current.age,
            })
        }
        if (!effect) return
        // 通用状态账本：先覆盖再增减，与属性 set / effect 的语义一致。
        // 只写 F_ 前缀的键，其他键由数据校验层拦下。
        if (effect.setFlags) {
            for (const [key, value] of Object.entries(effect.setFlags)) {
                draft.flags.set(key, value)
            }
        }
        if (effect.flags) {
            for (const [key, value] of Object.entries(effect.flags)) {
                draft.flags.set(key, (draft.flags.get(key) ?? 0) + value)
            }
        }
        if (effect.LIF) draft.life += effect.LIF
        const pe: Partial<Properties> = {}
        if (effect.AGE) pe.age = effect.AGE
        if (effect.CHR) pe.charm = effect.CHR
        if (effect.INT) pe.intelligence = effect.INT
        if (effect.STR) pe.strength = effect.STR
        if (effect.MNY) pe.money = effect.MNY
        if (effect.SPR) pe.spirit = effect.SPR
        if (effect.set) {
            const src = effect.set
            const dst: Partial<Properties> = {}
            if (src.CHR !== undefined) dst.charm = src.CHR
            if (src.INT !== undefined) dst.intelligence = src.INT
            if (src.STR !== undefined) dst.strength = src.STR
            if (src.MNY !== undefined) dst.money = src.MNY
            if (src.SPR !== undefined) dst.spirit = src.SPR
            ;(pe as Partial<Properties> & { set?: Partial<Properties> }).set = dst
        }
        draft.props = propsEffect(draft.props, pe)
    })
    const flatState = createFlatState(newState, profile)
    const notes: string[] = []
    if (branch) {
        for (const { condition, event, chance = 100, chanceLabel } of branch) {
            if (!checkCondition(flatState, condition)) continue
            const passed = rollChance(chance, chanceRng)
            if (chance < 100) {
                notes.push(chanceNote({
                    chance,
                    condition: chanceLabel ?? condition,
                    passed,
                }, passed))
            }
            if (!passed) continue
            const result = trigger(event, newState, profile, chanceRng)
            return {
                state: result.state,
                triggers: [eventId, ...result.triggers],
                notes: [...notes, ...(result.notes ?? [])],
            }
        }
    }
    return {
        state: newState,
        triggers: [eventId],
        notes: notes.length ? notes : undefined,
    }
}
