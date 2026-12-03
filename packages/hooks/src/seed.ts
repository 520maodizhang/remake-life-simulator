import { useCallback } from 'react'
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { seedRandom, type RNG } from '@remake/vitex'

/**
 * 种子回放：设置种子后，整局游戏的天赋抽取、角色生成、事件推进
 * 都使用同一个确定性 RNG 实例；同一种子 + 同样的操作顺序必然复现同一人生。
 * 未设置（null）时走默认的 Math.random。
 */
const seedTextAtom = atom<string | null>(null)
const rngAtom = atom<RNG | null>(null)

export const useSeed = () => useAtomValue(seedTextAtom)

/** 设置种子并立即重置 RNG 序列（从头开始） */
export const useSetSeed = () => {
    const setSeed = useSetAtom(seedTextAtom)
    const setRng = useSetAtom(rngAtom)
    return useCallback(
        (seed: string | null) => {
            setSeed(seed)
            setRng(seed === null ? null : seedRandom(seed))
        },
        [setSeed, setRng],
    )
}

/** 取当前局稳定持有的 RNG；无种子时返回 undefined 走 Math.random */
export const useRng = (): RNG | undefined =>
    useAtomValue(rngAtom) ?? undefined

/** 重开一局时重置 RNG 序列 */
export const useResetRng = () => {
    const seed = useAtomValue(seedTextAtom)
    const setRng = useSetAtom(rngAtom)
    return useCallback(() => {
        setRng(seed === null ? null : seedRandom(seed))
    }, [seed, setRng])
}
