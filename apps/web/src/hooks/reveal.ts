/**
 * 年度播放的逐行揭示状态机（纯函数，不碰引擎、不碰 RNG）。
 *
 * 引擎 next() 一次算完一整年，返回该年的 talents / events / achievements；
 * 展示层把它们拍平成行，按这个状态机一行一行放出来，避免「点一下一整年
 * 全倒出来」。玩家不做选择：点击只是推进播放，不改任何判定与结果。
 *
 * shown 的含义：当前最后一年已经揭示了几行。历史年份始终全部显示。
 */
export interface RevealInput {
    /** 当前最后一年已揭示的行数 */
    shown: number
    /** 当前最后一年的总行数 */
    lines: number
    /** 引擎是否已判定本局结束 */
    ended: boolean
}

export type RevealAction =
    | { kind: 'reveal'; shown: number }
    | { kind: 'next'; shown: number }
    | { kind: 'idle'; shown: number }

export function advanceReveal({ shown, lines, ended }: RevealInput): RevealAction {
    if (shown < lines) return { kind: 'reveal', shown: shown + 1 }
    // 新的一年立刻揭示第一行，剩下的行再按间隔逐条补齐
    if (!ended) return { kind: 'next', shown: 1 }
    return { kind: 'idle', shown }
}

/** 当前最后一年是否还有没放完的行 */
export function hasPendingLines({
    shown,
    lines,
}: Pick<RevealInput, 'shown' | 'lines'>): boolean {
    return shown < lines
}
