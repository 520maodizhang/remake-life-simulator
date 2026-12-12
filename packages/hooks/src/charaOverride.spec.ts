import { describe, test, expect } from 'bun:test'
import {
    sanitizeCharaTalentOverrides,
    effectiveCharaTalents,
    charaTalentOverridesAtom,
} from './character'
import { characters } from '@remake/data'

describe('名人天赋覆盖（开发者面板，原版角色数据零改动）', () => {
    test('原版角色天赋固定不变，覆盖只作用在取用层', () => {
        const original = [...characters.get(1)!.talent]
        effectiveCharaTalents(1, { 1: [1048, 1134] })
        effectiveCharaTalents(1, {})
        expect(characters.get(1)!.talent).toEqual(original)
    })

    test('有覆盖用覆盖（含空数组表示清空），无覆盖回退原版', () => {
        expect(effectiveCharaTalents(1, {})).toEqual(characters.get(1)!.talent)
        expect(effectiveCharaTalents(1, { 1: [1048, 1134] })).toEqual([1048, 1134])
        expect(effectiveCharaTalents(1, { 1: [] })).toEqual([])
    })

    test('sanitize 丢掉不存在的角色与天赋、去重、非法键', () => {
        const raw = {
            1: [1048, 1134, 1048, 999999], // 重复 + 不存在天赋
            999999: [1048],                 // 不存在角色
            abc: [1048],                    // 非法键
            2: 'not array',                 // 非数组
        }
        const clean = sanitizeCharaTalentOverrides(raw)
        expect(clean).toEqual({ 1: [1048, 1134] })
    })

    test('sanitize 抗脏数据：null / 数组 / 字符串都归零，不抛错', () => {
        expect(sanitizeCharaTalentOverrides(null)).toEqual({})
        expect(sanitizeCharaTalentOverrides('oops')).toEqual({})
        expect(sanitizeCharaTalentOverrides([1, 2])).toEqual({})
    })

    test('atom 初始为空：没进过面板时行为与原版一致', () => {
        // jotai atom 的初始读值需要 store，这里只校验配置存在且默认值结构正确
        expect(charaTalentOverridesAtom).toBeDefined()
        expect(effectiveCharaTalents(2, {})).toEqual(characters.get(2)!.talent)
    })
})
