/**
 * 3.7 职业目录（CareerKinds）—— 新增职业的唯一登记处
 *
 * 设计目标：新增一个职业，只在本文件的 careerKinds 加一条即可。
 * 下游全部从这张表派生，不再散落到多处手写：
 *   - careerLedger      ：入口挂账 + 本档资历节点（packages/core/src/event.ts 查表累加）
 *   - careerFallbackEvents：兜底分配器入口 + 按属性分门的结果事件（进 extendedEvents）
 *   - careerName()      ：开发者面板 / 统计脚本显示的中文名
 *   - 自检测试          ：档位撞号、入口事件不存在、兜底结果 ID 冲突一律报错
 *
 * 红线：
 *   - 原版职业词条文本 / 数值 / 条件 / 分支一字不动——这里只按事件 ID 挂账，不改原词条。
 *   - 兜底分门是「看属性数值判定」（branch 命中即停），不掷骰、不碰概率层。
 *   - 兼容底线：同种子老局的账本完全一致——派生产物与改造前逐字段对齐。
 */
import type { CareerLedgerEntry, Event, EventGrade } from './event.types'

/** 兜底分配：成年漏网者按属性进这扇门 */
export type CareerFallback = {
    /** 判定优先级，数字小的先判；命中即停，最后一条用恒真兜底 */
    readonly priority: number
    /** 分支条件（看数值判定，不碰概率层） */
    readonly condition: string
    /** 结果事件 ID */
    readonly resultEvent: number
    /** 结果事件文本 */
    readonly resultText: string
    /** 结果事件稀有度 */
    readonly resultGrade: EventGrade
}

/** 一个职业在目录里的完整定义 */
export type CareerKind = {
    /** 身份档号，写进 F_CAREER；全表唯一 */
    readonly id: number
    /** 中文名，面板 / 统计 / 台账统一显示 */
    readonly name: string
    /** 原版入口事件：触发即确立此档 + 起点资历（挂账，不改原词条） */
    readonly entryEvents: readonly number[]
    /** 本档内的升迁 / 日常 / 里程碑节点，只加资历不重写档 */
    readonly seniorityEvents?: Readonly<Record<number, number>>
    /** 兜底分配（可选）：只有参与兜底的职业才写 */
    readonly fallback?: CareerFallback
}

/**
 * 职业目录。新增职业 = 在这里加一条。
 * 档位号按「入口顺序」排：1 打工人 / 2 创业 / 3 公务员 / 4 科研 / 5 名企 / 6 工厂。
 */
export const careerKinds: readonly CareerKind[] = [
    {
        id: 1,
        name: '打工人',
        entryEvents: [11123, 11126], // 11126 考公落榜 → 原版 postEvent「你成为了打工人」
        seniorityEvents: { 10746: 1, 10747: 2, 11147: 1 },
        fallback: {
            priority: 30,
            condition: 'AGE>-999', // 恒真兜底：排在最后，前面都没命中才落到这里
            resultEvent: 53893,
            resultText: '你找了份工作，日子就这么定了下来。',
            resultGrade: 0,
        },
    },
    {
        id: 2,
        name: '创业者',
        entryEvents: [11124],
        seniorityEvents: { 11174: 1, 11175: 1, 11176: 1, 11177: 1, 11178: 1 },
        fallback: {
            priority: 20,
            condition: 'MNY>=7',
            resultEvent: 53892,
            resultText: '你盘了个小铺子，自己做起了老板。',
            resultGrade: 1,
        },
    },
    {
        id: 3,
        name: '公务员',
        entryEvents: [11127],
        seniorityEvents: { 11164: 1 },
    },
    {
        id: 4,
        name: '科研/学术',
        entryEvents: [11155],
        seniorityEvents: { 11162: 1, 11259: 2, 10669: 2 },
        fallback: {
            priority: 10,
            condition: 'INT>=7', // INT 优先于 MNY：高智力高家境者进科研
            resultEvent: 53891,
            resultText: '你进了间研究所，从最基础的活干起。',
            resultGrade: 1,
        },
    },
    {
        id: 5,
        name: '名企',
        entryEvents: [10737],
    },
    {
        id: 6,
        name: '工厂工人',
        entryEvents: [10468],
        seniorityEvents: { 10471: 1, 10487: 1 },
    },
]

/** 查职业中文名。0 = 无业/未定，未知档位回落为「档N」 */
export function careerName(id: number): string {
    if (id === 0) return '无业/未定'
    return careerKinds.find(k => k.id === id)?.name ?? `档${id}`
}

/**
 * 从目录派生职业账本。抽成函数是为了让自检测试能用临时目录验证
 * 「新增职业只需改一处」——传入含新职业的 kinds，派生结果自动跟上。
 */
export function buildCareerLedger(
    kinds: readonly CareerKind[],
): Record<number, CareerLedgerEntry> {
    const ledger: Record<number, CareerLedgerEntry> = {}
    for (const kind of kinds) {
        for (const event of kind.entryEvents)
            ledger[event] = { career: kind.id, seniority: 1 }
        for (const [event, seniority] of Object.entries(kind.seniorityEvents ?? {}))
            ledger[Number(event)] = { seniority }
    }
    return ledger
}

/** 引擎实际消费的账本表（等价于改造前 extensions.ts 的手写表） */
export const careerLedger = buildCareerLedger(careerKinds)

/** 兜底入口事件 ID：成年漏网者的唯一入口 */
export const FALLBACK_ENTRY_EVENT = 53890

/** 兜底要排除的专门线（电竞 / 修仙）——它们不是职业，但同样 F_CAREER=0 */
const FALLBACK_EXCLUDE_EXTRA = [53601, 10191, 10323, 10361] as const

/** 兜底入口事件文本 */
const FALLBACK_ENTRY_TEXT = '这些年过去，你一直没个正经去处。'

/**
 * 从目录派生兜底分配器的四个事件：入口 + 按优先级排序的 N 个结果。
 * 结果事件只写 F_CAREER / F_SENIORITY，原版入口后续触发仍可覆盖身份档（原版优先）。
 */
export function buildFallbackEvents(kinds: readonly CareerKind[]): readonly Event[] {
    const fallbacks = kinds
        .filter(k => k.fallback !== undefined)
        .slice()
        .sort((a, b) => a.fallback!.priority - b.fallback!.priority)

    const entryIds = kinds.flatMap(k => k.entryEvents)
    const exclude = `EVT?[${[FALLBACK_ENTRY_EVENT, ...FALLBACK_EXCLUDE_EXTRA, ...entryIds].join(',')}]`

    const entry: Event = {
        id: FALLBACK_ENTRY_EVENT,
        event: FALLBACK_ENTRY_TEXT,
        grade: 1,
        include: 'AGE>=24&F_CAREER=0',
        exclude,
        branch: fallbacks.map(k => ({
            condition: k.fallback!.condition,
            event: k.fallback!.resultEvent,
        })),
    }

    const results: Event[] = fallbacks.map(k => ({
        id: k.fallback!.resultEvent,
        event: k.fallback!.resultText,
        grade: k.fallback!.resultGrade,
        NoRandom: true,
        effect: {
            setFlags: { F_CAREER: k.id },
            flags: { F_SENIORITY: 1 },
        },
    }))

    return [entry, ...results]
}

/** 引擎实际消费的兜底事件（进 extendedEvents 数组） */
export const careerFallbackEvents = buildFallbackEvents(careerKinds)
