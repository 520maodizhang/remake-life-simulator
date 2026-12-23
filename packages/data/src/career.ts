/**
 * 3.7 职业目录（CareerKinds）—— 新增职业的唯一登记处
 *
 * 设计目标：新增一个职业，只在本文件的 careerKinds 加一条即可。
 * 下游全部从这张表派生，不再散落到多处手写：
 *   - careerLedger      ：入口挂账 + 本档资历节点（packages/core/src/event.ts 查表累加）
 *   - careerFallbackEvents：兜底分配器入口 + 按属性分门的结果事件（进 extendedEvents）
 *   - careerPromotionLedger / careerPromotionEvents：第 3 层阶段晋升（见下）
 *   - careerName()      ：开发者面板 / 统计脚本显示的中文名
 *   - 自检测试          ：档位撞号、入口事件不存在、结果 ID 冲突一律报错
 *
 * 红线：
 *   - 原版职业词条文本 / 数值 / 条件 / 分支一字不动——这里只按事件 ID 挂账，不改原词条。
 *   - 兜底分门 / 晋升阶梯都是「看数值判定」（branch 命中即停），不掷骰、不碰概率层。
 *   - 兼容底线：同种子老局的账本完全一致——派生产物与改造前逐字段对齐。
 */
import type { CareerLedgerEntry, Event, EventGrade } from './event.types'
import { AchievementOpportunity, type Achievement, type AchievementGrade } from './achievement.types'
import { hasPersonalAttribute, validate as validateCondition } from '../../condition/index'

/**
 * 第 3 层阶段晋升：一级阶梯。
 *
 * 触发时机：宿主事件（本档的资历节点）结算后，若 F_SENIORITY 达到 seniority
 * 门槛、且能力条件 ability 命中，就自动触发 resultEvent 升到这一级。
 * 判定走 branch 看数值，不掷骰；玩家不做选择。
 *
 * 横向接口：结果事件写 F_CASH（升职加薪）与 F_HEALTH（996 加班债），
 * 让职业线接入 3.6 收支 / 健康账本——这是「与原版完美融合」的落点。
 */
export type CareerPromotion = {
    /** 触发所需的最低资历 F_SENIORITY>=N */
    readonly seniority: number
    /** 能力判定条件（看数值，不碰概率层），如 INT>=7 / CHR>=7 */
    readonly ability: string
    /** 晋升结果事件 ID（全表唯一，NoRandom） */
    readonly resultEvent: number
    /** 晋升结果事件文本（对齐原版语感：短句、留白） */
    readonly resultText: string
    /** 结果事件稀有度 */
    readonly resultGrade: EventGrade
    /** 升职加薪：写进 F_CASH 的点数（每 30 兑 1 MNY） */
    readonly cash: number
    /** 996 加班债：写进 F_HEALTH 的点数（每 6 兑 −1 STR） */
    readonly health: number
}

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

/**
 * 第 4 层「转型与跌落」：下行节点。
 *
 * 两种来源共用一张表：
 *  - 原版节点（无 text）：只按事件 ID 挂账，词条文本 / 数值 / 条件一字不动。
 *  - 自创节点（有 text）：由目录直接生成事件，带固定 chance 概率闸门。
 *
 * 世界法则二：下行事件可以掷骰，但概率只由 AGE / EVT / F_ / TRIES 判定，
 * 绝不能读个人属性（CHR/INT/STR/MNY/SPR/LIF 及其历史值）。自检会硬拦。
 */
export type CareerSetback = {
    /** 节点事件 ID（原版挂账或自创入口），全表唯一 */
    readonly id: number
    /** 适用职业档；跨职业通用节点列多个（如被裁对打工人与名企都生效） */
    readonly fromCareers: readonly number[]
    /** 自创入口文本；原版节点不填（只挂账，不生成事件） */
    readonly text?: string
    /** 自创事件稀有度 */
    readonly grade?: EventGrade
    /** 自创入口条件：只允许 AGE / EVT / F_ / TRIES 维度 */
    readonly include?: string
    /** 自创入口固定概率（0~100），不读个人属性 */
    readonly chance?: number
    /** 自创入口抽取权重 */
    readonly weight?: number
    /** 跌落后的身份档；0 = 无业，-1 = 保持原档（如中年危机只掉资历） */
    readonly career: number
    /** 写进 F_CASH 的点数（下跌为负） */
    readonly cash: number
    /** 写进 F_HEALTH 的点数（伤身为正） */
    readonly health: number
    /** 资历处理：'reset' = 归零后按新档重设（0 档归 0，其余从 1 起）；数字 = 增减 */
    readonly seniority: 'reset' | number
    /** 叙事互斥：该节点触发后，哪些事件退场（并入 suppressedEvents，不删已有映射） */
    readonly suppress?: readonly number[]
    /** 设计说明（只进文档与测试，不影响运行） */
    readonly note?: string
}

/**
 * 第 5 层「成就 / 图鉴」：走到哪一步的证据。
 *
 * 三件套收口原则：天赋（钥匙）+ 事件（经历）+ 成就（证据）。
 * 优先复用原版 / 既有成就做载体（reuse），只有原版没覆盖的节点才自创；
 * 文案按原版语感写短名 + 简短结果描述，严禁照抄事件原句。
 * 成就条件只认 EVT / F_ / AGE / TMS 等经历与账本维度，不读个人属性。
 */
export type CareerAchievementReuse = {
    /** 已有成就 ID（原版或既有的扩展成就），本层不新增成就 */
    readonly reuse: number
    /** 该成就覆盖的职业节点，仅供自检与台账核对 */
    readonly forEvents: readonly number[]
    readonly note?: string
}

export type CareerAchievementNew = {
    /** 自创成就 ID，全表唯一且不与既有成就撞号 */
    readonly id: number
    readonly name: string
    readonly description: string
    readonly grade: AchievementGrade
    /** 触发条件：只允许 EVT / F_ / AGE / TMS 等，不读个人属性 */
    readonly condition: string
    readonly hide?: boolean
    /** 该成就对应的职业节点，供自检核对文案不照抄 */
    readonly forEvents: readonly number[]
    readonly note?: string
}

export type CareerAchievement = CareerAchievementReuse | CareerAchievementNew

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
    /**
     * 第 3 层阶段晋升阶梯（可选）：按「资历门槛 + 能力」自动升到下一级。
     * 触发宿主 = entryEvents + seniorityEvents（本档所有职业事件结算后检查）。
     * 一级阶梯一辈子只升一次（结果事件 EVT 去重），达标即触发、不掷骰。
     */
    readonly promotion?: readonly CareerPromotion[]
    /**
     * 第 4 层下行节点（可选）：原版跌落节点挂账 + 自创概率跌落入口。
     * 与 promotion 一样登记在目录一处，账本表 / 事件 / 权重 / 叙事互斥全部派生。
     */
    readonly setbacks?: readonly CareerSetback[]
    /**
     * 第 5 层成就（可选）：本档入口 / 晋升 / 跌落节点对应的成就，
     * 复用已有成就或自创都登记在这里，与职业本身同处一处。
     */
    readonly achievements?: readonly CareerAchievement[]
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
        promotion: [
            { seniority: 2, ability: 'INT>=6', resultEvent: 53894, resultText: '熬了几年，你终于带上了新人。', resultGrade: 1, cash: 15, health: 6 },
            { seniority: 3, ability: 'CHR>=7', resultEvent: 53895, resultText: '你被推到了台前，成了能拍板的人。', resultGrade: 2, cash: 25, health: 12 },
        ],
        setbacks: [
            {
                id: 53906, fromCareers: [1, 5],
                text: '名单贴出来的时候，你还在改上一版方案。', grade: 1,
                include: 'AGE>=30&AGE<=50&F_CAREER?[1,5]&F_SENIORITY>=1',
                chance: 12, weight: 300,
                career: 0, cash: -30, health: 8, seniority: 'reset',
                suppress: [11147, 10746, 10747],
                note: '被裁：打工人 / 名企共用；概率固定 12%，只看年龄与账本，不读属性。',
            },
            {
                id: 53907, fromCareers: [1, 2, 3, 4, 5, 6],
                text: '你忽然不知道这些年忙的是什么。', grade: 1,
                include: 'AGE>=38&AGE<=50&F_CAREER>=1&F_SENIORITY>=1',
                chance: 9, weight: 200,
                career: -1, cash: -20, health: 10, seniority: -1,
                note: '中年危机：不换档，只掉资历、掏空积蓄、留下健康债。',
            },
        ],
        achievements: [
            { id: 1077, name: '打卡', description: '工牌挂上了，日子开始按周过', grade: 0, condition: 'EVT?[11123]', forEvents: [11123] },
            { id: 1083, name: '带人', description: '新人喊你师父', grade: 1, condition: 'EVT?[53894]', forEvents: [53894] },
            { id: 1084, name: '拍板', description: '会议室里等你点头', grade: 2, condition: 'EVT?[53895]', forEvents: [53895] },
        ],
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
        promotion: [
            { seniority: 2, ability: 'MNY>=6', resultEvent: 53896, resultText: '生意站稳了脚跟，你雇了第一个人手。', resultGrade: 1, cash: 20, health: 9 },
            { seniority: 3, ability: 'CHR>=7', resultEvent: 53897, resultText: '公司上了轨道，你不再事事亲力亲为。', resultGrade: 2, cash: 30, health: 12 },
        ],
        setbacks: [
            {
                id: 11172, fromCareers: [2],
                career: 2, cash: -40, health: 6, seniority: 'reset',
                note: '原版「你创业失败 / 家人支持你继续创业」——只挂账：家底清空、资历归零，档位不换（原版写明继续创业）。',
            },
            {
                id: 53908, fromCareers: [2],
                text: '这次没人再劝你从头来过。', grade: 2,
                include: 'AGE>=35&EVT?[11172]&F_CAREER=2',
                chance: 15, weight: 200,
                career: 1, cash: -50, health: 12, seniority: 'reset',
                suppress: [11174, 11175, 11176, 11177, 11178],
                note: '二次暴雷：接过原版创业失败才可能登门，概率固定 15%，不读属性。',
            },
        ],
        achievements: [
            { id: 1078, name: '自己干', description: '招牌是你自己挑的字', grade: 1, condition: 'EVT?[11124]', forEvents: [11124] },
            { id: 1085, name: '第一个人', description: '工资表上多了个名字', grade: 1, condition: 'EVT?[53896]', forEvents: [53896] },
            { id: 1086, name: '不上手', description: '你只管看报表了', grade: 2, condition: 'EVT?[53897]', forEvents: [53897] },
            { id: 1097, name: '没人劝了', description: '第二次倒下，安静得多', grade: 2, condition: 'EVT?[53908]', forEvents: [53908] },
            { reuse: 206, forEvents: [11172], note: '原版「从头再来」已覆盖创业失败，不重复自创。' },
        ],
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
        promotion: [
            { seniority: 2, ability: 'INT>=6', resultEvent: 53898, resultText: '你熬成了科室里能独当一面的老人。', resultGrade: 1, cash: 12, health: 6 },
            { seniority: 3, ability: 'CHR>=7', resultEvent: 53899, resultText: '一纸调令下来，你升了半级。', resultGrade: 2, cash: 18, health: 9 },
        ],
        setbacks: [
            {
                id: 53511, fromCareers: [3],
                career: 0, cash: -50, health: 9, seniority: 'reset',
                note: '1116 线已有「开除党籍→判刑→出狱→找工作」收尾，这里只挂账：身份与资历清零、家底与身体买单，不重复造跌落节点。',
            },
        ],
        achievements: [
            { id: 1087, name: '独当一面', description: '材料最后都过你的手', grade: 1, condition: 'EVT?[53898]', forEvents: [53898] },
            { id: 1088, name: '半级', description: '调令上换了行字', grade: 2, condition: 'EVT?[53899]', forEvents: [53899] },
            { reuse: 204, forEvents: [11127], note: '原版「为公」已覆盖考上公务员。' },
            { reuse: 982, forEvents: [53511], note: '既有扩展「除名」已覆盖开除党籍。' },
        ],
    },
    {
        id: 4,
        name: '科研/学术',
        entryEvents: [11155],
        seniorityEvents: { 11162: 1, 11259: 2, 10669: 2 },
        promotion: [
            { seniority: 2, ability: 'INT>=8', resultEvent: 53900, resultText: '你的名字挂上了课题组的第二位。', resultGrade: 1, cash: 15, health: 12 },
            { seniority: 3, ability: 'INT>=9', resultEvent: 53901, resultText: '评审通过，你终于带起了自己的学生。', resultGrade: 2, cash: 25, health: 15 },
        ],
        setbacks: [
            {
                id: 53909, fromCareers: [4],
                text: '项目砍了，工位也撤了。', grade: 1,
                include: 'AGE>=40&F_CAREER=4&F_SENIORITY>=1',
                chance: 12, weight: 200,
                career: 1, cash: -25, health: 9, seniority: 'reset',
                suppress: [11162, 11259, 10669],
                note: '课题组解散：40 岁后才登门，概率固定 12%，只认年龄与账本。',
            },
        ],
        achievements: [
            { id: 1079, name: '进组', description: '工位在实验室最里头', grade: 1, condition: 'EVT?[11155]', forEvents: [11155] },
            { id: 1089, name: '第二作者', description: '名字排在了导师后面', grade: 1, condition: 'EVT?[53900]', forEvents: [53900] },
            { id: 1090, name: '带学生', description: '有人开始等你改论文', grade: 2, condition: 'EVT?[53901]', forEvents: [53901] },
            { id: 1098, name: '撤组', description: '项目砍掉，钥匙也收走了', grade: 1, condition: 'EVT?[53909]', forEvents: [53909] },
        ],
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
        promotion: [
            { seniority: 2, ability: 'INT>=7', resultEvent: 53902, resultText: '你带上了几个人，工位挪进了里间。', resultGrade: 1, cash: 25, health: 12 },
            { seniority: 3, ability: 'CHR>=7', resultEvent: 53903, resultText: '年会上你被点名，升了一级。', resultGrade: 2, cash: 35, health: 15 },
        ],
        achievements: [
            { id: 1080, name: '大厂', description: '工牌刷开了旋转门', grade: 1, condition: 'EVT?[10737]', forEvents: [10737] },
            { id: 1091, name: '里间', description: '工位挪进了有窗的屋', grade: 1, condition: 'EVT?[53902]', forEvents: [53902] },
            { id: 1092, name: '点名', description: '会议室换了，座位也换了', grade: 2, condition: 'EVT?[53903]', forEvents: [53903] },
        ],
    },
    {
        id: 6,
        name: '工厂工人',
        entryEvents: [10468],
        seniorityEvents: { 10471: 1, 10487: 1 },
        promotion: [
            { seniority: 2, ability: 'STR>=6', resultEvent: 53904, resultText: '你成了线上带班的师傅。', resultGrade: 1, cash: 12, health: 9 },
            { seniority: 3, ability: 'INT>=6', resultEvent: 53905, resultText: '你被调去管整条产线。', resultGrade: 2, cash: 20, health: 12 },
        ],
        setbacks: [
            {
                id: 10473, fromCareers: [6],
                career: 0, cash: -15, health: 3, seniority: 'reset',
                note: '原版「工厂倒闭了，厂长带着小姨子跑了 / 你失业了」——只挂账：丢档、清空资历、付一点现金与健康债。',
            },
        ],
        achievements: [
            { id: 1081, name: '进厂', description: '换上工装，上了夜班', grade: 0, condition: 'EVT?[10468]', forEvents: [10468] },
            { id: 1093, name: '带班', description: '线上的人听你安排', grade: 1, condition: 'EVT?[53904]', forEvents: [53904] },
            { id: 1094, name: '管产线', description: '线上出了问题都找你', grade: 2, condition: 'EVT?[53905]', forEvents: [53905] },
            { reuse: 169, forEvents: [10473], note: '原版「江南皮革厂」已覆盖工厂倒闭。' },
        ],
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

/* ------------------------------------------------------------------ *
 * 第 3 层：阶段晋升（资历 + 能力自动判定，不掷骰）
 *
 * 宿主 = 本档所有职业事件（入口 + 资历节点）。宿主结算后查表：
 * 若 F_SENIORITY 达到阶梯门槛、且能力条件命中、且该级结果未触发过，
 * 就自动触发晋升结果事件（NoRandom，写 F_CASH / F_HEALTH 横向接口）。
 * 每个阶梯一辈子一次（结果事件 EVT 去重），逐级晋升，不递归。
 * ------------------------------------------------------------------ */

/** 一条晋升检查：合并后的条件串 + 结果事件 ID */
export type CareerPromotionCheck = {
    /** 判定条件：F_SENIORITY>=N & 能力条件 */
    readonly condition: string
    /** 晋升结果事件 ID */
    readonly resultEvent: number
}

/** 宿主事件 ID → 该宿主结算后要检查的晋升阶梯（按门槛升序） */
export type CareerPromotionLedger = Readonly<Record<number, readonly CareerPromotionCheck[]>>

/**
 * 从目录派生晋升检查表。宿主取本档入口 + 资历节点；
 * 结果事件本身不是宿主，杜绝触发晋升后又检查晋升的递归。
 */
export function buildCareerPromotionLedger(
    kinds: readonly CareerKind[],
): CareerPromotionLedger {
    const ledger: Record<number, CareerPromotionCheck[]> = {}
    for (const kind of kinds) {
        if (!kind.promotion || kind.promotion.length === 0) continue
        const hosts = [...kind.entryEvents, ...Object.keys(kind.seniorityEvents ?? {}).map(Number)]
        // 逐级晋升：第 N 级要求前一级已触发（EVT?[上一级的 resultEvent]），
        // 避免出现「第一级能力不够、却越级升到第二级」的怪现象。
        const checks: CareerPromotionCheck[] = kind.promotion.map((p, i) => {
            const prev = i > 0 ? `&EVT?[${kind.promotion![i - 1]!.resultEvent}]` : ''
            // 第 4 层加档位守卫：转行后旧档的宿主事件再触发，也不能按旧资历晋升。
            return {
                condition: `F_CAREER=${kind.id}&F_SENIORITY>=${p.seniority}&${p.ability}${prev}`,
                resultEvent: p.resultEvent,
            }
        })
        for (const host of hosts) ledger[host] = checks
    }
    return ledger
}

/** 引擎实际消费的晋升检查表 */
export const careerPromotionLedger = buildCareerPromotionLedger(careerKinds)

/**
 * 从目录派生晋升结果事件：NoRandom，写 F_CASH（加薪）/ F_HEALTH（996 债）
 * 与 F_SENIORITY（晋升本身也是资历里程碑，让下一级能被逐级触发）。
 */
export function buildCareerPromotionEvents(kinds: readonly CareerKind[]): readonly Event[] {
    const out: Event[] = []
    for (const kind of kinds) {
        for (const p of kind.promotion ?? []) {
            out.push({
                id: p.resultEvent,
                event: p.resultText,
                grade: p.resultGrade,
                NoRandom: true,
                effect: {
                    flags: {
                        F_CASH: p.cash,
                        F_HEALTH: p.health,
                        F_SENIORITY: 1,
                    },
                },
            })
        }
    }
    return out
}

/** 引擎实际消费的晋升结果事件（进 extendedEvents 数组） */
export const careerPromotionEvents = buildCareerPromotionEvents(careerKinds)

/* ------------------------------------------------------------------ *
 * 第 4 层：转型与跌落
 *
 * 下行节点同样登记在 careerKinds 一处，下游派生四样：
 *   - careerSetbackLedger   ：事件 ID → 账本写入（core/triggerCore 结算）
 *   - careerSetbackEvents   ：自创概率入口事件（进 extendedEvents）
 *   - careerSetbackWeights  ：入口权重（进 extendedEventWeights）
 *   - careerSetbackSuppression：叙事互斥（并入 suppressedEvents，不删已有映射）
 *
 * 原版节点只挂账：不生成事件、不改原词条一字。
 * 概率入口只走固定 chance，条件串禁读个人属性——自检硬拦。
 * ------------------------------------------------------------------ */

/** 引擎消费的跌落账本写入 */
export type CareerSetbackLedgerEntry = {
    readonly career: number
    readonly cash: number
    readonly health: number
    readonly seniority: 'reset' | number
}

/** 从目录派生跌落账本表：原版挂账与自创入口一视同仁，都按事件 ID 查表 */
export function buildCareerSetbackLedger(
    kinds: readonly CareerKind[],
): Record<number, CareerSetbackLedgerEntry> {
    const ledger: Record<number, CareerSetbackLedgerEntry> = {}
    for (const kind of kinds) {
        for (const s of kind.setbacks ?? []) {
            ledger[s.id] = {
                career: s.career,
                cash: s.cash,
                health: s.health,
                seniority: s.seniority,
            }
        }
    }
    return ledger
}

/** 引擎实际消费的跌落账本表 */
export const careerSetbackLedger = buildCareerSetbackLedger(careerKinds)

/**
 * 从目录派生自创跌落入口事件。
 * 只生成有 text 的节点；原版节点不生成（法则一：只增不改）。
 * 一生一次：exclude 自动写自身 EVT，不在目录里重复手写。
 */
export function buildCareerSetbackEvents(kinds: readonly CareerKind[]): readonly Event[] {
    const out: Event[] = []
    for (const kind of kinds) {
        for (const s of kind.setbacks ?? []) {
            if (s.text === undefined) continue
            out.push({
                id: s.id,
                event: s.text,
                grade: s.grade ?? 0,
                include: s.include,
                exclude: `EVT?[${s.id}]`,
                chance: s.chance ?? 100,
            })
        }
    }
    return out
}

/** 引擎实际消费的自创跌落入口事件（进 extendedEvents 数组） */
export const careerSetbackEvents = buildCareerSetbackEvents(careerKinds)

/** 从目录派生入口权重；结果事件不需要（不进随机池） */
export function buildCareerSetbackWeights(
    kinds: readonly CareerKind[],
): Map<number, number> {
    return new Map(
        kinds
            .flatMap(k => k.setbacks ?? [])
            .filter(s => s.text !== undefined)
            .map(s => [s.id, s.weight ?? 1] as const),
    )
}

/** 引擎实际消费的跌落入口权重 */
export const careerSetbackWeights = buildCareerSetbackWeights(careerKinds)

/** 从目录派生叙事互斥：跌落后原岗位的日常 / 升迁退场，不删已有映射 */
export function buildCareerSetbackSuppression(
    kinds: readonly CareerKind[],
): Record<number, readonly number[]> {
    const out: Record<number, readonly number[]> = {}
    for (const kind of kinds) {
        for (const s of kind.setbacks ?? []) {
            if (s.suppress?.length) out[s.id] = s.suppress
        }
    }
    return out
}

/** 引擎实际消费的跌落叙事互斥表 */
export const careerSetbackSuppression = buildCareerSetbackSuppression(careerKinds)

/**
 * 目录自检：跌落节点漏改 / 撞号 / 概率读属性一律报错。
 * 与 career.spec.ts 里的断言配合，保证「新增节点只改目录一处」。
 */
export function validateCareerSetbacks(
    kinds: readonly CareerKind[],
    eventIds: ReadonlySet<number>,
): string[] {
    const issues: string[] = []
    const ids = new Set<number>()
    for (const kind of kinds) {
        for (const s of kind.setbacks ?? []) {
            if (ids.has(s.id)) issues.push(`跌落节点 ${s.id} 撞号`)
            ids.add(s.id)
            if (!s.fromCareers.includes(kind.id))
                issues.push(`跌落节点 ${s.id} 的 fromCareers 未包含所属档位 ${kind.id}`)
            if (s.text === undefined) {
                // 原版挂账：节点必须真实存在于事件库（原版或既有扩展），不在此处手写白名单
                if (!eventIds.has(s.id)) issues.push(`挂账节点 ${s.id} 不在事件库中`)
                continue
            }
            if (!s.include || hasPersonalAttribute(s.include))
                issues.push(`跌落入口 ${s.id} 条件缺失或读了个人属性：${s.include ?? ''}`)
            if (s.chance === undefined || s.chance < 0 || s.chance > 100)
                issues.push(`跌落入口 ${s.id} 概率非法：${s.chance ?? '未填'}`)
            if (s.weight === undefined || s.weight <= 0)
                issues.push(`跌落入口 ${s.id} 权重非法：${s.weight ?? '未填'}`)
        }
    }
    return issues
}

/* ------------------------------------------------------------------ *
 * 第 5 层：成就 / 图鉴（三件套收口）
 *
 * 每条职业成就都登记在目录一处（档位内 + 跨档通用表），下游派生：
 *   - careerAchievements      ：自创成就（进 extendedAchievements → 图鉴）
 *   - careerAchievementReuses ：复用既有成就的登记（供自检与台账）
 *
 * 只产出成就，不写 flags、不掷骰、不改事件池——兼容底线的事件与账本
 * 哈希与第 4 层逐字节一致。
 * ------------------------------------------------------------------ */

/** 跨档 / 生涯通用成就：不属于单一职业档位 */
export const careerGlobalAchievements: readonly CareerAchievement[] = [
    { id: 1082, name: '将就', description: '也算有了个去处', grade: 0, condition: 'EVT?[53890]', forEvents: [53890] },
    { id: 1095, name: '名单', description: '工位清空只用了半小时', grade: 1, condition: 'EVT?[53906]', forEvents: [53906], note: '被裁：打工人 / 名企共用，故登记在通用表。' },
    { id: 1096, name: '忽然', description: '那年你停下来算了一笔账', grade: 1, condition: 'EVT?[53907]', forEvents: [53907], note: '中年危机不换档，全档通用。' },
    { id: 1099, name: '老资历', description: '这一行，没人比你更久', grade: 2, condition: 'F_SENIORITY>=4', forEvents: [], note: '生涯里程碑：资历攒到 4（200 局实测 F_SENIORITY 上限为 4）。' },
    { id: 1100, name: '又坐稳了', description: '换了个地方，还是撑了下来', grade: 2, condition: 'EVT?[53906,53908,53909,10473,11172]&F_SENIORITY>=1', forEvents: [53906, 53908, 53909, 10473, 11172], note: '跌落之后又重新落了脚，才算真正站起来。' },
]

/** 把目录里的成就条目摊平（含跨档通用表） */
function allCareerAchievements(
    kinds: readonly CareerKind[],
    globalAchievements: readonly CareerAchievement[],
): readonly CareerAchievement[] {
    return [...kinds.flatMap(k => k.achievements ?? []), ...globalAchievements]
}

/** 从目录派生自创成就（进 extendedAchievements，由 data/index.ts 合并进图鉴） */
export function buildCareerAchievements(
    kinds: readonly CareerKind[],
    globalAchievements: readonly CareerAchievement[] = careerGlobalAchievements,
): readonly Achievement[] {
    const out: Achievement[] = []
    for (const a of allCareerAchievements(kinds, globalAchievements)) {
        if ('reuse' in a) continue
        out.push({
            id: a.id,
            name: a.name,
            description: a.description,
            grade: a.grade,
            condition: a.condition,
            hide: a.hide ?? false,
            opportunity: AchievementOpportunity.Trajectory,
        })
    }
    return out
}

/** 从目录派生复用登记（不产生新成就，只作真相源与自检依据） */
export function buildCareerAchievementReuses(
    kinds: readonly CareerKind[],
    globalAchievements: readonly CareerAchievement[] = careerGlobalAchievements,
): readonly CareerAchievementReuse[] {
    return allCareerAchievements(kinds, globalAchievements)
        .filter((a): a is CareerAchievementReuse => 'reuse' in a)
}

/** 引擎实际消费的职业自创成就 */
export const careerAchievements = buildCareerAchievements(careerKinds)

/** 抽取条件串里 EVT?[...] 引用的事件 ID（用于自检证据节点是否存在） */
function referencedEvtIds(condition: string): number[] {
    const ids: number[] = []
    for (const m of condition.matchAll(/EVT\?\[([0-9,]+)\]/g)) {
        for (const part of m[1]!.split(',')) ids.push(Number(part))
    }
    return ids
}

/**
 * 目录自检：撞号 / 重名 / 条件读属性 / 照抄事件原句 / 复用成就不存在一律报错。
 * 传入的 knownAchievements 为原版成就表，otherExtendedAchievements 为非职业扩展成就，
 * 保证「新增职业成就只改目录一处、漏改就会在测试期炸」。
 */
export function validateCareerAchievements(
    kinds: readonly CareerKind[],
    globalAchievements: readonly CareerAchievement[],
    knownAchievements: ReadonlyMap<number, { name: string; description: string; condition: string }>,
    otherExtendedAchievements: readonly Achievement[],
    eventById: ReadonlyMap<number, { event: string }>,
): string[] {
    const issues: string[] = []
    const usedIds = new Set<number>([
        ...knownAchievements.keys(),
        ...otherExtendedAchievements.map(a => a.id),
    ])
    const usedNames = new Set<string>([
        ...[...knownAchievements.values()].map(a => a.name),
        ...otherExtendedAchievements.map(a => a.name),
    ])
    const seenIds = new Set<number>()
    const seenNames = new Set<string>()

    for (const a of allCareerAchievements(kinds, globalAchievements)) {
        if ('reuse' in a) {
            const existing =
                knownAchievements.get(a.reuse) ??
                otherExtendedAchievements.find(x => x.id === a.reuse)
            if (!existing) {
                issues.push(`复用成就 ${a.reuse} 不存在`)
                continue
            }
            const refs = new Set(referencedEvtIds(existing.condition))
            for (const eid of a.forEvents) {
                if (!refs.has(eid))
                    issues.push(`复用成就 ${a.reuse} 的条件未覆盖节点 ${eid}`)
            }
            continue
        }
        if (usedIds.has(a.id) || seenIds.has(a.id))
            issues.push(`职业成就 ${a.id} 撞号`)
        seenIds.add(a.id)
        if (usedNames.has(a.name) || seenNames.has(a.name))
            issues.push(`职业成就 ${a.id} 重名：${a.name}`)
        seenNames.add(a.name)
        if (validateCondition(a.condition).length)
            issues.push(`职业成就 ${a.id} 条件语法非法：${a.condition}`)
        if (hasPersonalAttribute(a.condition))
            issues.push(`职业成就 ${a.id} 条件读了个人属性：${a.condition}`)
        for (const eid of referencedEvtIds(a.condition)) {
            if (!eventById.has(eid))
                issues.push(`职业成就 ${a.id} 引用了不存在的事件 ${eid}`)
        }
        for (const eid of a.forEvents) {
            const ev = eventById.get(eid)
            if (!ev) {
                issues.push(`职业成就 ${a.id} 的证据节点 ${eid} 不存在`)
                continue
            }
            if (a.description === ev.event)
                issues.push(`职业成就 ${a.id} 描述照抄了事件 ${eid} 原文`)
        }
    }
    return issues
}
