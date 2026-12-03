/**
 * 导出数据池结构快照（只读，不修改任何文件）。
 * 用法：bun scripts/pool-report.ts
 */
import { events, ages, talents, achievements, characters } from '../packages/data/src/index.ts'

const pct = (n: number, d: number) => `${((n / d) * 100).toFixed(1)}%`

// ---------------- 事件 ----------------
const evAll = [...events.values()]
const evOrig = evAll.filter(e => e.id < 50000)
const evExt = evAll.filter(e => e.id >= 50000)

const byGrade = (list: typeof evAll) => {
    const m = new Map<number, number>()
    for (const e of list) m.set(e.grade, (m.get(e.grade) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => a[0] - b[0])
}
const count = (list: typeof evAll, f: (e: (typeof evAll)[number]) => boolean) => list.filter(f).length

console.log('## 事件池')
console.log(`总数 ${evAll.length} | 原版(<50000) ${evOrig.length} | 扩展(>=50000) ${evExt.length}`)
console.log('稀有度分布(全部):', byGrade(evAll).map(([g, n]) => `g${g}=${n}`).join(' '))
console.log('稀有度分布(原版):', byGrade(evOrig).map(([g, n]) => `g${g}=${n}`).join(' '))
console.log('稀有度分布(扩展):', byGrade(evExt).map(([g, n]) => `g${g}=${n}`).join(' '))
console.log(
    `带效果 ${count(evAll, e => !!e.effect)} (${pct(count(evAll, e => !!e.effect), evAll.length)}) | ` +
    `带分支 ${count(evAll, e => !!e.branch)} | ` +
    `NoRandom ${count(evAll, e => !!e.NoRandom)} | ` +
    `带 include ${count(evAll, e => !!e.include)} | ` +
    `带 exclude ${count(evAll, e => !!e.exclude)} | ` +
    `format ${count(evAll, e => !!e.format)} | ` +
    `postEvent ${count(evAll, e => !!e.postEvent)}`,
)
// 效果键分布
const effKeys = new Map<string, number>()
for (const e of evAll) for (const k of Object.keys(e.effect ?? {})) effKeys.set(k, (effKeys.get(k) ?? 0) + 1)
console.log('效果键命中:', [...effKeys.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}=${n}`).join(' '))
// 效果幅度
const mag = new Map<number, number>()
for (const e of evAll) for (const v of Object.values(e.effect ?? {})) mag.set(v, (mag.get(v) ?? 0) + 1)
console.log('效果数值分布:', [...mag.entries()].sort((a, b) => a[0] - b[0]).map(([v, n]) => `${v}=${n}`).join(' '))

// ---------------- 年龄池 ----------------
console.log('\n## 年龄池')
const ageKeys = [...ages.keys()].sort((a, b) => a - b)
console.log(`年龄条目 ${ageKeys.length} | 范围 ${ageKeys[0]} ~ ${ageKeys[ageKeys.length - 1]}`)
const layerCounts: number[] = []
const layerTotals: number[] = []
const missing: number[] = []
for (let a = ageKeys[0]!; a <= ageKeys[ageKeys.length - 1]!; a++) {
    if (!ages.has(a)) { missing.push(a); continue }
}
console.log(`缺失年龄 ${missing.length} 个${missing.length ? ': ' + missing.slice(0, 20).join(',') + (missing.length > 20 ? ' …' : '') : ''}`)
let maxLayer = 0
for (const a of ageKeys) {
    const layers = ages.get(a)!.event
    maxLayer = Math.max(maxLayer, layers.length)
    layerCounts.push(layers.length)
}
for (let i = 0; i < maxLayer; i++) {
    const total = ageKeys.reduce((s, a) => s + (ages.get(a)!.event[i]?.length ?? 0), 0)
    const present = ageKeys.filter(a => (ages.get(a)!.event[i]?.length ?? 0) > 0).length
    const ids = new Set<number>()
    for (const a of ageKeys) for (const [id] of ages.get(a)!.event[i] ?? []) ids.add(id)
    layerTotals.push(total)
    console.log(`层[${i}] 出现于 ${present} 个年龄 | 合计 ${total} 条权重项 | 去重事件 ${ids.size}`)
}
console.log(`每年平均 ${(layerTotals.reduce((a, b) => a + b, 0) / ageKeys.length).toFixed(1)} 条权重项`)
const zeroLayer = ageKeys.filter(a => ages.get(a)!.event.every(l => l.length === 0))
console.log(`空池年龄 ${zeroLayer.length} 个`)

// ---------------- 成就池 ----------------
console.log('\n## 成就池')
const achAll = [...achievements.values()]
console.log(`总数 ${achAll.length}`)
const byOpp = new Map<string, number>()
const byAGrade = new Map<number, number>()
for (const a of achAll) {
    byOpp.set(a.opportunity, (byOpp.get(a.opportunity) ?? 0) + 1)
    byAGrade.set(a.grade, (byAGrade.get(a.grade) ?? 0) + 1)
}
console.log('触发时机:', [...byOpp.entries()].map(([k, n]) => `${k}=${n}`).join(' '))
console.log('稀有度:', [...byAGrade.entries()].sort().map(([g, n]) => `g${g}=${n}`).join(' '))
console.log(`隐藏成就 ${achAll.filter(a => a.hide).length}`)

// ---------------- 天赋池 ----------------
console.log('\n## 天赋池')
const tlAll = [...talents.values()]
console.log(`总数 ${tlAll.length} | 原版 ${tlAll.filter(t => t.id < 9000).length} | 扩展(>=9000) ${tlAll.filter(t => t.id >= 9000).length}`)
const byTGrade = new Map<number, number>()
for (const t of tlAll) byTGrade.set(t.grade, (byTGrade.get(t.grade) ?? 0) + 1)
console.log('稀有度:', [...byTGrade.entries()].sort().map(([g, n]) => `g${g}=${n}`).join(' '))
console.log(
    `专属 ${tlAll.filter(t => t.exclusive).length} | 带效果 ${tlAll.filter(t => t.effect).length} | ` +
    `带条件 ${tlAll.filter(t => t.condition).length} | 盲盒 ${tlAll.filter(t => t.replacement).length} | ` +
    `互斥 ${tlAll.filter(t => t.exclude?.length).length} | 改点数 ${tlAll.filter(t => t.points !== undefined).length}`,
)
const maxDist = new Map<number, number>()
for (const t of tlAll) maxDist.set(t.max, (maxDist.get(t.max) ?? 0) + 1)
console.log('max 分布:', [...maxDist.entries()].sort((a, b) => a[0] - b[0]).map(([v, n]) => `max${v}=${n}`).join(' '))
const nonExclusive = tlAll.filter(t => !t.exclusive)
const ng = new Map<number, number>()
for (const t of nonExclusive) ng.set(t.grade, (ng.get(t.grade) ?? 0) + 1)
console.log('可抽池(非专属)按稀有度:', [...ng.entries()].sort().map(([g, n]) => `g${g}=${n}`).join(' '))
const base = new Map([[0, 889], [1, 100], [2, 10], [3, 1]])
const totalBase = [...base.values()].reduce((a, b) => a + b, 0)
console.log('单抽稀有度概率:', [...base.entries()].map(([g, w]) => `g${g}=${((w / totalBase) * 100).toFixed(2)}%`).join(' '))
console.log(`单抽命中某条具体天赋: g0≈${((889 / totalBase) / (ng.get(0) ?? 1) * 100).toFixed(2)}% g1≈${((100 / totalBase) / (ng.get(1) ?? 1) * 100).toFixed(2)}% g2≈${((10 / totalBase) / (ng.get(2) ?? 1) * 100).toFixed(3)}% g3≈${((1 / totalBase) / (ng.get(3) ?? 1) * 100).toFixed(3)}%`)

// ---------------- 角色 ----------------
console.log('\n## 角色池')
console.log(`总数 ${characters.size}`)

// ---------------- 可达性 ----------------
console.log('\n## 可达性')
const pooled = new Set<number>()
for (const a of ages.values()) for (const layer of a.event) for (const [id] of layer) pooled.add(id)
const branchTarget = new Set<number>()
for (const e of evAll) for (const b of e.branch ?? []) branchTarget.add(b.event)
const notPooled = evAll.filter(e => !pooled.has(e.id))
const branchOnly = notPooled.filter(e => branchTarget.has(e.id))
const dead = notPooled.filter(e => !branchTarget.has(e.id))
console.log(`进池 ${pooled.size} | 仅靠分支 ${branchOnly.length} | 完全够不到 ${dead.length}: ${dead.map(e => e.id).join(',')}`)

// ---------------- 末层规模 ----------------
const lastSizes = ageKeys.map(a => ages.get(a)!.event.at(-1)!.length).sort((a, b) => a - b)
console.log(`末层(主池)条数 中位 ${lastSizes[Math.floor(lastSizes.length / 2)]} | 最小 ${lastSizes[0]} | 最大 ${lastSizes.at(-1)}`)
