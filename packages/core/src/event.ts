import {
    type Event, events, suppressedEvents, eventAddenda,
    careerLedger, careerPromotionLedger, careerSetbackLedger,
    honeymoonLedger, honeymoonBypass, HONEY_BYPASS_CONDITION, F_HONEY,
    heavenCombatCatalog, heavenTribulationBypass, HEAVEN_TALENT_CONDITION,
    resolveHeavenAddendum, F_HEAVEN_BATTLES,
} from '@remake/data'
import type { Properties, GameState, ProfileState } from './state'
import { propsEffect, createFlatState } from './state'
import { check as checkCondition } from '@remake/condition'
import { random, type RNG } from '@remake/vitex'
import type { TriggerResult } from './game'
import { chanceNote, rollChance } from './chance'
import { isTimeJumpEvent } from './timing'
import { produce } from 'immer'

/** 原版死亡标记：「你死了。」 */
const DEATH_EVENT: Event['id'] = 10000

/**
 * 追加文本共性护栏：死亡之后、时间跳跃（倒流）当下，一律不追加任何文本。
 *
 * 全部追加机制（eventAddenda、天道战斗追加句、职业阶段晋升，及未来新增的追加）
 * 共用此处一处判定，原版词条零改动：
 * - 死亡：state.events 已含 10000，或本次结算链刚走到 10000；
 * - 时间跳跃：本次结算链含负 AGE 事件，或本年主线发生倒流由 game.ts 传入 suspended。
 */
export function canAppendAddendum(
    state: GameState,
    chain: readonly Event['id'][],
    suspended = false,
): boolean {
    if (suspended) return false
    if (state.events.has(DEATH_EVENT) || chain.includes(DEATH_EVENT)) return false
    return !chain.some(isTimeJumpEvent)
}

export function check(
    event: Event['id'],
    state: GameState,
    profile: ProfileState,
) {
    const { include, exclude, NoRandom } = events.get(event)!
    if (NoRandom) return false
    // 叙事屏蔽：拿到旗标事件后，对应事件不再进池（如电竞夺冠后屏蔽打工人/996）。
    for (const [flag, blocked] of Object.entries(suppressedEvents)) {
        if (state.events.has(Number(flag)) && blocked.includes(event)) return false
    }
    const flatState = createFlatState(state, profile)
    if (exclude && checkCondition(flatState, exclude)) return false
    if (include) return checkCondition(flatState, include)
    return true
}

function triggerCore(
    eventId: number,
    state: GameState,
    profile: ProfileState,
    chanceRng?: RNG,
    suspendAddenda = false,
): TriggerResult<Event['id']> {
    const event = events.get(eventId)!
    const { effect, branch } = event
    // 倒流联动：负 AGE 的事件第一次触发时，清空时序账本——
    // 年龄被拨回过去，delay 的等待进度与 cooldown 的冷却也该回到过去重算。
    // 用 EVT 判"首次"：倒流事件若重复触发（如 11468 无 exclude），第二次起不再清，
    // 避免账本被反复清零导致等待中的 delay 永远等不到。不改任何原版词条。
    const isFirstRewind =
        effect?.AGE !== undefined &&
        effect.AGE < 0 &&
        !state.events.has(eventId)
    const newState = produce(state, draft => {
        draft.events.add(eventId)
        // 概率化 v2：真正触发才算发生，累计账本清零（只影响写了概率字段的事件）
        draft.chanceMemory?.delete(eventId)
        if (isFirstRewind) draft.timeMemory?.clear()
        // 时序：真正触发时登记年龄，供 cooldown 在之后 N 年内挡下同类事件。
        // 只影响写了 cooldown 的事件；不写则不碰账本。
        if (event.cooldown !== undefined) {
            const mem = draft.timeMemory?.get(eventId)
            draft.timeMemory?.set(eventId, {
                ...mem,
                lastTriggerAge: draft.props.current.age,
            })
        }
        // 3.7 职业身份账本：按事件 ID 查注册表，把账本「挂」在原版职业节点上。
        // 原版词条一个字不改（法则一）；career 覆盖写身份档，seniority 累加资历。
        // 放在 !effect 提前返回之前——多数职业入口事件（11123 等）本身没有 effect。
        const careerEntry = careerLedger[eventId]
        if (careerEntry) {
            const prevCareer = draft.flags.get('F_CAREER') ?? 0
            // 第 4 层「转型」：原版新档入口触发时若已在别的档，视为转行——
            // 旧资历不作数，从 1 重新攒。原版词条零改动，只在账本层判定。
            const switching = careerEntry.career !== undefined &&
                prevCareer !== 0 && prevCareer !== careerEntry.career
            if (careerEntry.career !== undefined)
                draft.flags.set('F_CAREER', careerEntry.career)
            if (careerEntry.seniority !== undefined) {
                if (switching)
                    draft.flags.set('F_SENIORITY', 1)
                else
                    draft.flags.set('F_SENIORITY', (draft.flags.get('F_SENIORITY') ?? 0) + careerEntry.seniority)
            }
        }
        // 3.7 第 4 层「跌落」：原版跌落节点挂账 + 自创概率入口统一写入四本账。
        // 放在职业账本之后，确保跌落结果覆盖同一次结算里的资历累加。
        // career=-1 表示不换档（中年危机只掉资历）；概率闸门在进池前已判过，
        // 这里只做结算，不掷骰、不读属性。
        const setback = careerSetbackLedger[eventId]
        if (setback) {
            if (setback.career >= 0) draft.flags.set('F_CAREER', setback.career)
            if (setback.seniority === 'reset') {
                const nextCareer = setback.career === -1
                    ? (draft.flags.get('F_CAREER') ?? 0)
                    : setback.career
                draft.flags.set('F_SENIORITY', nextCareer === 0 ? 0 : 1)
            } else {
                draft.flags.set('F_SENIORITY', (draft.flags.get('F_SENIORITY') ?? 0) + setback.seniority)
            }
            draft.flags.set('F_CASH', (draft.flags.get('F_CASH') ?? 0) + setback.cash)
            draft.flags.set('F_HEALTH', (draft.flags.get('F_HEALTH') ?? 0) + setback.health)
        }
        // 合欢传承采补计数账本：按事件 ID 查唯一目录，挂在结算层（与职业账本同构）。
        const honey = honeymoonLedger[eventId]
        if (honey) draft.flags.set(F_HONEY, (draft.flags.get(F_HONEY) ?? 0) + honey)
        if (!effect) return
        // 通用状态账本：先覆盖再增减，与属性 set / effect 的语义一致。
        // 只写 F_ 前缀的键，其他键由数据校验层拦下。
        if (effect.setFlags) {
            for (const [key, value] of Object.entries(effect.setFlags)) {
                draft.flags.set(key, value)
            }
        }
        if (effect.flags) {
            for (const [key, value] of Object.entries(effect.flags)) {
                draft.flags.set(key, (draft.flags.get(key) ?? 0) + value)
            }
        }
        if (effect.LIF) draft.life += effect.LIF
        const pe: Partial<Properties> = {}
        if (effect.AGE) pe.age = effect.AGE
        if (effect.CHR) pe.charm = effect.CHR
        if (effect.INT) pe.intelligence = effect.INT
        if (effect.STR) pe.strength = effect.STR
        if (effect.MNY) pe.money = effect.MNY
        if (effect.SPR) pe.spirit = effect.SPR
        if (effect.set) {
            const src = effect.set
            const dst: Partial<Properties> = {}
            if (src.CHR !== undefined) dst.charm = src.CHR
            if (src.INT !== undefined) dst.intelligence = src.INT
            if (src.STR !== undefined) dst.strength = src.STR
            if (src.MNY !== undefined) dst.money = src.MNY
            if (src.SPR !== undefined) dst.spirit = src.SPR
            ;(pe as Partial<Properties> & { set?: Partial<Properties> }).set = dst
        }
        draft.props = propsEffect(draft.props, pe)
    })
    const flatState = createFlatState(newState, profile)
    const notes: string[] = []

    // 合欢传承挡劫目录：悟得魅惑大道+合欢大道时，给原版劫节点加一条额外通过路径。
    // 原版 branch 一个字不改；普通局不持有 9333，零影响。
    const bypass = honeymoonBypass[eventId]
    if (bypass !== undefined && checkCondition(flatState, HONEY_BYPASS_CONDITION)) {
        const result = trigger(bypass, newState, profile, chanceRng, suspendAddenda)
        return {
            state: result.state,
            triggers: [eventId, ...result.triggers],
            notes: result.notes,
        }
    }

    // 天道之子（9334）雷劫目录：相当于悟出全部大道，九重雷劫 / 元神劫 / 心魔劫 / 碎丹
    // 一律走原版成功分支的下一节点；原版 STR 阈值与 1134 轮回分支照旧，原版词条零改动。
    const heavenBypass = heavenTribulationBypass[eventId]
    if (heavenBypass !== undefined && checkCondition(flatState, HEAVEN_TALENT_CONDITION)) {
        const result = trigger(heavenBypass, newState, profile, chanceRng, suspendAddenda)
        return {
            state: result.state,
            triggers: [eventId, ...result.triggers],
            notes: result.notes,
        }
    }

    // 天道之子战斗目录：战斗中不会被杀死——原版分支不动，只在本局持有 9334 时
    // 忽略走向 10000 的分支，其余成功分支（如 10359→10360、20342→20343）照旧。
    const isHeavenCombat = heavenCombatCatalog[eventId] !== undefined &&
        checkCondition(flatState, HEAVEN_TALENT_CONDITION)
    const activeBranch = isHeavenCombat
        ? branch?.filter(b => b.event !== 10000)
        : branch

    // 结果互斥组：同 group 的分支共掷一次骰，chance 当组内份额，只走命中的那一条。
    // 与事件层 chanceGroup 对称——一个管「一个事件的结果之间」，一个管「事件之间」。
    // 判定顺序：先按原顺序找出第一个条件命中的组，整组掷一次；组内全不中（份额不足 100）
    // 时继续看后续分支，不误判为无事发生。
    const handledGroups = new Set<string>()
    if (activeBranch) {
        for (const { condition, event, chance = 100, chanceLabel, group } of activeBranch) {
            if (group) {
                if (handledGroups.has(group)) continue
                if (!checkCondition(flatState, condition)) continue
                handledGroups.add(group)
                const members = activeBranch.filter(
                    b => b.group === group && checkCondition(flatState, b.condition),
                )
                const total = members.reduce((sum, b) => sum + (b.chance ?? 100), 0)
                if (total <= 0) continue
                // 互斥组内从 0~99 掷：份额总和不足 100 时留出「什么都没发生」的空档，
                // 与事件层 chanceGroup 的语义完全一致。
                const mark = random(99, 0, chanceRng)
                let cursor = 0
                let chosen: typeof members[number] | undefined
                for (const member of members) {
                    cursor += member.chance ?? 100
                    if (mark < cursor) {
                        chosen = member
                        break
                    }
                }
                if (!chosen) {
                    notes.push(`结果分流「${group}」：合计 ${total}% 份额未命中，本次无事发生`)
                    continue
                }
                notes.push(
                    `结果分流「${group}」：${chosen.chanceLabel ?? chosen.condition} ` +
                    `（${chosen.chance ?? 100}% 份额）`,
                )
                const result = trigger(chosen.event, newState, profile, chanceRng, suspendAddenda)
                return {
                    state: result.state,
                    triggers: [eventId, ...result.triggers],
                    notes: [...notes, ...(result.notes ?? [])],
                }
            }
            if (!checkCondition(flatState, condition)) continue
            const passed = rollChance(chance, chanceRng)
            if (chance < 100) {
                notes.push(chanceNote({
                    chance,
                    condition: chanceLabel ?? condition,
                    passed,
                }, passed))
            }
            if (!passed) continue
            const result = trigger(event, newState, profile, chanceRng, suspendAddenda)
            return {
                state: result.state,
                triggers: [eventId, ...result.triggers],
                notes: [...notes, ...(result.notes ?? [])],
            }
        }
    }
    return {
        state: newState,
        triggers: [eventId],
        notes: notes.length ? notes : undefined,
    }
}

/**
 * 伴生追加文本：宿主结算完毕后，按 eventAddenda 的条件追一段纯文本事件。
 * 条件读的是宿主结算后的状态（如 11305 触发后 EVT 里就有它），
 * 追加事件本身是 NoRandom 纯文本，用 triggerCore 触发，不递归再查伴生表。
 * 一生一次：已触发过的追加事件跳过。
 */
export function trigger(
    eventId: number,
    state: GameState,
    profile: ProfileState,
    chanceRng?: RNG,
    suspendAddenda = false,
): TriggerResult<Event['id']> {
    let core = triggerCore(eventId, state, profile, chanceRng, suspendAddenda)
    let next = core.state
    const ids: Event['id'][] = [...core.triggers]
    const notes: string[] = [...(core.notes ?? [])]
    const allowAddenda = canAppendAddendum(next, ids, suspendAddenda)

    // 3.7 第 3 层：阶段晋升。宿主（本档职业事件）结算后查表，
    // 资历达标 + 能力达标 + 该级未触发过 → 自动触发晋升结果事件（NoRandom）。
    // 判定走 checkCondition 看数值，不掷骰、不读运气层（守世界法则二）。
    // 结果事件写 F_CASH / F_HEALTH / F_SENIORITY，本身不是宿主，杜绝递归。
    const promotions = careerPromotionLedger[eventId]
    if (allowAddenda && promotions) {
        const flatPromo = createFlatState(next, profile)
        for (const p of promotions) {
            if (next.events.has(p.resultEvent)) continue
            if (!checkCondition(flatPromo, p.condition)) continue
            const up = triggerCore(p.resultEvent, next, profile, chanceRng)
            next = up.state
            ids.push(...up.triggers)
            if (up.notes) notes.push(...up.notes)
            break // 一次宿主结算只升一级，逐级晋升
        }
        core = { ...core, state: next, triggers: ids, notes: notes.length ? notes : undefined }
    }

    const addenda = eventAddenda[eventId]
    if (allowAddenda && addenda && addenda.length > 0) {
        const flat = createFlatState(next, profile)
        for (const a of addenda) {
            if (next.events.has(a.event)) continue
            if (!checkCondition(flat, a.condition)) continue
            const extra = triggerCore(a.event, next, profile, chanceRng)
            next = extra.state
            ids.push(...extra.triggers)
            if (extra.notes) notes.push(...extra.notes)
        }
    }

    // 天道之子战斗追加句：宿主结算后按境界高低追加一句纯文本（NoRandom），
    // 魔法少女固定「她」，其余按 7:3 计数；不掷骰、不受属性影响。
    const heavenAdd = allowAddenda
        ? resolveHeavenAddendum(eventId, next.talents, next.events, next.flags)
        : undefined
    if (heavenAdd) {
        next = produce(next, draft => {
            draft.flags.set(F_HEAVEN_BATTLES, heavenAdd.battleCount)
        })
        const extra = triggerCore(heavenAdd.id, next, profile, chanceRng)
        next = extra.state
        ids.push(...extra.triggers)
        if (extra.notes) notes.push(...extra.notes)
    }
    return { state: next, triggers: ids, notes: notes.length ? notes : undefined }
}

