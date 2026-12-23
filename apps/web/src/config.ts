import type { Config } from '@remake/hooks'
import { loadOverrides, LIMITS } from './devConfig'
export const dev = {} as Record<string, any>
if (import.meta.env.MODE === 'development') {
    new URLSearchParams(window.location.search)
        .entries()
        .forEach(([key, value]) => {
            if (key !== 'locked') return (dev[key] = Number(value))
            dev[key] = value.split(',').map(v => Number(v))
        })
}
//
// 首页的「成就 / 图鉴 / 感谢」与 GitHub 图标：原作按重开次数解锁
// （useFeatures 是 times >= features），换域名、清缓存都会把 times 归零，
// 于是入口看起来"没了"。这里默认 0，打开就在。
export const Features = dev.features ?? 0
// 自动模式自动点击间隔
export const AutoInterval = dev.interval ?? 500
// 同一年多行事件之间的揭示间隔：点一下先出一行，其余行按此间隔逐条出现
export const RevealInterval = dev.reveal ?? 320
// 可锁定的天赋数量
export const LockLimit = dev.lock ?? 1
// 名人模式重开次数限制
export const ModeLimit = dev.mode ?? 10
// 天赋选择数量限制
export const PickMax = dev.max ?? 3
// 天赋选择最少数量限制
export const PickMin = dev.min ?? 3
// 基础属性点
export const BasePoints = dev.points ?? 20
// 单项属性点最大限制
export const AllocLimit = dev.allocate ?? 10
// 默认初始快乐
export const DefaultSpirit = dev.spirit ?? 5
// 天赋抽取个数
export const PullCount = dev.pull ?? 10
// 名人模式抽取个数
export const CharacterPullCount = dev.chara ?? 3
// 名人模式抽取权重切线
export const CharacterWeightKnife = dev.knife ?? 10
// 唯一角色生成抽卡次数限制
export const UniqueLimit = dev.unique ?? 10
// 种子回放：URL ?seed=xxx 固定随机序列，同一种子可复现同一人生
export const Seed =
    new URLSearchParams(window.location.search).get('seed') || null

// 天赋抽取基础概率
export const PullRateBase: Config['pull']['rate']['base'] = new Map([
    [0, 889],
    [1, 100],
    [2, 10],
    [3, 1],
])
// 属性评级线
export const JudgeLineMap = {
    age: [0, 1, 10, 18, 40, 60, 70, 80, 90, 95, 100, 500],
    summary: [0, 41, 50, 60, 80, 100, 110, 120],
    times: [0, 10, 30, 50, 70, 100],
    achievements: [0, 10, 30, 50, 70, 100],
    charm: [0, 1, 2, 4, 7, 9, 11],
    money: [0, 1, 2, 4, 7, 9, 11],
    spirit: [0, 1, 2, 4, 7, 9, 11],
    intelligence: [0, 1, 2, 4, 7, 9, 11, 21, 131, 501],
    strength: [0, 1, 2, 4, 7, 9, 11, 21, 101, 401, 1001, 2001],
    talent: [0, 30, 60, 90],
    event: [0, 20, 40, 60],
}
// 可评级属性
export type Judges = keyof typeof JudgeLineMap
// 获取属性评级
export function judge(key: Judges, value: number) {
    const arr = JudgeLineMap[key]
    for (let i = arr.length - 1; i >= 0; i--) {
        if (value >= arr[i]!) return i
    }
    return 0
}
// 属性稀有度等级线
export const JudgeGradeMap = {
    age: [0, 5, 7, 9],
    summary: [0, 4, 5, 6],
    times: [0, 1, 3, 5],
    achievements: [0, 1, 3, 5],
    charm: [0, 4, 5, 6],
    money: [0, 4, 5, 6],
    spirit: [0, 4, 5, 6],
    intelligence: [0, 4, 5, 6],
    strength: [0, 4, 5, 6],
    talent: [0, 1, 2, 3],
    event: [0, 1, 2, 3],
}
// 获取属性稀有度
export function judgeGrade(key: Judges, level: number) {
    const arr = JudgeGradeMap[key]
    for (let i = arr.length - 1; i >= 0; i--) {
        if (level >= arr[i]!) return i
    }
    return 0
}
// 根据属性值获取属性稀有度
export function judgeGradeByValue(key: Judges, value: number) {
    const level = judge(key, value)
    return judgeGrade(key, level)
}

// 天赋抽取概率加成
export const PullRateAdditions: Config['pull']['rate']['additions'] = {
    times: value => {
        const level = judge('times', value)
        return new Map([[2, { mode: 'multiply', value: level + 1 } as const]])
    },
    achievements: value => {
        const level = judge('achievements', value.size)
        return new Map([[3, { mode: 'multiply', value: level + 1 } as const]])
    },
}

// 权重生成器
function wg(s: number, e: number) {
    const length = e - s + 1
    return Array.from(
        { length },
        (_, i) => [s + i, Math.min(i + 1, length - i)] as const,
    )
}
// 唯一角色属性分配权重
export const UniquePropWeight = wg(0, 10)
// 唯一角色天赋个数权重
export const UniqueTalentWeight = wg(1, 5)

// 开发者面板存下的覆盖值（localStorage）。没进过面板时是空对象，
// 行为与原来完全一致；改过之后刷新仍然保留。
const over = loadOverrides()
function withRates(): typeof PullRateBase {
    if (!over.rates) return PullRateBase
    const base = new Map(PullRateBase)
    for (const [grade, weight] of Object.entries(over.rates)) {
        if (Number.isFinite(weight)) base.set(Number(grade), weight)
    }
    return base
}

export const config: Config = {
    features: over.features ?? Features,
    lock: over.lock ?? LockLimit,
    mode: over.mode ?? ModeLimit,
    max: over.max ?? PickMax,
    min: Math.min(over.min ?? PickMin, over.max ?? PickMax),
    points: over.points ?? BasePoints,
    allocate: over.allocate ?? AllocLimit,
    spirit: over.spirit ?? DefaultSpirit,
    pull: {
        count: over.pullCount ?? PullCount,
        rate: {
            base: withRates(),
            additions: PullRateAdditions,
        },
    },
    chara: {
        count: CharacterPullCount,
        knife: CharacterWeightKnife,
    },
    unique: {
        limit: UniqueLimit,
        config: {
            prop: UniquePropWeight,
            talent: UniqueTalentWeight,
        },
    },
}

// 属性点必须能被 4 个属性按单项上限分完，否则「随机分配」永远留一手点数，
// 「开始新人生」也点不动（原版限制就是单项上限 × 4 项）。
if (config.allocate < Math.ceil(config.points / 4)) {
    config.allocate = Math.min(Math.ceil(config.points / 4), LIMITS.allocate[1])
}

export default config
