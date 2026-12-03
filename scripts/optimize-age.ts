/**
 * 首屏瘦身：把 dist/age.ts 的 `new Map(JSON.parse('...'))`
 * 改写为直接的数组字面量 `new Map([...])`。
 *
 * 收益：浏览器解析 JS 时直接构造数组，不再先分配 ~830KB 的字符串
 * 再调用 JSON.parse，降低主线程内存峰值与一次完整解析开销。
 * JSON 数组字面量本身就是合法 JS 表达式，数据内容完全不变。
 *
 * 用法：bun scripts/optimize-age.ts （幂等，可重复执行）
 */
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
const file = resolve(root, 'packages/data/dist/age.ts')

let src = await readFile(file, 'utf8')
const match = /JSON\.parse\(\s*'([\s\S]*)'\s*\)/.exec(src)
if (!match) {
    console.log('age.ts 已是数组字面量形式，跳过')
    process.exit(0)
}

// v-transform 用单引号包裹 JSON.stringify 的结果；还原出原 JSON 文本。
// 用 Function 解析，转义规则与 JSON.parse 完全一致。
const raw = match[1]!
const data = new Function(`return '${raw}'`)() as string
JSON.parse(data) // 校验合法性

src = src.replace(match[0], data)
await writeFile(file, src)
console.log(
    `age.ts 已改为数组字面量形式，原始体积 ${Buffer.byteLength(src)} 字节`,
)
