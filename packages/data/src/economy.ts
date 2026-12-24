/**
 * 家境量纲护栏 —— 自创词条不得把家境一脚踹进 −7/−8 的唯一约束（3.13）。
 *
 * 基线：原版赌博链 10218「学会赌博」(-2) + 10223「四处借贷，倾家荡产」(-2)
 * 合计 -4，是原版最深的人为负债；吸毒链 10217/10220 各 -1。
 * 因此自创词条遵循同一量纲：
 *   - 单次直接 MNY 跌幅不低于 -4，且跌破 -2 必须有 MNY>= 门槛；
 *   - 单次 F_CASH 支出不低于 -30（每 30 兑 ±1 MNY，即最多 -1 点家境）。
 * 负债本身不被禁止（现实里负债很常见），只是不许单条事件把人打到离谱负值。
 * 原版词条一律不受本护栏约束（法则一：原版一字不动）。
 *
 * 新增词条只需在各目录里填合理数值，漏改由自检直接报错。
 */
import type { Event } from './event.types'

export const EXTENSION_FLOOR = 50000
/** 自创单次直接 MNY 跌幅下限（对齐原版赌博链单链 -4） */
export const MAX_EXTENSION_MNY_LOSS = -4
/** 超过此跌幅必须写 MNY>= 门槛 */
export const MAX_EXTENSION_MNY_UNGATED = -2
/** 自创单次 F_CASH 支出下限（每 30 兑 ±1 MNY） */
export const MAX_EXTENSION_CASH_LOSS = -30

const hasMoneyGate = (condition: string | undefined): boolean =>
    /MNY\s*>=/.test(condition ?? '')

/** 全量扩展词条自检：数值越界或无门槛的重扣一律报错 */
export function validateEconomyScale(
    events: ReadonlyMap<Event['id'], Event>,
): string[] {
    const issues: string[] = []
    for (const [id, e] of events) {
        if (id < EXTENSION_FLOOR) continue
        const mny = e.effect?.MNY ?? 0
        const cash = e.effect?.flags?.F_CASH ?? 0
        const gated = hasMoneyGate(e.include) || (e.branch ?? []).some(b => hasMoneyGate(b.condition))
        if (mny < MAX_EXTENSION_MNY_LOSS)
            issues.push(`扩展事件 ${id} 直接 MNY 跌幅越界：${mny}`)
        if (mny < MAX_EXTENSION_MNY_UNGATED && !gated)
            issues.push(`扩展事件 ${id} 直接 MNY=${mny} 缺少 MNY>= 门槛`)
        if (cash < MAX_EXTENSION_CASH_LOSS)
            issues.push(`扩展事件 ${id} F_CASH 支出越界：${cash}`)
    }
    return issues
}
