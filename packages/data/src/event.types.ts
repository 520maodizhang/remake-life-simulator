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
}

/** 分支路线 */
export type EventBranch = {
    /** 分支条件 */
    condition: string
    /** 分支事件ID */
    event: number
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
    /** 是否需要格式化 */
    readonly format?: boolean
}
// @vt-types-end

export const transformers = {
    id: Number,
    // 默认稀有度为0
    grade: (val: any) => Number(val) || 0,
    effect: (val: any) => {
        if (!val) return
        for (const key in val) {
            if (key === 'set') {
                const set = val[key]
                if (set && typeof set === 'object') {
                    for (const sk in set) {
                        set[sk] = Number(set[sk])
                        if (isNaN(set[sk]))
                            throw new Error(`Invalid set value: ${sk}=${set[sk]}`)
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
    branch: (val?: any[]) => {
        if (!val) return
        for (const key in val) {
            const [condition, eventId] = val[key]!.split(':')
            const event = Number(eventId)
            if (isNaN(event))
                throw new Error(`Invalid event ID in branch: ${eventId}`)
            val[key] = { condition, event }
        }
        return val
    },
}
