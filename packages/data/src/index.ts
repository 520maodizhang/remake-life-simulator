import achievementMap from '../dist/achievement'
import ageMap from '../dist/age'
import characterMap from '../dist/character'
import eventMap from '../dist/event'
import specialThanksMap from '../dist/specialthanks'
import talentMap from '../dist/talent'

export * from '../dist/achievement'
export * from '../dist/age'
export * from '../dist/character'
export * from '../dist/event'
export * from '../dist/specialthanks'
export * from '../dist/talent'

/* ------------------------------------------------------------------ *
 * 社区扩展词条合并
 *
 * 必须在模块顶层完成：core 在 import 时即构建 GradeMap 等索引，
 * 只有此处先合并，扩展天赋/事件才会进入抽取池与图鉴。
 * ------------------------------------------------------------------ */
import { extendedTalents, extendedEvents } from './extensions'

for (const talent of extendedTalents) {
    if (!talentMap.has(talent.id)) talentMap.set(talent.id, talent)
}

for (const event of extendedEvents) {
    if (!eventMap.has(event.id)) eventMap.set(event.id, event)
}

// 将扩展事件以低权重加入各年龄的最低优先级池，使其偶尔可见。
// 权重 1（相对原版常见的 100）保证不干扰原有事件节奏。
if (extendedEvents.length) {
    const pool: [number, number][] = extendedEvents.map(e => [e.id, 1])
    for (const age of ageMap.values()) {
        const layers = age.event
        if (layers.length === 0) {
            layers.push([...pool])
            continue
        }
        const last = layers[layers.length - 1]!
        layers[layers.length - 1] = [...last, ...pool]
    }
}

export const achievements = achievementMap
export const ages = ageMap
export const characters = characterMap
export const events = eventMap
export const specialThanks = specialThanksMap
export const talents = talentMap
