import { type Event, events } from '@remake/data'
import type { EventTimingMemory } from '@remake/data'
import type { GameState } from './state'

/** 时序机制：一局内的事件时序账本 */
export type TimingLedger = Map<Event['id'], EventTimingMemory>

/**
 * 条件过滤之后、概率闸门之前的一层时序闸门。
 *
 * - delay：首次命中条件的那一年登记 firstHitAge，满 N 年后才允许进池。
 *   等待期不进池、也不参与概率掷骰；账本跨年保留，靠 state 传回。
 * - cooldown：真正触发的那一年由 trigger 记 lastTriggerAge，之后 N 年内不再进池。
 *   这里只读不写 lastTriggerAge——写发生在结算层。
 *
 * 不写 delay/cooldown 的事件原样保留，不碰账本、不消耗任何随机数。
 * 时序闸门把某层候选全部挡掉时返回空数组，由调用方决定是看下一层还是结算，
 * 避免把"正在等待"误判成"无事可做"而寿终。
 */
export function gateEventTiming<T extends Event['id']>(
    candidates: readonly (readonly [T, number])[],
    state: GameState,
    ledger: TimingLedger = new Map(),
): { candidates: [T, number][]; ledger: TimingLedger } {
    const age = state.props.current.age
    const next: TimingLedger = new Map(ledger)
    const kept: [T, number][] = []

    for (const [id, weight] of candidates) {
        const event = events.get(id)
        if (!event) {
            kept.push([id, weight])
            continue
        }
        const { delay, cooldown } = event
        if (delay === undefined && cooldown === undefined) {
            kept.push([id, weight])
            continue
        }

        const mem = next.get(id)
        let allow = true

        // delay：首年登记并挡下；满 N 年后放行。
        // 已经真正触发过（lastTriggerAge 存在）的事件说明 delay 早已走完，
        // 不再重新登记——否则 cooldown 恢复后会再等一个 delay，永不复现。
        if (delay !== undefined && mem?.lastTriggerAge === undefined) {
            if (mem?.firstHitAge === undefined) {
                next.set(id, { ...mem, firstHitAge: age })
                allow = false
            } else if (age - mem.firstHitAge < delay) {
                allow = false
            }
        }

        // cooldown：距上次真正触发不足 N 年则挡下；到期自动解除。
        if (
            cooldown !== undefined &&
            allow &&
            mem?.lastTriggerAge !== undefined &&
            age - mem.lastTriggerAge < cooldown
        ) {
            allow = false
        }

        if (allow) kept.push([id, weight])
    }

    return { candidates: kept, ledger: next }
}
