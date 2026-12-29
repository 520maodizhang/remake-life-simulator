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
import { extendedTalents, extendedEvents, extendedEventWeights, extendedAchievements, suppressedEvents, flavorRelocations, eventAddenda } from './extensions'
import {
    careerLedger, careerKinds, careerName,
    careerPromotionLedger, careerPromotionEvents, buildCareerPromotionLedger, buildCareerPromotionEvents,
    careerSetbackLedger, careerSetbackEvents, careerSetbackWeights, careerSetbackSuppression,
    buildCareerSetbackLedger, buildCareerSetbackEvents, buildCareerSetbackWeights,
    buildCareerSetbackSuppression, validateCareerSetbacks,
    careerAchievements, careerGlobalAchievements, buildCareerAchievements,
    buildCareerAchievementReuses, validateCareerAchievements,
} from './career'
import {
    flavorTracks, FLAVOR_TRACK_IDS, FLAVOR_TRACK_LIST, validateFlavorTracks,
} from './tracks'
import {
    externalCatalog, externalEvents, externalEventWeights, externalAchievements,
    buildExternalEvents, buildExternalEventWeights, buildExternalAchievements,
    validateExternalEvents,
} from './external'
import {
    riskCatalog, riskEvents, riskEventWeights, riskAchievements,
    buildRiskEvents, buildRiskEventWeights, buildRiskAchievements,
    validateRiskEvents,
} from './risk'
import {
    attributeForkCatalog, attributeForkEvents, attributeForkEventWeights, attributeForkAchievements,
    buildAttributeForkEvents, buildAttributeForkEventWeights, buildAttributeForkAchievements,
    validateAttributeForks,
} from './branch'
import {
    cultivationAnchors, cultivationCompatibleEvents, inCultivation, isCultivationBlocked,
    validateCultivationGuard,
} from './cultivation'
import {
    MAX_EXTENSION_MNY_LOSS, MAX_EXTENSION_MNY_UNGATED, MAX_EXTENSION_CASH_LOSS,
    validateEconomyScale,
} from './economy'
import {
    incomeTiers, incomeBrackets, annualIncome,
    incomeBonusEvents, incomeBonusWeights,
    buildIncomeBonusEvents, buildIncomeBonusWeights, validateIncomeTiers,
} from './income'
import {
    HONEY_TALENT_ID, F_HONEY, HONEY_18_MALE, HONEY_18_FEMALE,
    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_TRIAL, HONEY_BYPASS_CONDITION,
    HONEY_DEATH_GUARD, HONEY_EXCLUSIVE_ANCHORS, HONEY_EXCLUSIVE_ALLOWED,
    honeymoonBypass, honeymoonLedger, honeymoonCompatibleEvents,
    honeymoonTalent, honeymoonEvents, honeymoonEventWeights, honeymoonAchievements,
    inHoneymoonExclusive, isHoneymoonExclusiveBlocked,
    validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
    type HoneyGender,
} from './honeymoon'
import {
    HEAVEN_TALENT_ID, F_HEAVEN_BATTLES, HEAVEN_TALENT_CONDITION,
    HEAVEN_LOW_HIM, HEAVEN_LOW_HER, HEAVEN_HIGH_HIM, HEAVEN_HIGH_HER,
    heavenTalent, heavenRealmLadder, heavenCombatCatalog, heavenTribulationBypass,
    heavenAddendumEvents, resolveHeavenRealm, resolveHeavenAddendum, validateHeavenCatalog,
    type HeavenRealmTier, type HeavenCombatSpec,
} from './heaven'

for (const talent of extendedTalents) {
    if (!talentMap.has(talent.id)) talentMap.set(talent.id, talent)
}

for (const event of extendedEvents) {
    if (!eventMap.has(event.id)) eventMap.set(event.id, event)
}

// 原版事件搬入风味轨：克隆原版对象、只附加 flavor 标记，
// 词条的文本 / 数值 / include / exclude / branch 完全不动。
// 主线池按 flavor 过滤，改由对应风味轨每 3 年抽一条、一生一次。
for (const [rawId, relocation] of Object.entries(flavorRelocations)) {
    const id = Number(rawId)
    const original = eventMap.get(id)
    if (original && !original.flavor) {
        // 只加轨道元信息（flavor / delay / chance），原版文本、数值、条件、分支全不动。
        eventMap.set(id, {
            ...original,
            flavor: relocation.track,
            delay: relocation.delay,
            chance: relocation.chance,
        })
    }
}

// 成就原本没有扩展通道。core/achievement.ts 在 import 时就按
// opportunity 分组建索引，所以合并必须发生在这里（模块顶层），
// 晚了就进不了 OpportunityMap，扩展成就永远不会触发。
//
// 3.11 稀有度对齐：自创成就（1000+）多为「走过一步」即得，
// 若与原版 g2/g3 同级，会让原版稀有结局失去分量。此处统一降一档
// （g0 不变、g3 最高 g2），新增自创成就自动生效，不必在每处目录手工同步；
// 只动展示稀有度，不动触发条件、事件池与结算。
for (const achievement of extendedAchievements) {
    if (achievementMap.has(achievement.id)) continue
    achievementMap.set(
        achievement.id,
        achievement.id >= 1000 && achievement.grade > 0
            ? { ...achievement, grade: achievement.grade - 1 }
            : achievement,
    )
}

// 将扩展事件以低权重加入各年龄的事件池，使其偶尔可见。
// 具体年龄范围由事件自身的 include 条件控制（否则婴幼儿期就会出现
// "买房""跑马拉松"这类词条），这里只负责把它们挂进每一年的池子。
if (extendedEvents.length) {
    const pool: [number, number][] = extendedEvents.map(e => [
        e.id,
        extendedEventWeights.get(e.id) ?? 1,
    ])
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
export {
    suppressedEvents, extendedEventWeights, eventAddenda,
    HONEY_TALENT_ID, F_HONEY, HONEY_18_MALE, HONEY_18_FEMALE,
    HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_TRIAL, HONEY_BYPASS_CONDITION,
    HONEY_DEATH_GUARD, HONEY_EXCLUSIVE_ANCHORS, HONEY_EXCLUSIVE_ALLOWED,
    honeymoonBypass, honeymoonLedger, honeymoonCompatibleEvents,
    honeymoonTalent, honeymoonEvents, honeymoonEventWeights, honeymoonAchievements,
    inHoneymoonExclusive, isHoneymoonExclusiveBlocked,
    validateHoneymoonCatalog, genderFromEvents, resolveHoneymoonText,
    type HoneyGender,
    HEAVEN_TALENT_ID, F_HEAVEN_BATTLES, HEAVEN_TALENT_CONDITION,
    HEAVEN_LOW_HIM, HEAVEN_LOW_HER, HEAVEN_HIGH_HIM, HEAVEN_HIGH_HER,
    heavenTalent, heavenRealmLadder, heavenCombatCatalog, heavenTribulationBypass,
    heavenAddendumEvents, resolveHeavenRealm, resolveHeavenAddendum, validateHeavenCatalog,
    type HeavenRealmTier, type HeavenCombatSpec,
    careerLedger, careerKinds, careerName,
    careerPromotionLedger, careerPromotionEvents, buildCareerPromotionLedger, buildCareerPromotionEvents,
    careerSetbackLedger, careerSetbackEvents, careerSetbackWeights, careerSetbackSuppression,
    buildCareerSetbackLedger, buildCareerSetbackEvents, buildCareerSetbackWeights,
    buildCareerSetbackSuppression, validateCareerSetbacks,
    careerAchievements, careerGlobalAchievements, buildCareerAchievements,
    buildCareerAchievementReuses, validateCareerAchievements,
    flavorTracks, FLAVOR_TRACK_IDS, FLAVOR_TRACK_LIST, validateFlavorTracks,
    externalCatalog, externalEvents, externalEventWeights, externalAchievements,
    buildExternalEvents, buildExternalEventWeights, buildExternalAchievements,
    validateExternalEvents,
    riskCatalog, riskEvents, riskEventWeights, riskAchievements,
    buildRiskEvents, buildRiskEventWeights, buildRiskAchievements,
    validateRiskEvents,
    attributeForkCatalog, attributeForkEvents, attributeForkEventWeights, attributeForkAchievements,
    buildAttributeForkEvents, buildAttributeForkEventWeights, buildAttributeForkAchievements,
    validateAttributeForks,
    cultivationAnchors, cultivationCompatibleEvents, inCultivation, isCultivationBlocked,
    validateCultivationGuard,
    MAX_EXTENSION_MNY_LOSS, MAX_EXTENSION_MNY_UNGATED, MAX_EXTENSION_CASH_LOSS,
    validateEconomyScale,
    incomeTiers, incomeBrackets, annualIncome,
    incomeBonusEvents, incomeBonusWeights,
    buildIncomeBonusEvents, buildIncomeBonusWeights, validateIncomeTiers,
}
