import type { Config } from '@remake/hooks'

/**
 * 开发者面板改动的持久化。
 *
 * 面板改的是运行时的 configAtom，只在内存里，刷新就回到默认值。
 * 这里把改动落到 localStorage，再由 config.ts 在启动时覆盖回去。
 *
 * 只存数字，不存整份 Config：Config 里有 Map 和函数（rated additions），
 * 序列化会丢，而且键名一旦用中文名存下来，以后改结构就再也对不上。
 */
const KEY = 'remake-dev-overrides'

export interface DevOverrides {
    points?: number
    allocate?: number
    spirit?: number
    pullCount?: number
    max?: number
    min?: number
    lock?: number
    mode?: number
    features?: number
    /** 天赋抽取权重，键是稀有度 0~3 */
    rates?: Record<string, number>
}

export function loadOverrides(): DevOverrides {
    try {
        const raw = localStorage.getItem(KEY)
        if (!raw) return {}
        const parsed = JSON.parse(raw)
        return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
        return {}
    }
}

export function saveOverrides(overrides: DevOverrides) {
    try {
        const clean = Object.fromEntries(
            Object.entries(overrides).filter(([, v]) => v !== undefined),
        )
        localStorage.setItem(KEY, JSON.stringify(clean))
    } catch {
        /* 隐私模式写不进去，忽略：面板本次会话仍然生效 */
    }
}

export function clearOverrides() {
    try {
        localStorage.removeItem(KEY)
    } catch {
        /* 同上 */
    }
}

/** 从当前 config 抽出需要持久化的字段 */
export function overridesFromConfig(config: Config): DevOverrides {
    const rates: Record<string, number> = {}
    for (const [grade, weight] of config.pull.rate.base) rates[String(grade)] = weight
    return {
        points: config.points,
        allocate: config.allocate,
        spirit: config.spirit,
        pullCount: config.pull.count,
        max: config.max,
        min: config.min,
        lock: config.lock,
        mode: config.mode,
        features: config.features,
        rates,
    }
}
