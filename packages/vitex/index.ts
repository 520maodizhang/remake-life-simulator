export type RNG = (max?: number, min?: number) => number
export function random(max: number = 1, min: number = 0, rng?: RNG): number {
    if (rng) return rng(max, min)
    if (max < min) [max, min] = [min, max]
    return Math.floor(Math.random() * (max - min + 1)) + min
}
export function pick<T>(items: T[], rng?: RNG) {
    if (items.length === 0) return null
    return items[random(items.length - 1, 0, rng)] ?? null
}
export type WeightItem<T> = readonly [T, number]
export function pickWeight<T>(items: WeightItem<T>[], rng?: RNG) {
    // 非正权重不参与抽取：它们原本也永远选不中，却会污染 totalWeight
    // 导致概率偏移；全部无效时返回 null 而不是产生随机区间反转。
    const valid = items.filter(([, weight]) => weight > 0)
    if (valid.length === 0) return null
    const totalWeight = valid.reduce((sum, [, weight]) => sum + weight, 0)
    let mark = random(totalWeight - 1, 0, rng)
    for (const [item, weight] of valid) {
        if (mark < weight) return item
        mark -= weight
    }
    return null
}

/** 把字符串散列为 32 位无符号整数 */
export function hashSeed(seed: string | number): number {
    if (typeof seed === 'number') return seed >>> 0
    let h = 2166136261
    for (let i = 0; i < seed.length; i++) {
        h ^= seed.charCodeAt(i)
        h = Math.imul(h, 16777619)
    }
    return h >>> 0
}

/**
 * 可复现的随机数发生器（mulberry32），签名与 RNG 一致。
 * 同一种子必然得到同一序列，用于种子回放与回归测试。
 */
export function seedRandom(seed: string | number): RNG {
    let s = hashSeed(seed)
    const next = () => {
        s = (s + 0x6d2b79f5) >>> 0
        let t = s
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    return (max: number = 1, min: number = 0) => {
        if (max < min) [max, min] = [min, max]
        return Math.floor(next() * (max - min + 1)) + min
    }
}

export function sum(arr: number[]) {
    return arr.reduce((sum, v) => sum + v, 0)
}

export function shuffle<T>(array: T[], rng?: RNG): T[] {
    const result = [...array]
    for (let i = result.length - 1; i > 0; i--) {
        const j = random(i, 0, rng)
        const temp = result[i]
        result[i] = result[j]!
        result[j] = temp!
    }
    return result
}

export function keys<T extends object, K extends keyof T = never>(
    obj: T,
    filter?: K[],
): Exclude<keyof T, K>[] {
    const allKeys = Object.keys(obj) as (keyof T)[]
    if (!filter || filter.length === 0) return allKeys as Exclude<keyof T, K>[]
    const filterSet = new Set<keyof T>(filter)
    return allKeys.filter(key => !filterSet.has(key)) as Exclude<keyof T, K>[]
}
// 定义获取字段值的方法签名
export type GetValueFn = (
    fieldName: string,
) => string | number | boolean | null | undefined
export function format(str: string, getValueFn: GetValueFn): string {
    if (!str) return ''
    return str.replace(
        /\{([^}]+)\}/g,
        (match: string, fieldName: string): string => {
            const value = getValueFn(fieldName)
            if (value === undefined || value === null) return match
            return String(value)
        },
    )
}

export function zoneFit(value: number, zone: [number, number]) {
    const max = Math.max(zone[0], zone[1])
    if (value > max) return max
    const min = Math.min(zone[0], zone[1])
    if (value < min) return min
    return value
}

export function chunksMap<T, R>(
    array: T[],
    size: number,
    mapFn: (chunk: T[], index: number) => R,
): R[] {
    const result: R[] = []

    for (let i = 0; i < array.length; i += size) {
        const chunk = array.slice(i, i + size)
        result.push(mapFn(chunk, Math.floor(i / size)))
    }
    return result
}
