import { expect, test, describe } from 'bun:test'
import { HEAVEN_TALENT_ID } from '@remake/data'
import { createState } from './state'
import { canAppendAddendum, trigger } from './event'
import { isTimeJumpEvent } from './timing'
import { enableMapSet, produce } from 'immer'
enableMapSet()

/**
 * 追加文本共性护栏：死亡之后、时间跳跃（倒流）当下，全部追加文本都不出现。
 * 覆盖 eventAddenda（53874/53875）、天道战斗追加句（54201~54204）与未来新增追加。
 */
describe('追加文本共性护栏（死亡 / 时间跳跃）', () => {
    const profile = (talents: number[] = [], evts: number[] = []) => ({
        times: 0,
        talents: new Set(talents),
        achievements: new Set<number>(),
        events: new Set(evts),
    })
    const baseState = (evts: number[] = [], talents: number[] = [], age = 30) =>
        produce(
            createState({ charm: 2, intelligence: 2, strength: 2, money: 2, spirit: 5 }, talents),
            draft => {
                draft.props.current.age = age
                draft.events = new Set(evts)
            },
        )

    test('时间跳跃由 effect.AGE < 0 派生，不硬编码事件 ID', () => {
        for (const id of [11468, 11469, 20390, 20409]) expect(isTimeJumpEvent(id)).toBe(true)
        for (const id of [10000, 11305, 10290]) expect(isTimeJumpEvent(id)).toBe(false)
    })

    test('护栏单一判定：死亡链 / 已死状态 / 倒流链 / 年度挂起全部拦下，常态放行', () => {
        const s = baseState([11305])
        expect(canAppendAddendum(s, [11305])).toBe(true)
        expect(canAppendAddendum(s, [10290, 10000])).toBe(false)
        expect(canAppendAddendum(baseState([11305, 10000]), [11305])).toBe(false)
        expect(canAppendAddendum(s, [11468])).toBe(false)
        expect(canAppendAddendum(s, [11468, 10290])).toBe(false)
        expect(canAppendAddendum(s, [11305], true)).toBe(false)
    })

    test('死亡链不再追加癌症感慨 53874（原版词条零改动）', () => {
        const p = profile([], [11305, 10009, 10010])
        const s = baseState([11305, 10009, 10010])
        for (const id of [10290, 11306, 53852, 53871]) {
            expect(trigger(id, s, p).triggers).toEqual([id, 10000])
        }
    })

    test('非死亡时癌症追加文本照常出现', () => {
        const p = profile([], [10290])
        expect(trigger(11305, baseState([10290]), p).triggers).toEqual([11305, 53875])
        expect(trigger(53847, baseState([11305]), profile([], [11305])).triggers)
            .toContain(53874)
    })

    test('死亡之后不再追加天道战斗句，活着时照常 7:3', () => {
        const p = profile([HEAVEN_TALENT_ID])
        const alive = baseState([], [HEAVEN_TALENT_ID])
        expect(trigger(20332, alive, p).triggers).toEqual([20332, 54202])
        const dead = baseState([10000], [HEAVEN_TALENT_ID])
        expect(trigger(20332, dead, p).triggers).toEqual([20332])
    })

    test('时间跳跃当下不追加任何文本，且倒流后接死亡链也不追加', () => {
        const p = profile([1133], [11305, 10009])
        const s = baseState([11305, 10009], [1133])
        const rewind = trigger(11468, s, p)
        expect(rewind.triggers).toEqual([11468])
        expect(rewind.state.props.current.age).toBe(25)
        expect(trigger(10290, rewind.state, p).triggers).toEqual([10290, 10000])
    })

    test('年度级挂起：主线发生倒流时，同年风味轨的追加文本一并挂起', () => {
        const p = profile([], [11305])
        const s = baseState([11305])
        expect(trigger(53847, s, p, undefined, true).triggers).toEqual([53847])
        expect(trigger(53847, s, p, undefined, false).triggers).toContain(53874)
    })
})
