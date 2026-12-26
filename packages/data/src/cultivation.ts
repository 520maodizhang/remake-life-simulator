/**
 * 修仙隔离护栏 —— 世俗自创词条与修仙主线的唯一边界（3.12）。
 *
 * 背景：原版修仙线在百岁之后，主池里所有原版词条都因 AGE 上限自然退场，
 * 只剩修仙专用节点；但自创词条被统一挂进每一年的末层主池与各风味轨，
 * 其中没写 AGE 上限的世俗条目（52901 诺奖直播、54009 楼道问答、
 * 53846 年度体检、53919 时代翻页）便在几百岁的修仙者身上继续冒出来。
 *
 * 本目录是唯一真相源：只要命中任一原版修仙锚点，就屏蔽全部自创词条，
 * 白名单只放行明确挂修仙锚点的彩蛋线。以后新增任何世俗机制都自动继承，
 * 不必逐条补 exclude；原版词条一律不屏蔽（法则一：原版一字不动）。
 *
 * 横向接口：只读「已触发事件集合」判定状态，不新造账本、不新造随机流、
 * 不改结算规则；普通局（未命中锚点）零影响，同种子哈希不变。
 */
import type { Event } from './event.types'
import { honeymoonCompatibleEvents } from './honeymoon'

/** 原版修仙主线锚点：只借 EVT 当开关，原版词条本身零改动 */
export const cultivationAnchors: readonly Event['id'][] = [
    10323, // 从盒子中获得了练气法门，突破到凝气一层
    10345, // 金丹一层
    40010, // 无垢筑基
    40028, // 突破到灵脉巅峰
    40060, // 留下一座传承洞府
    40061, // 得到太古修行法门《仙脉图录》
    40050, // 踏入羽化境，飞升仙界
    10400, // 第九重雷劫落下
    10409, // 渡劫成功！飞升到仙界了
    20461, // 购买《仙脉图录》
    20462, // 购买《元神不灭》
]

/** 修仙状态下放行的自创词条：必须显式挂修仙锚点，且只服务修仙剧情 */
export const cultivationCompatibleEvents: readonly Event['id'][] = [
    52723, // 诺贝尔炸药修行（EVT?[52721] & EVT?[10345,10361,40010,40028]）
    52724, // 炸药炸死筑基修士（EVT?[52723]）
    ...honeymoonCompatibleEvents, // 合欢传承自创支线（派生自唯一目录）
]

/** 自创词条起始 ID：原版词条永不被屏蔽 */
export const CULTIVATION_EXTENSION_FLOOR = 50000

/** 是否处于修仙状态（只读 EVT，不读个人属性、不动随机流） */
export function inCultivation(triggeredEvents: ReadonlySet<Event['id']>): boolean {
    return cultivationAnchors.some(id => triggeredEvents.has(id))
}

/** 主池与风味轨共用的统一闸门 */
export function isCultivationBlocked(
    id: Event['id'],
    triggeredEvents: ReadonlySet<Event['id']>,
): boolean {
    if (id < CULTIVATION_EXTENSION_FLOOR) return false
    if (cultivationCompatibleEvents.includes(id)) return false
    return inCultivation(triggeredEvents)
}

/** 目录自检：锚点必须在原版段、白名单必须在扩展段、两段各自无撞号 */
export function validateCultivationGuard(
    knownEventIds: ReadonlySet<Event['id']> = new Set(),
): string[] {
    const issues: string[] = []
    for (const [label, list, floor, ceiling] of [
        ['修仙锚点', cultivationAnchors, 0, CULTIVATION_EXTENSION_FLOOR - 1],
        ['修仙白名单', cultivationCompatibleEvents, CULTIVATION_EXTENSION_FLOOR, Number.MAX_SAFE_INTEGER],
    ] as const) {
        const seen = new Set<Event['id']>()
        for (const id of list) {
            if (seen.has(id)) issues.push(`${label} ${id} 重复`)
            if (id < floor || id > ceiling) issues.push(`${label} ${id} 不在合法段`)
            if (knownEventIds.size && !knownEventIds.has(id)) issues.push(`${label} ${id} 不存在于事件表`)
            seen.add(id)
        }
    }
    return issues
}
