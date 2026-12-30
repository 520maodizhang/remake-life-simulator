import { type Event, events } from '@remake/data'
import type { EventTimingMemory, EventTimingSpan } from '@remake/data'
import { random, type RNG } from '@remake/vitex'
import type { GameState } from './state'

/** 时序机制：一局内的事件时序账本 */
export type TimingLedger = Map<Event['id'], EventTimingMemory>

/**
 * 时间跳跃（倒流）事件：由 effect.AGE < 0 派生，新增倒流词条自动生效，不硬编码 ID。
 * 追加文本共性护栏与年度风味轨都从这一处判定。
 */
export function isTimeJumpEvent(id: Event['id']): boolean {
    const age = events.get(id)?.effect?.AGE
    return age !== undefined && age < 0
}

/**
 * 取出这条事件实际要等的年数。
 * 固定数字直接返回，不碰随机流；[min,max] 才掷一次骰，结果由调用方存进账本。
 */
function rollSpan(span: EventTimingSpan, rng?: RNG): number {
    if (typeof span === 'number') return span
    const [min, max] = span
    if (min === max) return min
    return random(max, min, rng)
}

/**
 * 条件过滤之后、概率闸门之前的一层时序闸门。
 *
 * - delay：首次命中条件的那一年掷定实际等待年数（固定数字不掷），
 *   登记 firstHitAge + delayYears，满年数后才允许进池。等待期不进池、
 *   也不参与概率掷骰；已掷定的年数存账本，同局不再重掷。
 * - cooldown：真正触发的那一年由 trigger 记 lastTriggerAge，
 *   第一次进入冷却判定时掷定 cooldownYears，之后 N 年内不再进池。
 *   这里只读 lastTriggerAge、只写 cooldownYears——触发年龄写在结算层。
 *
 * 倒流事件首次触发时清空整本 timeMemory（含掷定年数），
 * 因此倒流后重新命中会重新掷，符合"回到过去重活一遍"。
 *
 * 不写 delay/cooldown 的事件原样保留，不碰账本、不消耗任何随机数。
 * 时序闸门把某层候选全部挡掉时返回空数组，由调用方决定是看下一层还是结算，
 * 避免把"正在等待"误判成"无事可做"而寿终。
 */
export function gateEventTiming<T extends Event['id']>(
    candidates: readonly (readonly [T, number])[],
    state: GameState,
    ledger: TimingLedger = new Map(),
    rng?: RNG,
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

        // delay：首年掷定并挡下；满掷定年数后放行。
        // 已经真正触发过（lastTriggerAge 存在）的事件说明 delay 早已走完，
        // 不再重新登记——否则 cooldown 恢复后会再等一个 delay，永不复现。
        if (delay !== undefined && mem?.lastTriggerAge === undefined) {
            if (mem?.firstHitAge === undefined) {
                next.set(id, {
                    ...mem,
                    firstHitAge: age,
                    delayYears: rollSpan(delay, rng),
                })
                allow = false
            } else {
                const years = mem.delayYears ?? rollSpan(delay)
                if (age - mem.firstHitAge < years) allow = false
            }
        }

        // cooldown：距上次真正触发不足掷定年数则挡下；到期自动解除。
        // 第一次看到 lastTriggerAge 时掷定 cooldownYears 并落账，之后不再掷。
        if (cooldown !== undefined && mem?.lastTriggerAge !== undefined) {
            const years =
                mem.cooldownYears ??
                (() => {
                    const rolled = rollSpan(cooldown, rng)
                    next.set(id, { ...mem, cooldownYears: rolled })
                    return rolled
                })()
            if (allow && age - mem.lastTriggerAge < years) allow = false
        }

        if (allow) kept.push([id, weight])
    }

    return { candidates: kept, ledger: next }
}
