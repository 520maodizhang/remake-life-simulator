/**
 * 2.2 属性分叉目录 —— 「开局属性决定命运」的自动分叉点唯一登记处。
 *
 * 新增一组分叉，只在本文件的 attributeForkCatalog 加一项即可，下游全部派生：
 *   - attributeForkEvents       ：入口事件 + 按属性自动分流的 NoRandom 子事件
 *   - attributeForkEventWeights ：入口抽取权重
 *   - attributeForkAchievements ：少数耐人寻味的分叉对应的成就
 *   - 自检                      ：撞号 / 概率读属性 / 兜底缺失 / 账本越界 / 文案照抄
 *
 * 红线（与 50020 高考组同构，是它的目录化推广）：
 *   - 不改变游戏本来的逻辑：入口按年龄/经历进池，命中后按属性自动分流，
 *     玩家不做选择、不中断推进；子事件 NoRandom，不占主线位。
 *   - 概率层不读个人属性：入口 include 不读属性、不填 chance，属性只出现在
 *     branch.condition 里决定「走哪条剧情」，不改「有多容易发生」。
 *   - 原版词条一字不动、不跨轨；分叉只写既有账本（F_SENIORITY / F_CASH /
 *     F_HEALTH）与既有属性，不碰 F_CAREER（职业身份归 career.ts 目录）。
 *   - 新增条目只改这一处；漏改、撞号、无兜底、概率读属性一律由自检报错。
 */
import { AchievementOpportunity, type Achievement, type AchievementGrade } from './achievement.types'
import type { Event, EventEffect, EventGrade } from './event.types'
import { hasPersonalAttribute, isFlagKey, validate as validateCondition } from '../../condition/index'

/** 允许分叉写入的既有账本（横向接口：3.3 / 3.6 / 3.7），不新造账本 */
const ALLOWED_FLAGS = new Set(['F_SENIORITY', 'F_CASH', 'F_HEALTH'])

export type ForkBranchDef = {
    /** 分支结果事件 ID（54010~54099 独立段） */
    readonly id: number
    /** 分支条件：除最后一条兜底外，必须读个人属性 */
    readonly condition: string
    /** 结果事件文本（对齐原版语感：短句、留白、戏剧性） */
    readonly text: string
    readonly grade: EventGrade
    /** 结果事件效果 */
    readonly effect?: EventEffect
    /** 可选配套成就：只给有回味的分支配，避免稀释原版稀有感 */
    readonly achievement?: {
        readonly id: number
        readonly name: string
        readonly description: string
        readonly grade: AchievementGrade
    }
}

export type AttributeForkDef = {
    /** 入口事件 ID（54000~54009 独立段） */
    readonly id: number
    /** 入口文本 */
    readonly text: string
    readonly grade: EventGrade
    /** 进池条件：只允许 AGE / EVT / F_ / TLT，不读个人属性 */
    readonly include: string
    /** 主线池抽取权重（低权重，不挤原版词条） */
    readonly weight: number
    /** 有序分支：按顺序首条命中，最后一条必须是兜底 AGE>=0 */
    readonly branches: readonly ForkBranchDef[]
}

/** 属性分叉目录：唯一真相源 */
export const attributeForkCatalog: readonly AttributeForkDef[] = [
    {
        id: 54000,
        text: '毕业那天，有人给你递来一个去处。',
        grade: 1,
        include: 'AGE>=18&AGE<=24&F_CAREER=0',
        weight: 70,
        branches: [
            {
                id: 54010, condition: 'INT>=8', text: '你被分去技术岗，说明书看得比谁都快。', grade: 1,
                effect: { INT: 1, flags: { F_SENIORITY: 1 } },
                achievement: { id: 1121, name: '说明书', description: '那几页纸，后来翻得比谁都熟', grade: 0 },
            },
            { id: 54011, condition: 'CHR>=8', text: '你被带去见客户，第一次有人记住你的名字。', grade: 1, effect: { CHR: 1, SPR: 1, flags: { F_SENIORITY: 1 } } },
            { id: 54012, condition: 'STR>=8', text: '你扛着行李箱上了夜班，肩膀比从前宽。', grade: 0, effect: { STR: 1, flags: { F_SENIORITY: 1 } } },
            { id: 54013, condition: 'AGE>=0', text: '你在人才市场排了很久，最后进了间小公司。', grade: 0, effect: { SPR: -1, flags: { F_SENIORITY: 1 } } },
        ],
    },
    {
        id: 54001,
        text: '年终述职那天，会议室的灯亮了很久。',
        grade: 1,
        include: 'AGE>=24&AGE<=55&F_CAREER>=1&F_SENIORITY>=1',
        weight: 70,
        branches: [
            {
                id: 54014, condition: 'INT>=9', text: '你把账目摊开，谁也没再打断。', grade: 1,
                effect: { INT: 1, flags: { F_SENIORITY: 2 } },
                achievement: { id: 1122, name: '述职', description: '名单念到一半，你松了口气', grade: 1 },
            },
            { id: 54015, condition: 'CHR>=9', text: '散会时领导拍了拍你的肩，说下回带个项目。', grade: 1, effect: { CHR: 1, SPR: 1, flags: { F_SENIORITY: 1 } } },
            { id: 54016, condition: 'STR>=9', text: '你连着熬了三个通宵，交付没出一点岔子。', grade: 1, effect: { STR: 1, SPR: -1, flags: { F_SENIORITY: 1 } } },
            { id: 54017, condition: 'AGE>=0', text: '该说的话都说完了，名单里没有你。', grade: 1, effect: { SPR: -2, flags: { F_SENIORITY: -1 } } },
        ],
    },
    {
        id: 54002,
        text: '有人给你留了个名额，说稳。',
        grade: 1,
        include: 'AGE>=22&AGE<=60',
        weight: 70,
        branches: [
            {
                id: 54018, condition: 'INT>=10', text: '你翻完合同，把笔放下了。', grade: 1,
                effect: { SPR: 1 },
                achievement: { id: 1123, name: '最后一页', description: '小字看完，那笔钱留在了卡里', grade: 1 },
            },
            { id: 54019, condition: 'MNY>=10', text: '你投了一笔，不多，就当试水。', grade: 1, effect: { SPR: 1, flags: { F_CASH: -20 } } },
            { id: 54020, condition: 'MNY>=6&CHR>=9', text: '你信了朋友，把钱转了过去。', grade: 1, effect: { SPR: -1, flags: { F_CASH: -30 } } },
            { id: 54021, condition: 'AGE>=0', text: '你没凑那个热闹，钱还在卡里。', grade: 0, effect: { SPR: -1 } },
        ],
    },
    {
        id: 54003,
        text: '饭桌上有人把话说到脸上。',
        grade: 0,
        include: 'AGE>=16&AGE<=70',
        weight: 80,
        branches: [
            {
                id: 54022, condition: 'CHR>=9', text: '你笑了一句，把话题轻轻带过去。', grade: 0,
                effect: { SPR: 1, CHR: 1 },
                achievement: { id: 1124, name: '一句带过', description: '那顿饭，后来谁都没再提', grade: 0 },
            },
            { id: 54023, condition: 'STR>=9', text: '桌子震了一下，之后再没人接话。', grade: 0, effect: { SPR: 1, flags: { F_HEALTH: 1 } } },
            { id: 54024, condition: 'INT>=9', text: '你慢慢把道理摆完，对方不吭声了。', grade: 0, effect: { SPR: 1, INT: 1 } },
            { id: 54025, condition: 'AGE>=0', text: '你低头扒完那碗饭，没再抬头。', grade: 0, effect: { SPR: -2 } },
        ],
    },
    {
        id: 54004,
        text: '散场时，有人把名片塞进你手里。',
        grade: 1,
        include: 'AGE>=20&AGE<=55',
        weight: 70,
        branches: [
            {
                id: 54026, condition: 'CHR>=9', text: '后来那通电话，真的打通了。', grade: 1,
                effect: { CHR: 1, flags: { F_SENIORITY: 1 } },
                achievement: { id: 1125, name: '名片', description: '书里夹着的那张纸，多年后还在', grade: 0 },
            },
            { id: 54027, condition: 'INT>=9', text: '你回了一条得体的短信，对方记了很久。', grade: 1, effect: { INT: 1, flags: { F_SENIORITY: 1 } } },
            { id: 54028, condition: 'MNY>=8', text: '你请了一顿饭，席间话都说得体面。', grade: 1, effect: { SPR: 1, flags: { F_CASH: -20, F_SENIORITY: 1 } } },
            { id: 54029, condition: 'AGE>=0', text: '名片夹在书里，再没翻出来过。', grade: 0, effect: { SPR: -1 } },
        ],
    },
    {
        id: 54005,
        text: '体检单上有一行字，你反复看了两遍。',
        grade: 1,
        include: 'AGE>=30&AGE<=70',
        weight: 70,
        branches: [
            { id: 54030, condition: 'STR>=10', text: '医生说底子好，改两件小事就行。', grade: 1, effect: { SPR: 1 } },
            { id: 54031, condition: 'MNY>=8', text: '你当天就挂了专家号，钱花得干脆。', grade: 1, effect: { SPR: 1, flags: { F_CASH: -30, F_HEALTH: -1 } } },
            {
                id: 54032, condition: 'INT>=9', text: '你把报告查了个明白，按时复查。', grade: 1,
                effect: { SPR: 1, flags: { F_HEALTH: -1 } },
                achievement: { id: 1126, name: '复查', description: '抽屉底下那张单子，终于被翻了出来', grade: 0 },
            },
            { id: 54033, condition: 'AGE>=0', text: '你把单子折起来，塞进抽屉最底下。', grade: 1, effect: { SPR: -1, flags: { F_HEALTH: 3 } } },
        ],
    },
    {
        id: 54006,
        text: '公告贴出来那天，你站在人群里看了很久。',
        grade: 0,
        include: 'AGE>=12&AGE<=30',
        weight: 80,
        branches: [
            {
                id: 54034, condition: 'STR>=9', text: '你跑完全程，名字贴在第一行。', grade: 1,
                effect: { STR: 1, SPR: 2 },
                achievement: { id: 1127, name: '第一行', description: '名次贴出来时，你没敢凑太近', grade: 0 },
            },
            { id: 54035, condition: 'INT>=9', text: '笔试最后一题，只有你写对了。', grade: 1, effect: { INT: 1, SPR: 2 } },
            { id: 54036, condition: 'CHR>=9', text: '面试时你没背稿，考官却点了头。', grade: 1, effect: { CHR: 1, SPR: 2 } },
            { id: 54037, condition: 'AGE>=0', text: '名单上没有你，你还是把标语收好了。', grade: 0, effect: { SPR: -1 } },
        ],
    },
    {
        id: 54007,
        text: '房东临时涨了租，钥匙还攥在他手里。',
        grade: 0,
        include: 'AGE>=18&AGE<=45',
        weight: 70,
        branches: [
            { id: 54038, condition: 'MNY>=8', text: '你当场付了半年，转身把门锁换掉。', grade: 0, effect: { SPR: 1, flags: { F_CASH: -25 } } },
            { id: 54039, condition: 'CHR>=8', text: '你陪他聊了半晌，价格落回原处。', grade: 0, effect: { CHR: 1, SPR: 1 } },
            { id: 54040, condition: 'STR>=8', text: '你扛着箱子搬去了更远的一间。', grade: 0, effect: { STR: 1, SPR: -1 } },
            { id: 54041, condition: 'AGE>=0', text: '你在楼道里站了一会儿，给家里打了个电话。', grade: 0, effect: { SPR: -1, flags: { F_CASH: -15 } } },
        ],
    },
    {
        id: 54008,
        text: '那封信在你抽屉里放了一整个春天。',
        grade: 1,
        include: 'AGE>=16&AGE<=40',
        weight: 70,
        branches: [
            { id: 54042, condition: 'CHR>=9', text: '你递出去的时候，手很稳。', grade: 1, effect: { SPR: 2, CHR: 1 } },
            { id: 54043, condition: 'INT>=9', text: '你写了很长一段，末尾却只留了一句。', grade: 1, effect: { SPR: 1, INT: 1 } },
            { id: 54044, condition: 'SPR>=9', text: '你们没说破，只是后来总一起走那段路。', grade: 1, effect: { SPR: 2 } },
            {
                id: 54045, condition: 'AGE>=0', text: '春天过去，信纸泛黄，你没再打开。', grade: 0,
                effect: { SPR: -1 },
                achievement: { id: 1128, name: '一封', description: '那年春天，信纸终究没寄出去', grade: 0 },
            },
        ],
    },
    {
        id: 54009,
        text: '傍晚的楼道里，有人问你这辈子值不值。',
        grade: 1,
        include: 'AGE>=60',
        weight: 60,
        branches: [
            { id: 54046, condition: 'SPR>=9', text: '你想了想，说，值。', grade: 2, effect: { SPR: 1 } },
            { id: 54047, condition: 'INT>=9', text: '你摆摆手，说也说不清，反正都过来了。', grade: 1, effect: { SPR: 1 } },
            { id: 54048, condition: 'MNY>=9', text: '你把存折收好，没接这话。', grade: 1, effect: { SPR: -1 } },
            { id: 54049, condition: 'AGE>=0', text: '你没回答，只把窗子关上。', grade: 1, effect: { SPR: -1 } },
        ],
    },
]

/** 从目录派生入口 + 子事件 */
export function buildAttributeForkEvents(
    catalog: readonly AttributeForkDef[] = attributeForkCatalog,
): readonly Event[] {
    const out: Event[] = []
    for (const d of catalog) {
        out.push({
            id: d.id,
            event: d.text,
            grade: d.grade,
            include: d.include,
            exclude: `EVT?[${d.id}]`,
            branch: d.branches.map(b => ({ condition: b.condition, event: b.id })),
        })
        for (const b of d.branches) {
            out.push({
                id: b.id,
                event: b.text,
                grade: b.grade,
                NoRandom: true,
                include: `EVT?[${d.id}]`,
                exclude: `EVT?[${b.id}]`,
                ...(b.effect ? { effect: b.effect } : {}),
            })
        }
    }
    return out
}

/** 从目录派生入口权重（子事件 NoRandom，不参与抽取） */
export function buildAttributeForkEventWeights(
    catalog: readonly AttributeForkDef[] = attributeForkCatalog,
): Map<number, number> {
    return new Map(catalog.map(d => [d.id, d.weight] as const))
}

/** 从目录派生少数配套成就 */
export function buildAttributeForkAchievements(
    catalog: readonly AttributeForkDef[] = attributeForkCatalog,
): readonly Achievement[] {
    const out: Achievement[] = []
    for (const d of catalog) {
        for (const b of d.branches) {
            if (!b.achievement) continue
            out.push({
                id: b.achievement.id,
                name: b.achievement.name,
                description: b.achievement.description,
                grade: b.achievement.grade,
                condition: `EVT?[${b.id}]`,
                hide: false,
                opportunity: AchievementOpportunity.Trajectory,
            })
        }
    }
    return out
}

export const attributeForkEvents = buildAttributeForkEvents()
export const attributeForkEventWeights = buildAttributeForkEventWeights()
export const attributeForkAchievements = buildAttributeForkAchievements()

/** 目录自检：撞号 / 概率读属性 / 分支兜底 / 账本越界 / 文案照抄 */
export function validateAttributeForks(
    catalog: readonly AttributeForkDef[] = attributeForkCatalog,
    knownEventIds: ReadonlySet<number> = new Set(),
    knownAchievementIds: ReadonlySet<number> = new Set(),
): string[] {
    const issues: string[] = []
    const ids = new Set<number>()
    const achIds = new Set<number>()
    const achNames = new Set<string>()
    for (const d of catalog) {
        if (ids.has(d.id)) issues.push(`属性分叉入口 ${d.id} 撞号`)
        if (d.id < 54000 || d.id > 54009) issues.push(`属性分叉入口 ${d.id} 不在 54000~54009 独立段`)
        if (knownEventIds.has(d.id)) issues.push(`属性分叉入口 ${d.id} 与既有事件冲突`)
        ids.add(d.id)
        if (!d.text.trim()) issues.push(`属性分叉入口 ${d.id} 文案为空`)
        if (hasPersonalAttribute(d.include))
            issues.push(`属性分叉入口 ${d.id} 进池条件读个人属性 [${d.include}]`)
        for (const issue of validateCondition(d.include)) {
            issues.push(`属性分叉入口 ${d.id} 条件非法：${issue.reason} [${d.include}]`)
        }
        if (!Number.isInteger(d.weight) || d.weight < 1 || d.weight > 1000)
            issues.push(`属性分叉入口 ${d.id} 权重非法：${d.weight}`)
        if (d.branches.length < 2 || d.branches.length > 5)
            issues.push(`属性分叉入口 ${d.id} 分支数须为 2~5，实际 ${d.branches.length}`)

        d.branches.forEach((b, index) => {
            const isLast = index === d.branches.length - 1
            if (ids.has(b.id)) issues.push(`属性分叉结果 ${b.id} 撞号`)
            if (b.id < 54010 || b.id > 54099) issues.push(`属性分叉结果 ${b.id} 不在 54010~54099 独立段`)
            if (knownEventIds.has(b.id)) issues.push(`属性分叉结果 ${b.id} 与既有事件冲突`)
            ids.add(b.id)
            if (!b.text.trim()) issues.push(`属性分叉结果 ${b.id} 文案为空`)
            for (const issue of validateCondition(b.condition)) {
                issues.push(`属性分叉结果 ${b.id} 条件非法：${issue.reason} [${b.condition}]`)
            }
            if (isLast) {
                if (b.condition !== 'AGE>=0')
                    issues.push(`属性分叉入口 ${d.id} 末条必须是兜底 AGE>=0 [${b.condition}]`)
            } else if (!hasPersonalAttribute(b.condition)) {
                issues.push(`属性分叉结果 ${b.id} 条件必须读个人属性 [${b.condition}]`)
            }
            for (const [key, value] of Object.entries(b.effect?.flags ?? {})) {
                if (!isFlagKey(key)) issues.push(`属性分叉结果 ${b.id} 非法账本键 ${key}`)
                else if (!ALLOWED_FLAGS.has(key))
                    issues.push(`属性分叉结果 ${b.id} 越界写账 ${key}（只允许 ${[...ALLOWED_FLAGS].join('/')}）`)
                // F_CASH 每 30 兑 1 MNY，F_HEALTH 每 6 兑 −1 STR，±60 足够表达两档量纲
                if (!Number.isInteger(value) || Math.abs(value) > 60)
                    issues.push(`属性分叉结果 ${b.id} 账本增量越界：${key}=${value}`)
            }
            if (b.effect?.setFlags)
                issues.push(`属性分叉结果 ${b.id} 不得覆盖账本 setFlags`)
            if (b.achievement) {
                const a = b.achievement
                if (a.id < 1121 || a.id > 1199) issues.push(`属性分叉成就 ${a.id} 不在 1121~1199 独立段`)
                if (achIds.has(a.id)) issues.push(`属性分叉成就 ${a.id} 撞号`)
                if (knownAchievementIds.has(a.id)) issues.push(`属性分叉成就 ${a.id} 与既有成就冲突`)
                if (achNames.has(a.name)) issues.push(`属性分叉成就 ${a.id} 重名：${a.name}`)
                achIds.add(a.id)
                achNames.add(a.name)
                if (!a.name.trim() || !a.description.trim()) issues.push(`属性分叉成就 ${a.id} 文案为空`)
                if (a.description.includes(b.text) || a.description.includes(d.text))
                    issues.push(`属性分叉成就 ${a.id} 照抄事件原文`)
            }
        })
    }
    return issues
}
