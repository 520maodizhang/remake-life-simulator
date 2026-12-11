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
/** 概率化 v1 专用随机流：与主 RNG 分开，避免多出来的骰子打乱老种子 */
const chanceRngAtom = atom<RNG | null>(null)
/** 时序随机专用流：delay/cooldown 区间的掷骰独立于主抽取流与概率流 */
const timingRngAtom = atom<RNG | null>(null)
/** 风味轨道专用流：3.5 关系风味事件抽取与衰减掷骰，独立于其它三条流 */
const flavorRngAtom = atom<RNG | null>(null)

export const useSeed = () => useAtomValue(seedTextAtom)

/** 设置种子并立即重置 RNG 序列（从头开始） */
export const useSetSeed = () => {
    const setSeed = useSetAtom(seedTextAtom)
    const setRng = useSetAtom(rngAtom)
    const setChanceRng = useSetAtom(chanceRngAtom)
    const setTimingRng = useSetAtom(timingRngAtom)
    const setFlavorRng = useSetAtom(flavorRngAtom)
    return useCallback(
        (seed: string | null) => {
            setSeed(seed)
            setRng(seed === null ? null : seedRandom(seed))
            setChanceRng(seed === null ? null : seedRandom(`${seed}:chance`))
            setTimingRng(seed === null ? null : seedRandom(`${seed}:timing`))
            setFlavorRng(seed === null ? null : seedRandom(`${seed}:flavor`))
        },
        [setSeed, setRng, setChanceRng, setTimingRng, setFlavorRng],
    )
}

/** 取当前局稳定持有的 RNG；无种子时返回 undefined 走 Math.random */
export const useRng = (): RNG | undefined =>
    useAtomValue(rngAtom) ?? undefined

export const useChanceRng = (): RNG | undefined =>
    useAtomValue(chanceRngAtom) ?? undefined

export const useTimingRng = (): RNG | undefined =>
    useAtomValue(timingRngAtom) ?? undefined

export const useFlavorRng = (): RNG | undefined =>
    useAtomValue(flavorRngAtom) ?? undefined

/** 重开一局时重置 RNG 序列 */
export const useResetRng = () => {
    const seed = useAtomValue(seedTextAtom)
    const setRng = useSetAtom(rngAtom)
    const setChanceRng = useSetAtom(chanceRngAtom)
    const setTimingRng = useSetAtom(timingRngAtom)
    const setFlavorRng = useSetAtom(flavorRngAtom)
    return useCallback(() => {
        setRng(seed === null ? null : seedRandom(seed))
        setChanceRng(seed === null ? null : seedRandom(`${seed}:chance`))
        setTimingRng(seed === null ? null : seedRandom(`${seed}:timing`))
        setFlavorRng(seed === null ? null : seedRandom(`${seed}:flavor`))
    }, [seed, setRng, setChanceRng, setTimingRng, setFlavorRng])
}
