/**
 * 批量模拟：用与网页完全相同的引擎跑 N 局，统计手感指标。
 *
 *   bun scripts/simulate.ts [局数] [起始种子]
 *
 * 输出：寿命分布、事件条数、结局分、扩展词条与原版癌症/吸毒链的命中率。
 * 只读数据，不修改任何文件。
 */
import { pull, pick, start, next, summary } from '../packages/core/src/index.ts'
import type { ProfileState } from '../packages/core/src/state.ts'
import { events as eventMap, talents as talentMap } from '../packages/data/src/index.ts'
import { seedRandom, shuffle } from '../packages/vitex/index.ts'

const GAMES = Number(process.argv[2] ?? 50)
const SEED_BASE = Number(process.argv[3] ?? 20261203)

/** 原版重点链：出生性别 + 吸毒链 + 癌症链（统计口径必须和自创新线一起看） */
const ORIGINAL_WATCH = new Set([
    10001, 10002, 10110, 10111,             // 出生性别：癌种分流用
    10217, 10220, 10221, 10222,             // 吸毒链
    10290, 10803, 11305, 11306,             // 癌症链
    10000,                                   // 你死了（看总死亡率）
])
const originalHit = new Map<number, number>()

// 与 apps/web/src/config.ts 保持一致的基础配置
const PULL = {
    count: 10,
    rate: {
        base: new Map([
            [0, 889],
            [1, 100],
            [2, 10],
            [3, 1],
        ]),
        additions: {
            times: (v: number) =>
                new Map([
                    [2, { mode: 'multiply' as const, value: Math.min(5, Math.floor(v / 10)) + 1 }],
                ]),
            achievements: (v: Set<number>) =>
                new Map([
                    [3, { mode: 'multiply' as const, value: Math.min(3, Math.floor(v.size / 10)) + 1 }],
                ]),
        },
    },
}
const SPIRIT = 5
const POINTS = 20
const ALLOC_LIMIT = 10

/** 模拟玩家分配：每项先垫 2 点（不会有人把体质点到 0），剩下 12 点随机撒，单项上限 10 */
function randomAllocation(rng: (max?: number, min?: number) => number) {
    const alloc = { charm: 2, intelligence: 2, strength: 2, money: 2 }
    const keys = Object.keys(alloc) as (keyof typeof alloc)[]
    let left = POINTS - 8
    while (left > 0) {
        const k = keys[rng(keys.length - 1)]!
        if (alloc[k] >= ALLOC_LIMIT) continue
        alloc[k] += 1
        left -= 1
    }
    return alloc
}

interface Record {
    lifespan: number
    logCount: number
    score: number
    extEvents: number[]
    emptyYears: number
    career: number
    seniority: number
}

const runs: Record[] = []
const extHit = new Map<number, number>()

for (let i = 0; i < GAMES; i++) {
    const rng = seedRandom(SEED_BASE + i)
    const profile: ProfileState = {
        times: 0,
        talents: new Set(),
        events: new Set(),
        achievements: new Set(),
    }
    // 1. 抽 10 个天赋，玩家从中挑 3 个（这里随机挑，代表"普通人水平"）
    const drawn = pull(PULL, profile, rng)
    const chosen = shuffle([...drawn], rng).slice(0, 3)
    const replaced = pick(chosen, rng)

    // 2. 开局
    const alloc = { ...randomAllocation(rng), spirit: SPIRIT }
    let state = start(profile, alloc, replaced.talents.talents).state

    // 3. 自动推演到死
    let logs = 0
    let ext: number[] = []
    let emptyYears = 0
    for (let guard = 0; guard < 600; guard++) {
        const r = next(state, profile, rng)
        state = r.state
        logs += 1
        if (r.events.length === 0) emptyYears += 1
        for (const e of r.events) {
            if (e >= 50000) {
                ext.push(e)
                extHit.set(e, (extHit.get(e) ?? 0) + 1)
            }
            if (ORIGINAL_WATCH.has(e)) originalHit.set(e, (originalHit.get(e) ?? 0) + 1)
        }
        if (r.end) break
    }

    const s = summary(state, profile).summary
    runs.push({
        lifespan: state.props.highest.age,
        logCount: logs,
        score: s,
        extEvents: ext,
        emptyYears,
        career: state.flags.get('F_CAREER') ?? 0,
        seniority: state.flags.get('F_SENIORITY') ?? 0,
    })
}

function pct(arr: number[], p: number) {
    if (arr.length === 0) return 0
    const sorted = [...arr].sort((a, b) => a - b)
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))))
    return sorted[idx]!
}
function avg(arr: number[]) {
    return arr.length === 0 ? 0 : arr.reduce((a, b) => a + b, 0) / arr.length
}

const lifespan = runs.map(r => r.lifespan)
const score = runs.map(r => r.score)
const logCount = runs.map(r => r.logCount)

console.log(`\n=== ${GAMES} 局模拟结果 ===`)
console.log(`寿命   平均 ${avg(lifespan).toFixed(1)} 岁 | 中位 ${pct(lifespan, 50)} | p10 ${pct(lifespan, 10)} | p90 ${pct(lifespan, 90)} | 最短 ${Math.min(...lifespan)} | 最长 ${Math.max(...lifespan)}`)
console.log(`事件条 平均 ${avg(logCount).toFixed(1)} 条 | 最少 ${Math.min(...logCount)} | 最多 ${Math.max(...logCount)}`)
console.log(`结局分 平均 ${avg(score).toFixed(1)} | 中位 ${pct(score, 50)} | 最低 ${Math.min(...score)} | 最高 ${Math.max(...score)}`)

// 寿命分布直方图
const buckets = [0, 10, 20, 40, 60, 80, 100, 200, 10000]
console.log('\n寿命分布：')
for (let i = 0; i < buckets.length - 1; i++) {
    const n = lifespan.filter(v => v >= buckets[i]! && v < buckets[i + 1]!).length
    if (n === 0) continue
    const label = buckets[i + 1]! >= 10000 ? `${buckets[i]}+` : `${buckets[i]}-${buckets[i + 1]! - 1}`
    console.log(`  ${label.padStart(8)} 岁  ${'█'.repeat(Math.round((n / GAMES) * 40)).padEnd(40)} ${n} 局 (${((n / GAMES) * 100).toFixed(0)}%)`)
}

console.log('\n扩展词条命中（>=50000）：')
const hits = [...extHit.entries()].sort((a, b) => b[1] - a[1])
if (hits.length === 0) {
    console.log('  一局都没触发 —— 需要检查条件或年龄池')
} else {
    for (const [id, n] of hits) {
        const name = eventMap.get(id)?.event ?? '?'
        console.log(`  ${id} ${name.padEnd(20)} ${n} 次 / ${GAMES} 局 (${((n / GAMES) * 100).toFixed(0)}%)`)
    }
    const never = Array.from(eventMap.keys()).filter(id => id >= 50000 && !extHit.has(id))
    if (never.length > 0) {
        console.log(`  从未触发：${never.map(id => `${id} ${eventMap.get(id)?.event ?? '?'}`).join('、')}`)
    }
}

console.log('\n原版重点链命中（出生性别 / 吸毒 / 癌症 / 死亡）：')
for (const id of ORIGINAL_WATCH) {
    const n = originalHit.get(id) ?? 0
    console.log(`  ${id} ${(eventMap.get(id)?.event ?? '?').padEnd(20)} ${n} 次 / ${GAMES} 局 (${((n / GAMES) * 100).toFixed(0)}%)`)
}

// 空事件年（该年没有任何事件）统计
const empties = runs.map(r => r.emptyYears)
console.log(`\n空年份  平均 ${avg(empties).toFixed(1)} 年/局 | 最多 ${Math.max(...empties)} 年`)

// 3.7 职业身份账本：看身份档分布与资历量级（第一层验收）
const CAREER_NAMES: Record<number, string> = {
    0: '无业/未定', 1: '打工人', 2: '创业者', 3: '公务员', 4: '科研/学术', 5: '名企', 6: '工厂工人',
}
console.log('\n职业身份账本（3.7 第一层）：')
const careerCount = new Map<number, number>()
for (const r of runs) careerCount.set(r.career, (careerCount.get(r.career) ?? 0) + 1)
for (const [career, n] of [...careerCount.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${(CAREER_NAMES[career] ?? `档${career}`).padEnd(12)} ${n} 局 (${((n / GAMES) * 100).toFixed(0)}%)`)
}
const seniority = runs.map(r => r.seniority)
const withCareer = runs.filter(r => r.career > 0).map(r => r.seniority)
console.log(`  资历 全体 中位 ${pct(seniority, 50)} | 有职业者 中位 ${pct(withCareer, 50)} / 最高 ${Math.max(...seniority)}`)
console.log(`天赋库 ${talentMap.size} 条 | 事件库 ${eventMap.size} 条\n`)
