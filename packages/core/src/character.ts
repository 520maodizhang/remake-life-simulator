import type { Character, CharacterProperty, Talent } from '@remake/data'
import { characters, talents } from '@remake/data'
import {
    type RNG,
    type WeightItem,
    pick,
    pickWeight,
    shuffle,
} from '@remake/vitex'
import type { Allocation } from './state'

export type BaseChara = Omit<Character, 'id' | 'name'>
export type BaseAlloc = Omit<Allocation, 'spirit'>
export interface UniqueGenCfg {
    prop: WeightItem<number>[]
    talent: WeightItem<number>[]
}
export function uniqueGenerate(config: UniqueGenCfg, rng?: RNG) {
    const CHR = pickWeight(config.prop, rng) ?? 0
    const INT = pickWeight(config.prop, rng) ?? 0
    const STR = pickWeight(config.prop, rng) ?? 0
    const MNY = pickWeight(config.prop, rng) ?? 0
    const count = pickWeight(config.talent, rng) ?? 0
    const property = { CHR, INT, STR, MNY }
    // 只从「非专属且可用」的天赋池里洗牌取前 count 个。
    // 原实现用 while+continue 重试，当 count 超过可用池大小时会死循环。
    const pool = Array.from(talents.keys()).filter(
        id => !talents.get(id)!.exclusive,
    )
    const picked = new Set<Talent['id']>(shuffle(pool, rng).slice(0, count))
    return { property, talent: Array.from(picked) } satisfies BaseChara
}

export interface PullCharaOpt {
    count: number
    knife: number
}
export interface PullCharaTms {
    times: number
    drawns: Map<Character['id'], number>
}
export interface PullCharaRet {
    characters: Character['id'][]
    times: PullCharaTms
}
export function pullChara(
    opt: PullCharaOpt,
    tms: PullCharaTms = { times: 0, drawns: new Map() },
    rng?: RNG,
): PullCharaRet {
    const { count, knife } = opt
    const drawns = new Map(tms.drawns)
    const picked = new Set<Character['id']>()
    for (let i = 0; i < count; i++) {
        const weightMap = deriveWeightMap(tms.times + i, knife, drawns)
        picked.forEach(id => weightMap.delete(id))
        const id = pickWeight(Array.from(weightMap.entries()), rng)!
        picked.add(id)
        drawns.set(id, (drawns.get(id) ?? 0) + 1)
    }
    return {
        characters: Array.from(picked),
        times: { times: tms.times + count, drawns },
    }
}

function deriveWeightMap(
    times: number,
    knife: number,
    drawns: PullCharaTms['drawns'],
): Map<Character['id'], number> {
    const max = Math.max(0, ...drawns.values())
    const base = times - knife * Math.floor((times - max) / (knife || 1)) || 1
    return new Map(
        Array.from(characters.keys(), id => [id, base - (drawns.get(id) ?? 0)]),
    )
}

export function charaPropToBaseAlloc(props: CharacterProperty): BaseAlloc {
    return {
        charm: props.CHR,
        intelligence: props.INT,
        strength: props.STR,
        money: props.MNY,
    }
}

function convert(chara: BaseChara) {
    return {
        allocation: charaPropToBaseAlloc(chara.property),
        talents: chara.talent,
    }
}

export function startChara(id: Character['id']) {
    return convert(characters.get(id)!)
}

export function startUnique(chara: BaseChara) {
    return convert(chara)
}
