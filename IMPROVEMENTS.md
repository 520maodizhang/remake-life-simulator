# 复刻说明与改进记录

> 复刻自 https://github.com/VickScarlet/remake （commit d20aa81）
> 本仓库在原版基础上完成 12 项改进，以下逐条说明「原问题 → 修复方式」。

## 一、复刻与运行

```bash
pnpm install
pnpm dev      # predev 自动执行 build:data
pnpm test     # 56 项测试（55 bun + 1 vitest）
pnpm lint
pnpm build:web
```

全部验证通过：测试 56 pass / 0 fail，lint 无错误，生产构建无警告，
页面 HTTP 200（http://localhost:5173/）。

项目是 pnpm monorepo：

- `packages/data` — 7 份 xlsx 源数据，经 v-transform 转成 Map 结构的 TS
- `packages/core` — 纯函数模拟引擎（开始/推进/结算/结束、天赋/事件/成就）
- `packages/condition` — 自定义条件 DSL 的解析与求值
- `packages/vitex` — RNG、加权抽取、洗牌等无依赖工具
- `packages/hooks` — React 状态层（jotai atoms + 操作 hooks）
- `apps/web` — React 19 + Vite 8 前端
- `apps/console` — 终端版界面
- `thirdparty/bili-toy` — B 站云存档适配

## 二、已完成的 12 项改进

### P0 稳定性与正确性

1. **复活越界崩溃** ✅
   - 原问题：400 岁寿终→天赋复活→401 岁无事件可抽，`game.ts` 直接
     `throw`，整局中断（作者记在 `packages/data/BUGS.md`）。
   - 修复：`next()` 取出年龄事件池时用 `ages.get(age)?.event ?? []`，
     无事件可选时用寿终事件 `10346` 兜底并置 `life=0`、走正常结算。
   - 回归测试：`game.spec.ts` 新增「年龄越界不再抛错」用例（501 岁）。

2. **唯一角色死循环** ✅ — `packages/core/src/character.ts`
   - 原问题：`while (count > 0)` + `continue` 重试，当 `count` 超过可用
     天赋池时永远退不出。
   - 修复：改为先过滤出非专属天赋池，`shuffle` 后 `slice(0, count)`，
     池不够就取全部，无死循环。

3. **加权抽取边界未定义** ✅ — `packages/vitex/index.ts`
   - 原问题：负权重污染 `totalWeight` 造成概率偏移；全零权重时随机区间反转。
   - 修复：`pickWeight` 先过滤 `weight <= 0`，全空返回 `null`。
   - 测试：`vitex/index.spec.ts` 新增 10 项边界测试。

4. **条件 DSL 无静态校验** ✅ — `packages/condition/index.ts`
   - 原问题：`JSON.parse` 无 try/catch，数据表写坏一个 `[` 就崩；
     未知属性静默当成 0。
   - 修复：运行时 `checkProp` 加 try/catch 与 NaN 校验，坏表达式判 false；
     新增 `validate()` 做构建期校验（括号配对、属性名白名单、操作符、右值）。
   - 测试：`data.spec.ts` 用 `validate()` 扫描了全部 821 条条件串，全部合法。

### P1 工程与可维护性

5. **条件表达式重复 parse** ✅
   - 修复：`parse()` 用 `Map` 缓存解析结果，条件串是不可变配置，解析一次复用。

6. **测试与 CI 门禁不完整** ✅
   - 修复：新增 `vitex/index.spec.ts`(10)、`data/src/data.spec.ts`(3)、
     `condition` 校验测试(6)、核心复活回归测试(1)；
     `deploy.yml` 在 build/deploy 前增加 test 和 lint 步骤；
     根 `test` 脚本改为跑全部包（原来只跑 web）。

7. **xlsx 数据源难 review / 新人踩坑** ✅
   - 修复：`predev` 钩子自动执行 `build:data`，clone 后直接 `pnpm dev` 即可；
     新增 `scripts/export-snapshot.ts`，把数据导出为 `snapshots/*.json`
     格式化快照并纳入版本控制，数据改动可在 PR 里 diff。

8. **存档迁移脆弱** ✅ — `apps/web/src/storage/`
   - 原问题：版本号硬编码的一次性迁移，`JSON.parse` 无保护，坏存档白屏。
   - 修复：`local.ts` 改为版本化 `migrations` 链 + `safeParse`/`read`/`write`
     容错（隐私模式下存储不可用也静默降级）；`hooks/storage.ts` 解析存档失败
     时回退到空 profile，不再卡在载入中。

### P2 体验与扩展

9. **种子回放** ✅
   - 原问题：引擎已支持注入 RNG，UI 层 `useNext` 等却没传，走 `Math.random`。
   - 修复：`packages/hooks/src/seed.ts` 加 seed/RNG atoms；
     `play.ts`、`talent.ts`、`character.ts` 各 hook 自动注入稳定 RNG 实例；
     URL 加 `?seed=xxx` 固定随机序列，Home 显示「种子回放模式」标识；
     `useRemake` 重开时重置序列。同一种子 + 相同操作可复现同一人生。

10. **首屏体积** ✅
    - 原问题：`age.ts` 单文件 831KB，靠调高 `chunkSizeWarningLimit` 掩盖警告。
    - 修复：`scripts/optimize-age.ts` 把 `new Map(JSON.parse('...'))` 改为
      数组字面量，省掉运行时字符串分配与解析，产物降到 808KB（gzip 21.8KB）；
      `dataSplitRule` 加 `debugName`，阈值调到 900 而非一味抬高。

11. **抽卡保底进度可视化** ✅
    - 原问题：有保底权重算法，但玩家看不到进度。
    - 修复：`useCharaPuller` 暴露已抽次数、已收集/总数、保底是否触发；
      `Chara.tsx` 显示进度条信息。

12. **工具链门槛** ✅
    - 修复：`package.json` 加 `packageManager`、`engines.node>=22`，
      项目改名 `remake-life-simulator`；README 写清 Node/pnpm/bun 准备步骤。

## 三、第二轮：视觉升级与内容扩展

### UI 视觉升级
- **统一设计语言**：`styles/colors.css` 扩充调色板（表面色、边框色、稀有度辉光、
  氛围渐变），保留明暗双主题与 `light-dark()`；`common.css` 加入三色径向氛围光晕
  背景，按钮改为圆角卡片 + 悬停浮起 + 焦点描边。
- **首页**：标题/按钮/角标依次入场动画，标题后柔光呼吸效果，种子标识精致化；
  全部动画遵循 `prefers-reduced-motion`。
- **天赋卡**：稀有度左侧色条 + 渐变辉光，选中态反色，悬停微浮；暗色主题单独适配。
- **游玩界面**：属性卡与总结评分卡改为圆角玻璃质感，日志区卡片化 + 逐条入场动画，
  保留原有属性涨跌三角动画。
- **角色卡 / 章节标题**：卡片化、选中描边光环、分区标题栏质感。

### 新增功能
- **天赋图鉴**（`containers/Codex.tsx`）：浏览全部天赋，按稀有度筛选、关键词搜索、
  「仅看未解锁」过滤；顶部显示总收集率与四档稀有度进度条，已解锁状态实时读取存档。
  首页「图鉴」入口进入，Step 路由新增 `Codex` + `useGoCodex` hook。

### 新增词条（社区扩展包）
- `packages/data/src/extensions.ts`：30 个原创天赋（ID 9001+，覆盖普通→传说四档，
  含条件触发、随机属性、盲盒、互斥等机制）+ 14 个原创事件（ID 50000+）。
- `packages/data/src/index.ts`：模块顶层合并进 `talents`/`events` Map，并把扩展事件
  低权重注入各年龄事件池——因 core 在 import 时即建索引，此处合并确保扩展内容
  真正进入抽取池与图鉴。不改动原版 xlsx，`build:data` 重跑也不丢失。
- 效果：天赋 184→214，事件 1720→1734；300 次抽卡模拟中 89 局抽到扩展天赋。

## 四、本轮修复的 bug

- **`Chara.tsx` 角色页白屏**（上轮遗留，严重）：组件解构写成
  `const [{ unique, characters }, puller]`，但进度条 JSX 引用了未定义的
  `pulled`，进入角色选择页会 `ReferenceError` 崩溃。Vite 构建与 HTTP 探测
  都不做类型检查因而漏掉；本轮 `tsc --noEmit` 抓出并修正为
  `const [pulled, puller] = useCharaPuller()`。
- **`Codex.tsx` / `data/index.ts` 索引可空**：`noUncheckedIndexedAccess` 下
  数组索引可能为 undefined，加 `?? 0` 与 `!` 修正。
- **未使用的导入**：`core/character.ts` 的 `pick`、`hooks/talent.ts` 的 `RNG`
  类型导入，删除（满足 `noUnusedLocals`）。
- **toy 全局类型缺失**：web tsconfig 的 `types` 白名单未加载 B 站 SDK 声明，
  include 补入 `thirdparty/bili-toy/lib/*.d.ts`。
- **防回归**：新增 `pnpm typecheck` 脚本并接入 CI 门禁（在 lint 与 build 之间），
  以后类型错误会在部署前被拦截。

## 五、环境备注

- Node v22.23.4；pnpm 12.25.1；bun 1.4.5（原项目必要依赖）。
- dev server 以后台任务运行，重启环境后需重新执行 `pnpm dev`。
