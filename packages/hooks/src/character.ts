import { useCallback, useState } from 'react'
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai'
import { pickedAtom, replacedAtom, baseAllocAtom } from '.'
import { useConfig, useSetStep, Step } from '.'
import { useRng } from './seed'
import { uniqueGenerate, startUnique, startChara } from '@remake/core'
import { pullChara, pick } from '@remake/core'
import type { BaseChara, PullCharaTms } from '@remake/core'
import { characters, talents } from '@remake/data'
import type { Character } from '@remake/data'
import type { RNG } from '@remake/vitex'

export const uniqueAtom = atom<BaseChara | null>(null)
export const timesAtom = atom<PullCharaTms | undefined>(undefined)

/**
 * 名人天赋覆盖（开发者面板专用）。
 *
 * 原版 100 个历史人物的天赋写在 `characters` 里，是固定数据。调职业线时
 * 需要固定一组天赋反复跑同一条线，所以做成覆盖层：只登记"角色 ID → 天赋数组"，
 * 开局提交时盖掉原版天赋，原版角色数据和引擎一律不动。删掉该角色的覆盖即还原。
 *
 * 这是局外持久化的调试开关，不进 profile、不改玩家界面、不新增决策点。
 */
export type CharaTalentOverrides = Record<number, number[]>
export const charaTalentOverridesAtom = atom<CharaTalentOverrides>({})

/** 存档可能被手改：只留下真实存在的角色 ID 与天赋 ID，去重、丢弃非法项 */
export function sanitizeCharaTalentOverrides(raw: unknown): CharaTalentOverrides {
    if (!raw || typeof raw !== 'object') return {}
    const out: CharaTalentOverrides = {}
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
        const id = Number(key)
        // 键必须是真实角色，且 value 是数组；天赋 id 必须存在，去重
        if (!Number.isInteger(id) || !characters.has(id) || !Array.isArray(value)) continue
        const clean = Array.from(new Set(value.map(Number))).filter(
            tid => Number.isInteger(tid) && talents.has(tid),
        )
        out[id] = clean
    }
    return out
}

/** 取角色开局天赋：有覆盖用覆盖（哪怕是空数组），否则原版固定天赋 */
export function effectiveCharaTalents(
    id: Character['id'],
    overrides: CharaTalentOverrides,
): number[] {
    return overrides[id] ?? characters.get(id)!.talent
}

export const useCharaTalentOverrides = () => useAtomValue(charaTalentOverridesAtom)
export const useCharaTalentOverridesInject = () => {
    const set = useSetAtom(charaTalentOverridesAtom)
    return useCallback((raw: unknown) => set(sanitizeCharaTalentOverrides(raw)), [set])
}

export const useUnique = () => useAtomValue(uniqueAtom)
export const useUniqueInject = () => {
    const setUnique = useSetAtom(uniqueAtom)
    return useCallback((unique: BaseChara) => setUnique(unique), [setUnique])
}

export const useUniqueGenerator = () => {
    const { config } = useConfig().unique
    const [unique, setUnique] = useAtom(uniqueAtom)
    const rng = useRng()
    const generator = useCallback(
        () => {
            if (unique) return unique
            const generated = uniqueGenerate(config, rng)
            setUnique(generated)
            return generated
        },
        [config, unique, rng, setUnique],
    )
    return [unique, generator] as const
}

export interface PullCharaResult {
    characters: Character['id'][]
    unique: boolean
    /** 已抽次数 */
    times: number
    /** 已收集的不同角色数 */
    collected: number
    /** 角色总数 */
    total: number
    /** 接近保底：已抽次数足够时，未收集角色权重会被抬升 */
    pity: boolean
}
export const useCharaPuller = () => {
    const { unique: u, chara } = useConfig()
    const [unique] = useAtom(uniqueAtom)
    const rng = useRng()
    const [times, setTimes] = useAtom(timesAtom)
    const first = pullChara(chara, times, rng)
    const [pulled, setPulled] = useState<PullCharaResult>({
        characters: first.characters,
        unique: !!unique,
        times: first.times.times,
        collected: first.times.drawns.size,
        total: characters.size,
        pity: first.times.times >= chara.knife,
    })
    const puller = useCallback(() => {
        const result = pullChara(chara, times, rng)
        setTimes(result.times)
        setPulled({
            characters: result.characters,
            unique: !!unique || result.times.times >= u.limit * chara.count,
            times: result.times.times,
            collected: result.times.drawns.size,
            total: characters.size,
            pity: result.times.times >= chara.knife,
        })
    }, [u, chara, unique, times, setTimes, rng])
    return [pulled, puller] as const
}

export type PickUnique = { type: 'unique'; id?: never }
export type PickCharacter = {
    type: 'character'
    id: Character['id']
}
export type CharaPick = PickUnique | PickCharacter
export const useCharaPicker = () => {
    const [picked, setPicked] = useState<CharaPick | null>(null)
    const chara = useCallback(
        (id: Character['id']) => setPicked({ type: 'character', id }),
        [setPicked],
    )
    const uni = useCallback(() => setPicked({ type: 'unique' }), [setPicked])
    return [picked, { chara, unique: uni }] as const
}

export const useCharaSubmit = () => {
    const unique = useAtomValue(uniqueAtom)
    const overrides = useAtomValue(charaTalentOverridesAtom)
    const setStep = useSetStep()
    const setPicked = useSetAtom(pickedAtom)
    const setReplaced = useSetAtom(replacedAtom)
    const setBaseAlloc = useSetAtom(baseAllocAtom)
    const globalRng = useRng()
    return useCallback(
        (picked: CharaPick, rng?: RNG) => {
            let result
            if (picked.type === 'unique') {
                if (!unique)
                    throw new Error('Unique character not generated yet')
                result = startUnique(unique)
            } else {
                const talents = effectiveCharaTalents(picked.id, overrides)
                result = { ...startChara(picked.id), talents }
            }
            setPicked(new Set(result.talents))
            setReplaced(pick(result.talents, rng ?? globalRng))
            setBaseAlloc(result.allocation)
            setStep(Step.Alloc)
        },
        [unique, overrides, globalRng, setPicked, setReplaced, setBaseAlloc, setStep],
    )
}

export { charaPropToBaseAlloc as convertProps } from '@remake/core'
