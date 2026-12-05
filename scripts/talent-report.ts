/**
 * 导出全部天赋及其剧情角色（只读，不修改任何文件）。
 * 用法：bun scripts/talent-report.ts           输出可直接粘贴到 md 的全表
 *      bun scripts/talent-report.ts --refs    输出每条天赋被哪些事件引用（含原文条件串）
 *
 * 角色判定：
 *   钥匙 = 被事件的 include / branch.condition 以 TLT?[] 引用（能开一道门）
 *   根   = 带 effect，把属性推向某条线的门槛，但不直接开门
 *   闸门 = 只在 exclude 里被引用（用来分流/互斥，不是开门）
 *   风味 = 既无开门引用，也无属性效果
 */
import { events, talents } from '../packages/data/src/index.ts'

type Ref = { event: number; text: string; field: string; expr: string }

const refs = new Map<number, Ref[]>()

function addRefs(v: unknown, evId: number, evText: string, field: string): void {
    if (typeof v === 'string') {
        for (const m of v.matchAll(/(?:A?TLT)\?\[([^\]]*)\]/g)) {
            for (const raw of m[1]!.split(',')) {
                const id = Number(raw.trim())
                if (!Number.isFinite(id)) continue
                const list = refs.get(id) ?? []
                list.push({ event: evId, text: evText, field, expr: v })
                refs.set(id, list)
            }
        }
    } else if (Array.isArray(v)) {
        v.forEach(x => addRefs(x, evId, evText, field))
    } else if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v)) addRefs(x, evId, evText, `${field}.${k}`)
    }
}

for (const e of events.values()) {
    const obj = e as unknown as Record<string, unknown>
    for (const [k, v] of Object.entries(obj)) addRefs(v, e.id, e.event, k)
}

/** 被引用为开门条件的天赋 → 它开的线（人工核对，见 TALENT_ANALYSIS.md） */
const LINE_OF: Record<number, string> = {
    1001: '护身/免死', 1002: '红肚兜护命', 1005: '宅文化', 1010: '北京户口',
    1012: '农村出身', 1013: '城市出身', 1014: '留美线', 1015: '家中排行',
    1016: '溺水免死', 1026: '同性情感', 1027: '斩情独身', 1028: '桃花',
    1029: '平安童年', 1030: '宠物', 1033: '极限修仙', 1037: '校园社交',
    1038: '骑士助人', 1039: '电竞', 1041: '丁克', 1045: '军功',
    1046: '不孕不育', 1047: '白头偕老', 1048: '修仙·境界 / 太古法门',
    1065: '修仙·筑基', 1073: '佛宗', 1103: '白色胶囊', 1104: '紫色胶囊',
    1105: '蓝色胶囊', 1108: '挑衅/打架', 1112: '异界来客', 1113: '三胎',
    1114: '橙色胶囊', 1115: '宙斯', 1117: '表现良好', 1122: '极限修仙',
    1128: '克苏鲁', 1129: '不连续存在', 1131: '魔法棒', 1132: '返老还童',
    1133: '时光倒流', 1134: '转世重修', 1135: '魂修 / 轮回',
    1147: '死者苏生', 1148: '恶魔的交易', 2022: '洞穴寓言',
    2024: '诺贝尔奖', 2036: '永不言弃', 9329: 'E5 航天线',
    9330: 'E1 天才少年（根，非开门）',
}

const fmtEffect = (e: Record<string, unknown> | undefined) =>
    e ? Object.entries(e).map(([k, v]) => `${k}${v > 0 ? '+' : ''}${v}`).join(' ') : '—'

const isOpen = (r: Ref) => r.field === 'include' || r.field.endsWith('.condition')
const isExclude = (r: Ref) => r.field === 'exclude'

const all = [...talents.values()].sort((a, b) => a.id - b.id)
const rows = all.map(t => {
    const list = refs.get(t.id) ?? []
    const open = list.filter(isOpen)
    const excl = list.filter(isExclude)
    const hasEffect = !!t.effect && Object.keys(t.effect).length > 0
    const role = open.length ? '钥匙' : hasEffect ? '根' : excl.length ? '闸门' : '风味'
    const cond = (t as unknown as Record<string, unknown>).condition
    const evidence = open.length
        ? [...new Set(open.map(r => r.event))].slice(0, 4).join(',') + (open.length > 4 ? '…' : '')
        : '—'
    const line = LINE_OF[t.id] ?? (role === '钥匙' ? '待归类' : '通用')
    return {
        id: t.id, name: t.name, grade: t.grade,
        effect: fmtEffect(t.effect as Record<string, unknown> | undefined),
        condition: typeof cond === 'string' ? cond : '—',
        role, line, evidence, openN: open.length, exclN: excl.length,
        list,
    }
})

/** 条件表达式里的英文键译成中文，便于直读 */
const PROP_CN: Record<string, string> = {
    MNY: '家境', STR: '体质', INT: '智力', CHR: '颜值', SPR: '快乐',
    RND: '随机属性', LIF: '寿命', AGE: '年龄', TMS: '轮回数',
    EVT: '事件', TLT: '天赋', AEVT: '已历事件', ATLT: '已得天赋',
}
const GRADE_CN = ['白', '蓝', '紫', '橙'] as const
const cnExpr = (s: string) =>
    s.replace(/\b(MNY|STR|INT|CHR|SPR|RND|LIF|AGE|TMS|EVT|TLT|AEVT|ATLT)\b/g, m => PROP_CN[m] ?? m)

/** 把天赋的全部机制字段翻成一句中文效果，覆盖 effect 之外的 points/replacement/exclusive/exclude */
function effectCN(t: (typeof all)[number]): string {
    const parts: string[] = []
    const e = t.effect as Record<string, number> | undefined
    if (e && Object.keys(e).length) {
        const eff = Object.entries(e)
            .map(([k, v]) =>
                k === 'RND'
                    ? `随机一项属性+${v}`
                    : `${PROP_CN[k] ?? k}${v >= 0 ? '+' : ''}${v}`)
            .join(' ')
        const cond = t.condition ? `，满足 ${cnExpr(String(t.condition))} 时` : ''
        const max = (t as unknown as { max?: number }).max ?? 1
        const times = max > 1 ? `，触发 ${max} 次` : ''
        parts.push(`触发${cond}：${eff}${times}`)
    }
    const raw = t as unknown as {
        points?: number
        replacement?: { grade?: number; talent?: [number, number][] }
        exclusive?: boolean
        exclude?: number[]
        max?: number
    }
    if (raw.points) parts.push(`开局可用属性点${raw.points > 0 ? '+' : ''}${raw.points}`)
    if (raw.replacement) {
        if (raw.replacement.grade !== undefined) {
            parts.push(`开局额外抽一个随机${GRADE_CN[raw.replacement.grade] ?? raw.replacement.grade}天赋（原天赋保留）`)
        } else if (raw.replacement.talent) {
            const list = raw.replacement.talent
                .map(([id, w]) => `${talents.get(id)?.name ?? id}${w > 1 ? `×${w}` : ''}`)
                .join('、')
            parts.push(`开局额外抽一个：${list}（原天赋保留）`)
        }
    }
    if (raw.exclusive) parts.push('专属（普通抽取抽不到，只能靠替换获得）')
    if (raw.exclude?.length) {
        parts.push(`与 ${raw.exclude.map(id => talents.get(id)?.name ?? id).join('、')} 互斥`)
    }
    if (raw.condition && !e) parts.push(`满足 ${cnExpr(String(raw.condition))} 时生效`)
    if (!parts.length) parts.push('无数值效果，靠事件开门或纯文案')
    return parts.join('；')
}

if (process.argv.includes('--effect')) {
    console.log(`# 全天赋中文效果解析 ${talents.size} 条 | 含原版文案与全部机制字段`)
    console.log('| id | 名称 | 原版文案 | 中文效果解析 |')
    console.log('|---|---|---|---|')
    for (const r of rows) {
        const t = talents.get(r.id)!
        const desc = String((t as unknown as { description?: string }).description ?? '—')
            .replace(/\|/g, '\\|')
        console.log(`| ${r.id} | ${r.name} | ${desc} | ${effectCN(t)} |`)
    }
} else if (process.argv.includes('--refs')) {
    console.log(`# 明细：天赋总数 ${talents.size} | 被引用 ${refs.size} 条 | 事件总数 ${events.size}`)
    for (const r of rows) {
        const refStr = r.list.length
            ? r.list.map(x => `${x.event}[${x.field}]{${x.expr}}`).join(' ; ')
            : '—'
        console.log([r.id, r.name, r.role, r.line, refStr].join('|'))
    }
} else {
    const count = (role: string) => rows.filter(r => r.role === role).length
    console.log(`# 天赋 ${talents.size} | 钥匙 ${count('钥匙')} | 根 ${count('根')} | 闸门 ${count('闸门')} | 风味 ${count('风味')} | 被引用 ${refs.size}`)
    console.log('| id | 名称 | g | 效果 | 条件 | 角色 | 归属线 | 开门证据 |')
    console.log('|---|---|---|---|---|---|---|---|')
    for (const r of rows) {
        console.log(`| ${r.id} | ${r.name} | ${r.grade} | ${r.effect} | ${r.condition} | ${r.role} | ${r.line} | ${r.evidence} |`)
    }
}
