import { useCallback } from 'react'
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { useConfig, useReplaced, useIsClassic } from '.'
import type { Allocation } from '@remake/core'
import { keys, shuffle, zoneFit, random } from '@remake/vitex'
import type { RNG } from '@remake/vitex'

export type UserAllocation = Omit<Allocation, 'spirit'>
const init: UserAllocation = {
    charm: 0,
    intelligence: 0,
    strength: 0,
    money: 0,
}
export const baseAllocAtom = atom<UserAllocation>({ ...init })
export const allocAtom = atom<UserAllocation>({ ...init })

const alloced = (alloc: UserAllocation) =>
    Object.values(alloc).reduce((a, b) => a + b, 0)

export const useAllocReset = () => {
    const setBaseAlloc = useSetAtom(baseAllocAtom)
    const setAlloc = useSetAtom(allocAtom)
    return useCallback(() => {
        setBaseAlloc({ ...init })
        setAlloc({ ...init })
    }, [setBaseAlloc, setAlloc])
}
export const useBaseAlloc = () => useAtomValue(baseAllocAtom)
export const useAlloc = () => {
    const base = useAtomValue(baseAllocAtom)
    const alloc = useAtomValue(allocAtom)
    const final = {
        charm: base.charm + alloc.charm,
        intelligence: base.intelligence + alloc.intelligence,
        strength: base.strength + alloc.strength,
        money: base.money + alloc.money,
    }
    return { base, alloc, final }
}
export const usePoints = () => {
    const isClassic = useIsClassic()
    const { additionalPoints } = useReplaced()
    const additional = additionalPoints.points
    const ba = useAtomValue(baseAllocAtom)
    const { points } = useConfig()
    const base = isClassic ? points : alloced(ba)
    const total = isClassic ? points + additional : additional
    return { base, total, additional }
}

export const useLeftPoints = () => {
    const points = usePoints()
    const alloc = useAtomValue(allocAtom)
    const ca = alloced(alloc)
    const left = points.total - ca
    return { ...points, left, alloced: ca }
}

export const useAllocBefore = () => {
    const { allocate } = useConfig()
    const { total } = usePoints()
    const isClassic = useIsClassic()
    const isPositive = total >= 0
    const limit = isClassic
        ? allocate
        : Math.min(Math.ceil(Math.abs(total) / 2), allocate) *
          (isPositive ? 1 : -1)
    return { total, limit, isPositive, isClassic }
}

export const useAllocator = () => {
    const { total, limit } = useAllocBefore()
    const alloc = useAlloc()
    const setAlloc = useSetAtom(allocAtom)
    const allocator = useCallback(
        (key: keyof UserAllocation, value: number) => {
            setAlloc(prev => {
                const last = prev[key]
                const left = total - alloced(prev) + last
                const max = zoneFit(left, [0, limit])
                const final = zoneFit(value, [0, max])
                if (last === final) return prev
                return { ...prev, [key]: final }
            })
        },
        [limit, total, setAlloc],
    )
    return [alloc, allocator] as const
}

export const usePointRandomizer = () => {
    const { total, limit } = useAllocBefore()
    const setAlloc = useSetAtom(allocAtom)
    return useCallback(
        (rng?: RNG) => {
            const keys0 = keys(init)
            /* 负点数（自由分配扣过头的天赋）仍走原版算法：那时 limit 为负，
             * 「逐点落子」没有意义（容量为负），乱改会算出更离谱的值。 */
            if (total <= 0 || limit <= 0) {
                const suffled = shuffle(keys0, rng)
                let left = total
                const alloc = { ...init }
                while (suffled.length) {
                    const key = suffled.pop()!
                    const n = suffled.length
                    const max = zoneFit(limit, [0, left])
                    const min = zoneFit(left - n * limit, [0, limit])
                    const value = random(max, min, rng)
                    alloc[key] = value
                    left -= value
                }
                setAlloc(alloc)
                return
            }
            /* 随机分配的旧实现是「洗牌后逐项取随机值」，常常给出 10/0/7/3
             * 这种两极分化的结果。这里改成「先均分、再随机搬几趟」：
             * 每项先拿到 floor(总点/项数)，余数随机落到还有容量的项上，
             * 最后做几趟「从多的项搬 1 点到少的项」的随机交换。
             * 总量、单项上限与原来完全一致，但结果落在均值附近（20 点约 3~7），
             * 既不会冒出 0，也不会一上来就顶到上限。 */
            const n = keys0.length
            const base = Math.floor(total / n)
            const rem = total - base * n
            const alloc = { ...init }
            const order = shuffle(keys0, rng)
            for (const key of order) alloc[key] = Math.min(base, limit)
            const spare = order.filter(key => alloc[key] < limit)
            for (let i = 0; i < rem && spare.length; i++) {
                const idx = random(spare.length - 1, 0, rng)
                const key = spare[idx]!
                alloc[key] += 1
                if (alloc[key] >= limit) spare.splice(idx, 1)
            }
            for (let i = 0; i < n * 2; i++) {
                const from = order[random(n - 1, 0, rng)]!
                const to = order[random(n - 1, 0, rng)]!
                if (from === to || alloc[from] <= 0 || alloc[to] >= limit) continue
                alloc[from] -= 1
                alloc[to] += 1
            }
            setAlloc(alloc)
        },
        [total, limit, setAlloc],
    )
}

export const useAllocSubmit = () => {}
