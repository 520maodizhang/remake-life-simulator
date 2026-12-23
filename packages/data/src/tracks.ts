/**
 * 风味 / 生活 / 外部轨道目录 —— 所有轨道参数的唯一真相源。
 *
 * 新增一条轨道只改两处相邻定义：
 *   1. event.types.ts 的 EventFlavorTrack 字面量联合（给 v-transform 生成 schema）
 *   2. 本文件的 flavorTracks 目录（缺项会编译报错，Record 覆盖全部轨道 ID）
 * 以下全部自动派生，不再散落手写清单：
 *   - relations.ts 的抽卡列表 / 间隔 / 关系衰减 / 亲情账本 / 中文标签
 *   - 数据自检对 flavor 列合法值的校验
 * 守 0.0b 可扩展性红线：漏改会报错，不靠人肉同步。
 */
import type { EventFlavorTrack } from './event.types'

export type FlavorTrackDef = {
    /** 中文标签（仅用于内部 notes，不进玩家日志） */
    readonly label: string
    /** 抽取间隔（年）：每隔 N 年抽一次 */
    readonly interval: number
    /** 只有关系轨填写：亲情账本键与初值 */
    readonly relation?: { readonly flag: string; readonly init: number }
}

export const flavorTracks: Readonly<Record<EventFlavorTrack, FlavorTrackDef>> = {
    parent: { label: '父母', interval: 3, relation: { flag: 'F_REL_PARENT', init: 3 } },
    child: { label: '子女', interval: 2, relation: { flag: 'F_REL_CHILD', init: 3 } },
    sibling: { label: '兄弟姐妹', interval: 4, relation: { flag: 'F_REL_SIBLING', init: 2 } },
    cash: { label: '收支', interval: 1 },
    health: { label: '健康', interval: 1 },
    // 3.9 外部事件轨道：时代与不可控环境，每 5 年抽一次（与 1/2/3/4 年轨全错开），只写既有账本
    era: { label: '时代', interval: 5 },
    // 3.10 风险轨道：突发下行事件，每 7 年抽一次（7 与 2/3/4/5 互质，不与任何稀有轨同年叠加）
    risk: { label: '风险', interval: 7 },
}

export const FLAVOR_TRACK_IDS: readonly EventFlavorTrack[] = Object.keys(
    flavorTracks,
) as EventFlavorTrack[]

export const FLAVOR_TRACK_LIST: readonly (FlavorTrackDef & { id: EventFlavorTrack })[] =
    FLAVOR_TRACK_IDS.map(id => ({ id, ...flavorTracks[id] }))

/** 目录自检：间隔、标签、亲情账本键互不冲突 */
export function validateFlavorTracks(
    tracks: Readonly<Record<EventFlavorTrack, FlavorTrackDef>> = flavorTracks,
): string[] {
    const issues: string[] = []
    const flags = new Set<string>()
    for (const [id, def] of Object.entries(tracks)) {
        if (!def.label.trim()) issues.push(`轨道 ${id} 缺少中文标签`)
        if (!Number.isInteger(def.interval) || def.interval < 1)
            issues.push(`轨道 ${id} 间隔非法：${def.interval}`)
        if (def.relation) {
            if (!def.relation.flag.startsWith('F_'))
                issues.push(`轨道 ${id} 亲情账本键必须是 F_ 前缀`)
            if (flags.has(def.relation.flag))
                issues.push(`轨道 ${id} 亲情账本键撞车：${def.relation.flag}`)
            flags.add(def.relation.flag)
        }
    }
    return issues
}
