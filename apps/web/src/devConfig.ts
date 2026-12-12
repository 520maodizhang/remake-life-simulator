import type { Config } from '@remake/hooks'

/**
 * 开发者面板改动的持久化。
 *
 * 面板改的是运行时的 configAtom，只在内存里，刷新就回到默认值。
 * 这里把改动落到 localStorage，再由 config.ts 在启动时覆盖回去。
 *
 * 只存数字，不存整份 Config：Config 里有 Map 和函数（rated additions），
 * 序列化会丢，而且键名一旦用中文名存下来，以后改结构就再也对不上。
 *
 * 读到的东西一律先过 sanitize：存档可能是手改的、上版面板留下的、
 * 或者某个输入框被清空后写进去的 0。面板能改坏的是整局游戏的门槛，
 * 所以边界值必须在入口处挡死，而不是等用到时再崩。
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

/** 每个字段的合法区间：面板与启动恢复都按这张表收口 */
export const LIMITS = {
    points: [0, 999],
    allocate: [1, 400],
    spirit: [0, 99],
    pullCount: [1, 60],
    max: [0, 999],
    min: [0, 20],
    lock: [0, 20],
    mode: [0, 9999],
    features: [0, 9999],
    grade: [0, 100000],
} as const

function clamp(v: unknown, [min, max]: readonly [number, number]) {
    const n = Number(v)
    if (!Number.isFinite(n)) return undefined
    return Math.min(max, Math.max(min, Math.round(n)))
}

export function sanitizeOverrides(raw: unknown): DevOverrides {
    if (!raw || typeof raw !== 'object') return {}
    const src = raw as Record<string, unknown>
    const out: DevOverrides = {}
    for (const key of [
        'points',
        'allocate',
        'spirit',
        'pullCount',
        'max',
        'min',
        'lock',
        'mode',
        'features',
    ] as const) {
        const v = clamp(src[key], LIMITS[key])
        if (v !== undefined) out[key] = v
    }

    // 最少天赋不能多于可选天赋，否则「请选取 3~2 个」永远不可能满足
    if (out.max !== undefined && out.min !== undefined && out.min > out.max) {
        out.min = out.max
    }

    if (src.rates && typeof src.rates === 'object') {
        const rates: Record<string, number> = {}
        for (const [grade, weight] of Object.entries(src.rates)) {
            if (!/^\d+$/.test(grade)) continue
            const v = clamp(weight, LIMITS.grade)
            if (v !== undefined) rates[grade] = v
        }
        if (Object.keys(rates).length) out.rates = rates
    }

    // 属性点分不完：每项上限 × 4 项就是单局的物理上限，超了随机分配永远留一手
    ensureAllocatable(out)
    return out
}

/**
 * 属性点 > 单项上限 × 4 时，随机分配最多只能填满 4×上限，剩下的点数
 * 会把「剩余点数」永久卡在正数上（开始新人生点了也没用）。
 * 这里自动抬单项上限到刚好能分完。
 */
export function ensureAllocatable(over: DevOverrides) {
    if (over.points === undefined || over.allocate === undefined) return
    const need = Math.ceil(over.points / 4)
    if (over.allocate < need) over.allocate = Math.min(need, LIMITS.allocate[1])
}

export function loadOverrides(): DevOverrides {
    try {
        const raw = localStorage.getItem(KEY)
        if (!raw) return {}
        return sanitizeOverrides(JSON.parse(raw))
    } catch {
        return {}
    }
}

export function saveOverrides(overrides: DevOverrides) {
    try {
        localStorage.setItem(KEY, JSON.stringify(sanitizeOverrides(overrides)))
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

/**
 * 名人天赋覆盖（开发者面板）。和配置覆盖分开存：
 * - 配置覆盖改的是全局门槛，清掉就是恢复默认数值；
 * - 角色天赋覆盖只改名人开局天赋，删掉某个角色即回退到原版固定天赋。
 * 两份存档互不牵连，清配置不会误删调好的角色天赋。
 */
const CHARA_TALENT_KEY = 'remake-chara-talent-overrides'

export function loadCharaTalentOverrides(): unknown {
    try {
        const raw = localStorage.getItem(CHARA_TALENT_KEY)
        return raw ? JSON.parse(raw) : {}
    } catch {
        return {}
    }
}

export function saveCharaTalentOverrides(overrides: Record<number, number[]>) {
    try {
        localStorage.setItem(CHARA_TALENT_KEY, JSON.stringify(overrides))
    } catch {
        /* 隐私模式写不进去，忽略：面板本次会话仍然生效 */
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
