/**
 * 天赋组合谱：找出「同一条事件同时提到两个以上天赋」的条件串，按关系分类。
 *
 *   bun scripts/talent-combos.ts
 *
 * 三类关系：
 *   真AND      include 里两个独立 TLT?[..] 用 & 连 —— 两把钥匙同时到位才开门
 *   OR分组     include 里一个 TLT?[A,B] —— 任一钥匙都能进，同一条线的多个入口
 *   EXCLUDE闸门 exclude 里 TLT?[A,B] —— 有天赋就关掉这条，是护符不是配对
 *
 * 只读取、不改动任何词条。
 */
import { events, talents } from '../packages/data/src/index.ts'

type Kind = '真AND' | 'OR分组' | 'EXCLUDE闸门'
type Rec = { ev: number; text: string; expr: string; kind: Kind; ids: number[] }

const nm = (id: number) => `${id}${talents.get(id)?.name ? '·' + talents.get(id)!.name : ''}`

function ids(expr: string): number[] {
    const out: number[] = []
    for (const m of expr.matchAll(/TLT\?\[([^\]]*)\]/g)) {
        for (const raw of m[1]!.split(',')) {
            const id = Number(raw.trim())
            if (Number.isFinite(id)) out.push(id)
        }
    }
    return [...new Set(out)]
}

const recs: Rec[] = []
for (const e of events.values()) {
    const inc = (e as any).include
    const exc = (e as any).exclude
    if (typeof inc === 'string' && ids(inc).length >= 2) {
        const blocks = [...inc.matchAll(/TLT\?\[([^\]]*)\]/g)]
        // 两个以上独立 TLT?[...] 且不在 OR 里 = 真配对
        const and = blocks.length >= 2 && !/TLT\?\[[^\]]*\]\s*\|/.test(inc)
        recs.push({ ev: e.id, text: e.event, expr: inc, kind: and ? '真AND' : 'OR分组', ids: ids(inc) })
    }
    if (typeof exc === 'string' && ids(exc).length >= 2) {
        recs.push({ ev: e.id, text: e.event, expr: exc, kind: 'EXCLUDE闸门', ids: ids(exc) })
    }
}

console.log(`共 ${recs.length} 条条件同时提到两个以上天赋\n`)
for (const kind of ['真AND', 'OR分组', 'EXCLUDE闸门'] as Kind[]) {
    const rs = recs.filter(r => r.kind === kind)
    console.log(`=== ${kind}（${rs.length} 条）===`)
    for (const r of rs) {
        console.log(`${r.ev} 「${r.text}」`)
        console.log(`   ${r.ids.map(nm).join(' + ')}`)
        console.log(`   ${r.expr}`)
    }
    console.log()
}
