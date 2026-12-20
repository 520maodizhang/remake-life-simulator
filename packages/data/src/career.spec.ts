import { expect, test, describe } from 'bun:test'
import events from '../dist/event'
import { extendedEvents } from './extensions'
import {
    careerKinds,
    careerLedger,
    careerName,
    careerFallbackEvents,
    buildCareerLedger,
    buildFallbackEvents,
    FALLBACK_ENTRY_EVENT,
    validateCareerSetbacks,
    type CareerKind,
} from './career'

describe('3.7 职业目录自检（新增职业只改 careerKinds 一处）', () => {
    test('档位号全表唯一——撞号会被拦截', () => {
        const ids = careerKinds.map(k => k.id)
        expect(new Set(ids).size).toBe(ids.length)
    })

    test('所有入口事件在原版事件库存在——写错 ID 会被拦截', () => {
        for (const kind of careerKinds) {
            for (const e of kind.entryEvents) {
                expect(events.has(e), `入口事件 ${e}（${kind.name}）必须存在于原版库`).toBe(true)
            }
        }
    })

    test('档位号与兜底结果事件 ID 不冲突', () => {
        const careerIds = new Set(careerKinds.map(k => k.id))
        const fallbackIds = careerKinds.flatMap(k => k.fallback ? [k.fallback.resultEvent] : [])
        expect(new Set(fallbackIds).size).toBe(fallbackIds.length)
        for (const id of fallbackIds) {
            // 兜底事件 ID 在 50000+ 段，不与身份档小号重叠
            expect(id >= 50000).toBe(true)
            expect(careerIds.has(id)).toBe(false)
        }
    })

    test('中文名查表：0=无业，未知档回落档N', () => {
        expect(careerName(0)).toBe('无业/未定')
        expect(careerName(1)).toBe('打工人')
        expect(careerName(4)).toBe('科研/学术')
        expect(careerName(999)).toBe('档999')
    })

    test('派生的 careerLedger 与目录条目数一致：入口 + 资历节点全覆盖', () => {
        const expected = careerKinds.reduce(
            (n, k) => n + k.entryEvents.length + Object.keys(k.seniorityEvents ?? {}).length,
            0,
        )
        expect(Object.keys(careerLedger).length).toBe(expected)
        // 抽查：入口写档 + 起点资历；资历节点不重写档
        expect(careerLedger[11123]).toEqual({ career: 1, seniority: 1 })
        expect(careerLedger[10746]).toEqual({ seniority: 1 })
    })

    test('兜底事件：入口 + 按优先级排序的结果，命中即停（INT 优先于 MNY）', () => {
        expect(careerFallbackEvents[0]!.id).toBe(FALLBACK_ENTRY_EVENT)
        const entry = careerFallbackEvents[0]!
        expect(entry.branch!.map(b => b.event)).toEqual([53891, 53892, 53893])
        expect(entry.include).toBe('AGE>=24&F_CAREER=0')
        // 结果事件不掷骰、只写账本
        for (const e of careerFallbackEvents.slice(1)) {
            expect(e.NoRandom).toBe(true)
            expect(e.effect?.setFlags?.F_CAREER).toBeDefined()
            expect(e.effect?.flags?.F_SENIORITY).toBe(1)
        }
    })

    test('兼容底线：目录派生产物与改造前手写值逐字段一致', () => {
        // 改造前 extensions.ts 的手写表，逐字段锁定，防止迁移过程改动行为
        const legacyLedger: Record<number, { career?: number; seniority: number }> = {
            11123: { career: 1, seniority: 1 }, 11126: { career: 1, seniority: 1 },
            11124: { career: 2, seniority: 1 }, 11127: { career: 3, seniority: 1 },
            11155: { career: 4, seniority: 1 }, 10737: { career: 5, seniority: 1 },
            10468: { career: 6, seniority: 1 },
            10746: { seniority: 1 }, 10747: { seniority: 2 }, 11147: { seniority: 1 },
            11164: { seniority: 1 }, 11162: { seniority: 1 }, 11259: { seniority: 2 },
            10669: { seniority: 2 }, 11174: { seniority: 1 }, 11175: { seniority: 1 },
            11176: { seniority: 1 }, 11177: { seniority: 1 }, 11178: { seniority: 1 },
            10471: { seniority: 1 }, 10487: { seniority: 1 },
        }
        expect(careerLedger).toEqual(legacyLedger)

        const legacyFallback = [
            { id: 53890, event: '这些年过去，你一直没个正经去处。', grade: 1,
              include: 'AGE>=24&F_CAREER=0',
              exclude: 'EVT?[53890,53601,10191,10323,10361,11123,11126,11124,11127,11155,10737,10468]',
              branch: [{ condition: 'INT>=7', event: 53891 }, { condition: 'MNY>=7', event: 53892 }, { condition: 'AGE>-999', event: 53893 }] },
            { id: 53891, event: '你进了间研究所，从最基础的活干起。', grade: 1, NoRandom: true,
              effect: { setFlags: { F_CAREER: 4 }, flags: { F_SENIORITY: 1 } } },
            { id: 53892, event: '你盘了个小铺子，自己做起了老板。', grade: 1, NoRandom: true,
              effect: { setFlags: { F_CAREER: 2 }, flags: { F_SENIORITY: 1 } } },
            { id: 53893, event: '你找了份工作，日子就这么定了下来。', grade: 0, NoRandom: true,
              effect: { setFlags: { F_CAREER: 1 }, flags: { F_SENIORITY: 1 } } },
        ]
        expect(careerFallbackEvents).toEqual(legacyFallback)
    })

    test('可扩展性：往目录加一个新职业，账本与兜底事件自动派生，无需改下游', () => {
        const extra: CareerKind = {
            id: 7, name: '自由职业', entryEvents: [59999], // 独立的新入口事件 ID
            seniorityEvents: { 59998: 1 },
            fallback: { priority: 5, condition: 'CHR>=8', resultEvent: 53894, resultText: '你做起了自由职业。', resultGrade: 1 },
        }
        const kinds = [...careerKinds, extra]
        const ledger = buildCareerLedger(kinds)
        const fallbacks = buildFallbackEvents(kinds)

        // 新职业只加了一条目录项，账本和兜底事件就自动派生出来了
        expect(ledger[59999]).toEqual({ career: 7, seniority: 1 })
        expect(ledger[59998]).toEqual({ seniority: 1 })
        expect(Object.keys(ledger).length).toBeGreaterThan(Object.keys(careerLedger).length)
        // 新兜底分支按 priority=5 排到最前，结果事件自动追加
        expect(fallbacks[0]!.branch![0]).toEqual({ condition: 'CHR>=8', event: 53894 })
        expect(fallbacks.some(e => e.id === 53894)).toBe(true)
        expect(careerName(7)).toBe('档7') // 全局目录未变，本地 kinds 不影响 careerName
    })
})

describe('3.7 第 4 层 跌落目录自检（漏改 / 撞号 / 概率读属性一律报错）', () => {
    // 挂账节点既可能是原版（dist/event），也可能是既有扩展（53511 开除党籍）。
    // 显式合并两处，不依赖 data/index.ts 对 Map 的副作用——CI 下测试文件加载顺序不同。
    const eventIds = new Set([...events.keys(), ...extendedEvents.map(e => e.id)])

    test('当前目录合法：自检零问题', () => {
        expect(validateCareerSetbacks(careerKinds, eventIds)).toEqual([])
    })

    test('撞号被拦：两个职业登记同一个跌落节点', () => {
        const kinds = [...careerKinds, {
            id: 9, name: '测试', entryEvents: [11123],
            setbacks: [{ id: 53906, fromCareers: [9] as const, career: 0, cash: 0, health: 0, seniority: 'reset' as const }],
        }]
        expect(validateCareerSetbacks(kinds, eventIds)).toContain('跌落节点 53906 撞号')
    })

    test('概率读个人属性被拦（世界法则二）', () => {
        const kinds = [...careerKinds, {
            id: 9, name: '测试', entryEvents: [11123],
            setbacks: [{
                id: 59990, fromCareers: [9] as const, text: '测试。', grade: 1 as const,
                include: 'INT>=8&AGE>=30', chance: 5, weight: 10,
                career: 0, cash: 0, health: 0, seniority: 'reset' as const,
            }],
        }]
        expect(validateCareerSetbacks(kinds, eventIds).join(' ')).toContain('读了个人属性')
    })

    test('挂账节点不存在被拦，不靠手写白名单放行', () => {
        const kinds = [...careerKinds, {
            id: 9, name: '测试', entryEvents: [11123],
            setbacks: [{ id: 59999, fromCareers: [9] as const, career: 0, cash: 0, health: 0, seniority: 'reset' as const }],
        }]
        expect(validateCareerSetbacks(kinds, eventIds)).toContain('挂账节点 59999 不在事件库中')
    })

    test('fromCareers 漏写所属档位被拦', () => {
        const kinds = [...careerKinds, {
            id: 9, name: '测试', entryEvents: [11123],
            setbacks: [{ id: 59998, fromCareers: [1] as const, career: 0, cash: 0, health: 0, seniority: 'reset' as const }],
        }]
        expect(validateCareerSetbacks(kinds, eventIds).join(' ')).toContain('未包含所属档位 9')
    })
})
