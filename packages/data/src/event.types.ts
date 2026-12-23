/** 事件稀有度 */
export type EventGrade = 0 | 1 | 2 | 3

/** 事件效果 */
export type EventEffect = {
    /** 颜值变化 */
    readonly CHR?: number
    /** 智力变化 */
    readonly INT?: number
    /** 体质变化 */
    readonly STR?: number
    /** 家境变化 */
    readonly MNY?: number
    /** 快乐变化 */
    readonly SPR?: number
    /** 寿命变化 */
    readonly LIF?: number
    /** 年龄变化 */
    readonly AGE?: number
    /**
     * 属性直接赋值（覆盖当前值），用于"变成某人的属性"这类剧情。
     * 与上面的增减字段不同：这里是 setValue 而非 addValue。
     * 原版词条不使用此字段，仅扩展剧情线使用。
     */
    readonly set?: {
        readonly CHR?: number
        readonly INT?: number
        readonly STR?: number
        readonly MNY?: number
        readonly SPR?: number
    }
    /**
     * 通用状态账本：局内命名变量的增减（正加负减）。
     * 键必须以 F_ 开头（如 F_FAVOR），与条件串里的 F_ 命名空间对应。
     * 只存在本局 GameState，重开即清零；原版词条不使用。
     */
    readonly flags?: Readonly<Record<`F_${string}`, number>>
    /** 通用状态账本：覆盖赋值，先于 flags 增减生效 */
    readonly setFlags?: Readonly<Record<`F_${string}`, number>>
}

/**
 * 概率化 v2：局内事件尝试账本。
 * tries = 连续未真正触发的次数（进池但没被抽中也算），触发后清零。
 * 只存在本局 GameState，不写进跨局 ProfileState。
 */
export type EventChanceMemory = {
    readonly tries: number
    readonly lastAge: number
    readonly firstAge: number
    /** 上次百分比判定是否通过；0/1 */
    readonly lastPassed: number
}

/**
 * 时序机制：局内事件的时序账本，与 chanceMemory 并列，重开即清零。
 * 独立于 F_ flags——flags 是给内容作者用的可见命名空间，时序账本
 * 属于引擎内部状态，不混进去，避免开发者面板的状态账本显示一堆内部噪音。
 */
export type EventTimingMemory = {
    /** delay：首次命中条件的年龄，满 delayYears 年后才进池 */
    readonly firstHitAge?: number
    /** cooldown：上次真正触发的年龄，之后 cooldownYears 年内不再进池 */
    readonly lastTriggerAge?: number
    /** 首次命中时掷定的实际等待年数；写固定数字的事件不记此项 */
    readonly delayYears?: number
    /** 首次进入冷却时掷定的实际冷却年数；写固定数字的事件不记此项 */
    readonly cooldownYears?: number
}

/** 时序年数：固定数字，或 [最小,最大] 闭区间（首次用到时掷一次） */
export type EventTimingSpan = number | readonly [number, number]

/**
 * 风味轨道归属（xlsx 的 flavor 列类型）。
 * - parent / child / sibling：三条关系轨，久未联系会按概率衰减关系值。
 * - cash：收支轨（挣钱 / 负债），F_CASH 账本每满 30 兑 1 点 MNY。
 * - health：健康轨（熬夜 / 996 / 吸毒 / 癌症），F_HEALTH 账本每满 6 兑 −1 STR。
 * - era：外部事件轨道（时代与不可控环境），按自己的节奏抽，只写既有账本。
 * - risk：风险轨道（诈骗 / 官司 / 事故 / 投资暴雷等突发下行），按自己的节奏抽，只写既有账本。
 * 填了 flavor 的事件不进主线池，由对应轨道按 interval 各抽一条、一生一次。
 *
 * 注意：这里只保留字面量联合给 v-transform 生成 schema；
 * 轨道的间隔 / 标签 / 亲情账本全部登记在 tracks.ts 的唯一目录里，
 * 两边由 satisfies + 自检双向锁定，漏改会报错（守 0.0b 可扩展性红线）。
 */
export type EventFlavorTrack = 'parent' | 'child' | 'sibling' | 'cash' | 'health' | 'era' | 'risk'

/**
 * 3.5 关系演化账本：每条关系轨道记上次"联系类"事件的年龄。
 * 距上次联系越久，衰减概率越高（chanceStep 累加）。不写进跨局档案。
 */
export type RelationMemory = {
    /** 上次联系类风味事件触发的年龄 */
    readonly lastContactAge: number
}

/**
 * 3.7 职业身份账本：某事件触发时要写给身份账本的增量。
 * 以事件 ID 为键建注册表，引擎结算时查表累加——原版职业词条
 * 一个字不动，账本由注册表「挂」在原版节点上（法则一：只增不改）。
 */
export type CareerLedgerEntry = {
    /** 身份档覆盖值：写进 F_CAREER（如 1 打工人 / 2 创业 / 3 公务员 / 4 科研） */
    readonly career?: number
    /** 资历增量：累加进 F_SENIORITY（升级靠它，不掷骰） */
    readonly seniority?: number
}

/** 概率化 v1：条件不同则用不同百分比 */
export type EventChanceRule = {
    /** 该规则生效的条件 */
    readonly condition: string
    /** 0~100 的整数百分比 */
    readonly chance: number
    /** 日志里替代条件串的人话，可省略 */
    readonly chanceLabel?: string
}

/** 分支路线 */
export type EventBranch = {
    /** 分支条件 */
    condition: string
    /** 分支事件ID */
    event: number
    /** 条件命中后再掷百分比，0~100；不填等于 100 */
    chance?: number
    /** 日志里替代条件串的人话，可省略 */
    chanceLabel?: string
    /**
     * 结果互斥组名：同组分支共掷一次骰，chance 作为组内份额。
     * 用在同一事件的多结果分流（如投资暴涨/小涨/小跌/大跌），
     * 与事件层的 chanceGroup 对称——一个管「结果之间」，一个管「事件之间」。
     * 不填的分支仍按原顺序逐条判定，老词条零感知。
     */
    group?: string
}

/** 事件 */
export type Event = {
    /** ID */
    readonly id: number
    /** 事件内容 */
    readonly event: string
    /** 事件稀有度 */
    readonly grade: EventGrade
    /** 追加事件内容 */
    readonly postEvent?: string
    /** 事件效果 */
    readonly effect?: EventEffect
    /** 非随机事件 */
    readonly NoRandom?: boolean
    /** 有某事件时才能被随机到 */
    readonly include?: string
    /** 有某事件时一定随机不到 */
    readonly exclude?: string
    /** 分支路线 */
    readonly branch?: EventBranch[]
    /** 条件命中后进入随机池的百分比，0~100；不填等于 100 */
    readonly chance?: number
    /** 按条件覆盖 chance，按顺序取第一条命中的规则 */
    readonly chanceBy?: readonly EventChanceRule[]
    /** 日志里替代条件串的人话，可省略 */
    readonly chanceLabel?: string
    /**
     * 概率化 v2：每次未真正触发后，下一次判定的百分比增量。
     * 例：chance=5, chanceStep=5 → 第 1 年 5%、第 2 年 10%……直到触发清零。
     * 不填等于不累计，行为与 v1 完全一致。
     */
    readonly chanceStep?: number
    /** 累计概率的上限，默认 100；仅在写了 chanceStep 时生效 */
    readonly chanceCap?: number
    /**
     * 概率化 v2：互斥概率组名。同组事件共掷一次骰，chance 作为组内份额，
     * 份额总和不足 100 时剩余概率为「什么都没发生」；超过 100 按比例归一化。
     * 不填的事件仍走 v1 的独立判定。
     */
    readonly chanceGroup?: string
    /**
     * 时序：命中条件后不立即进池，而是等 N 年再判定。
     * 引擎在首次命中条件的年龄登记账本，满 N 年后才允许进池（相对当前年龄）。
     * 写 [min,max] 时首次命中掷一次骰定下实际年数，存进账本，同局不再重掷；
     * 倒流清空账本后会重新掷。固定数字不掷骰。
     * 不填等于无延迟，行为与之前完全一致。
     */
    readonly delay?: EventTimingSpan
    /**
     * 时序：真正触发后 N 年内不再进池，到期自动解除。
     * 写 [min,max] 时同样在触发时掷定实际年数；固定数字不掷骰。
     * 不填等于无冷却，行为与之前完全一致。
     */
    readonly cooldown?: EventTimingSpan
    /**
     * 3.5 风味轨道归属：填了就不进主线池，由风味轨道按轨道每 3 年抽一条。
     * 不填的事件走原主线逻辑，零感知。
     */
    readonly flavor?: EventFlavorTrack
    /**
     * 3.5 关系演化：这条风味事件是否算"联系"（刷新上次联系年龄）。
     * 只有 flavor 事件有意义；联系类触发后关系值不衰减，反而涨。
     */
    readonly flavorContact?: boolean
    /**
     * 3.5 大事：条件满足即强制触发一次（占主线位），同类靠 EVT 去重。
     * 用于结婚/生子/父母去世等人生大事，优先级高于普通主线。
     */
    readonly milestone?: boolean
    /** 是否需要格式化 */
    readonly format?: boolean
}
// @vt-types-end

/**
 * 时序年数校验：接受固定非负整数，或 [min,max] 闭区间。
 * Excel 里区间可以写 [5,12] 或 5~12（中文波浪号也认）。
 */
function timingSpan(key: string, val: any): number | [number, number] | undefined {
    if (val === undefined || val === null || val === '') return
    let raw = val
    if (typeof raw === 'string') {
        const text = raw.trim()
        if (text.includes('~') || text.includes('～')) {
            const parts = text.split(/[~～]/).map(s => Number(s.trim()))
            if (parts.length !== 2) throw new Error(`Invalid ${key}: ${val}`)
            raw = parts
        } else if (text.startsWith('[') && text.endsWith(']')) {
            try {
                raw = JSON.parse(text)
            } catch {
                throw new Error(`Invalid ${key}: ${val}`)
            }
        }
    }
    if (!Array.isArray(raw)) {
        const n = Number(raw)
        if (!Number.isInteger(n) || n < 0) throw new Error(`Invalid ${key}: ${val}`)
        return n
    }
    if (raw.length !== 2) throw new Error(`Invalid ${key}: ${val}`)
    const min = Number(raw[0])
    const max = Number(raw[1])
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < min)
        throw new Error(`Invalid ${key}: ${val}`)
    return [min, max]
}

export const transformers = {
    id: Number,
    // 默认稀有度为0
    grade: (val: any) => Number(val) || 0,
    effect: (val: any) => {
        if (!val) return
        for (const key in val) {
            if (key === 'set' || key === 'flags' || key === 'setFlags') {
                const inner = val[key]
                if (inner && typeof inner === 'object') {
                    for (const sk in inner) {
                        inner[sk] = Number(inner[sk])
                        if (isNaN(inner[sk]))
                            throw new Error(`Invalid ${key} value: ${sk}=${inner[sk]}`)
                        if ((key === 'flags' || key === 'setFlags') && !sk.startsWith('F_'))
                            throw new Error(`Invalid flag name (must start with F_): ${sk}`)
                    }
                }
                continue
            }
            val[key] = Number(val[key])
            if (isNaN(val[key]))
                throw new Error(`Invalid property value: ${key}=${val[key]}`)
        }
        return val
    },
    chance: (val: any) => {
        if (val === undefined || val === null || val === '') return
        const n = Number(val)
        if (Number.isNaN(n) || n < 0 || n > 100)
            throw new Error(`Invalid chance: ${val}`)
        return n
    },
    chanceStep: (val: any) => {
        if (val === undefined || val === null || val === '') return
        const n = Number(val)
        if (Number.isNaN(n) || n < 0 || n > 100)
            throw new Error(`Invalid chanceStep: ${val}`)
        return n
    },
    chanceCap: (val: any) => {
        if (val === undefined || val === null || val === '') return
        const n = Number(val)
        if (Number.isNaN(n) || n < 0 || n > 100)
            throw new Error(`Invalid chanceCap: ${val}`)
        return n
    },
    chanceBy: (val: any) => {
        if (val === undefined || val === null || val === '') return
        const rules = typeof val === 'string' ? JSON.parse(val) : val
        if (!Array.isArray(rules)) throw new Error(`Invalid chanceBy: ${val}`)
        for (const rule of rules) {
            const n = Number(rule.chance)
            if (Number.isNaN(n) || n < 0 || n > 100)
                throw new Error(`Invalid chanceBy chance: ${rule.chance}`)
            rule.chance = n
        }
        return rules
    },
    delay: (val: any) => {
        const span = timingSpan('delay', val)
        return span
    },
    cooldown: (val: any) => timingSpan('cooldown', val),
    flavor: (val: any) => {
        if (val === undefined || val === null || val === '') return
        if (val !== 'parent' && val !== 'child' && val !== 'sibling' && val !== 'cash' && val !== 'health' && val !== 'era' && val !== 'risk')
            throw new Error(`Invalid flavor track: ${val}`)
        return val
    },
    flavorContact: (val: any) => {
        if (val === undefined || val === null || val === '') return
        return val === true || val === 'true' || val === 1 || val === '1'
    },
    milestone: (val: any) => {
        if (val === undefined || val === null || val === '') return
        return val === true || val === 'true' || val === 1 || val === '1'
    },
    branch: (val?: any[]) => {
        if (!val) return
        const toChance = (raw: any) => {
            if (raw === undefined || raw === null || raw === '') return undefined
            const n = Number(raw)
            if (Number.isNaN(n) || n < 0 || n > 100)
                throw new Error(`Invalid branch chance: ${raw}`)
            return n
        }
        for (const key in val) {
            const item = val[key]!
            if (typeof item === 'string') {
                const [condition, eventId, rawChance] = item.split(':')
                const event = Number(eventId)
                if (isNaN(event))
                    throw new Error(`Invalid event ID in branch: ${eventId}`)
                val[key] = { condition, event }
                const chance = toChance(rawChance)
                if (chance !== undefined) val[key]!.chance = chance
            } else {
                const event = Number(item.event)
                if (isNaN(event))
                    throw new Error(`Invalid event ID in branch: ${item.event}`)
                item.event = event
                const chance = toChance(item.chance)
                if (chance !== undefined) item.chance = chance
                if (item.group !== undefined && item.group !== '') {
                    if (typeof item.group !== 'string')
                        throw new Error(`Invalid branch group: ${item.group}`)
                }
                val[key] = item
            }
        }
        return val
    },
}
