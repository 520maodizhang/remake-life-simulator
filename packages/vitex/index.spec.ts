import { expect, test, describe } from 'bun:test'
import { pickWeight, pick, random, shuffle, seedRandom } from '.'

describe('vitex', () => {
    test('pickWeight 正常加权', () => {
        const rng = seedRandom('normal')
        const counts: Record<string, number> = { a: 0, b: 0 }
        for (let i = 0; i < 1000; i++) {
            counts[pickWeight([['a', 9], ['b', 1]], rng)!]!++
        }
        expect(counts.a! > counts.b!).toBe(true)
    })

    test('pickWeight 过滤非正权重，不再概率偏移', () => {
        // 负权重项原本会污染 totalWeight，导致 a 的实际概率偏高
        const rng = seedRandom('negative')
        const counts: Record<string, number> = { a: 0, b: 0 }
        for (let i = 0; i < 1000; i++) {
            counts[
                pickWeight([['a', 1], ['b', -1]], rng)!
            ]!++
        }
        expect(counts.b).toBe(0)
        expect(counts.a).toBe(1000)
    })

    test('pickWeight 全部非正权重返回 null', () => {
        expect(pickWeight([['a', 0], ['b', -1]])).toBe(null)
    })

    test('pickWeight 空列表返回 null', () => {
        expect(pickWeight([])).toBe(null)
    })

    test('pick 空列表返回 null', () => {
        expect(pick([])).toBe(null)
    })

    test('seedRandom 同种子可复现', () => {
        const a = seedRandom('same-seed')
        const b = seedRandom('same-seed')
        const seqA = Array.from({ length: 20 }, () => a(100))
        const seqB = Array.from({ length: 20 }, () => b(100))
        expect(seqA).toEqual(seqB)
    })

    test('seedRandom 不同种子不同序列', () => {
        const a = seedRandom('seed-a')
        const b = seedRandom('seed-b')
        expect(a(1000)).not.toBe(b(1000))
    })

    test('seedRandom 保持在区间内且含端点', () => {
        const rng = seedRandom('range')
        for (let i = 0; i < 100; i++) {
            const v = rng(5, 2)
            expect(v >= 2 && v <= 5).toBe(true)
        }
    })

    test('random 交换反转区间', () => {
        const rng = seedRandom('swap')
        for (let i = 0; i < 50; i++) {
            const v = rng(2, 5) // min > max
            expect(v >= 2 && v <= 5).toBe(true)
        }
    })

    test('shuffle 不修改原数组且为排列', () => {
        const rng = seedRandom('shuffle')
        const src = [1, 2, 3, 4, 5]
        const out = shuffle(src, rng)
        expect(src).toEqual([1, 2, 3, 4, 5])
        expect(out.slice().sort()).toEqual([1, 2, 3, 4, 5])
    })
})
