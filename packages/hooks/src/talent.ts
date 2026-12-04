import { useCallback } from 'react'
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useConfig, useProfile, useSetStep, Step } from '.'
import { useRng } from './seed'
import { pull, exclude, pick, type PickResult } from '@remake/core'
import type { Talent } from '@remake/data'

export const pickedAtom = atom(new Set<Talent['id']>())
export const replacedAtom = atom<PickResult | null>(null)
/**
 * 这一抽抽到的候选列表。
 *
 * 原来它是 Pick 组件的 useState，只有那个组件自己看得见——开发者面板
 * 想「在抽取界面换掉某个天赋」时改不到它，改天赋池也不影响已抽出的列表。
 * 放到 atom 里之后，面板和界面读写的是同一份。
 */
export const pulledAtom = atom<Talent['id'][] | null>(null)

export const useTalentReset = () => {
    const setPicked = useSetAtom(pickedAtom)
    const setReplaced = useSetAtom(replacedAtom)
    const setPulled = useSetAtom(pulledAtom)
    return useCallback(() => {
        setPicked(new Set())
        setReplaced(null)
        setPulled(null)
    }, [setPicked, setReplaced, setPulled])
}

export const usePicked = () => {
    const picked = useAtomValue(pickedAtom)
    if (!picked) throw new Error('No talents picked')
    return picked
}
export const useReplaced = () => {
    const replaced = useAtomValue(replacedAtom)
    if (!replaced) throw new Error('No talents replaced')
    return replaced
}

export const useTalentPuller = () => {
    const { pull: p } = useConfig()
    const [profile] = useProfile()
    const rng = useRng()
    const [pulled, setPulled] = useAtom(pulledAtom)
    const puller = useCallback(
        () => setPulled(pull(p, profile, rng)),
        [p, profile, rng, setPulled],
    )
    return [pulled, puller] as const
}

/** 抽取列表的只读/只写入口，给开发者面板用 */
export const usePulledTalents = () => useAtomValue(pulledAtom)
export const useSetPulledTalents = () => useSetAtom(pulledAtom)
export const useSetPickedTalents = () => useSetAtom(pickedAtom)

export type PickOk = { type: 'ok'; talent?: never }
export type PickNe = { type: 'ne'; talent?: never }
export type PickEx = { type: 'ex'; talent: Talent['id'] }
export type PickerResult = PickOk | PickNe | PickEx

export const useTalentPicker = () => {
    const { max } = useConfig()
    const [picked, setPicked] = useAtom(pickedAtom)
    const picker = useCallback(
        (talent: Talent['id']): PickerResult => {
            if (!picked) {
                setPicked(new Set([talent]))
                return { type: 'ok' }
            }
            if (picked.has(talent)) {
                const next = new Set(picked)
                next.delete(talent)
                setPicked(next)
                return { type: 'ok' }
            }
            if (picked.size >= max) return { type: 'ne' }
            const e = exclude(talent, picked)
            if (e) return { type: 'ex', talent: e }
            const next = new Set([...picked, talent])
            setPicked(next)
            return { type: 'ok' }
        },
        [max, picked, setPicked],
    )
    return [picked, picker] as const
}

export const useSubmitIsEnable = () => {
    const { max, min } = useConfig()
    const picked = useAtomValue(pickedAtom)
    const enabled = picked.size >= min && picked.size <= max
    return { min, max, enabled } as const
}

export const useTalentSubmit = () => {
    const picked = useAtomValue(pickedAtom)
    const setReplaced = useSetAtom(replacedAtom)
    const { enabled } = useSubmitIsEnable()
    const setStep = useSetStep()
    const rng = useRng()
    return useCallback(
        () => {
            if (!enabled) throw new Error('Not enough talents picked')
            setReplaced(pick(picked, rng))
            setStep(Step.Alloc)
        },
        [enabled, picked, rng, setReplaced, setStep],
    )
}
