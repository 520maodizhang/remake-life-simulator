import { describe, expect, test } from 'vitest'
import { advanceReveal, hasPendingLines } from './reveal'

describe('逐行揭示状态机', () => {
    test('多行年份一次只揭示一行，不一次性全倒出来', () => {
        let shown = 1
        const seen: number[] = [shown]
        for (let i = 0; i < 4; i++) {
            const act = advanceReveal({ shown, lines: 5, ended: false })
            expect(act.kind).toBe('reveal')
            shown = act.shown
            seen.push(shown)
        }
        expect(seen).toEqual([1, 2, 3, 4, 5])
    })

    test('放完本年且未结束才计算下一年，新一年立刻出第一行', () => {
        expect(advanceReveal({ shown: 2, lines: 3, ended: false })).toEqual({
            kind: 'reveal',
            shown: 3,
        })
        expect(advanceReveal({ shown: 3, lines: 3, ended: false })).toEqual({
            kind: 'next',
            shown: 1,
        })
    })

    test('单行年份：第一行出完直接进下一年', () => {
        expect(advanceReveal({ shown: 1, lines: 1, ended: false })).toEqual({
            kind: 'next',
            shown: 1,
        })
    })

    test('结束那年仍把剩余行放完，放完才归 idle', () => {
        expect(advanceReveal({ shown: 1, lines: 4, ended: true })).toEqual({
            kind: 'reveal',
            shown: 2,
        })
        expect(advanceReveal({ shown: 4, lines: 4, ended: true })).toEqual({
            kind: 'idle',
            shown: 4,
        })
    })

    test('hasPendingLines 反映本年是否还有未揭示行', () => {
        expect(hasPendingLines({ shown: 1, lines: 3 })).toBe(true)
        expect(hasPendingLines({ shown: 3, lines: 3 })).toBe(false)
    })
})
