import { useCallback, useState } from 'react'
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai'
import { pickedAtom, replacedAtom, baseAllocAtom } from '.'
import { useConfig, useSetStep, Step } from '.'
import { useRng } from './seed'
import { uniqueGenerate, startUnique, startChara } from '@remake/core'
import { pullChara, pick } from '@remake/core'
import type { BaseChara, PullCharaTms } from '@remake/core'
import { characters } from '@remake/data'
import type { Character } from '@remake/data'
import type { RNG } from '@remake/vitex'

export const uniqueAtom = atom<BaseChara | null>(null)
export const timesAtom = atom<PullCharaTms | undefined>(undefined)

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
                result = startChara(picked.id)
            }
            setPicked(new Set(result.talents))
            setReplaced(pick(result.talents, rng ?? globalRng))
            setBaseAlloc(result.allocation)
            setStep(Step.Alloc)
        },
        [unique, globalRng, setPicked, setReplaced, setBaseAlloc, setStep],
    )
}

export { charaPropToBaseAlloc as convertProps } from '@remake/core'
