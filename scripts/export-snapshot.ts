/**
 * 把 dist/*.ts（二进制 xlsx 转出的 Map）导出为格式化 JSON 快照。
 * 快照纳入版本控制后，数据的每次改动都能在 PR 里 diff / review，
 * 解决「xlsx 是二进制无法 review」的痛点。
 * 用法：bun scripts/export-snapshot.ts
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
const outDir = resolve(root, 'snapshots')
await mkdir(outDir, { recursive: true })

const mapModules = [
    'achievement',
    'age',
    'character',
    'event',
    'talent',
] as const

let total = 0
for (const name of mapModules) {
    const mod = await import(`../packages/data/dist/${name}.ts`)
    const map = mod.default as Map<unknown, unknown>
    const json = JSON.stringify(Object.fromEntries(map), null, 2)
    await writeFile(resolve(outDir, `${name}.json`), json + '\n')
    total += map.size
    console.log(`  ${name}.json (${map.size} 条)`)
}

const st = await import('../packages/data/dist/specialthanks.ts')
await writeFile(
    resolve(outDir, 'specialthanks.json'),
    JSON.stringify(st.default, null, 2) + '\n',
)
console.log(`  specialthanks.json (${(st.default as unknown[]).length} 条)`)

// 手写扩展词条不在 dist（xlsx 构建产物）里，单独导出一份，
// 保证改 extensions.ts 时同样能在 PR 里逐行 diff。
const ext = await import('../packages/data/src/extensions.ts')
await writeFile(
    resolve(outDir, 'extensions.json'),
    JSON.stringify(
        { talents: ext.extendedTalents, events: ext.extendedEvents },
        null,
        2,
    ) + '\n',
)
console.log(
    `  extensions.json (${ext.extendedTalents.length} 天赋 / ${ext.extendedEvents.length} 事件)`,
)
console.log(`快照导出完成，共 ${total} 条记录 -> snapshots/`)
