import { describe, expect, test } from 'vitest'
import { pickToastAchvs } from './Achv'

describe('成就提示节流：原版优先，不刷屏', () => {
    test('原版成就优先于自创，同批最多两条且稀有度高者优先', () => {
        // 1 / 2 为原版成就，1003 / 1007 为自创（校准后稀有度仍不越权）
        const got = pickToastAchvs([1003, 1, 1007, 2])
        expect(got.length).toBe(2)
        expect(got.every(id => id < 1000)).toBe(true)
        expect(got).toContain(1)
        expect(got).toContain(2)
    })

    test('一批里只有自创成就时只露一次脸，取稀有度最高的', () => {
        const got = pickToastAchvs([1111, 1003, 1008])
        expect(got.length).toBe(1)
        expect(got[0]).toBe(1003) // g2 校准后仍高于 1111 的 g0
    })

    test('空数组与重复 ID 都安全', () => {
        expect(pickToastAchvs([])).toEqual([])
        expect(pickToastAchvs([1, 1])).toEqual([1])
    })
})
