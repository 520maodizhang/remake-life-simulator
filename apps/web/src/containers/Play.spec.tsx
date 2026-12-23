import { describe, expect, test, vi } from 'vitest'

// Play.tsx 依赖的 config / devConfig 在模块顶层读 window 与 localStorage；
// SSR 环境下先补一个最小桩，避免为了测展示层去装 jsdom。
vi.hoisted(() => {
    const g = globalThis as unknown as Record<string, unknown>
    g.window = {
        location: { search: '' },
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    }
    g.localStorage = (g.window as { localStorage: unknown }).localStorage
})

import { renderToStaticMarkup } from 'react-dom/server'
import { achievements, events } from '@remake/data'
import type { Log } from '@remake/hooks'
import { buildLines, LogView } from './Play'

const evIds = [...events.keys()].slice(0, 2)
const achId = [...achievements.keys()][0]!

const sample: Log = {
    age: 30,
    events: evIds,
    talents: [],
    achievements: [achId],
    end: false,
    props: { charm: 3, intelligence: 4, strength: 5, money: 6, spirit: 7 },
}

const countRows = (html: string) => (html.match(/class="log /g) ?? []).length

describe('年度日志逐行渲染', () => {
    test('buildLines 保留事件原顺序并给成就行打上 ID', () => {
        const lines = buildLines(sample, 0)
        expect(lines.length).toBe(3)
        expect(lines[0]!.text).toBe(events.get(evIds[0]!)!.event)
        expect(lines[1]!.text).toBe(events.get(evIds[1]!)!.event)
        expect(lines[2]!.achievementId).toBe(achId)
    })

    test('shown 控制当年可见行数，历史年份不传 shown 时全部显示', () => {
        expect(countRows(renderToStaticMarkup(<LogView log={sample} index={0} shown={1} />))).toBe(1)
        expect(countRows(renderToStaticMarkup(<LogView log={sample} index={0} shown={2} />))).toBe(2)
        expect(countRows(renderToStaticMarkup(<LogView log={sample} index={0} shown={3} />))).toBe(3)
        expect(countRows(renderToStaticMarkup(<LogView log={sample} index={0} />))).toBe(3)
    })

    test('年龄标签只挂在当年第一行', () => {
        const html = renderToStaticMarkup(<LogView log={sample} index={0} shown={2} />)
        expect(html).toContain('30岁')
        expect((html.match(/30岁/g) ?? []).length).toBe(1)
    })
})
